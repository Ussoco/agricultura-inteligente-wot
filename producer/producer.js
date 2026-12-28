/****************************************************
 * PRODUCER WoT — AGRICULTURA INTELIGENTE
 * Exposição de uma Thing real via node-wot (Eclipse Thingweb)
 *
 * A definição da Thing é COMPOSTA a partir das quatro TDs
 * granulares carregadas por thing.js (solo, clima, atuadores,
 * seguranca).
 ****************************************************/

const { Servient } = require("@node-wot/core");
const { HttpServer } = require("@node-wot/binding-http");
const tds = require("./thing"); // { solo, clima, atuadores, seguranca }

const PORT = process.env.WOT_PORT || 3001;
const BACKEND_URL = process.env.BACKEND_URL || "http://backend:3000";

/****************************************************
 * 1) Construir o modelo da Thing a partir das 4 TDs
 *    granulares composição.
 ****************************************************/
function construirModeloThing() {
  return {
    "@context": "https://www.w3.org/2022/wot/td/v1.1",
    title: "Estacao_Agricola_Inteligente",
    id: "urn:dev:wot:agri:estacao-01",
    description:
      "Estação de Agricultura Inteligente — composição das Things de solo, clima, atuadores e segurança.",

    properties: {
      // vindas de td-clima.json
      temperaturaAr: tds.clima.properties.temperaturaAr,
      humidadeAr: tds.clima.properties.humidadeAr,
      chuva: tds.clima.properties.chuva,

      // vindas de td-solo.json
      humidadeSolo: tds.solo.properties.humidadeSolo,

      // vindas de td-atuadores.json
      estadoBomba: tds.atuadores.properties.estadoBomba,
      modoBomba: tds.atuadores.properties.modoBomba,

      // vindas de td-seguranca.json (PIR + buzzer)
      movimento: tds.seguranca.properties.movimento,
      estadoBuzzer: tds.seguranca.properties.estadoBuzzer,
      modoBuzzer: tds.seguranca.properties.modoBuzzer
    },

    actions: {
      ligarBomba: tds.atuadores.actions.ligarBomba,
      desligarBomba: tds.atuadores.actions.desligarBomba,
      ligarBuzzer: tds.seguranca.actions.ligarBuzzer,
      desligarBuzzer: tds.seguranca.actions.desligarBuzzer
    },

    events: {
      soloSeco: tds.solo.events.soloSeco,
      chuvaDetectada: tds.clima.events.chuvaDetectada,
      bombaAlterada: tds.atuadores.events.bombaAlterada,
      movimentoDetectado: tds.seguranca.events.movimentoDetectado,
      buzzerAlterado: tds.seguranca.events.buzzerAlterado
    }
  };
}

/****************************************************
 * 2) Cliente HTTP simples para consultar/atuar no backend
 ****************************************************/
async function getUltimaLeitura() {
  const res = await fetch(`${BACKEND_URL}/api/sensores`);
  if (!res.ok) throw new Error(`GET /api/sensores → ${res.status}`);
  return res.json();
}

async function getEstadoAtuador(nome) {
  const res = await fetch(`${BACKEND_URL}/api/atuadores/${nome}`);
  if (!res.ok) throw new Error(`GET /api/atuadores/${nome} → ${res.status}`);
  return res.json();
}

