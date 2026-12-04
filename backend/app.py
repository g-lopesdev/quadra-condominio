"""API da Quadra do Condomínio: reservas de 1 hora e bloqueios do síndico, em SQLite."""

import hmac
import os
import re
import sqlite3
from contextlib import closing
from datetime import date, datetime, timedelta
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.security import check_password_hash, generate_password_hash

BASE = Path(__file__).resolve().parent
PASTA_SITE = BASE.parent / 'frontend' / 'dist'

# ---- Regras (ajuste conforme o regimento do condomínio) ----
ABERTURA = 7                # RN01: abre às 07:00
FECHAMENTO = 22             # RN01: fecha às 22:00 (último horário 21:00-22:00)
DIAS_ANTECEDENCIA = 7       # RN04
MINUTOS_PARA_CANCELAR = 30  # o morador só cancela até 30 min antes do início
BLOCOS = ('A', 'B', 'C', 'D')
HORARIOS = tuple(f'{hora:02d}:00' for hora in range(ABERTURA, FECHAMENTO))
FINS_DE_BLOQUEIO = HORARIOS[1:] + (f'{FECHAMENTO:02d}:00',)

# PIN ou senha do síndico errados 5 vezes bloqueiam novas tentativas por 15 minutos
TENTATIVAS_MAXIMAS = 5
JANELA_TENTATIVAS = timedelta(minutes=15)

ESQUEMA = '''
CREATE TABLE IF NOT EXISTS reservas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data TEXT NOT NULL,
    hora TEXT NOT NULL,
    nome TEXT NOT NULL,
    bloco TEXT NOT NULL,
    apartamento TEXT NOT NULL,
    criado_em TEXT NOT NULL,
    pin_hash TEXT
);
-- RN02: um horário só tem uma reserva (vale mesmo com cliques simultâneos)
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservas_horario ON reservas (data, hora);
-- RN05: cada apartamento tem no máximo 1 reserva por dia
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservas_apartamento_dia
    ON reservas (data, bloco, apartamento);

-- Horários fechados pelo síndico (manutenção, limpeza, eventos...)
CREATE TABLE IF NOT EXISTS bloqueios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    data TEXT NOT NULL,
    inicio TEXT NOT NULL,  -- primeiro horário bloqueado, ex.: 08:00
    fim TEXT NOT NULL,     -- quando o bloqueio termina, ex.: 12:00 (12:00 fica livre)
    motivo TEXT NOT NULL,
    criado_em TEXT NOT NULL
);
'''


class Erro(Exception):
    """Erro para mostrar na tela. Vira a resposta JSON {"erro": mensagem} com o status."""

    def __init__(self, mensagem, status=400):
        super().__init__(mensagem)
        self.mensagem = mensagem
        self.status = status


class Tentativas:
    """Conta tentativas erradas por chave e barra depois de TENTATIVAS_MAXIMAS."""

    def __init__(self, relogio):
        self.relogio = relogio
        self.falhas = {}

    def conferir(self, chave):
        agora = self.relogio()
        recentes = [quando for quando in self.falhas.get(chave, []) if agora - quando < JANELA_TENTATIVAS]
        self.falhas[chave] = recentes
        if len(recentes) >= TENTATIVAS_MAXIMAS:
            raise Erro('Muitas tentativas erradas. Tente de novo daqui a 15 minutos.', 429)

    def errou(self, chave):
        self.falhas.setdefault(chave, []).append(self.relogio())

    def acertou(self, chave):
        self.falhas.pop(chave, None)


# ---- Leitura e validação dos dados recebidos ----

def dados_json():
    dados = request.get_json(silent=True)
    if not isinstance(dados, dict):
        raise Erro('Envie os dados em JSON.')
    return dados


def texto(dados, chave, rotulo):
    valor = dados.get(chave)
    if not isinstance(valor, str) or not valor.strip():
        raise Erro(f'Preencha o campo {rotulo}.')
    return valor.strip()


def ler_data(valor):
    if isinstance(valor, str) and re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', valor):
        try:
            return date.fromisoformat(valor)
        except ValueError:
            pass
    raise Erro('Data inválida. Use o formato AAAA-MM-DD.')


def normalizar_apartamento(valor):
    """'0101' e '101' são o mesmo apartamento."""
    return valor.lstrip('0') or '0'


def inicio_do_horario(data, hora):
    return datetime.fromisoformat(f'{data}T{hora}')


