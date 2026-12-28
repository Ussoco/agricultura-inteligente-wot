/****************************************************
 * THING.JS — Servient Producer WoT
 * Carrega e expõe todas as Thing Descriptions (TDs)
 ****************************************************/

const fs = require("fs");
const path = require("path");

/****************************************************
 * 1) Carregar TDs separadas (JSON)
 ****************************************************/
const tdSolo = JSON.parse(
  fs.readFileSync(path.join(__dirname, "td-solo.json"), "utf8")
);

const tdClima = JSON.parse(
  fs.readFileSync(path.join(__dirname, "td-clima.json"), "utf8")
);

const tdAtuadores = JSON.parse(
  fs.readFileSync(path.join(__dirname, "td-atuadores.json"), "utf8")
);

const tdSeguranca = JSON.parse(
  fs.readFileSync(path.join(__dirname, "td-seguranca.json"), "utf8")
);

/****************************************************
 * 2) Exportar TDs para o producer.js
 ****************************************************/
module.exports = {
  solo: tdSolo,
  clima: tdClima,
  atuadores: tdAtuadores,
  seguranca: tdSeguranca
};
