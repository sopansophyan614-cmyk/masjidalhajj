const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { TPA_USTADZ, TPA_SANTRI } = require('./tpa-data');

const dbPath = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(__dirname, '..', 'data', 'santri_al_hajj.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);

// Aktifkan foreign keys agar relasi santri <-> setoran terjaga otomatis
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ustadz (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS santri (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      kelompok TEXT NOT NULL,
      nama_ortu TEXT NOT NULL,
      no_wa_ortu TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS setoran (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      santri_id INTEGER NOT NULL,
      ustadz_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      jenis TEXT NOT NULL CHECK(jenis IN ('hafalan', 'bacaan')),
      surat_atau_jilid TEXT NOT NULL,
      ayat_atau_halaman TEXT NOT NULL,
      predikat TEXT NOT NULL,
      catatan TEXT DEFAULT '',
      wa_sent INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      FOREIGN KEY (santri_id) REFERENCES santri(id) ON DELETE CASCADE,
      FOREIGN KEY (ustadz_id) REFERENCES ustadz(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS absensi (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      santri_id INTEGER NOT NULL,
      ustadz_id INTEGER NOT NULL,
      tanggal TEXT NOT NULL DEFAULT (date('now', 'localtime')),
      program TEXT NOT NULL DEFAULT 'TPA Harian',
      status TEXT NOT NULL CHECK(status IN ('Hadir', 'Izin', 'Sakit', 'Alpa')),
      catatan TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      UNIQUE(santri_id, tanggal, program),
      FOREIGN KEY (santri_id) REFERENCES santri(id) ON DELETE CASCADE,
      FOREIGN KEY (ustadz_id) REFERENCES ustadz(id) ON DELETE RESTRICT
    );
  `);

  // Migrasi aman: tambahkan kolom pembimbing di tabel setoran jika belum ada
  const setoranCols = db.prepare('PRAGMA table_info(setoran)').all();
  if (!setoranCols.some((c) => c.name === 'pembimbing')) {
    db.exec("ALTER TABLE setoran ADD COLUMN pembimbing TEXT DEFAULT ''");
  }
}

/**
 * Menyinkronkan data resmi TPA Masjid Al-Hajj (pengajar & 32 santri) secara aman & idempoten.
 */
function syncTpaAlHajjData(hashPassword) {
  const findUstadz = db.prepare('SELECT id FROM ustadz WHERE username = ?');
  const insertUstadz = db.prepare(
    'INSERT INTO ustadz (nama, username, password_hash) VALUES (?, ?, ?)'
  );

  for (const u of TPA_USTADZ) {
    if (!findUstadz.get(u.username)) {
      insertUstadz.run(u.nama, u.username, hashPassword(u.password));
    }
  }

  // Hapus data contoh dummy awal jika masih menggunakan nomor WA dummy
  db.prepare(
    `DELETE FROM santri
     WHERE (nama = 'Muhammad Fatih' AND no_wa_ortu = '081234567890')
        OR (nama = 'Aisyah Azzahra' AND no_wa_ortu = '081298765432')
        OR (nama = 'Zaidan Al-Farizi' AND no_wa_ortu = '081355556666')`
  ).run();

  const findSantri = db.prepare('SELECT id FROM santri WHERE LOWER(nama) = LOWER(?)');
  const insertSantri = db.prepare(
    'INSERT INTO santri (nama, kelompok, nama_ortu, no_wa_ortu) VALUES (?, ?, ?, ?)'
  );

  for (const s of TPA_SANTRI) {
    if (!findSantri.get(s.nama)) {
      insertSantri.run(s.nama, s.kelompok, `Wali Santri ${s.nama}`, s.no_wa_ortu || '');
    }
  }
}

/**
 * Mengisi data awal (akun ustadz default & data TPA Masjid Al-Hajj).
 */
function seedInitialData(hashPassword) {
  const ustadzCount = db.prepare('SELECT COUNT(*) AS total FROM ustadz').get().total;

  if (ustadzCount === 0) {
    const nama = process.env.DEFAULT_USTADZ_NAMA || 'Ustadz Ahmad';
    const username = (process.env.DEFAULT_USTADZ_USERNAME || 'ustadz').toLowerCase();
    const password = process.env.DEFAULT_USTADZ_PASSWORD || 'alhajj123';
    const passwordHash = hashPassword(password);

    db.prepare('INSERT INTO ustadz (nama, username, password_hash) VALUES (?, ?, ?)')
      .run(nama, username, passwordHash);
  }

  syncTpaAlHajjData(hashPassword);
}

initSchema();

module.exports = {
  db,
  seedInitialData,
};
