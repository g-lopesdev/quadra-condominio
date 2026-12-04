// "Lembrar meus dados": nome, bloco e apartamento ficam guardados neste aparelho
// (localStorage) para preencher o formulário na próxima reserva. O PIN nunca é guardado.
import { BLOCOS } from './horarios.js';

const CHAVE = 'quadra-condominio-morador-v1';

/** Lê o texto salvo e devolve { nome, bloco, apartamento } ou null se estiver vazio ou inválido. */
export function lerMorador(texto) {
  if (!texto) return null;
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    return null;
  }
  if (
    !dados ||
    typeof dados.nome !== 'string' ||
    !BLOCOS.includes(dados.bloco) ||
    typeof dados.apartamento !== 'string' ||
    !/^\d{1,5}$/.test(dados.apartamento)
  ) {
    return null;
  }
  return { nome: dados.nome.slice(0, 80), bloco: dados.bloco, apartamento: dados.apartamento };
}

export function carregarMorador() {
  try {
    return lerMorador(localStorage.getItem(CHAVE));
  } catch {
    return null; // navegador bloqueou o armazenamento: segue sem lembrar
  }
}

export function guardarMorador({ nome, bloco, apartamento }) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ nome, bloco, apartamento }));
  } catch {
    // sem espaço ou modo privado: não é um erro para o morador
  }
}

export function esquecerMorador() {
  try {
    localStorage.removeItem(CHAVE);
  } catch {
    // idem
  }
}
