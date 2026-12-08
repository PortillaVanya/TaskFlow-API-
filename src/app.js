const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const swaggerUi = require('swagger-ui-express');
const { requireApiKey } = require('./middleware/auth');
const { buildOpenApiSpec } = require('./openapi');

const VALID_CATEGORIES = new Set([
  'feature',
  'correctivo',
  'adaptativo',
  'perfectivo',
  'preventivo'
]);

/**
 * Sanitiza texto basico para mitigar XSS/inyeccion de etiquetas HTML (OWASP A03).
 */
function sanitizeText(value) {
  return String(value).replace(/[<>]/g, '').trim();
}

function createApp() {
  const app = express();
  const appVersion = process.env.APP_VERSION || '1.0.0';
  const deploySlot = process.env.DEPLOY_SLOT || 'blue';

  // Seguridad por diseno: headers HTTP seguros (OWASP A05 Security Misconfiguration)
  app.use(
    helmet({
      contentSecurityPolicy: false // Permite scripts inline del panel Demo Day y Swagger UI
    })
  );

  // Limite de peticiones para mitigar abuso o DoS basico
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 120,
      standardHeaders: true,
      legacyHeaders: false
    })
  );

  app.use(express.json({ limit: '10kb' }));

  // Almacenamiento en memoria para el laboratorio
  let nextId = 3;
  const tasks = [
    {
      id: 1,
      title: 'Configurar pipeline CI/CD en GitHub Actions',
      category: 'feature',
      completed: true,
      createdAt: new Date().toISOString()
    },
    {
      id: 2,
      title: 'Actualizar dependencias vulnerables (Mantenimiento Adaptativo)',
      category: 'adaptativo',
      completed: false,
      createdAt: new Date().toISOString()
    }
  ];

  // Documentacion "Just Enough": Swagger / OpenAPI en /api-docs
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(buildOpenApiSpec(appVersion)));

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      version: appVersion,
      slot: deploySlot,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/version', (_req, res) => {
    res.json({
      service: 'taskflow-devops-lab',
      version: appVersion,
      slot: deploySlot
    });
  });

  app.get('/api/tasks', (_req, res) => {
    res.json(tasks);
  });

  app.post('/api/tasks', requireApiKey, (req, res) => {
    const rawTitle = req.body?.title;
    const rawCategory = req.body?.category || 'feature';

    if (typeof rawTitle !== 'string') {
      return res.status(400).json({ error: 'El campo title es obligatorio.' });
    }

    const title = sanitizeText(rawTitle);
    if (title.length < 3 || title.length > 100) {
      return res.status(400).json({
        error: 'El titulo debe tener entre 3 y 100 caracteres.'
      });
    }

    if (!VALID_CATEGORIES.has(rawCategory)) {
      return res.status(400).json({
        error: `Categoria invalida. Usa: ${Array.from(VALID_CATEGORIES).join(', ')}`
      });
    }

    const newTask = {
      id: nextId++,
      title,
      category: rawCategory,
      completed: false,
      createdAt: new Date().toISOString()
    };

    tasks.push(newTask);
    return res.status(201).json(newTask);
  });

  app.patch('/api/tasks/:id/complete', requireApiKey, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const task = tasks.find((t) => t.id === id);
    if (!task) {
      return res.status(404).json({ error: 'Tarea no encontrada.' });
    }
    task.completed = true;
    return res.json(task);
  });

  app.delete('/api/tasks/:id', requireApiKey, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const index = tasks.findIndex((t) => t.id === id);
    if (index === -1) {
      return res.status(404).json({ error: 'Tarea no encontrada.' });
    }
    tasks.splice(index, 1);
    return res.status(204).send();
  });

  // Panel visual simple para el Demo Day y verificacion Blue-Green en vivo
  app.get('/', (_req, res) => {
    const isGreen = deploySlot.toLowerCase() === 'green';
    const badgeColor = isGreen ? '#16a34a' : '#2563eb';
    res.type('html').send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>TaskFlow — Demo Day</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 16px; background: #0f172a; color: #e2e8f0; }
    .card { background: #1e293b; border-radius: 12px; padding: 20px; margin-bottom: 16px; border: 1px solid #334155; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-weight: 700; background: ${badgeColor}; color: #fff; text-transform: uppercase; font-size: 13px; }
    a { color: #38bdf8; }
    input, select, button { padding: 8px 10px; border-radius: 6px; border: 1px solid #475569; background: #0f172a; color: #f8fafc; }
    button { background: #2563eb; border: none; cursor: pointer; font-weight: 600; }
    li { margin: 8px 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>TaskFlow — Demo Day</h1>
    <p>Entorno activo: <span class="badge">${deploySlot} · v${appVersion}</span></p>
    <p>Documentacion interactiva: <a href="/api-docs">/api-docs (Swagger UI)</a> | <a href="/health">/health</a> | <a href="/version">/version</a></p>
  </div>
  <div class="card">
    <h2>Tareas del Sprint</h2>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
      <input id="apiKey" type="password" placeholder="x-api-key" />
      <input id="title" type="text" placeholder="Nueva tarea..." style="flex:1;" />
      <select id="cat">
        <option value="feature">feature</option>
        <option value="correctivo">correctivo</option>
        <option value="adaptativo">adaptativo</option>
        <option value="perfectivo">perfectivo</option>
        <option value="preventivo">preventivo</option>
      </select>
      <button onclick="addTask()">Crear</button>
    </div>
    <p id="msg" style="color:#fbbf24;"></p>
    <ul id="list"></ul>
  </div>
  <script>
    async function load() {
      const res = await fetch('/api/tasks');
      const data = await res.json();
      const list = document.getElementById('list');
      list.innerHTML = '';
      for (const t of data) {
        const li = document.createElement('li');
        li.textContent = '[' + t.category + '] ' + (t.completed ? '✅ ' : '⏳ ') + t.title;
        list.appendChild(li);
      }
    }
    async function addTask() {
      const msg = document.getElementById('msg');
      msg.textContent = '';
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': document.getElementById('apiKey').value
        },
        body: JSON.stringify({
          title: document.getElementById('title').value,
          category: document.getElementById('cat').value
        })
      });
      if (!res.ok) {
        const err = await res.json();
        msg.textContent = 'Error ' + res.status + ': ' + err.error;
        return;
      }
      document.getElementById('title').value = '';
      load();
    }
    load();
  </script>
</body>
</html>`);
  });

  return app;
}

module.exports = { createApp };
