import { useState } from 'react';
import Aviso from './Aviso.jsx';
import CampoPin from './CampoPin.jsx';
import CamposApartamento from './CamposApartamento.jsx';
import Modal from './Modal.jsx';
import {
  descreverApartamento,
  faixaHorario,
  formatarData,
  normalizarApartamento,
  validarCampos,
} from '../horarios.js';

// RF07 / RN06: para cancelar, o morador digita bloco, apartamento e o PIN da reserva.
// Se a reserva for do apartamento lembrado neste aparelho, bloco e apartamento já vêm preenchidos.
export default function ModalCancelamento({ reserva, erro, salvando, moradorSalvo, onConfirmar, onFechar }) {
  const ehMinha =
    moradorSalvo?.bloco === reserva.bloco &&
    normalizarApartamento(moradorSalvo.apartamento) === normalizarApartamento(reserva.apartamento);
  const [campos, setCampos] = useState({
    bloco: ehMinha ? reserva.bloco : '',
    apartamento: ehMinha ? reserva.apartamento : '',
    pin: '',
  });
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
      onConfirmar({ ...campos, apartamento: normalizarApartamento(campos.apartamento) });
    }
  }

  return (
    <Modal titulo="Cancelar reserva?" onFechar={onFechar}>
      <form className="formulario" onSubmit={enviar} noValidate>
        <div className="resumo">
          <strong>
            {formatarData(reserva.data)} · {faixaHorario(reserva.hora)}
          </strong>
          <span className="texto-apoio">
            {reserva.nome} · {descreverApartamento(reserva)}
          </span>
        </div>

        <p className="modal__texto">
          Para confirmar, digite o bloco, o apartamento e o PIN criado na reserva. Essa ação não
          pode ser desfeita.
        </p>

        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <CamposApartamento prefixo="cancelar" campos={campos} erros={erros} onChange={alterar} />
        <CampoPin
          id="cancelar-pin"
          rotulo="PIN da reserva"
          valor={campos.pin}
          erro={erros.pin}
          autofoco={ehMinha}
          onChange={alterar}
        />

        <div className="modal__acoes">
          <button type="button" className="botao botao--secundario" onClick={onFechar}>
            Manter reserva
          </button>
          <button type="submit" className="botao botao--perigo" disabled={salvando}>
            {salvando ? 'Cancelando…' : 'Cancelar reserva'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
