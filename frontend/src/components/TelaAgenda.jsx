import { useCallback, useEffect, useState } from 'react';
import Aviso from './Aviso.jsx';
import ComoFunciona from './ComoFunciona.jsx';
import Icone from './Icone.jsx';
import ItemHorario from './ItemHorario.jsx';
import ModalReserva from './ModalReserva.jsx';
import SeletorData from './SeletorData.jsx';
import useConsulta from '../useConsulta.js';
import { criarReserva, listarBloqueiosDoDia, listarReservasDoDia } from '../api.js';
import { carregarMorador, esquecerMorador, guardarMorador } from '../morador.js';
import {
  DIAS_ANTECEDENCIA,
  apartamentoJaReservou,
  faixaHorario,
  formatarData,
  linkWhatsApp,
  montarAgenda,
  paraISO,
  somarDias,
} from '../horarios.js';

const INTERVALO_ATUALIZACAO = 30_000; // busca de novo a cada 30 s (só com a aba visível)

// Tela 1: horários do dia escolhido e reserva de um horário livre.
export default function TelaAgenda() {
  const [agora, setAgora] = useState(() => new Date());
  const hoje = paraISO(agora);
  const [data, setData] = useState(hoje);
  const [horaEscolhida, setHoraEscolhida] = useState(null);
  const [erroModal, setErroModal] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [confirmada, setConfirmada] = useState(null);
  const [morador, setMorador] = useState(carregarMorador);

  const buscar = useCallback(
    async (signal) => {
      const [reservas, bloqueios] = await Promise.all([
        listarReservasDoDia(data, signal),
        listarBloqueiosDoDia(data, signal),
      ]);
      return { reservas, bloqueios };
    },
    [data],
  );
  const { dados, carregando, erro, atualizar } = useConsulta(buscar, { reservas: [], bloqueios: [] });
  const { reservas, bloqueios } = dados;

  // A cada 30 s atualiza o relógio (horários passam a "encerrado") e as reservas.
  useEffect(() => {
    function atualizarSozinho() {
      if (document.hidden) return;
      setAgora(new Date());
      atualizar({ silencioso: true });
    }
    const relogio = setInterval(atualizarSozinho, INTERVALO_ATUALIZACAO);
    document.addEventListener('visibilitychange', atualizarSozinho);
    return () => {
      clearInterval(relogio);
      document.removeEventListener('visibilitychange', atualizarSozinho);
    };
  }, [atualizar]);

  // Página aberta de um dia para o outro: depois da meia-noite, a agenda pula para o novo dia.
  useEffect(() => {
    if (data < hoje) setData(hoje);
  }, [data, hoje]);

  function mudarData(novaData) {
    setConfirmada(null);
    setData(novaData);
  }

  function abrirReserva(hora) {
    setErroModal('');
    setConfirmada(null);
    setHoraEscolhida(hora);
  }

  async function confirmarReserva(campos, lembrar) {
    if (apartamentoJaReservou(reservas, data, campos.bloco, campos.apartamento)) {
      setErroModal('Este apartamento já tem reserva neste dia.'); // RN05 (o servidor confere de novo)
      return;
    }
    setSalvando(true);
    setErroModal('');
    try {
      const nova = await criarReserva({ data, hora: horaEscolhida, ...campos });
      const { nome, bloco, apartamento } = campos;
      if (lembrar) guardarMorador({ nome, bloco, apartamento });
      else esquecerMorador();
      setMorador(lembrar ? { nome, bloco, apartamento } : null);
      setHoraEscolhida(null);
      setConfirmada(nova);
    } catch (falha) {
      setErroModal(falha.message);
    } finally {
      setSalvando(false);
      atualizar({ silencioso: true });
    }
  }

  const agenda = montarAgenda(data, reservas, bloqueios, agora);
  const livres = agenda.filter((linha) => linha.status === 'livre').length;
  // A atualização automática mostra se alguém pegou o horário com o formulário aberto.
  const statusEscolhido = agenda.find((linha) => linha.hora === horaEscolhida)?.status;
  const horarioTomado = horaEscolhida && !salvando && statusEscolhido !== 'livre';

  return (
    <div className="agenda">
      <ComoFunciona />

      <section className="agenda__principal" aria-label="Horários do dia">
        <SeletorData
          data={data}
          hoje={hoje}
          minimo={hoje}
          maximo={somarDias(hoje, DIAS_ANTECEDENCIA)}
          onMudar={mudarData}
        />

        {confirmada && (
          <Aviso tipo="sucesso">
            <strong>Reserva confirmada!</strong> {formatarData(confirmada.data)} ·{' '}
            {faixaHorario(confirmada.hora)}. Guarde seu PIN: ele é pedido para cancelar.
            <a className="botao botao--whatsapp" href={linkWhatsApp(confirmada)} target="_blank" rel="noreferrer">
              <Icone nome="whatsapp" />
              Compartilhar no WhatsApp
            </a>
          </Aviso>
        )}

        {erro ? (
          <>
            <Aviso tipo="erro">{erro}</Aviso>
            <button type="button" className="botao botao--secundario" onClick={() => atualizar()}>
              Tentar de novo
            </button>
          </>
        ) : (
          <>
            <div className="agenda__resumo">
              <span>{carregando ? 'Carregando…' : `${livres} ${livres === 1 ? 'horário livre' : 'horários livres'}`}</span>
              <span className="agenda__resumo-extra">Horários de 1 hora · 07:00 – 22:00</span>
            </div>
            <ul className={`horarios ${carregando ? 'horarios--carregando' : ''}`}>
              {agenda.map((linha) => (
                <ItemHorario key={linha.hora} {...linha} onReservar={abrirReserva} />
              ))}
            </ul>
          </>
        )}
      </section>

      {horaEscolhida && (
        <ModalReserva
          data={data}
          hora={horaEscolhida}
          erro={erroModal || (horarioTomado ? 'Este horário acabou de ser ocupado. Escolha outro.' : '')}
          salvando={salvando}
          moradorSalvo={morador}
          onConfirmar={confirmarReserva}
          onFechar={() => !salvando && setHoraEscolhida(null)}
        />
      )}
    </div>
  );
}
