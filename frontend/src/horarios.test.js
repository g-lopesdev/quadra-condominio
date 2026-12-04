import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FINS_DE_BLOQUEIO,
  HORARIOS,
  apartamentoJaReservou,
  faixaHorario,
  filtrarReservas,
  formatarData,
  linkWhatsApp,
  montarAgenda,
  podeCancelar,
  somarDias,
  validarCampos,
} from './horarios.js';

const reservas = [
  { id: 1, data: '2026-12-04', hora: '10:00', nome: 'Mariana Souza', bloco: 'B', apartamento: '302' },
  { id: 2, data: '2026-12-04', hora: '13:00', nome: 'Carlos Lima', bloco: 'A', apartamento: '101' },
  { id: 3, data: '2026-12-05', hora: '09:00', nome: 'Ana Beatriz Costa', bloco: 'C', apartamento: '103' },
];
const bloqueios = [{ id: 1, data: '2026-12-04', inicio: '15:00', fim: '17:00', motivo: 'Pintura' }];

test('horários de 07:00 a 21:00 e formatação em português', () => {
  assert.equal(HORARIOS.length, 15);
  assert.equal(HORARIOS[0], '07:00');
  assert.equal(HORARIOS.at(-1), '21:00');
  assert.equal(FINS_DE_BLOQUEIO.at(-1), '22:00');
  assert.equal(faixaHorario('21:00'), '21:00 – 22:00');
  assert.equal(faixaHorario('08:00', '12:00'), '08:00 – 12:00');
  assert.equal(formatarData('2026-12-04'), 'Sexta, 04/12/2026');
  assert.equal(somarDias('2026-12-28', 7), '2027-01-04');
});

test('montarAgenda marca livre, reservado, bloqueado e encerrado', () => {
  const agora = new Date(2026, 11, 4, 9, 30);
  const agenda = montarAgenda('2026-12-04', reservas, bloqueios, agora);
  const status = Object.fromEntries(agenda.map((linha) => [linha.hora, linha.status]));
  assert.equal(status['09:00'], 'encerrado');
  assert.equal(status['10:00'], 'reservado');
  assert.equal(status['11:00'], 'livre');
  assert.equal(status['15:00'], 'bloqueado');

  // 10:30: a reserva das 10:00 está em andamento; às 11:00 ela termina e fica encerrada
  const meio = montarAgenda('2026-12-04', reservas, bloqueios, new Date(2026, 11, 4, 10, 30));
  assert.equal(meio.find((linha) => linha.hora === '10:00').status, 'andamento');
  const depois = montarAgenda('2026-12-04', reservas, bloqueios, new Date(2026, 11, 4, 16, 0));
  const statusDepois = Object.fromEntries(depois.map((linha) => [linha.hora, linha.status]));
  assert.equal(statusDepois['10:00'], 'encerrado');
  assert.equal(statusDepois['13:00'], 'encerrado');
  assert.equal(statusDepois['15:00'], 'encerrado'); // bloqueio que já passou
  assert.equal(statusDepois['16:00'], 'bloqueado'); // bloqueio ainda valendo
  assert.equal(status['16:00'], 'bloqueado');
  assert.equal(status['17:00'], 'livre'); // o fim do bloqueio fica livre
  assert.equal(agenda.find((l) => l.hora === '15:00').bloqueio.motivo, 'Pintura');
});

test('regras: um apartamento por dia e cancelamento até 30 min antes', () => {
  assert.equal(apartamentoJaReservou(reservas, '2026-12-04', 'B', ' 302'), true);
  assert.equal(apartamentoJaReservou(reservas, '2026-12-05', 'B', '302'), false);
  assert.equal(apartamentoJaReservou(reservas, '2026-12-04', 'B', '0302'), true); // zero à esquerda
  const reserva = { data: '2026-12-04', hora: '10:00' };
  assert.equal(podeCancelar(reserva, new Date(2026, 11, 4, 9, 30)), true);
  assert.equal(podeCancelar(reserva, new Date(2026, 11, 4, 9, 31)), false);
});

test('busca por nome ou apartamento', () => {
  assert.deepEqual(filtrarReservas(reservas, 'carlos').map((r) => r.id), [2]);
  assert.deepEqual(filtrarReservas(reservas, 'BEATRIZ').map((r) => r.id), [3]);
  assert.deepEqual(filtrarReservas(reservas, '302').map((r) => r.id), [1]);
  assert.equal(filtrarReservas(reservas, '  ').length, 3);
});

test('validarCampos só confere os campos enviados', () => {
  assert.deepEqual(validarCampos({ nome: 'Rafael', bloco: 'C', apartamento: '201', pin: '1234' }), {});
  assert.deepEqual(Object.keys(validarCampos({ nome: 'R', bloco: '', apartamento: '2a', pin: '12' })), [
    'nome',
    'bloco',
    'apartamento',
    'pin',
  ]);
  assert.deepEqual(validarCampos({ pin: '' }), { pin: 'O PIN tem 4 números.' });
});

test('linkWhatsApp monta a mensagem da reserva', () => {
  const link = linkWhatsApp({ data: '2026-12-04', hora: '19:00', bloco: 'B', apartamento: '210' });
  const texto = decodeURIComponent(link.split('text=')[1]);
  assert.match(texto, /Sexta, 04\/12\/2026 · 19:00 – 20:00/);
  assert.match(texto, /Bloco B – Apto 210/);
});
