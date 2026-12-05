const fs = require('fs');
const path = require('path');
const { createApp } = require('./app');
const { createDb } = require('./db');

const file = process.env.DB_PATH || './data/tareas.db';
fs.mkdirSync(path.dirname(file), { recursive: true });
const PORT = process.env.PORT || 3000;
createApp(createDb(file)).listen(PORT, () => console.log(`Servidor escuchando en http://localhost:${PORT}`));