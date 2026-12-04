// Funções puras de datas, horários e regras (sem React), testadas em horarios.test.js.

export const ABERTURA = 7;
export const FECHAMENTO = 22;
export const DIAS_ANTECEDENCIA = 7;
export const MINUTOS_PARA_CANCELAR = 30;
export const BLOCOS = ['A', 'B', 'C', 'D'];

const dois = (numero) => String(numero).padStart(2, '0');

export const HORARIOS = Array.from(
  { length: FECHAMENTO - ABERTURA },
  (_, i) => `${dois(ABERTURA + i)}:00`,
);
/** Opções de "até" no bloqueio do síndico: 08:00 … 22:00. */
export const FINS_DE_BLOQUEIO = [...HORARIOS.slice(1), `${dois(FECHAMENTO)}:00`];

const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Date -> 'AAAA-MM-DD' no horário local. */
export function paraISO(data) {
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}

/** 'AAAA-MM-DD' (e hora opcional 'HH:MM') -> Date local. */
export function deISO(texto, hora = '00:00') {
  const [ano, mes, dia] = texto.split('-').map(Number);
  const [horas, minutos] = hora.split(':').map(Number);
  return new Date(ano, mes - 1, dia, horas, minutos);
}

export function somarDias(texto, dias) {
  const data = deISO(texto);
  data.setDate(data.getDate() + dias);
  return paraISO(data);
}

/** '2026-12-04' -> 'Sexta, 04/12/2026' */
export function formatarData(texto) {
  const data = deISO(texto);
  return `${DIAS_SEMANA[data.getDay()]}, ${dois(data.getDate())}/${dois(data.getMonth() + 1)}/${data.getFullYear()}`;
}

/** '16:00' -> '16:00 – 17:00'; com fim: '08:00', '12:00' -> '08:00 – 12:00' */
export function faixaHorario(hora, fim = `${dois(Number(hora.slice(0, 2)) + 1)}:00`) {
  return `${hora} – ${fim}`;
}

export function descreverApartamento({ bloco, apartamento }) {
  return `Bloco ${bloco} – Apto ${apartamento}`;
}

/**
 * Linhas da agenda. Cada horário fica:
 * livre, reservado, andamento (reservado e já começou), bloqueado (síndico) ou encerrado (já terminou,
 * ou começou sem reserva).
 */
export function montarAgenda(data, reservas, bloqueios, agora = new Date()) {
  return HORARIOS.map((hora) => {
    const reserva = reservas.find((r) => r.data === data && r.hora === hora) ?? null;
    const bloqueio = bloqueios.find((b) => b.data === data && b.inicio <= hora && hora < b.fim) ?? null;
    const inicio = deISO(data, hora);
    const comecou = inicio <= agora;
    const terminou = inicio.getTime() + 60 * 60_000 <= agora.getTime();
    let status = 'livre';
    if (terminou) status = 'encerrado';
    else if (reserva) status = comecou ? 'andamento' : 'reservado';
    else if (bloqueio) status = 'bloqueado';
    else if (comecou) status = 'encerrado';
    return { hora, status, reserva, bloqueio };
  });
}

/** '0101' e ' 101 ' viram '101' (o servidor faz o mesmo). */
export function normalizarApartamento(apartamento) {
  return String(apartamento).trim().replace(/^0+(?=\d)/, '');
}

/** RN05 na tela: o apartamento já reservou algum horário neste dia? */
export function apartamentoJaReservou(reservas, data, bloco, apartamento) {
  const numero = normalizarApartamento(apartamento);
  return reservas.some(
    (r) => r.data === data && r.bloco === bloco && normalizarApartamento(r.apartamento) === numero,
  );
}

/** O morador só cancela até 30 minutos antes do início. */
export function podeCancelar(reserva, agora = new Date()) {
  return deISO(reserva.data, reserva.hora) - agora >= MINUTOS_PARA_CANCELAR * 60_000;
}

function normalizar(texto) {
  return String(texto)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** RF06: busca por nome ou apartamento (ignora maiúsculas e acentos). */
export function filtrarReservas(reservas, busca) {
  const termo = normalizar(busca);
  if (!termo) return reservas;
  return reservas.filter((r) =>
    [r.nome, r.apartamento, descreverApartamento(r), `${r.bloco}${r.apartamento}`]
      .map(normalizar)
      .some((campo) => campo.includes(termo)),
  );
}

/** Link que abre o WhatsApp com a reserva pronta para enviar no grupo. */
export function linkWhatsApp(reserva) {
  const texto = [
    '⚽ Reservei a quadra do condomínio!',
    `📅 ${formatarData(reserva.data)} · ${faixaHorario(reserva.hora)}`,
    `🏠 ${descreverApartamento(reserva)}`,
    'Bora jogar?',
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

/**
 * RF04: confere os campos presentes em `campos` (nome, bloco, apartamento, pin).
 * Devolve { campo: mensagem } só com os que têm erro.
 */
export function validarCampos(campos) {
  const erros = {};
  if ('nome' in campos) {
    const nome = campos.nome.trim();
    if (!nome) erros.nome = 'Informe seu nome.';
    else if (nome.length < 2) erros.nome = 'O nome precisa ter pelo menos 2 letras.';
  }
  if ('bloco' in campos && !campos.bloco) erros.bloco = 'Escolha o bloco.';
  if ('apartamento' in campos) {
    const apartamento = campos.apartamento.trim();
    if (!apartamento) erros.apartamento = 'Informe o número do apartamento.';
    else if (!/^[0-9]{1,5}$/.test(apartamento)) erros.apartamento = 'Use somente números.';
  }
  if ('pin' in campos && !/^[0-9]{4}$/.test(campos.pin)) erros.pin = 'O PIN tem 4 números.';
  return erros;
}
