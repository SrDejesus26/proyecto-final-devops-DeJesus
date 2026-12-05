const Database = require('better-sqlite3');

function createDb(file = ':memory:') {
  const db = new Database(file);
  db.exec(`CREATE TABLE IF NOT EXISTS tareas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    completada INTEGER NOT NULL DEFAULT 0)`);
  const fmt = r => r && { ...r, completada: !!r.completada };
  return {
    listar: () => db.prepare('SELECT * FROM tareas ORDER BY id').all().map(fmt),
    obtener: id => fmt(db.prepare('SELECT * FROM tareas WHERE id = ?').get(id)),
    crear(titulo) {
      const info = db.prepare('INSERT INTO tareas (titulo) VALUES (?)').run(titulo);
      return this.obtener(info.lastInsertRowid);
    },
    alternar(id) {
      db.prepare('UPDATE tareas SET completada = 1 - completada WHERE id = ?').run(id);
      return this.obtener(id);
    },
    eliminar: id => db.prepare('DELETE FROM tareas WHERE id = ?').run(id).changes > 0,
    cerrar: () => db.close(),
    contar: () => db.prepare('SELECT COUNT(*) AS n FROM tareas').get().n
  };
}
module.exports = { createDb };