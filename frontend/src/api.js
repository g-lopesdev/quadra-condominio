// Todas as chamadas à API Flask. Os caminhos são relativos (/api): em desenvolvimento
// o Vite repassa para http://127.0.0.1:3000 (vite.config.js).

export async function requisitar(caminho, { metodo = 'GET', dados, senha, signal } = {}) {
  const headers = {};
  if (dados) headers['Content-Type'] = 'application/json';
  if (senha) headers['X-Senha-Sindico'] = senha;

  let resposta;
  try {
    resposta = await fetch(caminho, {
      method: metodo,
      headers,
      body: dados ? JSON.stringify(dados) : undefined,
      signal,
    });
  } catch (erro) {
    if (erro.name === 'AbortError') throw erro;
    throw new Error('Não foi possível falar com o servidor. Verifique se o backend está ligado.');
  }

  const corpo = await resposta.json().catch(() => null);
  if (!resposta.ok) throw new Error(corpo?.erro ?? 'Algo deu errado. Tente novamente.');
  return corpo;
}

// ---- Reservas (moradores) ----

export const listarReservasDoDia = (data, signal) =>
  requisitar(`/api/reservas?data=${encodeURIComponent(data)}`, { signal });

export const listarReservasFuturas = (signal) => requisitar('/api/reservas', { signal });

export const criarReserva = (dados) => requisitar('/api/reservas', { metodo: 'POST', dados });

/** RN06: o servidor confere bloco, apartamento e PIN. */
export const cancelarReserva = (id, conferencia) =>
  requisitar(`/api/reservas/${id}`, { metodo: 'DELETE', dados: conferencia });

// ---- Bloqueios e síndico ----

export const listarBloqueiosDoDia = (data, signal) =>
  requisitar(`/api/bloqueios?data=${encodeURIComponent(data)}`, { signal });

export const listarBloqueios = (signal) => requisitar('/api/bloqueios', { signal });

export const entrarSindico = (senha) =>
  requisitar('/api/sindico/entrar', { metodo: 'POST', senha });

export const criarBloqueio = (senha, dados) =>
  requisitar('/api/bloqueios', { metodo: 'POST', dados, senha });

export const removerBloqueio = (senha, id) =>
  requisitar(`/api/bloqueios/${id}`, { metodo: 'DELETE', senha });

/** O síndico cancela qualquer reserva, sem PIN e sem prazo. */
export const cancelarComoSindico = (senha, id) =>
  requisitar(`/api/reservas/${id}`, { metodo: 'DELETE', senha });
