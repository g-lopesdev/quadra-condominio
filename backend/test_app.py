import sqlite3
import tempfile
import unittest
from contextlib import closing
from datetime import datetime
from pathlib import Path

from app import criar_app

AGORA = datetime(2026, 12, 4, 9, 30)  # Sexta, 04/12/2026, 09:30
SINDICO = {'X-Senha-Sindico': 'segredo'}


def reserva(**mudancas):
    dados = {
        'data': '2026-12-04',
        'hora': '16:00',
        'nome': 'Rafael Mendes',
        'bloco': 'C',
        'apartamento': '201',
        'pin': '1234',
    }
    dados.update(mudancas)
    return dados


def bloqueio(**mudancas):
    dados = {'data': '2026-12-05', 'inicio': '08:00', 'fim': '12:00', 'motivo': 'Pintura'}
    dados.update(mudancas)
    return dados


class TesteApi(unittest.TestCase):
    def setUp(self):
        self.pasta = tempfile.TemporaryDirectory()
        self.banco = Path(self.pasta.name) / 'teste.db'
        self.agora = AGORA
        app = criar_app(self.banco, relogio=lambda: self.agora, senha_sindico='segredo')
        self.cliente = app.test_client()

    def tearDown(self):
        self.pasta.cleanup()

    def criar(self, **mudancas):
        resposta = self.cliente.post('/api/reservas', json=reserva(**mudancas))
        self.assertEqual(resposta.status_code, 201, resposta.get_json())
        return resposta.get_json()

    def cancelar(self, id_reserva, **dados):
        conferencia = {'bloco': 'C', 'apartamento': '201', 'pin': '1234'}
        conferencia.update(dados)
        return self.cliente.delete(f'/api/reservas/{id_reserva}', json=conferencia)

    # ---- Reservas ----

    def test_cria_e_lista_reserva_do_dia(self):
        criada = self.criar(nome='  Rafael   Mendes ')
        self.assertEqual(criada['nome'], 'Rafael Mendes')
        self.assertEqual(criada['criado_em'], '2026-12-04 09:30')
        lista = self.cliente.get('/api/reservas?data=2026-12-04').get_json()
        self.assertEqual([r['hora'] for r in lista], ['16:00'])

    def test_rn02_horario_ocupado(self):
        self.criar()
        resposta = self.cliente.post('/api/reservas', json=reserva(bloco='A', apartamento='101'))
        self.assertEqual(resposta.status_code, 409)
        self.assertIn('já foi reservado', resposta.get_json()['erro'])

    def test_rn03_horario_passado(self):
        for dados in (reserva(hora='09:00'), reserva(data='2026-12-03')):
            self.assertEqual(self.cliente.post('/api/reservas', json=dados).status_code, 400)

    def test_rn04_limite_de_antecedencia(self):
        self.criar(data='2026-12-11')
        resposta = self.cliente.post('/api/reservas', json=reserva(data='2026-12-12'))
        self.assertEqual(resposta.status_code, 400)

    def test_rn05_um_por_apartamento_por_dia(self):
        self.criar()
        resposta = self.cliente.post('/api/reservas', json=reserva(hora='18:00', bloco='c'))
        self.assertEqual(resposta.status_code, 409)
        self.assertIn('apartamento', resposta.get_json()['erro'])
        self.criar(data='2026-12-05')  # outro dia pode

    def test_campos_invalidos(self):
        casos = [
            reserva(nome=''), reserva(nome='A'), reserva(bloco='Z'), reserva(apartamento='3a'),
            reserva(hora='22:00'), reserva(hora='06:00'), reserva(hora='16:30'),
            reserva(data='04/12/2026'), reserva(pin=None), reserva(pin='123'), reserva(pin='abcd'),
        ]
        for dados in casos:
            with self.subTest(dados=dados):
                self.assertEqual(self.cliente.post('/api/reservas', json=dados).status_code, 400)
        self.assertEqual(self.cliente.post('/api/reservas', data='x').status_code, 400)
        self.assertEqual(self.cliente.get('/api/reservas?data=2026-13-01').status_code, 400)

    def test_rn07_lista_somente_futuras(self):
        with closing(sqlite3.connect(self.banco)) as banco, banco:
            for apto, (data, hora) in enumerate([
                ('2026-12-03', '19:00'),  # ontem
                ('2026-12-04', '07:00'),  # já terminou
                ('2026-12-04', '09:00'),  # em andamento
                ('2026-12-06', '10:00'),
                ('2026-12-05', '08:00'),
            ]):
                banco.execute(
                    'INSERT INTO reservas (data, hora, nome, bloco, apartamento, criado_em) '
                    "VALUES (?, ?, 'X', 'A', ?, '')",
                    (data, hora, str(apto)),
                )
        lista = self.cliente.get('/api/reservas').get_json()
        self.assertEqual(
            [(r['data'], r['hora']) for r in lista],
            [('2026-12-04', '09:00'), ('2026-12-05', '08:00'), ('2026-12-06', '10:00')],
        )

    def test_pin_nunca_aparece(self):
        criada = self.criar()
        self.assertNotIn('pin', criada)
        self.assertNotIn('pin_hash', criada)
        self.assertNotIn('pin_hash', self.cliente.get('/api/reservas').get_json()[0])
        with closing(sqlite3.connect(self.banco)) as banco:
            guardado = banco.execute('SELECT pin_hash FROM reservas').fetchone()[0]
        self.assertNotEqual(guardado, '1234')

    def test_migra_banco_criado_antes_do_pin(self):
        antigo = Path(self.pasta.name) / 'antigo.db'
        with closing(sqlite3.connect(antigo)) as banco, banco:
            banco.execute(
                'CREATE TABLE reservas (id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, '
                'hora TEXT NOT NULL, nome TEXT NOT NULL, bloco TEXT NOT NULL, '
                'apartamento TEXT NOT NULL, criado_em TEXT NOT NULL)'
            )
        cliente = criar_app(antigo, relogio=lambda: AGORA).test_client()
        self.assertEqual(cliente.post('/api/reservas', json=reserva()).status_code, 201)

    # ---- Cancelamento pelo morador ----

    def test_rn06_cancelamento_confere_bloco_apartamento_e_pin(self):
        criada = self.criar()
        self.assertEqual(self.cancelar(criada['id'], apartamento='202').status_code, 403)
        errado = self.cancelar(criada['id'], pin='9999')
        self.assertEqual(errado.status_code, 403)
        self.assertEqual(errado.get_json()['erro'], 'Bloco, apartamento ou PIN incorretos.')
        self.assertEqual(self.cancelar(criada['id'], pin='').status_code, 400)

        self.assertEqual(self.cancelar(criada['id'], bloco='c').status_code, 200)
        self.assertEqual(self.cliente.get('/api/reservas').get_json(), [])
        self.assertEqual(self.cancelar(criada['id']).status_code, 404)

    def test_bloqueia_depois_de_5_pins_errados(self):
        criada = self.criar()
        for _ in range(5):
            self.assertEqual(self.cancelar(criada['id'], pin='0000').status_code, 403)
        self.assertEqual(self.cancelar(criada['id']).status_code, 429)  # até com o PIN certo

    def test_cancelamento_so_ate_30_minutos_antes(self):
        primeira = self.criar(hora='11:00')
        segunda = self.criar(hora='12:00', bloco='A', apartamento='101')

        self.agora = datetime(2026, 12, 4, 10, 31)  # faltam 29 min para as 11:00
        resposta = self.cancelar(primeira['id'])
        self.assertEqual(resposta.status_code, 403)
        self.assertIn('30 minutos', resposta.get_json()['erro'])

        self.agora = datetime(2026, 12, 4, 11, 30)  # faltam exatamente 30 min para as 12:00
        self.assertEqual(
            self.cancelar(segunda['id'], bloco='A', apartamento='101').status_code, 200
        )

    # ---- Síndico ----

    def test_senha_do_sindico(self):
        self.assertEqual(self.cliente.post('/api/sindico/entrar', headers=SINDICO).status_code, 200)
        self.assertEqual(self.cliente.post('/api/sindico/entrar').status_code, 401)
        errada = {'X-Senha-Sindico': 'chute'}
        for _ in range(5):
            self.assertEqual(self.cliente.post('/api/sindico/entrar', headers=errada).status_code, 401)
        self.assertEqual(self.cliente.post('/api/sindico/entrar', headers=SINDICO).status_code, 429)

    def test_area_desativada_sem_senha_configurada(self):
        cliente = criar_app(self.banco, relogio=lambda: AGORA, senha_sindico='').test_client()
        self.assertEqual(cliente.post('/api/sindico/entrar', headers=SINDICO).status_code, 503)

    def test_sindico_cancela_sem_pin_e_fora_do_prazo(self):
        criada = self.criar(hora='10:00')
        self.agora = datetime(2026, 12, 4, 9, 50)  # faltam 10 min: o morador já não pode
        self.assertEqual(self.cancelar(criada['id']).status_code, 403)
        resposta = self.cliente.delete(f"/api/reservas/{criada['id']}", headers=SINDICO)
        self.assertEqual(resposta.status_code, 200)

    def test_bloqueio_impede_reservas_no_periodo(self):
        criado = self.cliente.post('/api/bloqueios', json=bloqueio(), headers=SINDICO)
        self.assertEqual(criado.status_code, 201)

        do_dia = self.cliente.get('/api/bloqueios?data=2026-12-05').get_json()
        self.assertEqual(
            [(b['inicio'], b['fim'], b['motivo']) for b in do_dia], [('08:00', '12:00', 'Pintura')]
        )
        self.assertEqual(len(self.cliente.get('/api/bloqueios').get_json()), 1)

        dentro = self.cliente.post('/api/reservas', json=reserva(data='2026-12-05', hora='11:00'))
        self.assertEqual(dentro.status_code, 409)
        self.assertIn('Pintura', dentro.get_json()['erro'])
        self.criar(data='2026-12-05', hora='12:00')  # o fim do bloqueio já fica livre

        id_bloqueio = criado.get_json()['id']
        self.assertEqual(self.cliente.delete(f'/api/bloqueios/{id_bloqueio}').status_code, 401)
        self.assertEqual(
            self.cliente.delete(f'/api/bloqueios/{id_bloqueio}', headers=SINDICO).status_code, 200
        )
        self.criar(data='2026-12-05', hora='11:00', bloco='A', apartamento='101')

    def test_bloqueio_recusa_conflitos_e_dados_invalidos(self):
        self.criar(data='2026-12-05', hora='10:00')
        com_reserva = self.cliente.post('/api/bloqueios', json=bloqueio(), headers=SINDICO)
        self.assertEqual(com_reserva.status_code, 409)
        self.assertIn('10:00 (Bloco C – Apto 201)', com_reserva.get_json()['erro'])

        self.cliente.post('/api/bloqueios', json=bloqueio(inicio='13:00', fim='15:00'), headers=SINDICO)
        sobreposto = self.cliente.post(
            '/api/bloqueios', json=bloqueio(inicio='14:00', fim='16:00'), headers=SINDICO
        )
        self.assertEqual(sobreposto.status_code, 409)

        for dados in (
            bloqueio(inicio='12:00', fim='12:00'),
            bloqueio(inicio='12:00', fim='10:00'),
            bloqueio(fim='23:00'),
            bloqueio(data='2026-12-03'),
            bloqueio(motivo=''),
        ):
            with self.subTest(dados=dados):
                resposta = self.cliente.post('/api/bloqueios', json=dados, headers=SINDICO)
                self.assertEqual(resposta.status_code, 400)

        self.assertEqual(self.cliente.post('/api/bloqueios', json=bloqueio()).status_code, 401)

    def test_bloqueio_ignora_reserva_que_ja_terminou(self):
        self.criar(hora='10:00')
        self.agora = datetime(2026, 12, 4, 15, 0)  # a reserva das 10:00 já terminou
        dia_todo = bloqueio(data='2026-12-04', inicio='07:00', fim='22:00')
        self.assertEqual(self.cliente.post('/api/bloqueios', json=dia_todo, headers=SINDICO).status_code, 201)

    def test_zero_a_esquerda_e_o_mesmo_apartamento(self):
        criada = self.criar(apartamento='0201')
        self.assertEqual(criada['apartamento'], '201')
        repetida = self.cliente.post('/api/reservas', json=reserva(hora='18:00', apartamento='201'))
        self.assertEqual(repetida.status_code, 409)  # RN05
        self.assertEqual(self.cancelar(criada['id'], apartamento='00201').status_code, 200)


if __name__ == '__main__':
    unittest.main()
