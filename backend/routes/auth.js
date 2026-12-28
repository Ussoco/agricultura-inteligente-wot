const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { getDB } = require('../db/database');

const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'wot_agri_ipbeja_2026_secret';

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.json({ ok: false, message: 'Campos obrigatórios' });

  const db = getDB();
  const user = db.prepare('SELECT * FROM utilizadores WHERE email = ?').get(email);
  if (!user)
    return res.json({ ok: false, message: 'Utilizador não encontrado' });

  const valido = await bcrypt.compare(password, user.password);
  if (!valido)
    return res.json({ ok: false, message: 'Password incorreta' });

  const token = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    SECRET,
    { expiresIn: '8h' }
  );

  res.cookie('token', token, { httpOnly: true, maxAge: 8 * 60 * 60 * 1000 });
  res.json({
    ok: true,
    token,
    user: { id: user.id, email: user.email, role: user.role, nome: user.nome }
  });
});

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { nome = 'Utilizador', email, password, role = 'viewer' } = req.body;
  if (!email || !password)
    return res.json({ ok: false, message: 'Campos obrigatórios' });

  const db = getDB();
  try {
    const hash = await bcrypt.hash(password, 10);
    db.prepare(
      'INSERT INTO utilizadores (nome, email, password, role) VALUES (?, ?, ?, ?)'
    ).run(nome, email, hash, role);
    res.json({ ok: true, message: 'Utilizador criado' });
  } catch (err) {
    console.error('[Auth] Erro ao registar utilizador:', err.message);
    res.json({ ok: false, message: 'Email já existe.' });
  }
});

// GET /api/auth/session
router.get('/session', (req, res) => {
  const token = req.cookies?.token
    || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.json({ ok: false });
  try {
    const user = jwt.verify(token, SECRET);
    res.json({ ok: true, user });
  } catch {
    res.json({ ok: false });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

// GET /api/auth/utilizadores
router.get('/utilizadores', (req, res) => {
  const token = req.cookies?.token
    || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.json([]);
  try {
    const user = jwt.verify(token, SECRET);
    if (user.role !== 'admin') return res.json([]);
    const db = getDB();
    res.json(db.prepare(
      'SELECT id, nome, email, role, criado_em FROM utilizadores ORDER BY criado_em'
    ).all());
  } catch {
    res.json([]);
  }
});

// PATCH /api/auth/utilizadores/:id — mudar o papel (role) de um utilizador
router.patch('/utilizadores/:id', (req, res) => {
  const token = req.cookies?.token
    || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ ok: false });

  try {
    const user = jwt.verify(token, SECRET);
    if (user.role !== 'admin') return res.status(403).json({ ok: false });

    const { role } = req.body;
    const papeisValidos = ['admin', 'operator', 'viewer'];
    if (!papeisValidos.includes(role)) {
      return res.status(400).json({ ok: false, message: 'Papel inválido' });
    }

    const db = getDB();
    db.prepare('UPDATE utilizadores SET role = ? WHERE id = ?').run(role, req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(401).json({ ok: false });
  }
});

// DELETE /api/auth/utilizadores/:id
router.delete('/utilizadores/:id', (req, res) => {
  const token = req.cookies?.token
    || req.headers.authorization?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ ok: false });
  try {
    const user = jwt.verify(token, SECRET);
    if (user.role !== 'admin') return res.status(403).json({ ok: false });

    // Impede o admin de se apagar a si próprio (evita ficar sem acesso)
    if (String(user.id) === String(req.params.id)) {
      return res.status(400).json({ ok: false, message: 'Não podes apagar a tua própria conta.' });
    }

    const db = getDB();
    db.prepare('DELETE FROM utilizadores WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  } catch {
    res.status(401).json({ ok: false });
  }
});

module.exports = router;
