/****************************************************
 * AGRICULTURA INTELIGENTE — Servient Consumer WoT
 * Consome a TD real exposta pelo producer.js e interage
 * com a Thing via WoT Scripting API (node-wot)
 ****************************************************/

const { Servient, Helpers } = require("@node-wot/core");
const { HttpClientFactory } = require("@node-wot/binding-http");

/****************************************************
 * 1) URL da TD exposta pelo Producer
 *
 * O node-wot deriva o caminho da TD a partir
 * do título/id da Thing exposta em producer.js
 ****************************************************/
const TD_URL =
  process.env.PRODUCER_TD_URL || "http://agri-producer:3001/estacao-agricola-esp32";

/****************************************************
 * 2) Inicializar Servient
 ****************************************************/
async function iniciarConsumer() {
  console.log("[WoT Consumer] A iniciar Servient...");

  const servient = new Servient();
  servient.addClientFactory(new HttpClientFactory());

 
  const helpers = new Helpers(servient);

  const WoT = await servient.start();

  /****************************************************
   * 3) Obter TD do Producer
   ****************************************************/
  console.log("[WoT Consumer] A obter TD de:", TD_URL);

  const td = await helpers.fetch(TD_URL);
  const thing = await WoT.consume(td);

  console.log("[WoT Consumer] TD consumida:", thing.getThingDescription().title);

  /****************************************************
   * 4) Ler propriedades periodicamente
   *    Nomes alinhados com a TD real exposta por producer.js
   *    (compostos a partir de td-solo.json, td-clima.json,
   *    td-atuadores.json, mais "movimento" definida ad hoc)
   ****************************************************/
  async function lerSensores() {
    try {
      const tAr = await thing.readProperty("temperaturaAr");
      const hAr = await thing.readProperty("humidadeAr");
      const solo = await thing.readProperty("humidadeSolo");
      const chuva = await thing.readProperty("chuva");
      const movimento = await thing.readProperty("movimento");
      const estadoBuzzer = await thing.readProperty("estadoBuzzer");

      console.log(`
[WoT Consumer] Leituras:
  - Temp Ar:       ${await tAr.value()} °C
  - Humidade Ar:   ${await hAr.value()} %
  - Solo:          ${await solo.value()} %
  - Chuva:         ${await chuva.value()} %
  - Movimento:     ${await movimento.value()}
  - Buzzer:        ${await estadoBuzzer.value()}
`);
    } catch (err) {
      console.error("[WoT Consumer] Erro ao ler sensores:", err.message);
    }
  }

  setInterval(lerSensores, 5000);

  /****************************************************
   * 5) Observar eventos
   ****************************************************/
  try {
    await thing.subscribeEvent("soloSeco", async (data) => {
      const payload = await data.value();
      console.log("[WoT Consumer] Evento SOLO SECO:", payload);
    });

    await thing.subscribeEvent("chuvaDetectada", async (data) => {
      const payload = await data.value();
      console.log("[WoT Consumer] Evento CHUVA DETETADA:", payload);
    });

    await thing.subscribeEvent("bombaAlterada", async (data) => {
      const payload = await data.value();
      console.log("[WoT Consumer] Evento BOMBA ALTERADA:", payload);
    });

    await thing.subscribeEvent("movimentoDetectado", async (data) => {
      const payload = await data.value();
      console.log("[WoT Consumer] Evento MOVIMENTO DETETADO:", payload);
    });

    await thing.subscribeEvent("buzzerAlterado", async (data) => {
      const payload = await data.value();
      console.log("[WoT Consumer] Evento BUZZER ALTERADO:", payload);
    });
  } catch (err) {
    console.error("[WoT Consumer] Erro ao subscrever eventos:", err.message);
  }

  /****************************************************
   * 6) Invocar ações (exemplo de demonstração)
   ****************************************************/
  async function ligarBomba() {
    try {
      await thing.invokeAction("ligarBomba");
      console.log("[WoT Consumer] Ação: bomba ligada");
    } catch (err) {
      console.error("[WoT Consumer] Erro ao ligar bomba:", err.message);
    }
  }

  async function desligarBomba() {
    try {
      await thing.invokeAction("desligarBomba");
      console.log("[WoT Consumer] Ação: bomba desligada");
    } catch (err) {
      console.error("[WoT Consumer] Erro ao desligar bomba:", err.message);
    }
  }

  // Exemplos de demonstração (podes remover em produção)
  setTimeout(ligarBomba, 8000);
  setTimeout(desligarBomba, 15000);
}

iniciarConsumer().catch((err) => {
  console.error("[WoT Consumer] Falha fatal ao iniciar:", err);
  process.exit(1);
});
