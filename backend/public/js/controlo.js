/****************************************************
 * CONTROLO — Agricultura Inteligente
 * Controlar bomba + buzzer (estado + modo) via SSE/REST
 ****************************************************/

console.log("[Controlo] A iniciar...");

/****************************************************
 * 1) ELEMENTOS DO DOM
 ****************************************************/
const avisoPermissao   = document.getElementById("aviso-permissao");
const conteudoControlo = document.getElementById("conteudo-controlo");

const sessionUser  = document.getElementById("session-user");
const btnLogout    = document.getElementById("btn-logout");

const alertList    = document.getElementById("alert-list");

// Referências genéricas para bomba e buzzer, para evitar duplicar código
const atuadoresUI = {
  bomba: {
    badge: document.getElementById("bomba-badge"),
    modo:  document.getElementById("bomba-modo"),
    meta:  document.getElementById("bomba-meta"),
    btnOn: document.getElementById("btn-bomba-on"),
    btnOff: document.getElementById("btn-bomba-off"),
    btnAuto: document.getElementById("btn-bomba-auto"),
    btnManual: document.getElementById("btn-bomba-manual"),
  },
  buzzer: {
    badge: document.getElementById("buzzer-badge"),
    modo:  document.getElementById("buzzer-modo"),
    meta:  document.getElementById("buzzer-meta"),
    btnOn: document.getElementById("btn-buzzer-on"),
    btnOff: document.getElementById("btn-buzzer-off"),
    btnAuto: document.getElementById("btn-buzzer-auto"),
    btnManual: document.getElementById("btn-buzzer-manual"),
  }
};

/****************************************************
 * 2) VERIFICAR SESSÃO — decide o que mostrar
 ****************************************************/
async function iniciar() {
  try {
    const sessao = await API.verificarSessao();
    const autenticado = sessao && sessao.ok && sessao.user;

    if (!autenticado) {
      avisoPermissao.hidden = false;
      conteudoControlo.hidden = true;
      return;
    }

    avisoPermissao.hidden = true;
    conteudoControlo.hidden = false;

    if (sessionUser) sessionUser.textContent = sessao.user.email || sessao.user.nome || "autenticado";
    if (btnLogout) btnLogout.hidden = false;

    await carregarEstadoInicial();

  } catch (err) {
    console.error("[Controlo] Falha ao verificar sessão:", err);
    avisoPermissao.hidden = false;
    conteudoControlo.hidden = true;
  }
}

if (btnLogout) {
  btnLogout.onclick = async () => {
    await API.logout();
    window.location.href = "index.html";
  };
}

/****************************************************
 * 3) Atualizar UI de um atuador a partir de dados
 ****************************************************/
function atualizarUI(nome, { estado, modo, atualizado_por, timestamp }) {
  const ui = atuadoresUI[nome];
  if (!ui) return;

  // Aceita estado como string "on"/"off" ou boolean (compatibilidade com SSE antigo)
  const ligado = estado === "on" || estado === true;

  ui.badge.textContent = ligado ? "ligado" : "desligado";
  ui.badge.classList.toggle("badge-on", ligado);

  if (modo) ui.modo.textContent = modo;

  const quando = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();
  const autor = atualizado_por ? ` por ${atualizado_por}` : "";
  ui.meta.textContent = `Última alteração${autor} em ${quando}`;
}

/****************************************************
 * 4) SSE — eventos em tempo real
 ****************************************************/
const eventos = new EventSource('/events');

eventos.onmessage = (ev) => {
  let evento;
  try {
    evento = JSON.parse(ev.data);
  } catch (err) {
    console.error("[Controlo] Evento SSE inválido:", err);
    return;
  }

  // Alertas do sistema (ex: solo seco, chuva detetada)
  if (evento.tipo === "alarme") {
    const li = document.createElement("li");
    li.className = "muted small";
    li.textContent = `⚠ ${evento.dados?.mensagem || "Alerta"} (${evento.dados?.valor ?? ""})`;
    alertList.prepend(li);
    return;
  }

  // Estado/modo de bomba ou buzzer
  if (evento.tipo === "bomba" || evento.tipo === "buzzer") {
    atualizarUI(evento.tipo, evento);
  }
};

eventos.onerror = (err) => {
  console.error("[Controlo] Erro na ligação SSE:", err);
};

/****************************************************
 * 5) Ligar handlers de botões (genérico para os 2 atuadores)
 ****************************************************/
function ligarHandlers(nome) {
  const ui = atuadoresUI[nome];

  ui.btnOn.onclick = async () => {
    try {
      await API.ligarAtuador(nome, "on");
    } catch (err) {
      console.error(`[Controlo] Falha ao ligar ${nome}:`, err);
    }
  };

  ui.btnOff.onclick = async () => {
    try {
      await API.ligarAtuador(nome, "off");
    } catch (err) {
      console.error(`[Controlo] Falha ao desligar ${nome}:`, err);
    }
  };

  ui.btnAuto.onclick = async () => {
    try {
      const res = await API.setModoAtuador(nome, "auto");
      if (res?.ok) ui.modo.textContent = "auto";
    } catch (err) {
      console.error(`[Controlo] Falha ao definir modo automático (${nome}):`, err);
    }
  };

  ui.btnManual.onclick = async () => {
    try {
      const res = await API.setModoAtuador(nome, "manual");
      if (res?.ok) ui.modo.textContent = "manual";
    } catch (err) {
      console.error(`[Controlo] Falha ao definir modo manual (${nome}):`, err);
    }
  };
}

ligarHandlers("bomba");
ligarHandlers("buzzer");

/****************************************************
 * 6) Estado inicial de bomba + buzzer
 ****************************************************/
async function carregarEstadoInicial() {
  for (const nome of ["bomba", "buzzer"]) {
    try {
      const dados = await API.getAtuador(nome);
      atualizarUI(nome, dados);
    } catch (err) {
      console.error(`[Controlo] Falha ao carregar estado de ${nome}:`, err);
      atuadoresUI[nome].badge.textContent = "desconhecido";
    }
  }
}

/****************************************************
 * 7) Arranque
 ****************************************************/
iniciar();
