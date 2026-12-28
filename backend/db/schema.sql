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
  nome TEXT NOT NULL UNIQUE,           -- 'bomba' | 'buzzer'
  estado TEXT NOT NULL DEFAULT 'off',  -- 'on' | 'off'
  modo TEXT NOT NULL DEFAULT 'auto',   -- 'auto' | 'manual'
  atualizado_por TEXT,                 -- email do utilizador ou 'sistema'
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS utilizadores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT DEFAULT 'Utilizador',
  email TEXT UNIQUE,
  password TEXT,
  role TEXT DEFAULT 'viewer',
  criado_em DATETIME DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO atuadores (nome, estado, modo)
SELECT 'bomba', 'off', 'auto'
WHERE NOT EXISTS (SELECT 1 FROM atuadores WHERE nome = 'bomba');

INSERT INTO atuadores (nome, estado, modo)
SELECT 'buzzer', 'off', 'auto'
WHERE NOT EXISTS (SELECT 1 FROM atuadores WHERE nome = 'buzzer');
