const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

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
  `);
}

/**
 * Mengisi data awal (akun ustadz default & 3 contoh santri) hanya jika tabel masih kosong.
 */
function seedInitialData(hashPassword) {
  const ustadzCount = db.prepare('SELECT COUNT(*) AS total FROM ustadz').get().total;
  let defaultUstadzId = 1;

  if (ustadzCount === 0) {
    const nama = process.env.DEFAULT_USTADZ_NAMA || 'Ustadz Ahmad';
    const username = (process.env.DEFAULT_USTADZ_USERNAME || 'ustadz').toLowerCase();
    const password = process.env.DEFAULT_USTADZ_PASSWORD || 'alhajj123';
    const passwordHash = hashPassword(password);

    const res = db
      .prepare('INSERT INTO ustadz (nama, username, password_hash) VALUES (?, ?, ?)')
      .run(nama, username, passwordHash);
    defaultUstadzId = Number(res.lastInsertRowid);
  } else {
    const first = db.prepare('SELECT id FROM ustadz ORDER BY id ASC LIMIT 1').get();
    if (first) defaultUstadzId = first.id;
  }

  const santriCount = db.prepare('SELECT COUNT(*) AS total FROM santri').get().total;
  if (santriCount === 0) {
    const insertSantri = db.prepare(
      'INSERT INTO santri (nama, kelompok, nama_ortu, no_wa_ortu) VALUES (?, ?, ?, ?)'
    );

    const s1 = insertSantri.run('Muhammad Fatih', 'Tahfidz A', 'Bapak Budi Santoso', '081234567890');
    const s2 = insertSantri.run('Aisyah Azzahra', 'Iqro 4', 'Ibu Siti Aminah', '081298765432');
    const s3 = insertSantri.run('Zaidan Al-Farizi', 'Tahfidz B', 'Bapak Hendra', '081355556666');

    const insertSetoran = db.prepare(`
      INSERT INTO setoran (
        santri_id, ustadz_id, tanggal, jenis, surat_atau_jilid,
        ayat_atau_halaman, predikat, catatan, wa_sent
      ) VALUES (?, ?, date('now', 'localtime'), ?, ?, ?, ?, ?, ?)
    `);

    insertSetoran.run(
      Number(s1.lastInsertRowid),
      defaultUstadzId,
      'hafalan',
      "An-Naba'",
      'Ayat 1 - 15',
      'Mumtaz',
      'Makhraj jelas dan bacaan sangat lancar. Pertahankan!',
      1
    );

    insertSetoran.run(
      Number(s2.lastInsertRowid),
      defaultUstadzId,
      'bacaan',
      'Iqro Jilid 4',
      'Halaman 14 - 16',
      'Lancar',
      'Sudah bagus, perhatikan panjang pendek mad thabi-i.',
      0
    );

    insertSetoran.run(
      Number(s3.lastInsertRowid),
      defaultUstadzId,
      'hafalan',
      'Al-Mulk',
      'Ayat 1 - 10',
      'Perlu Murojaah',
      'Masih ada jeda di ayat 6-7, mohon diulang di rumah bersama orang tua.',
      0
    );
  }
}

initSchema();

module.exports = {
  db,
  seedInitialData,
};
