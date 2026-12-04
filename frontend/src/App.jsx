import { useEffect, useState } from 'react';
import Cabecalho from './components/Cabecalho.jsx';
import EntradaSindico from './components/EntradaSindico.jsx';
import PainelSindico from './components/PainelSindico.jsx';
import TelaAgenda from './components/TelaAgenda.jsx';
import TelaReservas from './components/TelaReservas.jsx';

// As telas são trocadas pelo endereço: #/ (Agenda), #/reservas e #/sindico.
const TELAS = { '#/reservas': 'reservas', '#/sindico': 'sindico' };
const TITULOS = { agenda: 'Agenda', reservas: 'Reservas', sindico: 'Área do síndico' };

function telaDoEndereco() {
  return TELAS[window.location.hash] ?? 'agenda';
}

export default function App() {
  const [tela, setTela] = useState(telaDoEndereco);
  // A senha do síndico fica só na memória: some ao sair ou recarregar a página.
  const [senhaSindico, setSenhaSindico] = useState('');

  useEffect(() => {
    function aoMudarEndereco() {
      setTela(telaDoEndereco());
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', aoMudarEndereco);
    return () => window.removeEventListener('hashchange', aoMudarEndereco);
  }, []);

  useEffect(() => {
    document.title = `${TITULOS[tela]} · Quadra do Condomínio`;
  }, [tela]);

  return (
    <>
      <Cabecalho tela={tela} />
      <main className="container conteudo">
        {tela === 'agenda' && <TelaAgenda />}
        {tela === 'reservas' && <TelaReservas />}
        {tela === 'sindico' &&
          (senhaSindico ? (
            <PainelSindico senha={senhaSindico} onSair={() => setSenhaSindico('')} />
          ) : (
            <EntradaSindico onEntrar={setSenhaSindico} />
          ))}
      </main>
      {tela !== 'sindico' && (
        <footer className="container rodape">
          <a href="#/sindico">Área do síndico</a>
        </footer>
      )}
    </>
  );
}
