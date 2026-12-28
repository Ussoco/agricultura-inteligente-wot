/****************************************************
 * UTILIZADORES — Agricultura Inteligente
 * Criar, listar, mudar papel e apagar utilizadores (só admin)
 ****************************************************/

console.log("[Utilizadores] A iniciar...");

/****************************************************
 * 1) ELEMENTOS DO DOM
 ****************************************************/
const avisoPermissao        = document.getElementById("aviso-permissao");
const conteudoUtilizadores  = document.getElementById("conteudo-utilizadores");

const sessionUser = document.getElementById("session-user");
const btnLogout    = document.getElementById("btn-logout");

const formUtilizador = document.getElementById("form-utilizador");
const inputNome      = document.getElementById("u-nome");
const inputEmail     = document.getElementById("u-email");
const inputPassword  = document.getElementById("u-password");
const selectRole     = document.getElementById("u-role");
const formFeedback   = document.getElementById("form-feedback");

const tbodyUtilizadores = document.getElementById("tbody-utilizadores");

let utilizadorAtualId = null; // para impedir auto-apagar na UI

/****************************************************
 * 2) VERIFICAR SESSÃO — só admin pode aceder
 ****************************************************/
async function iniciar() {
  try {
    const sessao = await API.verificarSessao();
    const autenticado = sessao && sessao.ok && sessao.user;

    if (!autenticado || sessao.user.role !== "admin") {
      avisoPermissao.hidden = false;
      conteudoUtilizadores.hidden = true;
      return;
    }

    avisoPermissao.hidden = true;
    conteudoUtilizadores.hidden = false;

    utilizadorAtualId = sessao.user.id;

    if (sessionUser) sessionUser.textContent = sessao.user.email || sessao.user.nome || "autenticado";
    if (btnLogout) btnLogout.hidden = false;

    await carregarUtilizadores();

  } catch (err) {
    console.error("[Utilizadores] Falha ao verificar sessão:", err);
    avisoPermissao.hidden = false;
    conteudoUtilizadores.hidden = true;
  }
}

if (btnLogout) {
  btnLogout.onclick = async () => {
    await API.logout();
    window.location.href = "index.html";
  };
}

/****************************************************
 * 3) CRIAR UTILIZADOR
 ****************************************************/
formUtilizador.onsubmit = async (ev) => {
  ev.preventDefault();

  const nome = inputNome.value.trim();
  const email = inputEmail.value.trim();
  const password = inputPassword.value;
  const role = selectRole.value;

  if (!email || !password) {
    formFeedback.textContent = "Email e palavra-passe são obrigatórios.";
    return;
  }
  if (password.length < 6) {
    formFeedback.textContent = "A palavra-passe deve ter no mínimo 6 caracteres.";
    return;
  }

  formFeedback.textContent = "A criar utilizador...";

  try {
    const res = await API.registarUtilizador(nome || "Utilizador", email, password, role);

    if (res.ok) {
      formFeedback.textContent = "Utilizador criado com sucesso.";
      formUtilizador.reset();
      await carregarUtilizadores();
    } else {
      formFeedback.textContent = res.message || "Não foi possível criar o utilizador.";
    }
  } catch (err) {
    console.error("[Utilizadores] Falha ao criar utilizador:", err);
    formFeedback.textContent = "Erro de ligação ao servidor.";
  }
};

/****************************************************
 * 4) LISTAR UTILIZADORES EXISTENTES
 ****************************************************/
async function carregarUtilizadores() {
  tbodyUtilizadores.innerHTML = `<tr><td colspan="5" class="muted" style="padding:14px;">A carregar...</td></tr>`;

  try {
    const utilizadores = await API.listarUtilizadores();

    if (!Array.isArray(utilizadores) || utilizadores.length === 0) {
      tbodyUtilizadores.innerHTML = `<tr><td colspan="5" class="muted" style="padding:14px;">Sem utilizadores.</td></tr>`;
      return;
    }

    tbodyUtilizadores.innerHTML = utilizadores.map(u => `
      <tr data-id="${u.id}">
        <td style="padding:8px;">${escapeHtml(u.nome || "—")}</td>
        <td style="padding:8px;">${escapeHtml(u.email)}</td>
        <td style="padding:8px;">
          <select class="select-role" data-id="${u.id}" ${u.id === utilizadorAtualId ? "disabled" : ""}>
            <option value="viewer" ${u.role === "viewer" ? "selected" : ""}>Viewer</option>
            <option value="operator" ${u.role === "operator" ? "selected" : ""}>Operator</option>
            <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
          </select>
        </td>
        <td style="padding:8px;">${u.criado_em ? new Date(u.criado_em).toLocaleString() : "—"}</td>
        <td style="padding:8px;">
          ${u.id === utilizadorAtualId
            ? `<span class="muted small">(tu)</span>`
            : `<button class="btn-secondary btn-apagar-user" data-id="${u.id}" data-email="${escapeHtml(u.email)}">Apagar</button>`
          }
        </td>
      </tr>
    `).join("");

    ligarEventosLinha();

  } catch (err) {
    console.error("[Utilizadores] Falha ao listar utilizadores:", err);
    tbodyUtilizadores.innerHTML = `<tr><td colspan="5" class="muted" style="padding:14px;">Erro ao carregar utilizadores.</td></tr>`;
  }
}

/****************************************************
 * 5) EVENTOS POR LINHA — mudar papel / apagar
 ****************************************************/
function ligarEventosLinha() {
  // Mudar papel
  document.querySelectorAll(".select-role").forEach(select => {
    select.onchange = async () => {
      const id = select.dataset.id;
      const novoRole = select.value;

      select.disabled = true;
      try {
        const res = await API.atualizarPapelUtilizador(id, novoRole);
        if (!res.ok) {
          formFeedback.textContent = res.message || "Não foi possível mudar o papel.";
          await carregarUtilizadores(); // repõe valor anterior
        } else {
          formFeedback.textContent = "Papel atualizado.";
        }
      } catch (err) {
        console.error("[Utilizadores] Falha ao mudar papel:", err);
        formFeedback.textContent = "Erro de ligação ao servidor.";
        await carregarUtilizadores();
      } finally {
        select.disabled = false;
      }
    };
  });

  // Apagar utilizador
  document.querySelectorAll(".btn-apagar-user").forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const email = btn.dataset.email;

      const confirmar = window.confirm(`Tens a certeza que queres apagar o utilizador "${email}"? Esta ação não pode ser desfeita.`);
      if (!confirmar) return;

      btn.disabled = true;
      btn.textContent = "A apagar...";

      try {
        const res = await API.apagarUtilizador(id);
        if (res.ok) {
          formFeedback.textContent = `Utilizador "${email}" apagado.`;
          await carregarUtilizadores();
        } else {
          formFeedback.textContent = res.message || "Não foi possível apagar o utilizador.";
          btn.disabled = false;
          btn.textContent = "Apagar";
        }
      } catch (err) {
        console.error("[Utilizadores] Falha ao apagar utilizador:", err);
        formFeedback.textContent = "Erro de ligação ao servidor.";
        btn.disabled = false;
        btn.textContent = "Apagar";
      }
    };
  });
}

// Evita injeção de HTML a partir de dados do utilizador
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}

/****************************************************
 * 6) Arranque
 ****************************************************/
iniciar();
