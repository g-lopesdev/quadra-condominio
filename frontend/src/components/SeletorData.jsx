import Icone from './Icone.jsx';
import { formatarData, somarDias } from '../horarios.js';

// Setas para o dia anterior e o próximo, data por extenso e calendário (hoje até hoje + 7).
export default function SeletorData({ data, hoje, minimo, maximo, onMudar }) {
  function abrirCalendario(evento) {
    try {
      evento.currentTarget.showPicker?.();
    } catch {
      // Alguns navegadores só abrem o calendário com o clique direto; tudo bem.
    }
  }

  function escolherNoCalendario(evento) {
    const escolhida = evento.target.value;
    if (escolhida && escolhida >= minimo && escolhida <= maximo) onMudar(escolhida);
  }

  return (
    <div className="seletor-data">
      <button
        type="button"
        className="botao-icone"
        onClick={() => onMudar(somarDias(data, -1))}
        disabled={data <= minimo}
        aria-label="Dia anterior"
      >
        <Icone nome="esquerda" />
      </button>

      <div className="seletor-data__centro">
        <h1 className="seletor-data__titulo" aria-live="polite">
          {formatarData(data)}
        </h1>
        {data === hoje && <span className="etiqueta-hoje">Hoje</span>}
        <label className="seletor-data__calendario" title="Escolher no calendário">
          <Icone nome="calendario" />
          <span className="sr-only">Escolher data no calendário</span>
          <input
            type="date"
            value={data}
            min={minimo}
            max={maximo}
            onClick={abrirCalendario}
            onChange={escolherNoCalendario}
            required
          />
        </label>
      </div>

      <button
        type="button"
        className="botao-icone"
        onClick={() => onMudar(somarDias(data, 1))}
        disabled={data >= maximo}
        aria-label="Próximo dia"
      >
        <Icone nome="direita" />
      </button>
    </div>
  );
}
