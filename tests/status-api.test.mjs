import assert from 'node:assert/strict';
import test from 'node:test';

const endpoint = process.env.TASKFLOW_TEST_URL ?? 'http://127.0.0.1:8787';
const password = 'Local-test-only-2026!';

test('versioned status updates and ownership in D1', async t => {
  async function call(path, method = 'GET', payload, token) {
    const response = await fetch(endpoint + '/api' + path, {
      method,
      headers: {
        ...(payload === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });
    return { code: response.status, body: await response.json() };
  }
  async function account() {
    const result = await call('/auth/register', 'POST', {
      email: `${crypto.randomUUID()}@example.test`, password,
    });
    assert.equal(result.code, 201);
    return result.body.token;
  }
  const owner = await account();
  const outsider = await account();
  const created = await call('/tasks', 'POST', { title: 'Status integration test' }, owner);
  assert.equal(created.code, 201);
  const path = `/tasks/${created.body.id}`;
  const patch = (status, version, token = owner) =>
    call(`${path}/status`, 'PATCH', { status, version }, token);
  const get = () => call(path, 'GET', undefined, owner);
  await t.test('create starts at version zero; update increments it', async () => {
    assert.equal(created.body.status_version, 0);
    assert.equal((await patch('in_progress', 0)).code, 200);
    assert.equal((await get()).body.status_version, 1);
  });
  await t.test('same final status is an idempotent success', async () => {
    assert.equal((await patch('in_progress', 0)).code, 200);
    assert.equal((await get()).body.status_version, 1);
  });
  await t.test('stale divergent status is a conflict', async () => {
    assert.equal((await patch('done', 0)).code, 409);
    assert.equal((await get()).body.status, 'in_progress');
  });
  await t.test('different owner and deleted task are unavailable', async () => {
    assert.equal((await patch('done', 1, outsider)).code, 404);
    assert.equal((await call(path, 'DELETE', undefined, owner)).code, 200);
    assert.equal((await patch('done', 1)).code, 404);
  });
});