def validar_reserva(dados, agora):
    """Campos obrigatórios e regras RN01, RN03 e RN04. RN02 e RN05 ficam com o banco."""
    reserva = {
        'data': texto(dados, 'data', 'data'),
        'hora': texto(dados, 'hora', 'horário'),
        'nome': ' '.join(texto(dados, 'nome', 'nome').split()),
        'bloco': texto(dados, 'bloco', 'bloco').upper(),
        'apartamento': texto(dados, 'apartamento', 'apartamento'),
    }
    dia = ler_data(reserva['data'])
    pin = dados.get('pin')

    if reserva['hora'] not in HORARIOS:
        raise Erro('Horário inválido. A quadra funciona das 07:00 às 22:00, em horários de 1 hora.')
    if not 2 <= len(reserva['nome']) <= 80:
        raise Erro('O nome deve ter entre 2 e 80 caracteres.')
    if reserva['bloco'] not in BLOCOS:
        raise Erro('Bloco inválido.')
    if not re.fullmatch(r'[0-9]{1,5}', reserva['apartamento']):
        raise Erro('Informe o número do apartamento (somente números).')
    reserva['apartamento'] = normalizar_apartamento(reserva['apartamento'])
    if not isinstance(pin, str) or not re.fullmatch(r'[0-9]{4}', pin):
        raise Erro('Crie um PIN de 4 números. Ele será pedido para cancelar a reserva.')
    if inicio_do_horario(reserva['data'], reserva['hora']) <= agora:
        raise Erro('Não é possível reservar um horário que já passou.')  # RN03
    if dia > agora.date() + timedelta(days=DIAS_ANTECEDENCIA):
        raise Erro(f'As reservas podem ser feitas com até {DIAS_ANTECEDENCIA} dias de antecedência.')  # RN04

    reserva['pin_hash'] = generate_password_hash(pin)  # o PIN em si nunca é gravado
    reserva['criado_em'] = agora.strftime('%Y-%m-%d %H:%M')
    return reserva


def validar_bloqueio(dados, agora):
    bloqueio = {
        'data': texto(dados, 'data', 'data'),
        'inicio': texto(dados, 'inicio', 'início'),
        'fim': texto(dados, 'fim', 'fim'),
        'motivo': ' '.join(texto(dados, 'motivo', 'motivo').split()),
    }
    if ler_data(bloqueio['data']) < agora.date():
        raise Erro('Não é possível bloquear um dia que já passou.')
    if (
        bloqueio['inicio'] not in HORARIOS
        or bloqueio['fim'] not in FINS_DE_BLOQUEIO
        or bloqueio['inicio'] >= bloqueio['fim']
    ):
        raise Erro('Período inválido: o início deve ser antes do fim, entre 07:00 e 22:00.')
    if len(bloqueio['motivo']) > 60:
        raise Erro('O motivo deve ter no máximo 60 caracteres.')
    bloqueio['criado_em'] = agora.strftime('%Y-%m-%d %H:%M')
    return bloqueio


def reserva_publica(linha):
    """A reserva como a tela vê: sem o hash do PIN."""
    dados = dict(linha)
    dados.pop('pin_hash', None)
    return dados


