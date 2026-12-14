const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../auth');

const router = express.Router();
router.use(requireAuth);

function validateSantriPayload(body) {
  const nama = String(body.nama || '').trim();
  const kelompok = String(body.kelompok || '').trim();
  const nama_ortu = String(body.nama_ortu || '').trim() || `Wali Santri ${nama}`;
  const no_wa_ortu = String(body.no_wa_ortu || '').trim();

  if (!nama || !kelompok) {
    return {
      error: 'Nama santri dan halaqoh wajib diisi.',
    };
  }

  if (no_wa_ortu) {
    const digits = no_wa_ortu.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 15) {
      return {
        error: 'Nomor WhatsApp orang tua tidak valid (harus 9–15 digit angka).',
      };
    }
  }

  return { data: { nama, kelompok, nama_ortu, no_wa_ortu } };
}

// GET /api/santri?q=...&halaqoh=...
router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim();
  const halaqoh = String(req.query.halaqoh || '').trim();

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

  const conditions = [];
  const params = [];

  if (q) {
    const like = `%${q}%`;
    conditions.push('(s.nama LIKE ? OR s.kelompok LIKE ? OR s.nama_ortu LIKE ?)');
    params.push(like, like, like);
  }

  if (halaqoh) {
    conditions.push('s.kelompok = ?');
    params.push(halaqoh);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`${baseQuery} ${whereClause} GROUP BY s.id ORDER BY s.nama ASC`)
    .all(...params);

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

// GET /api/santri/:id/laporan-bulanan?bulan=YYYY-MM
router.get('/:id/laporan-bulanan', (req, res) => {
  const id = Number(req.params.id);
  const santri = db.prepare('SELECT * FROM santri WHERE id = ?').get(id);
  if (!santri) {
    return res.status(404).json({ error: 'Data santri tidak ditemukan.' });
  }

  const bulanRaw = String(req.query.bulan || '').trim();
  const bulan = /^\d{4}-\d{2}$/.test(bulanRaw)
    ? bulanRaw
    : new Date().toLocaleDateString('en-CA').slice(0, 7);

  const absenStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_pertemuan,
         COALESCE(SUM(CASE WHEN status = 'Hadir' THEN 1 ELSE 0 END), 0) AS hadir,
         COALESCE(SUM(CASE WHEN status = 'Izin' THEN 1 ELSE 0 END), 0) AS izin,
         COALESCE(SUM(CASE WHEN status = 'Sakit' THEN 1 ELSE 0 END), 0) AS sakit,
         COALESCE(SUM(CASE WHEN status = 'Alpa' THEN 1 ELSE 0 END), 0) AS alpa
       FROM absensi
       WHERE santri_id = ? AND strftime('%Y-%m', tanggal) = ?`
    )
    .get(id, bulan);

  const persentaseHadir =
    absenStats.total_pertemuan > 0
      ? Math.round((absenStats.hadir / absenStats.total_pertemuan) * 100)
      : 0;

  const setoranStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_setoran,
         COALESCE(SUM(CASE WHEN jenis = 'hafalan' THEN 1 ELSE 0 END), 0) AS total_hafalan,
         COALESCE(SUM(CASE WHEN jenis = 'bacaan' THEN 1 ELSE 0 END), 0) AS total_bacaan,
         COALESCE(SUM(CASE WHEN predikat = 'Mumtaz' THEN 1 ELSE 0 END), 0) AS mumtaz,
         COALESCE(SUM(CASE WHEN predikat = 'Lancar' THEN 1 ELSE 0 END), 0) AS lancar,
         COALESCE(SUM(CASE WHEN predikat = 'Perlu Murojaah' THEN 1 ELSE 0 END), 0) AS perlu_murojaah
       FROM setoran
       WHERE santri_id = ? AND strftime('%Y-%m', tanggal) = ?`
    )
    .get(id, bulan);

  const daftarSetoran = db
    .prepare(
      `SELECT st.*, u.nama AS nama_ustadz
       FROM setoran st
       JOIN ustadz u ON u.id = st.ustadz_id
       WHERE st.santri_id = ? AND strftime('%Y-%m', st.tanggal) = ?
       ORDER BY st.tanggal DESC, st.id DESC`
    )
    .all(id, bulan);

  const hafalanTerakhir = daftarSetoran.find((r) => r.jenis === 'hafalan') || null;
  const bacaanTerakhir = daftarSetoran.find((r) => r.jenis === 'bacaan') || null;

  res.json({
    data: {
      santri,
      bulan,
      kehadiran: {
        ...absenStats,
        persentase_hadir: persentaseHadir,
      },
      setoran: {
        ...setoranStats,
        capaian_hafalan_terakhir: hafalanTerakhir
          ? `${hafalanTerakhir.surat_atau_jilid} (${hafalanTerakhir.ayat_atau_halaman})`
          : null,
        capaian_bacaan_terakhir: bacaanTerakhir
          ? `${bacaanTerakhir.surat_atau_jilid} (${bacaanTerakhir.ayat_atau_halaman})`
          : null,
      },
      daftar_setoran: daftarSetoran,
    },
  });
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
