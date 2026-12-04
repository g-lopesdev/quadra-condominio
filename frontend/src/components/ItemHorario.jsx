import Badge from './Badge.jsx';
import { descreverApartamento, faixaHorario } from '../horarios.js';

const INFO = {
  livre: () => 'Disponível',
  reservado: ({ reserva }) => descreverApartamento(reserva),
  andamento: ({ reserva }) => descreverApartamento(reserva),
  bloqueado: ({ bloqueio }) => bloqueio.motivo,
};

// Uma linha da agenda: livre, reservado, em andamento, bloqueado pelo síndico ou encerrado.
export default function ItemHorario({ hora, status, reserva, bloqueio, onReservar }) {
  const faixa = faixaHorario(hora);

  return (
    <li className={`horario horario--${status}`}>
      <span className="horario__faixa">{faixa}</span>

      {status === 'encerrado' ? (
        <span className="horario__info">Horário encerrado</span>
      ) : (
        <>
          <Badge status={status} />
          <span className="horario__info">{INFO[status]({ reserva, bloqueio })}</span>
        </>
      )}

      {status === 'livre' && (
        <button
          type="button"
          className="botao botao--primario horario__acao"
          onClick={() => onReservar(hora)}
          aria-label={`Reservar ${faixa}`}
        >
          Reservar
        </button>
      )}
    </li>
  );
}
