/****************************************************
 * THING DIRECTORY — AGRICULTURA INTELIGENTE
 * Diretório WoT para registo e descoberta de TDs
 ****************************************************/

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 8080;

// Armazena TDs em memória (id → TD)
const things = new Map();

app.use(cors());
app.use(express.json());

/****************************************************
 * LISTAR TODAS AS TDs
 ****************************************************/
app.get("/things", (req, res) => {
  const lista = Array.from(things.values());

  res.json({
    ok: true,
    total: lista.length,
    items: lista
  });
});

/****************************************************
 * OBTER TD POR ID
 ****************************************************/
app.get("/things/:id", (req, res) => {
  const id = req.params.id;

  if (!things.has(id)) {
    return res.status(404).json({
      ok: false,
      message: "Thing não encontrado."
    });
  }

  res.json({
    ok: true,
    thing: things.get(id)
  });
});

/****************************************************
 * PESQUISAR TD POR TIPO (ex: Sensor, Actuator)
 ****************************************************/
app.get("/search", (req, res) => {
  const tipo = req.query.type;

  if (!tipo) {
    return res.status(400).json({
      ok: false,
      message: "Parâmetro 'type' é obrigatório."
    });
  }

  const resultados = Array.from(things.values()).filter(td =>
    td["@type"]?.includes(tipo)
  );

  res.json({
    ok: true,
    count: resultados.length,
    results: resultados
  });
});

/****************************************************
 * REGISTAR / ATUALIZAR TD
 ****************************************************/
app.post("/things", (req, res) => {
  const { id, td } = req.body;

  if (!id || !td) {
    return res.status(400).json({
      ok: false,
      message: 'Campos "id" e "td" são obrigatórios.'
    });
  }

  // Validação mínima WoT TD
  if (!td["@context"] || !td.title || !td.id) {
    return res.status(400).json({
      ok: false,
      message: "TD inválida: faltam campos obrigatórios (@context, title, id)."
    });
  }

  things.set(id, td);

  console.log(`[Thing Directory] TD registada/atualizada: ${id}`);

  res.json({
    ok: true,
    message: "Thing registado/atualizado com sucesso.",
    id
  });
});

/****************************************************
 * REMOVER TD
 ****************************************************/
app.delete("/things/:id", (req, res) => {
  const id = req.params.id;

  if (!things.has(id)) {
    return res.status(404).json({
      ok: false,
      message: "Thing não encontrado."
    });
  }

  things.delete(id);

  console.log(`[Thing Directory] TD removida: ${id}`);

  res.json({
    ok: true,
    message: "Thing removido com sucesso.",
    id
  });
});

/****************************************************
 * HEALTHCHECK
 ****************************************************/
app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "thing-directory",
    version: "1.0.0",
    wot: "W3C WoT TD 1.1",
    total_things: things.size
  });
});

/****************************************************
 * INICIAR SERVIDOR
 ****************************************************/
app.listen(PORT, () => {
  console.log(`[Thing Directory] a ouvir em http://localhost:${PORT}`);
});
