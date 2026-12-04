import { useState } from 'react';
import Aviso from './Aviso.jsx';
import CampoPin from './CampoPin.jsx';
import CamposApartamento from './CamposApartamento.jsx';
import Modal from './Modal.jsx';
import { faixaHorario, formatarData, normalizarApartamento, validarCampos } from '../horarios.js';

// Formulário de reserva. `moradorSalvo` ("lembrar meus dados") já preenche nome, bloco e apto.
export default function ModalReserva({ data, hora, erro, salvando, moradorSalvo, onConfirmar, onFechar }) {
  const [campos, setCampos] = useState({
    nome: moradorSalvo?.nome ?? '',
    bloco: moradorSalvo?.bloco ?? '',
    apartamento: moradorSalvo?.apartamento ?? '',
    pin: '',
  });
  const [lembrar, setLembrar] = useState(true);
  const [erros, setErros] = useState({});

  function alterar(evento) {
    const { name, value } = evento.target;
    setCampos((anteriores) => ({ ...anteriores, [name]: value }));
    setErros((anteriores) => ({ ...anteriores, [name]: undefined }));
  }

  function enviar(evento) {
    evento.preventDefault();
    if (salvando) return;
    const encontrados = validarCampos(campos);
    setErros(encontrados);
    if (Object.keys(encontrados).length === 0) {
      onConfirmar(
        { ...campos, nome: campos.nome.trim(), apartamento: normalizarApartamento(campos.apartamento) },
        lembrar,
      );
    }
  }

  return (
    <Modal titulo="Reservar horário" onFechar={onFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        <div className="resumo resumo--verde">
          <div>
            <span className="resumo__rotulo">Data</span>
            <strong>{formatarData(data)}</strong>
          </div>
          <div>
            <span className="resumo__rotulo">Horário</span>
            <strong>{faixaHorario(hora)}</strong>
          </div>
        </div>

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <div className="campo">
          <label htmlFor="reserva-nome">Nome</label>
          <input
            id="reserva-nome"
            name="nome"
            value={campos.nome}
            onChange={alterar}
            placeholder="Seu nome completo"
            autoComplete="name"
            maxLength={80}
            aria-invalid={Boolean(erros.nome)}
          />
          {erros.nome && <p className="campo__erro">{erros.nome}</p>}
        </div>

        <CamposApartamento prefixo="reserva" campos={campos} erros={erros} onChange={alterar} />

        <CampoPin
          id="reserva-pin"
          rotulo="Crie um PIN para cancelar"
          valor={campos.pin}
          erro={erros.pin}
          ajuda="Só quem souber o PIN consegue cancelar esta reserva. Não esqueça!"
          autofoco={Boolean(moradorSalvo)}
          onChange={alterar}
        />

        <label className="caixa-marcar">
          <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />
          Lembrar nome, bloco e apartamento neste aparelho
        </label>

        <div className="modal__acoes">
          <button type="button" className="botao botao--secundario" onClick={onFechar}>
            Cancelar
          </button>
          <button type="submit" className="botao botao--primario" disabled={salvando}>
            {salvando ? 'Salvando…' : 'Confirmar reserva'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
