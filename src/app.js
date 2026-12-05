const express = require('express');
const path = require('path');
const { createDb } = require('./db');
const { validarTitulo } = require('./validar');

function createApp(db = createDb(':memory:')) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const m = { solicitudes: 0, errores: 0, inicio: Date.now() };

  app.use((req, res, next) => {
    m.solicitudes++;
    const t0 = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 500) m.errores++;
      if (process.env.NODE_ENV !== 'test') {
        console.log(JSON.stringify({
          nivel: res.statusCode >= 500 ? 'error' : 'info',
          metodo: req.method, ruta: req.path, estado: res.statusCode, ms: Date.now() - t0
        }));
      }
    });
    next();
  });

  app.get('/health', (req, res) => {
    try { db.contar(); res.json({ estado: 'ok' }); }
    catch { res.status(503).json({ estado: 'error' }); }
  });

  app.get('/metrics', (req, res) => res.json({
    solicitudes: m.solicitudes, errores: m.errores, tareas: db.contar(),
    segundosActivo: Math.round((Date.now() - m.inicio) / 1000)
  }));

  // Formato Prometheus
  app.get('/metrics/prom', (req, res) => {
    res.type('text/plain').send([
      '# TYPE app_http_requests_total counter', `app_http_requests_total ${m.solicitudes}`,
      '# TYPE app_http_errors_total counter', `app_http_errors_total ${m.errores}`,
      '# TYPE app_tareas gauge', `app_tareas ${db.contar()}`,
      '# TYPE app_uptime_seconds gauge', `app_uptime_seconds ${Math.round((Date.now() - m.inicio) / 1000)}`
    ].join('\n') + '\n');
  });

  app.get('/api/tareas', (req, res) => res.json(db.listar()));

  app.post('/api/tareas', (req, res) => {
    const v = validarTitulo(req.body && req.body.titulo);
    if (!v.ok) return res.status(400).json({ error: v.error });
    res.status(201).json(db.crear(v.valor));
  });

  app.patch('/api/tareas/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!db.obtener(id)) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.json(db.alternar(id));
  });

  app.delete('/api/tareas/:id', (req, res) => {
    if (!db.eliminar(Number(req.params.id))) return res.status(404).json({ error: 'Tarea no encontrada' });
    res.status(204).end();
  });

  // Solo para la demo de alertas (se activa con ENABLE_FAIL=1)
  if (process.env.ENABLE_FAIL === '1') {
    app.get('/api/falla', () => { throw new Error('Falla provocada para la demo'); });
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(JSON.stringify({ nivel: 'error', mensaje: err.message }));
    res.status(500).json({ error: 'Error interno' });
  });

  return app;
}
module.exports = { createApp };