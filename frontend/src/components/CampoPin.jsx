// Campo do PIN de 4 números (criado ao reservar, pedido para cancelar).
export default function CampoPin({ id, rotulo, valor, erro, ajuda, autofoco, onChange }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        name="pin"
        className="campo__pin"
        type="password"
        value={valor}
        onChange={onChange}
        placeholder="4 números"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        aria-invalid={Boolean(erro)}
        data-autofoco={autofoco ? '' : undefined}
      />
      {erro ? <p className="campo__erro">{erro}</p> : ajuda && <p className="campo__ajuda">{ajuda}</p>}
    </div>
  );
}
