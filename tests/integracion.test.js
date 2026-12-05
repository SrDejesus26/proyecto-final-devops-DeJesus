// tests/integracion.test.js
const request = require('supertest');
const os = require('os'); const path = require('path'); const fs = require('fs');
const { createApp } = require('../src/app');
const { createDb } = require('../src/db');

test('flujo completo: crear, completar, borrar', async () => {
  const app = createApp();
  const c = await request(app).post('/api/tareas').send({ titulo: 'Demo' });
  await request(app).patch(`/api/tareas/${c.body.id}`);
  expect((await request(app).get('/api/tareas')).body[0].completada).toBe(true);
  expect((await request(app).delete(`/api/tareas/${c.body.id}`)).status).toBe(204);
  expect((await request(app).get('/api/tareas')).body).toHaveLength(0);
});

test('DELETE inexistente devuelve 404', async () => {
  expect((await request(createApp()).delete('/api/tareas/99')).status).toBe(404);
});

test('los datos persisten en el archivo SQLite', () => {
  const file = path.join(os.tmpdir(), `t-${Date.now()}.db`);
  const db1 = createDb(file);
  db1.crear('Persistente');
  db1.cerrar();
  const db2 = createDb(file);
  expect(db2.listar()).toHaveLength(1);
  db2.cerrar();
  fs.unlinkSync(file);
});

test('/metrics/prom expone formato Prometheus', async () => {
  const r = await request(createApp()).get('/metrics/prom');
  expect(r.text).toContain('app_http_requests_total');
});