// backend/db/database.js
// Módulo de base de dados SQLite para o backend Agricultura Inteligente

const Database = require("better-sqlite3");
const path = require("path");

// Caminho da base de dados (vem do docker-compose)
const DB_PATH = process.env.DB_PATH || path.join(__dirname, "agri.db");

// Abrir/criar base de dados
const db = new Database(DB_PATH);

// Criar tabelas se não existirem
db.exec(`
CREATE TABLE IF NOT EXISTS leituras (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  temperaturaAr REAL,
  humidadeAr REAL,
  solo REAL,
  chuva REAL,
  movimento INTEGER,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS atuadores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT,
  estado TEXT,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS utilizadores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE,
  password TEXT,
  role TEXT,
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);
`);

console.log("[DB] Base de dados carregada em:", DB_PATH);

module.exports = {
  getDB: () => db
};
