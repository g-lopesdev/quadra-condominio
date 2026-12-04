import { useState } from 'react';
import Aviso from './Aviso.jsx';
import FormularioBloqueio from './FormularioBloqueio.jsx';
import TabelaReservas from './TabelaReservas.jsx';
import useConsulta from '../useConsulta.js';
import {
  cancelarComoSindico,
  criarBloqueio,
  listarBloqueios,
  listarReservasFuturas,
  removerBloqueio,
} from '../api.js';
import { descreverApartamento, faixaHorario, formatarData } from '../horarios.js';

async function buscarPainel(signal) {
  const [bloqueios, reservas] = await Promise.all([listarBloqueios(signal), listarReservasFuturas(signal)]);
  return { bloqueios, reservas };
}

// Painel do síndico: bloqueia horários (manutenção, eventos) e cancela qualquer reserva.
export default function PainelSindico({ senha, onSair }) {
  const { dados, carregando, erro, atualizar } = useConsulta(buscarPainel, { bloqueios: [], reservas: [] });
  const [mensagem, setMensagem] = useState('');
  const [erroAcao, setErroAcao] = useState('');

  async function executar(acao, sucesso) {
    setMensagem('');
    setErroAcao('');
    try {
      await acao();
      setMensagem(sucesso);
      atualizar({ silencioso: true });
    } catch (falha) {
      setErroAcao(falha.message);
    }
  }

  async function bloquear(bloqueio) {
    await criarBloqueio(senha, bloqueio); // se falhar, o formulário mostra o erro
    setErroAcao('');
    setMensagem(`Bloqueado: ${formatarData(bloqueio.data)} · ${faixaHorario(bloqueio.inicio, bloqueio.fim)}.`);
    atualizar({ silencioso: true });
  }

  function remover(bloqueio) {
    const periodo = `${formatarData(bloqueio.data)} · ${faixaHorario(bloqueio.inicio, bloqueio.fim)}`;
    if (window.confirm(`Remover o bloqueio de ${periodo}?`)) {
      executar(() => removerBloqueio(senha, bloqueio.id), 'Bloqueio removido. Os horários voltaram a ficar livres.');
    }
  }

  function cancelar(reserva) {
    const descricao = `${reserva.nome} (${descreverApartamento(reserva)}) em ${formatarData(reserva.data)}, ${faixaHorario(reserva.hora)}`;
    if (window.confirm(`Cancelar a reserva de ${descricao}?`)) {
      executar(() => cancelarComoSindico(senha, reserva.id), 'Reserva cancelada.');
    }
  }

  return (
    <div className="pagina">
      <div className="pagina__topo">
        <div>
          <h1 className="titulo-tela">Área do síndico</h1>
          <p className="texto-apoio">Bloqueie horários e cancele reservas quando precisar.</p>
        </div>
        <button type="button" className="botao botao--secundario" onClick={onSair}>
          Sair
        </button>
      </div>

      {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      {(erroAcao || erro) && <Aviso tipo="erro">{erroAcao || erro}</Aviso>}

      <div className="sindico">
        <FormularioBloqueio onBloquear={bloquear} />

        <section className="cartao">
          <h2 className="cartao__titulo">Bloqueios programados</h2>
          {!carregando && dados.bloqueios.length === 0 && (
            <p className="texto-apoio">Nenhum horário bloqueado.</p>
          )}
          <ul className="bloqueios">
            {dados.bloqueios.map((bloqueio) => (
              <li key={bloqueio.id} className="bloqueio">
                <div>
                  <strong>
                    {formatarData(bloqueio.data)} · {faixaHorario(bloqueio.inicio, bloqueio.fim)}
                  </strong>
                  <span className="texto-apoio">{bloqueio.motivo}</span>
                </div>
                <button type="button" className="botao botao--perigo-contorno" onClick={() => remover(bloqueio)}>
                  Remover
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <h2 className="subtitulo-tela">Reservas futuras</h2>
      <TabelaReservas
        reservas={dados.reservas}
        sindico
        textoVazio={carregando ? 'Carregando…' : 'Nenhuma reserva agendada.'}
        onCancelar={cancelar}
      />
    </div>
  );
}
