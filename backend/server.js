/****************************************************
 * AGRICULTURA INTELIGENTE — Backend WoT
 * Express + MQTT + SQLite + SSE + Rotas REST
 ****************************************************/

require("dotenv").config();

const cookieParser = require("cookie-parser");
const express = require("express");
const cors = require("cors");
const mqtt = require("mqtt");
const path = require("path");
const { getDB } = require("./db/database");

const app = express();
const PORT = process.env.PORT || 3000;

/****************************************************
 * 1) MIDDLEWARE
 ****************************************************/
app.use(cors());
app.use(cookieParser());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const db = getDB();

/****************************************************
 * 2) SSE — clientes ligados ao dashboard
 ****************************************************/
app.locals.sseClients = [];

function enviarSSE(evento) {
  const data = `data: ${JSON.stringify(evento)}\n\n`;
  app.locals.sseClients.forEach((c) => c.write(data));
}

app.get("/events", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  res.write("retry: 5000\n\n");

  app.locals.sseClients.push(res);

  req.on("close", () => {
    app.locals.sseClients = app.locals.sseClients.filter((c) => c !== res);
  });
});

/****************************************************
 * 3) MQTT — ligação ao broker Docker
 ****************************************************/
const MQTT_URL = process.env.MQTT_BROKER || "mqtt://broker:1883";
console.log("[MQTT] A ligar a:", MQTT_URL);

const mqttClient = mqtt.connect(MQTT_URL);

// CRÍTICO: expor o cliente MQTT às rotas via app.locals
app.locals.mqttClient = mqttClient;

mqttClient.on("connect", () => {
  console.log("[MQTT] Conectado ao broker");
  mqttClient.subscribe("agri/sensores/#");
  mqttClient.subscribe("agri/alarmes/#");
  mqttClient.subscribe("agri/atuadores/bomba/cmd");
});

mqttClient.on("error", (err) => {
  console.log("[MQTT] Erro:", err.message);
});

/****************************************************
 * 4) ROTAS REST (auth, sensores, atuadores)
 ****************************************************/
app.use("/api/auth", require("./routes/auth"));
app.use("/api/sensores", require("./routes/sensores"));
app.use("/api/atuadores", require("./routes/atuadores"));

/****************************************************
 * 5) MQTT → Base de dados + SSE
 ****************************************************/
mqttClient.on("message", (topic, msg) => {
  const payload = msg.toString();

  try {
    const dados = JSON.parse(payload);

    // Sensores
    if (topic.startsWith("agri/sensores")) {
      db.prepare(`
        INSERT INTO leituras (temperaturaAr, humidadeAr, solo, chuva, movimento)
        VALUES (?, ?, ?, ?, ?)
      `).run(
        dados.dht22?.temperatura || null,
        dados.dht22?.humidade || null,
        dados.solo?.humidade_pct || null,
        dados.chuva?.intensidade || null,
        dados.pir?.presenca || null
      );

      enviarSSE({ tipo: "sensores", dados });
    }

    // Alarmes
    if (topic.startsWith("agri/alarmes")) {
      enviarSSE({ tipo: "alarme", dados });
    }

    // Comando da bomba
    if (topic === "agri/atuadores/bomba/cmd") {
      enviarSSE({ tipo: "bomba", estado: dados.estado === "on" });
    }
  } catch (err) {
    console.log("[MQTT] JSON inválido:", payload);
  }
});

/****************************************************
 * 6) ARRANCAR SERVIDOR
 ****************************************************/
app.listen(PORT, () => {
  console.log(`[Backend] Servidor a correr em http://localhost:${PORT}`);
});
