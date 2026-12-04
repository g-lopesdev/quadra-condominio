import test from 'node:test';
import assert from 'node:assert/strict';
import { lerMorador } from './morador.js';

test('lerMorador aceita dados válidos e ignora o resto', () => {
  assert.deepEqual(
    lerMorador('{"nome":"Rafael","bloco":"C","apartamento":"201","pin":"1234"}'),
    { nome: 'Rafael', bloco: 'C', apartamento: '201' },
  );
  assert.equal(lerMorador(null), null);
  assert.equal(lerMorador('não é json'), null);
  assert.equal(lerMorador('{"nome":"X","bloco":"Z","apartamento":"201"}'), null);
  assert.equal(lerMorador('{"nome":"X","bloco":"A","apartamento":"2a"}'), null);
});
