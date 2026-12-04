import CardReserva from './CardReserva.jsx';
import { podeCancelar } from '../horarios.js';

// Tabela de reservas (Tela 2 e painel do síndico). O síndico pode cancelar qualquer uma.
export default function TabelaReservas({ reservas, sindico = false, textoVazio, onCancelar }) {
  const agora = new Date();

  return (
    <div className="tabela" role="table" aria-label="Reservas">
      <div className="tabela__cabecalho" role="row">
        <span role="columnheader">Data</span>
        <span role="columnheader">Horário</span>
        <span role="columnheader">Nome</span>
        <span role="columnheader">Bloco / Apto</span>
        <span role="columnheader">
          <span className="sr-only">Ações</span>
        </span>
      </div>

      {reservas.map((reserva) => (
        <CardReserva
          key={reserva.id}
          reserva={reserva}
          podeCancelar={sindico || podeCancelar(reserva, agora)}
          onCancelar={onCancelar}
        />
      ))}

      {reservas.length === 0 && <p className="tabela__vazia">{textoVazio}</p>}
    </div>
  );
}
