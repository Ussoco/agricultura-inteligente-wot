/****************************************************
 * HISTÓRICO — Agricultura Inteligente
 * Listar leituras + apagar histórico (só admin)
 ****************************************************/

console.log("[Histórico] A iniciar...");

/****************************************************
 * 1) ELEMENTOS DO DOM
 ****************************************************/
const avisoPermissao   = document.getElementById("aviso-permissao");
const conteudoHistorico = document.getElementById("conteudo-historico");

const sessionUser = document.getElementById("session-user");
const btnLogout    = document.getElementById("btn-logout");

const tbodyHistorico = document.getElementById("tbody-historico");
const btnApagar = document.getElementById("btn-apagar-historico");
const feedback = document.getElementById("historico-feedback");

/****************************************************
 * 2) VERIFICAR SESSÃO
 ****************************************************/
async function iniciar() {
  try {
    const sessao = await API.verificarSessao();
    const autenticado = sessao && sessao.ok && sessao.user;

    if (!autenticado) {
      avisoPermissao.hidden = false;
      conteudoHistorico.hidden = true;
      return;
    }

    avisoPermissao.hidden = true;
    conteudoHistorico.hidden = false;

    if (sessionUser) sessionUser.textContent = sessao.user.email || sessao.user.nome || "autenticado";
    if (btnLogout) btnLogout.hidden = false;

    // Só admin pode apagar o histórico
    if (sessao.user.role === "admin") {
      btnApagar.hidden = false;
    }

    await carregarHistorico();

  } catch (err) {
    console.error("[Histórico] Falha ao verificar sessão:", err);
    avisoPermissao.hidden = false;
    conteudoHistorico.hidden = true;
  }
}

if (btnLogout) {
  btnLogout.onclick = async () => {
    await API.logout();
    window.location.href = "index.html";
  };
}

/****************************************************
 * 3) CARREGAR HISTÓRICO
 ****************************************************/
async function carregarHistorico() {
  tbodyHistorico.innerHTML = `<tr><td colspan="6" class="muted" style="padding:14px;">A carregar...</td></tr>`;

  try {
    const registos = await API.getHistorico(100);

    if (!Array.isArray(registos) || registos.length === 0) {
      tbodyHistorico.innerHTML = `<tr><td colspan="6" class="muted" style="padding:14px;">Sem registos.</td></tr>`;
      return;
    }

    tbodyHistorico.innerHTML = registos.map(r => `
      <tr>
        <td style="padding:8px;">${r.timestamp ? new Date(r.timestamp).toLocaleString() : "—"}</td>
        <td style="padding:8px;">${formatar(r.temperaturaAr)}</td>
        <td style="padding:8px;">${formatar(r.humidadeAr)}</td>
        <td style="padding:8px;">${formatar(r.solo)}</td>
        <td style="padding:8px;">${formatar(r.chuva)}</td>
        <td style="padding:8px;">${r.movimento ? "Sim" : "Não"}</td>
      </tr>
    `).join("");

  } catch (err) {
    console.error("[Histórico] Falha ao carregar histórico:", err);
    tbodyHistorico.innerHTML = `<tr><td colspan="6" class="muted" style="padding:14px;">Erro ao carregar histórico.</td></tr>`;
  }
}

function formatar(valor) {
  return valor == null ? "—" : Number(valor).toFixed(1);
}

/****************************************************
 * 4) APAGAR HISTÓRICO (só admin)
 ****************************************************/
if (btnApagar) {
  btnApagar.onclick = async () => {
    const confirmar = window.confirm(
      "Tens a certeza que queres apagar TODO o histórico de leituras? Esta ação não pode ser desfeita."
    );
    if (!confirmar) return;

    feedback.textContent = "A apagar...";

    try {
      const res = await fetch('/api/sensores/historico', { method: 'DELETE' });
      const dados = await res.json();

      if (dados.ok) {
        feedback.textContent = `Histórico apagado (${dados.apagados ?? 0} registos removidos).`;
        await carregarHistorico();
      } else {
        feedback.textContent = "Não foi possível apagar o histórico.";
      }
    } catch (err) {
      console.error("[Histórico] Falha ao apagar histórico:", err);
      feedback.textContent = "Erro de ligação ao servidor.";
    }
  };
}

/****************************************************
 * 5) Arranque
 ****************************************************/
iniciar();
