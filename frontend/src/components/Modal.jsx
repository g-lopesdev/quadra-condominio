import { useEffect, useRef } from 'react';
import Icone from './Icone.jsx';

// Janela sobreposta com <dialog>: modal centrado no desktop, bottom sheet no celular.
// Fecha no X, no Esc ou clicando fora.
export default function Modal({ titulo, onFechar, children }) {
  const dialogo = useRef(null);

  useEffect(() => {
    const elemento = dialogo.current;
    elemento.showModal();
    const primeiro =
      elemento.querySelector('[data-autofoco]') ?? elemento.querySelector('input, select, textarea');
    primeiro?.focus();
    document.body.classList.add('sem-rolagem');
    return () => {
      document.body.classList.remove('sem-rolagem');
      if (elemento.open) elemento.close();
    };
  }, []);

  function aoCancelar(evento) {
    evento.preventDefault(); // quem fecha é o React, via onFechar
    onFechar();
  }

  // Fecha só se o clique começou e terminou no fundo escuro (não ao arrastar uma seleção de texto).
  const comecouFora = useRef(false);

  function aoPressionar(evento) {
    comecouFora.current = evento.target === dialogo.current;
  }

  function aoClicar(evento) {
    if (comecouFora.current && evento.target === dialogo.current) onFechar();
  }

  return (
    <dialog
      ref={dialogo}
      className="modal"
      onCancel={aoCancelar}
      onMouseDown={aoPressionar}
      onClick={aoClicar}
      aria-labelledby="modal-titulo"
    >
      <div className="modal__caixa">
        <div className="modal__topo">
          <h2 id="modal-titulo" className="modal__titulo">
            {titulo}
          </h2>
          <button type="button" className="botao-fechar" onClick={onFechar} aria-label="Fechar">
            <Icone nome="fechar" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
