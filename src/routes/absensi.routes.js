const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

const VALID_STATUSES = ['Hadir', 'Izin', 'Sakit', 'Alpa'];

// GET /api/absensi?tanggal=YYYY-MM-DD&program=...&halaqoh=...
router.get('/', (req, res) => {
  const tanggalRaw = String(req.query.tanggal || '').trim();
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tanggalRaw)
    ? tanggalRaw
    : new Date().toLocaleDateString('en-CA');
  const program = String(req.query.program || 'TPA Harian').trim() || 'TPA Harian';
  const halaqoh = String(req.query.halaqoh || '').trim();

  const whereHalaqoh = halaqoh ? 'WHERE s.kelompok = ?' : '';
  const params = halaqoh ? [tanggal, program, halaqoh] : [tanggal, program];

  const rows = db
    .prepare(
      `SELECT
         s.id AS santri_id,
         s.nama,
         s.kelompok,
         a.id AS absensi_id,
         a.status,
         COALESCE(a.catatan, '') AS catatan,
         CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END AS sudah_absen
       FROM santri s
       LEFT JOIN absensi a
         ON a.santri_id = s.id
        AND a.tanggal = ?
        AND a.program = ?
       ${whereHalaqoh}
       ORDER BY s.nama ASC`
    )
    .all(...params);

  res.json({
    data: {
      tanggal,
      program,
      halaqoh,
      items: rows,
    },
  });
});

// POST /api/absensi/bulk
router.post('/bulk', (req, res) => {
  const tanggalRaw = String(req.body.tanggal || '').trim();
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tanggalRaw)
    ? tanggalRaw
    : new Date().toLocaleDateString('en-CA');
  const program = String(req.body.program || 'TPA Harian').trim() || 'TPA Harian';
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (items.length === 0) {
    return res.status(400).json({ error: 'Daftar absensi santri tidak boleh kosong.' });
  }

  for (const item of items) {
    if (!Number(item.santri_id) || !VALID_STATUSES.includes(item.status)) {
      return res.status(400).json({
        error: 'Setiap santri harus memiliki status Hadir, Izin, Sakit, atau Alpa.',
      });
    }
  }

  const upsertStmt = db.prepare(`
    INSERT INTO absensi (santri_id, ustadz_id, tanggal, program, status, catatan)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(santri_id, tanggal, program) DO UPDATE SET
      status = excluded.status,
      catatan = excluded.catatan,
      ustadz_id = excluded.ustadz_id
  `);

  db.exec('BEGIN');
  try {
    for (const item of items) {
      upsertStmt.run(
        Number(item.santri_id),
        req.ustadz.id,
        tanggal,
        program,
        item.status,
        String(item.catatan || '').trim()
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    return res.status(500).json({ error: 'Gagal menyimpan data absensi.' });
  }

  const ringkasan = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
  for (const item of items) {
    ringkasan[item.status] += 1;
  }

  res.status(201).json({
    data: {
      tanggal,
      program,
      total: items.length,
      ringkasan,
    },
  });
});

module.exports = router;
