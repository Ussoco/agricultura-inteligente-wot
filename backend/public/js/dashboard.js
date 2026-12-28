/****************************************************
 * DASHBOARD — Agricultura Inteligente
 * Login + métricas + gráfico em tempo real + bomba
 ****************************************************/

console.log("[Dashboard] A iniciar...");

/****************************************************
 * 1) ELEMENTOS DO DOM
 ****************************************************/
const connDot   = document.getElementById("conn-dot");
const connLabel = document.getElementById("conn-label");

const loginCard   = document.getElementById("login-card");
const setupBox    = document.getElementById("setup-box");
const setupFeedback = document.getElementById("setup-feedback");
const btnCriarAdmin = document.getElementById("btn-criar-admin");

const loginForm     = document.getElementById("login-form");
const loginEmail    = document.getElementById("login-email");
const loginPassword = document.getElementById("login-password");
const loginFeedback = document.getElementById("login-feedback");

const dashboardContent = document.getElementById("dashboard-content");

const sessionUser = document.getElementById("session-user");
const btnLogout    = document.getElementById("btn-logout");

const mTempAr     = document.getElementById("m-temp-ar");
const mTempArTime = document.getElementById("m-temp-ar-time");
const mHumAr      = document.getElementById("m-humidade-ar");
const mHumArTime   = document.getElementById("m-humidade-ar-time");
const mSolo       = document.getElementById("m-solo");
const mSoloTime    = document.getElementById("m-solo-time");
const mChuva      = document.getElementById("m-chuva");
const mChuvaTime   = document.getElementById("m-chuva-time");

const bombaBadge = document.getElementById("bomba-badge");
const bombaMeta  = document.getElementById("bomba-meta");
const btnBombaOn  = document.getElementById("btn-bomba-on");
const btnBombaOff = document.getElementById("btn-bomba-off");

const alertList = document.getElementById("alert-list");

const chartCanvas = document.getElementById("chart-realtime");

const MAX_PONTOS = 20;
let chart = null;

/****************************************************
 * 2) LIGAÇÃO SSE (criada em api.js) — estado da ligação
 ****************************************************/
function marcarLigado() {
  connDot.classList.add("dot-online");
  connDot.classList.remove("dot-offline");
  connLabel.textContent = "ligado ao gateway";
}

function marcarDesligado() {
  connDot.classList.remove("dot-online");
  connDot.classList.add("dot-offline");
  connLabel.textContent = "sem ligação";
}

/****************************************************
 * 3) FLUXO DE LOGIN / SETUP
 ****************************************************/
async function iniciar() {
  try {
    const sessao = await API.verificarSessao();
    if (sessao && sessao.ok && sessao.user) {
      mostrarDashboard(sessao.user);
    } else {
      mostrarLogin();
    }
  } catch (err) {
    console.error("[Dashboard] Falha ao verificar sessão:", err);
    mostrarLogin();
  }
}

function mostrarLogin() {
  loginCard.hidden = false;
  dashboardContent.hidden = true;
}

function mostrarDashboard(user) {
  loginCard.hidden = true;
  dashboardContent.hidden = false;

  if (sessionUser) sessionUser.textContent = user.email || user.nome || "autenticado";
  if (btnLogout) btnLogout.hidden = false;

  carregarDadosIniciais();
}

if (btnCriarAdmin) {
  btnCriarAdmin.onclick = async () => {
    setupFeedback.textContent = "A criar...";
    try {
      const res = await API.criarAdmin();
      setupFeedback.textContent = res.ok
        ? "Utilizador admin criado. Já podes entrar."
        : (res.message || "Não foi possível criar o utilizador.");
    } catch (err) {
      setupFeedback.textContent = "Erro de ligação ao servidor.";
      console.error("[Dashboard] Falha ao criar admin:", err);
    }
  };
}

if (loginForm) {
  loginForm.onsubmit = async (ev) => {
    ev.preventDefault();
    loginFeedback.textContent = "A entrar...";
    try {
      const res = await API.login(loginEmail.value, loginPassword.value);
      if (res.ok) {
        loginFeedback.textContent = "";
        mostrarDashboard(res.user);
      } else {
        loginFeedback.textContent = res.message || "Credenciais inválidas.";
      }
    } catch (err) {
      loginFeedback.textContent = "Erro de ligação ao servidor.";
      console.error("[Dashboard] Falha no login:", err);
    }
  };
}

if (btnLogout) {
  btnLogout.onclick = async () => {
    await API.logout();
    window.location.reload();
  };
}

/****************************************************
 * 4) MÉTRICAS — atualizar cartões
 ****************************************************/
function atualizarMetricas(leitura) {
  const agora = new Date().toLocaleTimeString();

  if (leitura.temperaturaAr != null) {
    mTempAr.textContent = Number(leitura.temperaturaAr).toFixed(1);
    mTempArTime.textContent = `atualizado às ${agora}`;
  }
  if (leitura.humidadeAr != null) {
    mHumAr.textContent = Number(leitura.humidadeAr).toFixed(1);
    mHumArTime.textContent = `atualizado às ${agora}`;
  }
  if (leitura.solo != null) {
    mSolo.textContent = Number(leitura.solo).toFixed(1);
    mSoloTime.textContent = `atualizado às ${agora}`;
  }
  if (leitura.chuva != null) {
    mChuva.textContent = Number(leitura.chuva).toFixed(1);
    mChuvaTime.textContent = `atualizado às ${agora}`;
  }
}

