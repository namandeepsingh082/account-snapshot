const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/assets/logic.js');

test('resolveBanner: requester precedence prefers user note', () => {
  assert.strictEqual(L.resolveBanner('org note', 'user note', 'requester'), 'user note');
});

test('resolveBanner: organization precedence prefers org note', () => {
  assert.strictEqual(L.resolveBanner('org note', 'user note', 'organization'), 'org note');
});

test('resolveBanner: stack joins both, user first', () => {
  assert.strictEqual(L.resolveBanner('org', 'user', 'stack'), 'user\n\norg');
});

test('resolveBanner: falls back when one side empty', () => {
  assert.strictEqual(L.resolveBanner('', 'user', 'requester'), 'user');
  assert.strictEqual(L.resolveBanner('org', '   ', 'requester'), 'org');
});

test('openFilter: excludes statuses and scopes to form', () => {
  assert.strictEqual(
    L.openFilter(['solved', 'closed'], 12345),
    '-status:solved -status:closed ticket_form_id:12345'
  );
});

test('openFilter: omits form clause when no form id', () => {
  assert.strictEqual(L.openFilter(['solved', 'closed'], ''), '-status:solved -status:closed');
});

test('isEscalated: true when checkbox field is true (bool or string)', () => {
  const idA = { custom_fields: [{ id: 99, value: true }] };
  const idB = { custom_fields: [{ id: 99, value: 'true' }] };
  assert.strictEqual(L.isEscalated(idA, 99), true);
  assert.strictEqual(L.isEscalated(idB, 99), true);
});

test('isEscalated: false when unset, wrong id, or no fields', () => {
  assert.strictEqual(L.isEscalated({ custom_fields: [{ id: 99, value: false }] }, 99), false);
  assert.strictEqual(L.isEscalated({ custom_fields: [{ id: 1, value: true }] }, 99), false);
  assert.strictEqual(L.isEscalated({}, 99), false);
});

test('healthColor: maps keywords to tokens', () => {
  assert.strictEqual(L.healthColor('Green'), 'green');
  assert.strictEqual(L.healthColor('Healthy'), 'green');
  assert.strictEqual(L.healthColor('Watch'), 'amber');
  assert.strictEqual(L.healthColor('At risk'), 'red');
  assert.strictEqual(L.healthColor('unknown'), 'grey');
});

test('isChecked: interprets boolean and string', () => {
  assert.strictEqual(L.isChecked(true), true);
  assert.strictEqual(L.isChecked('true'), true);
  assert.strictEqual(L.isChecked(false), false);
  assert.strictEqual(L.isChecked(undefined), false);
});

test('sinceEpoch: subtracts N days from a fixed now', () => {
  const now = 1_700_000_000_000; // fixed ms
  const expected = Math.floor(now / 1000) - 60 * 86400;
  assert.strictEqual(L.sinceEpoch(60, now), expected);
});
