import assert from 'node:assert/strict';
import test from 'node:test';
import { isStatusConflict } from '../src/services/statusConflict.js';

const legacy = { issue: 'Статус змінився в іншій вкладці.' };
const conflict = { ...legacy, issueStatus: 409 };
const missing = { issue: 'Завдання більше недоступне.', issueStatus: 404 };
const count = queue => queue.filter(isStatusConflict).length;

test('a 409 increments the counter', () => {
  assert.equal(count([conflict]), 1);
});
test('404 overrides a legacy message and does not count', () => {
  assert.equal(count([missing, { ...legacy, issueStatus: 404 }]), 0);
});
test('a legacy 409 message still counts without a numeric status', () => {
  assert.equal(count([legacy, { issue: 'Завдання більше недоступне.' }, {}]), 1);
});
test('accepting one of two conflicts reduces the count from two to one', () => {
  const queue = [conflict, legacy, missing, {}];
  assert.equal(count(queue), 2);
  assert.equal(count(queue.slice(1)), 1);
  assert.equal(count(queue.slice(2)), 0);
});
