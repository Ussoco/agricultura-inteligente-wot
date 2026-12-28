// routes/atuadores.js — Controlo de atuadores (bomba + buzzer) via REST + MQTT + SSE

const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();
const { getDB } = require("../db/database");

const SECRET = process.env.JWT_SECRET || 'wot_agri_ipbeja_2026_secret';
const ATUADORES_VALIDOS = ["bomba", "buzzer"];

// Usamos o SSE do serve.js
let sseClients = [];
function enviarSSE(evento) {
  const data = `data: ${JSON.stringify(evento)}\n\n`;
  sseClients.forEach(c => c.write(data));
}

// O serve.js injeta isto em app.locals
router.use((req, res, next) => {
  sseClients = req.app.locals.sseClients || [];
  next();
});

// Identifica o utilizador autenticado (se houver) para registar "atualizado_por"
function getUtilizador(req) {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return null;
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

// ===============================
// GET estado de um atuador — /api/atuadores/bomba ou /api/atuadores/buzzer
// ===============================
router.get("/:nome", (req, res) => {
  const { nome } = req.params;
  if (!ATUADORES_VALIDOS.includes(nome)) {
    return res.status(404).json({ ok: false, erro: "Atuador desconhecido" });
  }

  const db = getDB();
  const row = db.prepare(
    "SELECT estado, modo, atualizado_por, timestamp FROM atuadores WHERE nome = ? ORDER BY id DESC LIMIT 1"
  ).get(nome);

  res.json({
    estado: row?.estado || "off",
    modo: row?.modo || "auto",
    atualizado_por: row?.atualizado_por || null,
    timestamp: row?.timestamp || null
  });
});

// ===============================
// POST ligar/desligar um atuador — body: { estado: "on"|"off" }
// ===============================
router.post("/:nome", (req, res) => {
  const { nome } = req.params;
  if (!ATUADORES_VALIDOS.includes(nome)) {
    return res.status(404).json({ ok: false, erro: "Atuador desconhecido" });
  }

  const db = getDB();
  const estado = req.body.estado === "on" ? "on" : "off";
  const user = getUtilizador(req);

  // Mantém o modo atual
  const atual = db.prepare(
    "SELECT modo FROM atuadores WHERE nome = ? ORDER BY id DESC LIMIT 1"
  ).get(nome);
  const modo = atual?.modo || "auto";

  db.prepare(`
    INSERT INTO atuadores (nome, estado, modo, atualizado_por, timestamp)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(nome, estado, modo, user?.email || "sistema");

  // Enviar MQTT (se o cliente estiver disponível)
  const mqttClient = req.app.locals.mqttClient;
  if (mqttClient) {
    mqttClient.publish(
      `agri/atuadores/${nome}/cmd`,
      JSON.stringify({ estado })
    );
  } else {
    console.warn(`[Atuadores] mqttClient indisponível — comando de ${nome} não foi publicado via MQTT`);
  }

  enviarSSE({
    tipo: nome,
    estado,
    modo,
    atualizado_por: user?.email || "sistema",
    timestamp: new Date().toISOString()
  });

  res.json({ ok: true, estado, modo });
});

// ===============================
// POST alterar modo — body: { modo: "auto"|"manual" }
// ===============================
router.post("/:nome/modo", (req, res) => {
  const { nome } = req.params;
  if (!ATUADORES_VALIDOS.includes(nome)) {
    return res.status(404).json({ ok: false, erro: "Atuador desconhecido" });
  }

  const modo = req.body.modo === "manual" ? "manual" : "auto";
  const user = getUtilizador(req);
  const db = getDB();

  const atual = db.prepare(
    "SELECT estado FROM atuadores WHERE nome = ? ORDER BY id DESC LIMIT 1"
  ).get(nome);
  const estado = atual?.estado || "off";

  db.prepare(`
    INSERT INTO atuadores (nome, estado, modo, atualizado_por, timestamp)
    VALUES (?, ?, ?, ?, datetime('now'))
  `).run(nome, estado, modo, user?.email || "sistema");

  enviarSSE({
    tipo: nome,
    estado,
    modo,
    atualizado_por: user?.email || "sistema",
    timestamp: new Date().toISOString()
  });

  res.json({ ok: true, estado, modo });
});

module.exports = router;
