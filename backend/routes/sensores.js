// routes/sensores.js — Leituras + Histórico (BD + MQTT) + SSE em tempo real

const express = require("express");
const router = express.Router();
const { getDB } = require("../db/database");

// O serve.js/server.js injeta isto em app.locals (mesmo padrão do atuadores.js)
let sseClients = [];
function enviarSSE(evento) {
  const data = `data: ${JSON.stringify(evento)}\n\n`;
  sseClients.forEach(c => c.write(data));
}

router.use((req, res, next) => {
  sseClients = req.app.locals.sseClients || [];
  next();
});

// ===============================
// POST /api/sensores — receber dados do ESP32
// ===============================
router.post("/", (req, res) => {
  const db = getDB();
  const dados = req.body;

  try {
    const leitura = {
      temperaturaAr: dados.dht22?.temperatura ?? dados.temperaturaAr ?? null,
      humidadeAr:    dados.dht22?.humidade   ?? dados.humidadeAr    ?? null,
      solo:          dados.solo?.humidade_pct ?? dados.solo          ?? null,
      chuva:         dados.chuva?.intensidade ?? dados.chuva         ?? null,
      movimento: dados.pir?.presenca != null ? (dados.pir.presenca ? 1 : 0)
        : dados.movimento != null ? (dados.movimento ? 1 : 0)
        : null
    };

    db.prepare(`
      INSERT INTO leituras (temperaturaAr, humidadeAr, solo, chuva, movimento)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      leitura.temperaturaAr,
      leitura.humidadeAr,
      leitura.solo,
      leitura.chuva,
      leitura.movimento
    );

    // Avisar o dashboard em tempo real via SSE
    // Sem isto, o painel só atualiza no reload manual da página
    enviarSSE({
      tipo: "sensores",
      dados: {
        temperaturaAr: leitura.temperaturaAr,
        humidadeAr: leitura.humidadeAr,
        solo: leitura.solo,
        chuva: leitura.chuva,
        movimento: leitura.movimento
      },
      timestamp: new Date().toISOString()
    });

    res.status(201).json({ ok: true, mensagem: "Leitura registada" });
  } catch (err) {
    console.error("[Sensores] Erro ao inserir:", err.message);
    res.status(500).json({ ok: false, erro: err.message });
  }
});

// ===============================
// GET /api/sensores/historico
// ===============================
router.get("/historico", (req, res) => {
  const db = getDB();
  const limite = parseInt(req.query.limite) || 100;
  const dados = db.prepare(`
    SELECT temperaturaAr, humidadeAr, solo, chuva, movimento, timestamp
    FROM leituras
    ORDER BY timestamp DESC
    LIMIT ?
  `).all(limite);

  res.json(dados);
});

// ===============================
// GET /api/sensores — última leitura
// ===============================
router.get("/", (req, res) => {
  const db = getDB();
  const linha = db.prepare(`
    SELECT temperaturaAr, humidadeAr, solo, chuva, movimento, timestamp
    FROM leituras
    ORDER BY timestamp DESC
    LIMIT 1
  `).get();

  res.json(linha || {
    temperaturaAr: null,
    humidadeAr: null,
    solo: null,
    chuva: null,
    movimento: null,
    timestamp: null
  });
});

// ===============================
// DELETE /api/sensores/historico — apagar tudo (admin)
// ===============================
router.delete("/historico", (req, res) => {
  const db = getDB();
  const resultado = db.prepare("DELETE FROM leituras").run();
  res.json({ ok: true, apagados: resultado.changes });
});

module.exports = router;
