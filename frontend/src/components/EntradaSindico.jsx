import { useState } from 'react';
import Aviso from './Aviso.jsx';
import Icone from './Icone.jsx';
import { entrarSindico } from '../api.js';

// Pede a senha do síndico e confere no servidor antes de abrir o painel.
export default function EntradaSindico({ onEntrar }) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [entrando, setEntrando] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    if (!senha || entrando) return;
    setEntrando(true);
    setErro('');
    try {
      await entrarSindico(senha);
      onEntrar(senha);
    } catch (falha) {
      setErro(falha.message);
      setEntrando(false);
    }
  }

  return (
    <div className="cartao entrada">
      <span className="vazio__icone">
        <Icone nome="cadeado" tamanho={28} />
      </span>
      <h1 className="titulo-tela">Área do síndico</h1>
      <p className="texto-apoio">Bloqueie horários para manutenção ou eventos e cancele reservas.</p>

      <form className="formulario entrada__formulario" onSubmit={enviar}>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}
        <div className="campo">
          <label htmlFor="sindico-senha">Senha do síndico</label>
          <input
            id="sindico-senha"
            type="password"
            value={senha}
            onChange={(evento) => setSenha(evento.target.value)}
            autoComplete="current-password"
          />
        </div>
        <button type="submit" className="botao botao--primario" disabled={!senha || entrando}>
          {entrando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
