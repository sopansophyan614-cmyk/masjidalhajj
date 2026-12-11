const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

function validateSantriPayload(body) {
  const nama = String(body.nama || '').trim();
  const kelompok = String(body.kelompok || '').trim();
  const nama_ortu = String(body.nama_ortu || '').trim();
  const no_wa_ortu = String(body.no_wa_ortu || '').trim();

  if (!nama || !kelompok || !nama_ortu || !no_wa_ortu) {
    return {
      error: 'Nama santri, kelompok/kelas, nama orang tua, dan nomor WhatsApp wajib diisi.',
    };
  }

  const digits = no_wa_ortu.replace(/\D/g, '');
  if (digits.length < 9 || digits.length > 15) {
    return {
      error: 'Nomor WhatsApp orang tua tidak valid (harus 9–15 digit angka).',
    };
  }

  return { data: { nama, kelompok, nama_ortu, no_wa_ortu } };
}

// GET /api/santri?q=...
router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim();

  const baseQuery = `
    SELECT
      s.id,
      s.nama,
      s.kelompok,
      s.nama_ortu,
      s.no_wa_ortu,
      s.created_at,
      COUNT(st.id) AS total_setoran,
      MAX(st.tanggal) AS setoran_terakhir
    FROM santri s
    LEFT JOIN setoran st ON st.santri_id = s.id
  `;

  let rows;
  if (q) {
    const like = `%${q}%`;
    rows = db
      .prepare(
        `${baseQuery}
         WHERE s.nama LIKE ? OR s.kelompok LIKE ? OR s.nama_ortu LIKE ?
         GROUP BY s.id
         ORDER BY s.nama ASC`
      )
      .all(like, like, like);
  } else {
    rows = db
      .prepare(`${baseQuery} GROUP BY s.id ORDER BY s.nama ASC`)
      .all();
  }

  res.json({ data: rows });
});

// GET /api/santri/:id
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const santri = db.prepare('SELECT * FROM santri WHERE id = ?').get(id);
  if (!santri) {
    return res.status(404).json({ error: 'Data santri tidak ditemukan.' });
  }

  const riwayat = db
    .prepare(
      `SELECT st.*, u.nama AS nama_ustadz
       FROM setoran st
       JOIN ustadz u ON u.id = st.ustadz_id
       WHERE st.santri_id = ?
       ORDER BY st.tanggal DESC, st.id DESC`
    )
    .all(id);

  res.json({ data: { santri, riwayat } });
});

// POST /api/santri
router.post('/', (req, res) => {
  const { error, data } = validateSantriPayload(req.body);
  if (error) return res.status(400).json({ error });

  const result = db
    .prepare(
      'INSERT INTO santri (nama, kelompok, nama_ortu, no_wa_ortu) VALUES (?, ?, ?, ?)'
    )
    .run(data.nama, data.kelompok, data.nama_ortu, data.no_wa_ortu);

  const created = db
    .prepare('SELECT * FROM santri WHERE id = ?')
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ data: created });
});

// PUT /api/santri/:id
router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM santri WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Data santri tidak ditemukan.' });
  }

  const { error, data } = validateSantriPayload(req.body);
  if (error) return res.status(400).json({ error });

  db.prepare(
    'UPDATE santri SET nama = ?, kelompok = ?, nama_ortu = ?, no_wa_ortu = ? WHERE id = ?'
  ).run(data.nama, data.kelompok, data.nama_ortu, data.no_wa_ortu, id);

  const updated = db.prepare('SELECT * FROM santri WHERE id = ?').get(id);
  res.json({ data: updated });
});

// DELETE /api/santri/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM santri WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Data santri tidak ditemukan.' });
  }
  res.json({ ok: true });
});

module.exports = router;
