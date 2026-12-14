const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

const SETORAN_SELECT = `
  SELECT
    st.*,
    s.nama AS nama_santri,
    s.kelompok AS kelompok_santri,
    s.nama_ortu,
    s.no_wa_ortu,
    CASE WHEN st.pembimbing IS NOT NULL AND st.pembimbing != '' THEN st.pembimbing ELSE u.nama END AS nama_ustadz
  FROM setoran st
  JOIN santri s ON s.id = st.santri_id
  JOIN ustadz u ON u.id = st.ustadz_id
`;

// GET /api/setoran/dashboard
router.get('/dashboard', (_req, res) => {
  const totalSantri = db.prepare('SELECT COUNT(*) AS total FROM santri').get().total;
  const statsHariIni = db
    .prepare(
      `SELECT
         COUNT(*) AS total_hari_ini,
         COALESCE(SUM(CASE WHEN jenis = 'hafalan' THEN 1 ELSE 0 END), 0) AS hafalan_hari_ini,
         COALESCE(SUM(CASE WHEN jenis = 'bacaan' THEN 1 ELSE 0 END), 0) AS bacaan_hari_ini,
         COALESCE(SUM(CASE WHEN wa_sent = 1 THEN 1 ELSE 0 END), 0) AS wa_terkirim_hari_ini
       FROM setoran
       WHERE tanggal = date('now', 'localtime')`
    )
    .get();

  const terbaru = db
    .prepare(
      `${SETORAN_SELECT}
       ORDER BY st.tanggal DESC, st.id DESC
       LIMIT 8`
    )
    .all();

  res.json({
    data: {
      total_santri: totalSantri,
      ...statsHariIni,
      terbaru,
    },
  });
});

// GET /api/setoran?jenis=&santri_id=&wa_sent=
router.get('/', (req, res) => {
  const conditions = [];
  const params = [];

  if (req.query.jenis === 'hafalan' || req.query.jenis === 'bacaan') {
    conditions.push('st.jenis = ?');
    params.push(req.query.jenis);
  }

  if (req.query.santri_id) {
    conditions.push('st.santri_id = ?');
    params.push(Number(req.query.santri_id));
  }

  if (req.query.wa_sent === '0' || req.query.wa_sent === '1') {
    conditions.push('st.wa_sent = ?');
    params.push(Number(req.query.wa_sent));
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `${SETORAN_SELECT}
       ${whereClause}
       ORDER BY st.tanggal DESC, st.id DESC
       LIMIT 100`
    )
    .all(...params);

  res.json({ data: rows });
});

// POST /api/setoran
router.post('/', (req, res) => {
  const santriId = Number(req.body.santri_id);
  const jenis = String(req.body.jenis || '').trim();
  const suratAtauJilid = String(req.body.surat_atau_jilid || '').trim();
  const ayatAtauHalaman = String(req.body.ayat_atau_halaman || '').trim();
  const predikat = String(req.body.predikat || '').trim();
  const catatan = String(req.body.catatan || '').trim();
  const tanggal = String(req.body.tanggal || '').trim();
  const pembimbing = String(req.body.pembimbing || '').trim();

  if (!santriId || !['hafalan', 'bacaan'].includes(jenis)) {
    return res.status(400).json({ error: 'Pilih santri dan jenis setoran (hafalan/bacaan).' });
  }

  if (!suratAtauJilid || !ayatAtauHalaman || !predikat) {
    return res.status(400).json({
      error: 'Detail surat/jilid, ayat/halaman, dan predikat wajib diisi.',
    });
  }

  const santri = db.prepare('SELECT id FROM santri WHERE id = ?').get(santriId);
  if (!santri) {
    return res.status(404).json({ error: 'Santri tidak ditemukan.' });
  }

  const tanggalValid = /^\d{4}-\d{2}-\d{2}$/.test(tanggal)
    ? tanggal
    : new Date().toLocaleDateString('en-CA'); // format YYYY-MM-DD waktu lokal

  const result = db
    .prepare(
      `INSERT INTO setoran (
        santri_id, ustadz_id, tanggal, jenis, surat_atau_jilid,
        ayat_atau_halaman, predikat, catatan, pembimbing, wa_sent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
    )
    .run(
      santriId,
      req.ustadz.id,
      tanggalValid,
      jenis,
      suratAtauJilid,
      ayatAtauHalaman,
      predikat,
      catatan,
      pembimbing
    );

  const created = db
    .prepare(`${SETORAN_SELECT} WHERE st.id = ?`)
    .get(Number(result.lastInsertRowid));

  res.status(201).json({ data: created });
});

// PATCH /api/setoran/:id/wa-sent
router.patch('/:id/wa-sent', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('UPDATE setoran SET wa_sent = 1 WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Data setoran tidak ditemukan.' });
  }
  const updated = db.prepare(`${SETORAN_SELECT} WHERE st.id = ?`).get(id);
  res.json({ data: updated });
});

// DELETE /api/setoran/:id
router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  const result = db.prepare('DELETE FROM setoran WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Data setoran tidak ditemukan.' });
  }
  res.json({ ok: true });
});

module.exports = router;
