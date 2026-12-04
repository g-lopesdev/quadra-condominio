# Quadra do Condomínio — agendamento

Os moradores reservam horários de 1 hora na quadra, sem login. O sistema tem duas telas para os moradores e uma área do síndico:

- **Agenda** (`#/`): horários do dia, de 07:00 a 22:00, e reserva com nome, bloco, apartamento e um PIN de 4 dígitos.
- **Reservas** (`#/reservas`): próximas reservas, busca por nome ou apartamento, e cancelamento com bloco, apartamento e PIN.
- **Área do síndico** (`#/sindico`, link no rodapé): pede senha. Bloqueia horários para manutenção ou eventos e cancela qualquer reserva.

Outros recursos:

- **PIN de cancelamento:** o banco guarda só o hash do PIN. Depois de 5 tentativas erradas, aquela reserva fica bloqueada para cancelamento por 15 minutos.
- **Prazo de cancelamento:** o morador só cancela até 30 minutos antes do início. Depois disso, a tela mostra "Prazo encerrado" e só o síndico cancela.
- **Bloqueios do síndico:** aparecem listrados na Agenda, com o motivo, e não podem ser reservados.
- **Lembrar meus dados:** nome, bloco e apartamento ficam no `localStorage` do aparelho. O PIN nunca é guardado.
- **Compartilhar no WhatsApp:** depois de reservar, um botão abre o WhatsApp com a mensagem pronta.
- **Atualização automática:** a Agenda busca as reservas de novo a cada 30 segundos, só com a aba visível.

O projeto segue a estrutura da Aula 05 (React, API e SQLite): React + Vite no `frontend/` e Flask + SQLite no `backend/`.

```
quadra-condominio/
  backend/
    app.py              API Flask (criar_app), regras e área do síndico
    requirements.txt    Flask
    test_app.py         testes da API (unittest)
    reservas.db         criado sozinho na primeira execução
  frontend/
    vite.config.js      proxy /api -> http://127.0.0.1:3000
    src/
      App.jsx           troca de telas pelo endereço (#/, #/reservas, #/sindico)
      api.js            todas as chamadas fetch
      useConsulta.js    hook: busca dados, "carregando" e erro
      horarios.js       funções puras: datas, agenda, regras e validação
      morador.js        "lembrar meus dados" (localStorage)
      *.test.js         testes (node --test)
      style.css         cores e medidas do guia de estilo
      components/       um componente por arquivo
        TelaAgenda  ComoFunciona  SeletorData  ItemHorario  ModalReserva
        TelaReservas  TabelaReservas  CardReserva  ModalCancelamento
        EntradaSindico  PainelSindico  FormularioBloqueio
        CamposApartamento  CampoPin  Modal  Aviso  Badge  Icone  Cabecalho
```

## Pré-requisitos

- Python 3.10 ou mais novo.
- Node.js 20.19 ou mais novo (exigência do Vite 7).

## Primeira instalação (só uma vez)

Todos os comandos partem da pasta `quadra-condominio`.

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\frontend
npm.cmd install
```

## Rodar em desenvolvimento (Windows)

São dois terminais: um para a API (Flask) e outro para o site (Vite).

Terminal 1, backend. Escolha a senha do síndico na segunda linha:

```powershell
cd backend
$env:SINDICO_SENHA = "troque-esta-senha"
.\.venv\Scripts\python.exe app.py
```

Terminal 2, frontend:

```powershell
cd frontend
npm.cmd run dev
```

Abra http://127.0.0.1:5173. A área do síndico fica em http://127.0.0.1:5173/#/sindico.

**Sem `SINDICO_SENHA`**, o sistema funciona normalmente, mas a área do síndico fica desativada.

## Como usar

**Morador:**
1. Na Agenda, escolha o dia (até 7 dias à frente) e clique em um horário livre.
2. Preencha nome, bloco, apartamento e crie um PIN de 4 dígitos. Guarde o PIN: ele é pedido para cancelar.
3. Para cancelar, vá em Reservas, clique em "Cancelar" e informe bloco, apartamento e PIN.

**Síndico:**
1. Clique em "Área do síndico" no rodapé e entre com a senha.
2. Em "Bloquear horários", escolha a data, o período e o motivo. Se já houver reserva no período, o sistema avisa qual é; cancele-a antes de bloquear.
3. Em "Reservas futuras", cancele qualquer reserva (por exemplo, quando o morador esqueceu o PIN).

A senha fica só na memória do navegador: ao recarregar a página ou clicar em "Sair", é preciso entrar de novo.

## Testes

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest -v
cd ..\frontend
npm.cmd test
```

