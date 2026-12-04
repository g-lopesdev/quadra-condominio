import { useState } from 'react';
import Aviso from './Aviso.jsx';
import Icone from './Icone.jsx';
import ModalCancelamento from './ModalCancelamento.jsx';
import TabelaReservas from './TabelaReservas.jsx';
import useConsulta from '../useConsulta.js';
import { cancelarReserva, listarReservasFuturas } from '../api.js';
import { DIAS_ANTECEDENCIA, filtrarReservas } from '../horarios.js';
import { carregarMorador } from '../morador.js';

// Tela 2: todas as reservas futuras, com busca e cancelamento.
export default function TelaReservas() {
  const { dados: reservas, carregando, erro, atualizar } = useConsulta(listarReservasFuturas, []);
  const [busca, setBusca] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [cancelando, setCancelando] = useState(null);
  const [erroModal, setErroModal] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [morador] = useState(carregarMorador);

  function abrirCancelamento(reserva) {
    setErroModal('');
    setMensagem('');
    setCancelando(reserva);
  }

  async function confirmarCancelamento(conferencia) {
    setSalvando(true);
    setErroModal('');
    try {
      await cancelarReserva(cancelando.id, conferencia);
      setCancelando(null);
      setMensagem('Reserva cancelada. O horário ficou livre na Agenda.');
      atualizar({ silencioso: true });
    } catch (falha) {
      setErroModal(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  const total = reservas.length;
  const subtitulo =
    total > 0
      ? `${total} ${total === 1 ? 'reserva' : 'reservas'} nos próximos ${DIAS_ANTECEDENCIA} dias, por data e hora`
      : `Próximos ${DIAS_ANTECEDENCIA} dias`;

  return (
    <div className="pagina">
      <div className="pagina__topo">
        <div>
          <h1 className="titulo-tela">Próximas reservas</h1>
          <p className="texto-apoio">{carregando ? 'Carregando…' : subtitulo}</p>
        </div>
        {total > 0 && (
          <label className="busca">
            <Icone nome="busca" />
            <span className="sr-only">Buscar por nome ou apartamento</span>
            <input
              type="search"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
              placeholder="Buscar por nome ou apartamento"
            />
          </label>
        )}
      </div>

      {mensagem && <Aviso tipo="sucesso">{mensagem}</Aviso>}
      {erro && (
        <>
          <Aviso tipo="erro">{erro}</Aviso>
          <button type="button" className="botao botao--secundario" onClick={() => atualizar()}>
            Tentar de novo
          </button>
        </>
      )}

      {!carregando && !erro && total === 0 && (
        <div className="cartao vazio">
          <span className="vazio__icone">
            <Icone nome="calendario" tamanho={28} />
          </span>
          <h2 className="vazio__titulo">Nenhuma reserva agendada</h2>
          <p className="texto-apoio">
            Os horários reservados para os próximos {DIAS_ANTECEDENCIA} dias aparecem aqui.
          </p>
          <a className="botao botao--primario" href="#/">
            Ir para a Agenda
          </a>
        </div>
      )}

      {total > 0 && (
        <TabelaReservas
          reservas={filtrarReservas(reservas, busca)}
          textoVazio={`Nenhuma reserva encontrada para “${busca.trim()}”.`}
          onCancelar={abrirCancelamento}
        />
      )}

      {cancelando && (
        <ModalCancelamento
          reserva={cancelando}
          erro={erroModal}
          salvando={salvando}
          moradorSalvo={morador}
          onConfirmar={confirmarCancelamento}
          onFechar={() => !salvando && setCancelando(null)}
        />
      )}
    </div>
  );
}