/****************************************************
 * 5) GRÁFICO — Temperatura / Humidade do solo / Chuva
 ****************************************************/
function criarGrafico(pontosIniciais) {
  const labels = pontosIniciais.map(p => new Date(p.timestamp).toLocaleTimeString());

  chart = new Chart(chartCanvas, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Temperatura do ar (°C)",
          data: pontosIniciais.map(p => p.temperaturaAr),
          borderColor: "#c0553a",
          backgroundColor: "transparent",
          tension: 0.3
        },
        {
          label: "Humidade do solo (%)",
          data: pontosIniciais.map(p => p.solo),
          borderColor: "#5a7d3a",
          backgroundColor: "transparent",
          tension: 0.3
        },
        {
          label: "Chuva (%)",
          data: pontosIniciais.map(p => p.chuva),
          borderColor: "#3a6f9c",
          backgroundColor: "rgba(58,111,156,0.08)",
          fill: true,
          tension: 0.3
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: {
        y: { beginAtZero: true }
      },
      plugins: {
        legend: { position: "top" }
      }
    }
  });
}

function adicionarPontoGrafico(leitura) {
  if (!chart) return;

  const label = new Date(leitura.timestamp || Date.now()).toLocaleTimeString();

  chart.data.labels.push(label);
  chart.data.datasets[0].data.push(leitura.temperaturaAr ?? null);
  chart.data.datasets[1].data.push(leitura.solo ?? null);
  chart.data.datasets[2].data.push(leitura.chuva ?? null);

  if (chart.data.labels.length > MAX_PONTOS) {
    chart.data.labels.shift();
    chart.data.datasets.forEach(ds => ds.data.shift());
  }

  chart.update();
}

/****************************************************
 * 6) BOMBA — estado + controlo
 ****************************************************/
function atualizarBombaUI({ estado, modo, atualizado_por, timestamp }) {
  const ligado = estado === "on" || estado === true;
  bombaBadge.textContent = ligado ? "ligada" : "desligada";

  const quando = timestamp ? new Date(timestamp).toLocaleString() : new Date().toLocaleString();
  const autor = atualizado_por ? ` por ${atualizado_por}` : "";
  const modoTxt = modo ? `Modo: ${modo} · ` : "";
  bombaMeta.textContent = `${modoTxt}última alteração${autor}`;
}

if (btnBombaOn) {
  btnBombaOn.onclick = async () => {
    try {
      await API.ligarAtuador("bomba", "on");
    } catch (err) {
      console.error("[Dashboard] Falha ao ligar bomba:", err);
    }
  };
}

if (btnBombaOff) {
  btnBombaOff.onclick = async () => {
    try {
      await API.ligarAtuador("bomba", "off");
    } catch (err) {
      console.error("[Dashboard] Falha ao desligar bomba:", err);
    }
  };
}

/****************************************************
 * 7) CARREGAR DADOS INICIAIS (após login)
 ****************************************************/
async function carregarDadosIniciais() {
  // Última leitura → métricas
  try {
    const leitura = await API.getUltimaLeitura();
    if (leitura && leitura.timestamp) atualizarMetricas(leitura);
  } catch (err) {
    console.error("[Dashboard] Falha ao obter última leitura:", err);
  }

  // Histórico → gráfico (últimos 20, em ordem cronológica)
  try {
    const historico = await API.getHistorico(MAX_PONTOS);
    const cronologico = [...historico].reverse();
    criarGrafico(cronologico);
  } catch (err) {
    console.error("[Dashboard] Falha ao obter histórico:", err);
    criarGrafico([]);
  }

  // Estado da bomba
  try {
    const dados = await API.getAtuador("bomba");
    atualizarBombaUI(dados);
  } catch (err) {
    console.error("[Dashboard] Falha ao obter estado da bomba:", err);
    bombaBadge.textContent = "desconhecido";
  }
}

/****************************************************
 * 8) EVENTOS SSE — atualizações em tempo real
 * (o EventSource já é criado em api.js; ouvimos o
 *  CustomEvent que ele despacha para o document)
 ****************************************************/
document.addEventListener("eventoSSE", (ev) => {
  const evento = ev.detail;
  marcarLigado();

  if (evento.tipo === "sensores") {
    // Suporta tanto o payload aninhado do MQTT (dados.dht22...)
    // como o formato plano já usado pela API REST
    const d = evento.dados || {};
    const leitura = {
      temperaturaAr: d.dht22?.temperatura ?? d.temperaturaAr ?? null,
      humidadeAr:    d.dht22?.humidade   ?? d.humidadeAr    ?? null,
      solo:          d.solo?.humidade_pct ?? d.solo          ?? null,
      chuva:         d.chuva?.intensidade ?? d.chuva         ?? null,
      timestamp: new Date().toISOString()
    };
    atualizarMetricas(leitura);
    adicionarPontoGrafico(leitura);
  }

  if (evento.tipo === "bomba") {
    atualizarBombaUI(evento);
  }

  if (evento.tipo === "alarme") {
    const li = document.createElement("li");
    li.className = "muted small";
    li.textContent = `⚠ ${evento.dados?.mensagem || "Alerta"} (${evento.dados?.valor ?? ""})`;
    alertList.prepend(li);
  }
});

/****************************************************
 * 9) Arranque
 ****************************************************/
marcarDesligado();
iniciar();
