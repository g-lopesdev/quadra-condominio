import Icone from './Icone.jsx';

// Mensagem de sucesso (verde) ou de erro (vermelha).
export default function Aviso({ tipo = 'sucesso', children }) {
  return (
    <div className={`aviso aviso--${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <Icone nome={tipo} />
      <div className="aviso__conteudo">{children}</div>
    </div>
  );
}
