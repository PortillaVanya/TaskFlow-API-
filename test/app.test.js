const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

describe('TaskFlow API - Pruebas Automatizadas y Seguridad', () => {
  let server;
  let baseUrl;
  const testApiKey = 'test-secret-key-123';

  before(async () => {
    process.env.API_KEY = testApiKey;
    process.env.APP_VERSION = '1.0.0-test';
    process.env.DEPLOY_SLOT = 'blue';

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET /health responde 200 con estado ok', async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
    assert.equal(body.slot, 'blue');
  });

  it('GET /api-docs/ sirve la documentacion Swagger UI', async () => {
    const res = await fetch(`${baseUrl}/api-docs/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Swagger UI/i);
  });

  it('OWASP A01: POST /api/tasks rechaza peticiones sin x-api-key (401)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Intento sin autenticar' })
    });
    assert.equal(res.status, 401);
  });

  it('OWASP A01: POST /api/tasks rechaza x-api-key invalida (403)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'clave-incorrecta'
      },
      body: JSON.stringify({ title: 'Intento con clave mala' })
    });
    assert.equal(res.status, 403);
  });

  it('OWASP A03: valida longitud de entrada y sanitiza HTML', async () => {
    const badRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': testApiKey
      },
      body: JSON.stringify({ title: 'ab' })
    });
    assert.equal(badRes.status, 400);

    const xssRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': testApiKey
      },
      body: JSON.stringify({ title: '<script>alert(1)</script>Validar input', category: 'preventivo' })
    });
    assert.equal(xssRes.status, 201);
    const created = await xssRes.json();
    assert.equal(created.title, 'scriptalert(1)/scriptValidar input');
  });

  it('Flujo CRUD: crear, completar y eliminar tarea con API Key valida', async () => {
    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': testApiKey
      },
      body: JSON.stringify({ title: 'Preparar Demo Day', category: 'feature' })
    });
    assert.equal(createRes.status, 201);
    const task = await createRes.json();
    assert.equal(task.completed, false);

    const patchRes = await fetch(`${baseUrl}/api/tasks/${task.id}/complete`, {
      method: 'PATCH',
      headers: { 'x-api-key': testApiKey }
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.completed, true);

    const delRes = await fetch(`${baseUrl}/api/tasks/${task.id}`, {
      method: 'DELETE',
      headers: { 'x-api-key': testApiKey }
    });
    assert.equal(delRes.status, 204);
  });
});
