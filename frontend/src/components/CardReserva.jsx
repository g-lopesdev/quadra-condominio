import { descreverApartamento, faixaHorario, formatarData } from '../horarios.js';

// Uma reserva: linha de tabela no desktop, card no celular.
// Sem `podeCancelar`, mostra "Prazo encerrado" no lugar do botão.
export default function CardReserva({ reserva, podeCancelar, onCancelar }) {
  return (
    <div className="reserva" role="row">
      <span className="reserva__data" role="cell">
        {formatarData(reserva.data)}
      </span>
      <span className="reserva__hora" role="cell">
        <span className="pilula-hora">{faixaHorario(reserva.hora)}</span>
      </span>
      <span className="reserva__nome" role="cell">
        {reserva.nome}
      </span>
      <span className="reserva__apto" role="cell">
        {descreverApartamento(reserva)}
      </span>
      <span className="reserva__acoes" role="cell">
        {podeCancelar ? (
          <button
            type="button"
            className="botao botao--perigo-contorno"
            onClick={() => onCancelar(reserva)}
            aria-label={`Cancelar reserva de ${reserva.nome}, ${formatarData(reserva.data)}, ${faixaHorario(reserva.hora)}`}
          >
            Cancelar
          </button>
        ) : (
          <span className="reserva__prazo">Prazo encerrado</span>
        )}
      </span>
    </div>
  );
}
