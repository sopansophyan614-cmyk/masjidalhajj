const express = require('express');
const { db } = require('../db');
const {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  hashPassword,
  verifyPassword,
  createSessionToken,
  requireAuth,
} = require('../auth');

const router = express.Router();

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
  });
}

// POST /api/auth/login
router.post('/login', (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password wajib diisi.' });
  }

  const ustadz = db
    .prepare('SELECT id, nama, username, password_hash FROM ustadz WHERE username = ?')
    .get(username);

  if (!ustadz || !verifyPassword(password, ustadz.password_hash)) {
    return res.status(401).json({ error: 'Username atau password salah.' });
  }

  const token = createSessionToken({
    id: ustadz.id,
    nama: ustadz.nama,
    username: ustadz.username,
  });

  setSessionCookie(res, token);
  res.json({
    ustadz: {
      id: ustadz.id,
      nama: ustadz.nama,
      username: ustadz.username,
    },
  });
});

// POST /api/auth/logout
router.post('/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ ustadz: req.ustadz });
});

// GET /api/auth/ustadz - Daftar pengajar Masjid Al-Hajj
router.get('/ustadz', requireAuth, (_req, res) => {
  const rows = db
    .prepare('SELECT id, nama, username, created_at FROM ustadz ORDER BY id ASC')
    .all();
  res.json({ data: rows });
});

// POST /api/auth/ustadz - Tambah akun pengajar baru
router.post('/ustadz', requireAuth, (req, res) => {
  const nama = String(req.body.nama || '').trim();
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!nama || !username || password.length < 6) {
    return res.status(400).json({
      error: 'Nama, username, dan password (minimal 6 karakter) wajib diisi.',
    });
  }

  if (!/^[a-z0-9_.-]+$/.test(username)) {
    return res.status(400).json({
      error: 'Username hanya boleh berisi huruf kecil, angka, titik, atau garis bawah.',
    });
  }

  const existing = db.prepare('SELECT id FROM ustadz WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ error: 'Username tersebut sudah digunakan.' });
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare('INSERT INTO ustadz (nama, username, password_hash) VALUES (?, ?, ?)')
    .run(nama, username, passwordHash);

  res.status(201).json({
    data: {
      id: Number(result.lastInsertRowid),
      nama,
      username,
    },
  });
});

module.exports = router;
