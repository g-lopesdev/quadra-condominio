const TEXTOS = {
  livre: 'Livre',
  reservado: 'Reservado',
  andamento: 'Em andamento',
  bloqueado: 'Bloqueado',
  encerrado: 'Encerrado',
};

// Etiqueta de status de um horário.
export default function Badge({ status }) {
  return <span className={`badge badge--${status}`}>{TEXTOS[status]}</span>;
}
