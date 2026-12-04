import Badge from './Badge.jsx';
import Icone from './Icone.jsx';
import { DIAS_ANTECEDENCIA, MINUTOS_PARA_CANCELAR } from '../horarios.js';

// Lateral da Agenda: regras da quadra e legenda das cores.
export default function ComoFunciona() {
  return (
    <aside className="agenda__lateral">
      <section className="cartao">
        <h2 className="cartao__titulo">Como funciona</h2>
        <ul className="regras">
          <li>
            <Icone nome="relogio" />
            Aberta das 07:00 às 22:00, em horários de 1 hora.
          </li>
          <li>
            <Icone nome="calendario" />
            Reserve com até {DIAS_ANTECEDENCIA} dias de antecedência.
          </li>
          <li>
            <Icone nome="casa" />
            Cada apartamento pode ter 1 reserva por dia.
          </li>
          <li>
            <Icone nome="fechar" />
            Cancele até {MINUTOS_PARA_CANCELAR} minutos antes, com o seu PIN.
          </li>
        </ul>
      </section>
      <section className="cartao">
        <h2 className="cartao__titulo">Legenda</h2>
        <div className="legenda">
          <Badge status="livre" />
          <Badge status="reservado" />
          <Badge status="andamento" />
          <Badge status="bloqueado" />
          <Badge status="encerrado" />
        </div>
      </section>
    </aside>
  );
}
