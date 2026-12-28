// api.js — Biblioteca de comunicação REST + SSE

const API = {

  // -----------------------------
  // Sessão / Autenticação
  // -----------------------------
  async login(email, password) {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    return res.json();
  },

  async criarAdmin() {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: "admin@agri.pt",
        password: "admin123",
        role: "admin"
      })
    });
    return res.json();
  },

  async verificarSessao() {
    const res = await fetch('/api/auth/session');
    return res.json();
  },

  async logout() {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    return res.json();
  },

  // -----------------------------
  // Utilizadores
  // -----------------------------
  async listarUtilizadores() {
    const res = await fetch('/api/auth/utilizadores');
    return res.json();
  },

  async registarUtilizador(nome, email, password, role) {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, email, password, role })
    });
    return res.json();
  },

  async apagarUtilizador(id) {
    const res = await fetch(`/api/auth/utilizadores/${id}`, {
      method: 'DELETE'
    });
    return res.json();
  },

  async atualizarPapelUtilizador(id, role) {
    const res = await fetch(`/api/auth/utilizadores/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role })
    });
    return res.json();
  },

  // -----------------------------
  // Sensores
  // -----------------------------
  async getUltimaLeitura() {
    const res = await fetch('/api/sensores');
    return res.json();
  },

  async getHistorico(limite = 100) {
    const res = await fetch(`/api/sensores/historico?limite=${limite}`);
    return res.json();
  },

  // -----------------------------
  // Atuadores — genérico (nome: "bomba" | "buzzer")
  // -----------------------------
  async getAtuador(nome) {
    const res = await fetch(`/api/atuadores/${nome}`);
    return res.json();
  },

  async ligarAtuador(nome, estado) {
    const res = await fetch(`/api/atuadores/${nome}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado })
    });
    return res.json();
  },

  async setModoAtuador(nome, modo) {
    const res = await fetch(`/api/atuadores/${nome}/modo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ modo })
    });
    return res.json();
  },

  
  async ligarBomba(estado) {
    return API.ligarAtuador('bomba', estado);
  },

  async ligarAlarme(estado) {
    return API.ligarAtuador('buzzer', estado);
  }
};

// -----------------------------
// SSE — Eventos em tempo real
// -----------------------------
const eventosSSE = new EventSource('/events');

eventosSSE.onmessage = (event) => {
  const dados = JSON.parse(event.data);
  document.dispatchEvent(new CustomEvent('eventoSSE', { detail: dados }));
};
