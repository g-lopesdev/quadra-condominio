import { useState } from 'react';
import Aviso from './Aviso.jsx';
import { FINS_DE_BLOQUEIO, HORARIOS, paraISO } from '../horarios.js';

const MOTIVOS = ['Manutenção', 'Limpeza', 'Pintura', 'Troca de lâmpadas', 'Evento do condomínio'];

// Síndico escolhe dia, período e motivo. `onBloquear` envia ao servidor (e lança erro se falhar).
export default function FormularioBloqueio({ onBloquear }) {
  const hoje = paraISO(new Date());
  const [campos, setCampos] = useState({
    data: hoje,
    inicio: HORARIOS[0],
    fim: FINS_DE_BLOQUEIO.at(-1),
    motivo: '',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function alterar(evento) {
    const { name, value } = evento.target;
    setCampos((anteriores) => {
      const novos = { ...anteriores, [name]: value };
      // "De" passou do "Até": o fim vai para 1 hora depois do novo início.
      if (name === 'inicio' && novos.fim <= value) {
        novos.fim = FINS_DE_BLOQUEIO[HORARIOS.indexOf(value)];
      }
      return novos;
    });
  }

  async function enviar(evento) {
    evento.preventDefault();
    if (salvando) return;
    let problema = '';
    if (!campos.data || campos.data < hoje) problema = 'Escolha uma data a partir de hoje.';
    else if (campos.inicio >= campos.fim) problema = 'O início deve ser antes do fim.';
    else if (!campos.motivo.trim()) problema = 'Informe o motivo (ex.: Manutenção).';
    setErro(problema);
    if (problema) return;

    setSalvando(true);
    try {
      await onBloquear({ ...campos, motivo: campos.motivo.trim() });
      setCampos((anteriores) => ({ ...anteriores, motivo: '' }));
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <section className="cartao">
      <h2 className="cartao__titulo">Bloquear horários</h2>
      <form className="formulario" onSubmit={enviar} noValidate>
        {erro && <Aviso tipo="erro">{erro}</Aviso>}

        <div className="campo">
          <label htmlFor="bloqueio-data">Data</label>
          <input id="bloqueio-data" type="date" name="data" min={hoje} value={campos.data} onChange={alterar} />
        </div>

        <div className="campos-lado">
          <div className="campo">
            <label htmlFor="bloqueio-inicio">De</label>
            <select id="bloqueio-inicio" name="inicio" value={campos.inicio} onChange={alterar}>
              {HORARIOS.map((hora) => (
                <option key={hora}>{hora}</option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="bloqueio-fim">Até</label>
            <select id="bloqueio-fim" name="fim" value={campos.fim} onChange={alterar}>
              {FINS_DE_BLOQUEIO.map((hora) => (
                <option key={hora} disabled={hora <= campos.inicio}>
                  {hora}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="campo">
          <label htmlFor="bloqueio-motivo">Motivo</label>
          <input
            id="bloqueio-motivo"
            name="motivo"
            list="motivos-bloqueio"
            value={campos.motivo}
            onChange={alterar}
            maxLength={60}
            placeholder="Ex.: Manutenção da iluminação"
          />
          <datalist id="motivos-bloqueio">
            {MOTIVOS.map((motivo) => (
              <option key={motivo} value={motivo} />
            ))}
          </datalist>
        </div>

        <button type="submit" className="botao botao--primario" disabled={salvando}>
          {salvando ? 'Bloqueando…' : 'Bloquear horários'}
        </button>
      </form>
    </section>
  );
}