## Uso real no condomínio

Gere o site e deixe o Flask entregar tudo num terminal só:

```powershell
cd frontend
npm.cmd run build
cd ..\backend
$env:HOST = "0.0.0.0"
$env:SINDICO_SENHA = "troque-esta-senha"
.\.venv\Scripts\python.exe app.py
```

Nos celulares da mesma rede Wi-Fi, abra `http://IP-DO-COMPUTADOR:3000`. O IP aparece no `ipconfig`. Libere a porta 3000 no firewall do Windows quando ele perguntar.

Depois de qualquer mudança no `frontend/`, rode `npm.cmd run build` de novo.

## Problemas comuns

- **"Área do síndico desativada":** o backend foi iniciado sem `$env:SINDICO_SENHA`. Pare com Ctrl+C, defina a senha e inicie de novo, no mesmo terminal.
- **"Não foi possível falar com o servidor" na tela:** o backend não está rodando. Confira o terminal 1.
- **`npm` não é reconhecido ou é bloqueado no PowerShell:** use `npm.cmd`, como nos comandos acima.
- **Senha errada 5 vezes:** espere 15 minutos ou reinicie o backend.

## API

| Método | Rota | O que faz |
|---|---|---|
| GET | `/api/reservas?data=AAAA-MM-DD` | Reservas de um dia |
| GET | `/api/reservas` | Reservas futuras, por data e hora |
| POST | `/api/reservas` | Cria a reserva com `{data, hora, nome, bloco, apartamento, pin}`. Responde 409 se o horário estiver ocupado ou bloqueado, ou se o apartamento já tiver reserva no dia |
| DELETE | `/api/reservas/<id>` | O morador cancela enviando `{bloco, apartamento, pin}`: 403 se os dados não conferirem ou se faltarem menos de 30 minutos. O síndico cancela enviando só o cabeçalho de senha |
| GET | `/api/bloqueios?data=AAAA-MM-DD` | Bloqueios de um dia (sem data: os futuros) |
| POST | `/api/bloqueios` | 🔒 Bloqueia `{data, inicio, fim, motivo}`. Responde 409 se já houver reserva ou outro bloqueio no período |
| DELETE | `/api/bloqueios/<id>` | 🔒 Remove o bloqueio |
| POST | `/api/sindico/entrar` | 🔒 Confere a senha |

🔒 = exige o cabeçalho `X-Senha-Sindico`. Cinco senhas erradas bloqueiam novas tentativas por 15 minutos.

Os erros voltam como JSON: `{"erro": "mensagem"}`.

## Regras (ajustáveis no topo de `backend/app.py` e de `frontend/src/horarios.js`)

- **RN01:** a quadra funciona das 07:00 às 22:00, em blocos de 1 hora (`ABERTURA`, `FECHAMENTO`).
- **RN02:** um horário só pode ter uma reserva (índice único em `(data, hora)`).
- **RN03:** não é possível reservar um horário que já começou.
- **RN04:** as reservas podem ser feitas com até 7 dias de antecedência (`DIAS_ANTECEDENCIA`).
- **RN05:** cada apartamento pode ter 1 reserva por dia (índice único em `(data, bloco, apartamento)`).
- **RN06:** para cancelar, o bloco, o apartamento e o PIN devem ser iguais aos da reserva, até 30 minutos antes do início (`MINUTOS_PARA_CANCELAR`).
- **RN07:** a tela de Reservas só mostra reservas que ainda não terminaram.
- **Bloqueios:** um horário bloqueado pelo síndico não pode ser reservado. O bloqueio vai do `inicio` até o `fim`, e o horário do `fim` fica livre (bloquear de 08:00 até 10:00 ocupa 08:00 e 09:00).
- **Blocos:** A, B, C e D (`BLOCOS`).

As regras são conferidas no backend. A tela também confere os campos obrigatórios e a RN05 (RNF06).

**Reservas antigas, criadas antes do PIN:** só o síndico consegue cancelá-las.
