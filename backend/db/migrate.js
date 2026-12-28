// db/migrate.js — Migração: adicionar modo/atualizado_por à tabela atuadores
// Corre dentro do container com: node db/migrate.js
// (usa o mesmo getDB() que o resto do backend, por isso funciona
//  independentemente de o container ter ou não o binário sqlite3)

const { getDB } = require("./database");

const db = getDB();

function colunaExiste(tabela, coluna) {
  const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all();
  return colunas.some(c => c.name === coluna);
}

console.log("[Migração] A verificar tabela 'atuadores'...");

if (!colunaExiste("atuadores", "modo")) {
  db.prepare(`ALTER TABLE atuadores ADD COLUMN modo TEXT NOT NULL DEFAULT 'auto'`).run();
  console.log("[Migração] Coluna 'modo' adicionada.");
} else {
  console.log("[Migração] Coluna 'modo' já existia — ignorado.");
}

if (!colunaExiste("atuadores", "atualizado_por")) {
  db.prepare(`ALTER TABLE atuadores ADD COLUMN atualizado_por TEXT`).run();
  console.log("[Migração] Coluna 'atualizado_por' adicionada.");
} else {
  console.log("[Migração] Coluna 'atualizado_por' já existia — ignorado.");
}

const bomba = db.prepare("SELECT 1 FROM atuadores WHERE nome = 'bomba'").get();
if (!bomba) {
  db.prepare(`INSERT INTO atuadores (nome, estado, modo) VALUES ('bomba', 'off', 'auto')`).run();
  console.log("[Migração] Linha inicial 'bomba' criada.");
} else {
  console.log("[Migração] Linha 'bomba' já existia — ignorado.");
}

const buzzer = db.prepare("SELECT 1 FROM atuadores WHERE nome = 'buzzer'").get();
if (!buzzer) {
  db.prepare(`INSERT INTO atuadores (nome, estado, modo) VALUES ('buzzer', 'off', 'auto')`).run();
  console.log("[Migração] Linha inicial 'buzzer' criada.");
} else {
  console.log("[Migração] Linha 'buzzer' já existia — ignorado.");
}

console.log("[Migração] Concluída com sucesso.");
process.exit(0);
