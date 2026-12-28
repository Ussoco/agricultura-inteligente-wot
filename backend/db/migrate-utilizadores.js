// db/migrate-utilizadores.js — Migração: adicionar coluna 'nome' à tabela utilizadores
// Corre dentro do container com: node db/migrate-utilizadores.js

const { getDB } = require("./database");

const db = getDB();

function colunaExiste(tabela, coluna) {
  const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all();
  return colunas.some(c => c.name === coluna);
}

console.log("[Migração] A verificar tabela 'utilizadores'...");

if (!colunaExiste("utilizadores", "nome")) {
  // SQLite não permite ADD COLUMN com NOT NULL sem default numa tabela já com dados,
  // por isso adicionamos com um default seguro.
  db.prepare(`ALTER TABLE utilizadores ADD COLUMN nome TEXT DEFAULT 'Utilizador'`).run();
  console.log("[Migração] Coluna 'nome' adicionada.");
} else {
  console.log("[Migração] Coluna 'nome' já existia — ignorado.");
}

console.log("[Migração] Concluída com sucesso.");
process.exit(0);
