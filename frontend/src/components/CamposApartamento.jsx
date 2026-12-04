import { BLOCOS } from '../horarios.js';

// Bloco e apartamento lado a lado (usado para reservar e para cancelar).
export default function CamposApartamento({ prefixo, campos, erros, onChange }) {
  return (
    <div className="campos-lado">
      <div className="campo">
        <label htmlFor={`${prefixo}-bloco`}>Bloco</label>
        <select
          id={`${prefixo}-bloco`}
          name="bloco"
          value={campos.bloco}
          onChange={onChange}
          aria-invalid={Boolean(erros.bloco)}
        >
          <option value="">Selecione</option>
          {BLOCOS.map((bloco) => (
            <option key={bloco} value={bloco}>
              Bloco {bloco}
            </option>
          ))}
        </select>
        {erros.bloco && <p className="campo__erro">{erros.bloco}</p>}
      </div>

      <div className="campo">
        <label htmlFor={`${prefixo}-apartamento`}>Apartamento</label>
        <input
          id={`${prefixo}-apartamento`}
          name="apartamento"
          value={campos.apartamento}
          onChange={onChange}
          placeholder="Ex.: 302"
          inputMode="numeric"
          maxLength={5}
          aria-invalid={Boolean(erros.apartamento)}
        />
        {erros.apartamento && <p className="campo__erro">{erros.apartamento}</p>}
      </div>
    </div>
  );
}