async function comandarAtuador(nome, estado) {
  const res = await fetch(`${BACKEND_URL}/api/atuadores/${nome}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ estado })
  });
  if (!res.ok) throw new Error(`POST /api/atuadores/${nome} → ${res.status}`);
  return res.json();
}

/****************************************************
 * 3) Iniciar o Servient WoT
 ****************************************************/
async function iniciar() {
  console.log("[WoT Producer] A iniciar Servient...");

  const servient = new Servient();

  // IMPORTANTE: sem "hostname", o node-wot anuncia nos "forms" da TD
  // o IP interno do container (ex: 172.19.0.5), que muda sempre que
  // o container é recriado — quebrando as leituras/ações do Consumer
  // até este também ser reiniciado. Ao fixar o hostname para o nome
  // do serviço Docker ("producer"), os forms passam a apontar sempre
  // para um endereço estável dentro da rede "agri-net".
  servient.addServer(
    new HttpServer({ port: Number(PORT), hostname: process.env.WOT_HOSTNAME || "producer" })
  );

  const WoT = await servient.start();
  console.log(`[WoT Producer] Servient ativo na porta ${PORT}`);

  const thing = await WoT.produce(construirModeloThing());

  /****************************************************
   * 4) Handlers de leitura de propriedades
   ****************************************************/
  thing.setPropertyReadHandler("temperaturaAr", async () => {
    const leitura = await getUltimaLeitura();
    return leitura.temperaturaAr;
  });

  thing.setPropertyReadHandler("humidadeAr", async () => {
    const leitura = await getUltimaLeitura();
    return leitura.humidadeAr;
  });

  thing.setPropertyReadHandler("chuva", async () => {
    const leitura = await getUltimaLeitura();
    return leitura.chuva;
  });

  thing.setPropertyReadHandler("humidadeSolo", async () => {
    const leitura = await getUltimaLeitura();
    return leitura.solo;
  });

  
  thing.setPropertyReadHandler("estadoBomba", async () => {
    const bomba = await getEstadoAtuador("bomba");
    return bomba.estado;
  });

  thing.setPropertyReadHandler("modoBomba", async () => {
    const bomba = await getEstadoAtuador("bomba");
    return bomba.modo;
  });

  thing.setPropertyReadHandler("movimento", async () => {
    const leitura = await getUltimaLeitura();
    return Boolean(leitura.movimento);
  });

  thing.setPropertyReadHandler("estadoBuzzer", async () => {
    const buzzer = await getEstadoAtuador("buzzer");
    return buzzer.estado;
  });

  thing.setPropertyReadHandler("modoBuzzer", async () => {
    const buzzer = await getEstadoAtuador("buzzer");
    return buzzer.modo;
  });

  /****************************************************
   * 5) Handlers de ações
   ****************************************************/
  thing.setActionHandler("ligarBomba", async () => {
    await comandarAtuador("bomba", "on");
    console.log("[WoT Producer] Ação ligarBomba invocada");
    return undefined;
  });

  thing.setActionHandler("desligarBomba", async () => {
    await comandarAtuador("bomba", "off");
    console.log("[WoT Producer] Ação desligarBomba invocada");
    return undefined;
  });

  thing.setActionHandler("ligarBuzzer", async () => {
    await comandarAtuador("buzzer", "on");
    console.log("[WoT Producer] Ação ligarBuzzer invocada");
    return undefined;
  });

  thing.setActionHandler("desligarBuzzer", async () => {
    await comandarAtuador("buzzer", "off");
    console.log("[WoT Producer] Ação desligarBuzzer invocada");
    return undefined;
  });

  /****************************************************
   * 6) Expor a Thing (TD passa a estar disponível em
   *    http://localhost:3001/estacao-agricola-esp32)
   ****************************************************/
  await thing.expose();
  console.log(
    `[WoT Producer] Thing exposta em http://localhost:${PORT}/${thing.getThingDescription().title}`
  );


  // "/properties/temperaturaAr". Usar para confirmar/corrigir
  const tdGerada = thing.getThingDescription();
  console.log(
    "[WoT Producer] DIAGNÓSTICO — forms de temperaturaAr:",
    JSON.stringify(tdGerada.properties?.temperaturaAr?.forms, null, 2)
  );
  console.log(
    "[WoT Producer] DIAGNÓSTICO — TD completa disponível em (primeiro form 'href' encontrado acima, sem o sufixo /properties/...)"
  );

  /****************************************************
   * 7) Emissão de eventos
   ****************************************************/
  let soloEstadoAnterior = null;
  let chuvaEstadoAnterior = null;
  let bombaEstadoAnterior = null;
  let buzzerEstadoAnterior = null;
  let movimentoEstadoAnterior = null;

  setInterval(async () => {
    try {
      const leitura = await getUltimaLeitura();

      const soloSeco = leitura.solo != null && leitura.solo > 60;
      if (soloSeco && soloEstadoAnterior === false) {
        thing.emitEvent("soloSeco", {
          humidadeSolo: leitura.solo,
          limiteMinimo: 60,
          timestamp: new Date().toISOString()
        });
        console.log("[WoT Producer] Evento emitido: soloSeco");
      }
      soloEstadoAnterior = soloSeco;

      const chovendo = leitura.chuva != null && leitura.chuva > 60;
      if (chovendo && chuvaEstadoAnterior === false) {
        thing.emitEvent("chuvaDetectada", {
          intensidade: leitura.chuva,
          timestamp: new Date().toISOString()
        });
        console.log("[WoT Producer] Evento emitido: chuvaDetectada");
      }
      chuvaEstadoAnterior = chovendo;

      const movimentoDetetado = Boolean(leitura.movimento);
      if (movimentoDetetado && movimentoEstadoAnterior === false) {
        thing.emitEvent("movimentoDetectado", {
          presenca: true,
          timestamp: new Date().toISOString()
        });
        console.log("[WoT Producer] Evento emitido: movimentoDetectado");
      }
      movimentoEstadoAnterior = movimentoDetetado;

      const bomba = await getEstadoAtuador("bomba");
      if (bombaEstadoAnterior !== null && bomba.estado !== bombaEstadoAnterior) {
        thing.emitEvent("bombaAlterada", {
          estado: bomba.estado,
          timestamp: new Date().toISOString()
        });
        console.log("[WoT Producer] Evento emitido: bombaAlterada");
      }
      bombaEstadoAnterior = bomba.estado;

      const buzzer = await getEstadoAtuador("buzzer");
      if (buzzerEstadoAnterior !== null && buzzer.estado !== buzzerEstadoAnterior) {
        thing.emitEvent("buzzerAlterado", {
          estado: buzzer.estado,
          timestamp: new Date().toISOString()
        });
        console.log("[WoT Producer] Evento emitido: buzzerAlterado");
      }
      buzzerEstadoAnterior = buzzer.estado;
    } catch (err) {
      console.error("[WoT Producer] Erro no ciclo de vigilância:", err.message);
    }
  }, 5000);
}

iniciar().catch((err) => {
  console.error("[WoT Producer] Falha fatal ao iniciar:", err);
  process.exit(1);
});
