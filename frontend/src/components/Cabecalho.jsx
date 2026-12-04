import Icone from './Icone.jsx';

// Nome do sistema e links entre as duas telas.
export default function Cabecalho({ tela }) {
  return (
    <header className="cabecalho">
      <div className="container cabecalho__interno">
        <a className="marca" href="#/">
          <span className="marca__logo">
            <Icone nome="quadra" tamanho={18} />
          </span>
          <span className="marca__nome">Quadra do Condomínio</span>
        </a>

        <nav className="menu" aria-label="Telas">
          <a
            className="menu__link"
            href="#/"
            aria-current={tela === 'agenda' ? 'page' : undefined}
          >
            {tela !== 'agenda' && <Icone nome="esquerda" tamanho={16} />}
            Agenda
          </a>
          <a
            className="menu__link"
            href="#/reservas"
            aria-current={tela === 'reservas' ? 'page' : undefined}
          >
            Reservas
          </a>
        </nav>
      </div>
    </header>
  );
}