def criar_app(caminho_banco=None, relogio=None, senha_sindico=None):
    """Cria a aplicação. `relogio` e `senha_sindico` permitem fixar valores nos testes."""
    app = Flask(__name__, static_folder=None)
    app.config['MAX_CONTENT_LENGTH'] = 16 * 1024
    caminho = Path(caminho_banco) if caminho_banco else BASE / 'reservas.db'
    agora = relogio or datetime.now
    if senha_sindico is None:
        senha_sindico = os.environ.get('SINDICO_SENHA', '')
    tentativas = Tentativas(agora)

    def conectar():
        banco = sqlite3.connect(caminho)
        banco.row_factory = sqlite3.Row
        return banco

    with closing(conectar()) as banco, banco:
        banco.executescript(ESQUEMA)
        colunas = {coluna['name'] for coluna in banco.execute('PRAGMA table_info(reservas)')}
        if 'pin_hash' not in colunas:  # banco criado antes do PIN existir
            banco.execute('ALTER TABLE reservas ADD COLUMN pin_hash TEXT')

    def eh_sindico():
        """Confere o cabeçalho X-Senha-Sindico. Sem cabeçalho: não é o síndico."""
        senha = request.headers.get('X-Senha-Sindico')
        if senha is None:
            return False
        if not senha_sindico:
            raise Erro('Área do síndico desativada: inicie o backend com a variável SINDICO_SENHA.', 503)
        chave = ('sindico', request.remote_addr)
        tentativas.conferir(chave)
        if not hmac.compare_digest(senha.encode(), senha_sindico.encode()):
            tentativas.errou(chave)
            raise Erro('Senha do síndico incorreta.', 401)
        tentativas.acertou(chave)
        return True

    def exigir_sindico():
        if not eh_sindico():
            raise Erro('Esta ação é só para o síndico.', 401)

    def conferir_cancelamento_do_morador(reserva):
        """RN06 + PIN + prazo: bloco, apartamento e PIN certos, até 30 min antes do início."""
        falta = inicio_do_horario(reserva['data'], reserva['hora']) - agora()
        if falta < timedelta(minutes=MINUTOS_PARA_CANCELAR):
            raise Erro(
                f'O cancelamento só é permitido até {MINUTOS_PARA_CANCELAR} minutos antes do '
                'início. Fale com o síndico se precisar.',
                403,
            )
        dados = dados_json()
        bloco = texto(dados, 'bloco', 'bloco').upper()
        apartamento = texto(dados, 'apartamento', 'apartamento')
        pin = texto(dados, 'pin', 'PIN')

        chave = ('reserva', reserva['id'])
        tentativas.conferir(chave)
        confere = (
            bloco == reserva['bloco']
            and normalizar_apartamento(apartamento) == normalizar_apartamento(reserva['apartamento'])
            and reserva['pin_hash'] is not None
            and check_password_hash(reserva['pin_hash'], pin)
        )
        if not confere:
            tentativas.errou(chave)
            raise Erro('Bloco, apartamento ou PIN incorretos.', 403)
        tentativas.acertou(chave)

    @app.errorhandler(Erro)
    def responder_erro(erro):
        return jsonify(erro=erro.mensagem), erro.status

    @app.errorhandler(413)
    def corpo_grande_demais(_erro):
        return jsonify(erro='Os dados enviados são grandes demais.'), 413

    # ---- Reservas ----

    @app.get('/api/reservas')
    def listar_reservas():
        data = request.args.get('data')
        momento = agora()
        with closing(conectar()) as banco:
            if data is not None:  # Tela 1: reservas de um dia
                ler_data(data)
                linhas = banco.execute(
                    'SELECT * FROM reservas WHERE data = ? ORDER BY hora', (data,)
                ).fetchall()
                return jsonify([reserva_publica(linha) for linha in linhas])

            linhas = banco.execute(  # Tela 2: reservas futuras
                'SELECT * FROM reservas WHERE data >= ? ORDER BY data, hora',
                (momento.date().isoformat(),),
            ).fetchall()
        # RN07: as que já terminaram não aparecem
        return jsonify([
            reserva_publica(linha)
            for linha in linhas
            if inicio_do_horario(linha['data'], linha['hora']) + timedelta(hours=1) > momento
        ])

    @app.post('/api/reservas')
    def criar_reserva():
        reserva = validar_reserva(dados_json(), agora())
        try:
            with closing(conectar()) as banco, banco:
                bloqueio = banco.execute(
                    'SELECT motivo FROM bloqueios WHERE data = ? AND inicio <= ? AND ? < fim',
                    (reserva['data'], reserva['hora'], reserva['hora']),
                ).fetchone()
                if bloqueio:
                    raise Erro(f'Horário bloqueado pelo síndico: {bloqueio["motivo"]}.', 409)
                cursor = banco.execute(
                    'INSERT INTO reservas (data, hora, nome, bloco, apartamento, criado_em, pin_hash) '
                    'VALUES (:data, :hora, :nome, :bloco, :apartamento, :criado_em, :pin_hash)',
                    reserva,
                )
                nova = banco.execute(
                    'SELECT * FROM reservas WHERE id = ?', (cursor.lastrowid,)
                ).fetchone()
        except sqlite3.IntegrityError as erro:
            # Os índices únicos barram horário ocupado (RN02) e apartamento repetido no dia (RN05)
            if 'hora' in str(erro):
                raise Erro('Este horário já foi reservado. Escolha outro horário.', 409) from None
            raise Erro('Este apartamento já tem reserva neste dia.', 409) from None
        return jsonify(reserva_publica(nova)), 201

    @app.delete('/api/reservas/<int:id_reserva>')
    def cancelar_reserva(id_reserva):
        sindico = eh_sindico()  # o síndico cancela qualquer reserva, sem PIN e sem prazo
        with closing(conectar()) as banco, banco:
            reserva = banco.execute(
                'SELECT * FROM reservas WHERE id = ?', (id_reserva,)
            ).fetchone()
            if reserva is None:
                raise Erro('Reserva não encontrada. Ela pode já ter sido cancelada.', 404)
            if not sindico:
                conferir_cancelamento_do_morador(reserva)
            banco.execute('DELETE FROM reservas WHERE id = ?', (id_reserva,))
        return jsonify(mensagem='Reserva cancelada.')

    # ---- Síndico e bloqueios ----

    @app.post('/api/sindico/entrar')
    def entrar_sindico():
        exigir_sindico()
        return jsonify(mensagem='Senha correta.')

    @app.get('/api/bloqueios')
    def listar_bloqueios():
        data = request.args.get('data')
        with closing(conectar()) as banco:
            if data is not None:
                ler_data(data)
                linhas = banco.execute(
                    'SELECT * FROM bloqueios WHERE data = ? ORDER BY inicio', (data,)
                ).fetchall()
            else:
                linhas = banco.execute(
                    'SELECT * FROM bloqueios WHERE data >= ? ORDER BY data, inicio',
                    (agora().date().isoformat(),),
                ).fetchall()
        return jsonify([dict(linha) for linha in linhas])

    @app.post('/api/bloqueios')
    def criar_bloqueio():
        exigir_sindico()
        momento = agora()
        bloqueio = validar_bloqueio(dados_json(), momento)
        periodo = (bloqueio['data'], bloqueio['inicio'], bloqueio['fim'])
        with closing(conectar()) as banco, banco:
            if banco.execute(
                'SELECT 1 FROM bloqueios WHERE data = ? AND ? < fim AND inicio < ?',
                (bloqueio['data'], bloqueio['inicio'], bloqueio['fim']),
            ).fetchone():
                raise Erro('Já existe um bloqueio nesse período.', 409)

            reservas = banco.execute(
                'SELECT hora, bloco, apartamento FROM reservas '
                'WHERE data = ? AND hora >= ? AND hora < ? ORDER BY hora',
                periodo,
            ).fetchall()
            # Reservas que já terminaram não atrapalham (e nem aparecem mais para cancelar)
            reservas = [
                r for r in reservas
                if inicio_do_horario(bloqueio['data'], r['hora']) + timedelta(hours=1) > momento
            ]
            if reservas:
                lista = ', '.join(
                    f'{r["hora"]} (Bloco {r["bloco"]} – Apto {r["apartamento"]})' for r in reservas
                )
                raise Erro(f'Há reservas nesse período: {lista}. Cancele-as antes de bloquear.', 409)

            cursor = banco.execute(
                'INSERT INTO bloqueios (data, inicio, fim, motivo, criado_em) '
                'VALUES (:data, :inicio, :fim, :motivo, :criado_em)',
                bloqueio,
            )
            novo = banco.execute(
                'SELECT * FROM bloqueios WHERE id = ?', (cursor.lastrowid,)
            ).fetchone()
        return jsonify(dict(novo)), 201

    @app.delete('/api/bloqueios/<int:id_bloqueio>')
    def remover_bloqueio(id_bloqueio):
        exigir_sindico()
        with closing(conectar()) as banco, banco:
            apagados = banco.execute('DELETE FROM bloqueios WHERE id = ?', (id_bloqueio,)).rowcount
        if not apagados:
            raise Erro('Bloqueio não encontrado.', 404)
        return jsonify(mensagem='Bloqueio removido.')

    # ---- Site pronto (depois do `npm run build`), para o uso real ----

    @app.get('/')
    @app.get('/<path:arquivo>')
    def site(arquivo='index.html'):
        if arquivo.startswith('api/'):
            raise Erro('Rota não encontrada.', 404)
        if not (PASTA_SITE / 'index.html').exists():
            return 'Frontend não gerado: rode "npm run build" na pasta frontend.', 404
        if (PASTA_SITE / arquivo).is_file():
            return send_from_directory(PASTA_SITE, arquivo)
        return send_from_directory(PASTA_SITE, 'index.html')

    return app


if __name__ == '__main__':
    # HOST=0.0.0.0 libera o acesso pelos celulares da mesma rede Wi-Fi.
    # SINDICO_SENHA define a senha da área do síndico (sem ela, a área fica desativada).
    if not os.environ.get('SINDICO_SENHA'):
        print('Aviso: SINDICO_SENHA não definida; a área do síndico ficará desativada.')
    criar_app().run(host=os.environ.get('HOST', '127.0.0.1'), port=3000, debug=False)
