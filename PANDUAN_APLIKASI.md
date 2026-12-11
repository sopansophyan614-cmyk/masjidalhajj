# Panduan Belajar & Cara Kerja: Santri Masjid Al-Hajj (PWA)

## 1. Tujuan Aplikasi
Aplikasi **Santri Masjid Al-Hajj** membantu para ustadz dan ustadzah mencatat setoran **Hafalan (Tahfidz)** dan **Bacaan (Iqro / Tilawah)** santri secara rapi di satu database terpusat, lalu mengirimkan laporan progresnya langsung ke **WhatsApp orang tua santri** dalam satu ketukan — dengan tampilan ala **iPhone (iOS)** yang bisa diinstal ke layar utama HP (**PWA**).

---

## 2. Cara Menjalankan Aplikasi di Komputer & Memasang di HP

### A. Menjalankan di Laptop/Komputer
1. Buka terminal (PowerShell atau Command Prompt) lalu masuk ke folder proyek:
   ```powershell
   cd "c:\Developer Aplikasi\santri-al-hajj"
   ```
2. Jalankan server aplikasi:
   ```powershell
   node src/server.js
   ```
3. Buka browser (Chrome/Edge/Safari) lalu kunjungi alamat:
   - `http://localhost:3000`
4. Masuk menggunakan akun awal pengajar:
   - **Username:** `ustadz`
   - **Password:** `alhajj123`

### B. Membuka dari HP & Menginstal seperti Aplikasi App Store (PWA)
Saat `node src/server.js` berjalan, terminal akan menampilkan dua alamat, termasuk alamat Wi-Fi lokal (misalnya `http://192.168.1.10:3000`).
1. Pastikan HP dan laptop terhubung ke **Wi-Fi yang sama**.
2. Buka alamat Wi-Fi lokal tersebut di browser HP.
3. **Untuk iPhone (Safari):** Ketuk ikon **Bagikan (Share)** di bawah layar → pilih **Tambahkan ke Layar Utama (Add to Home Screen)** → ketuk **Tambah**.
4. **Untuk Android (Chrome):** Ketuk menu titik tiga (⋮) di pojok kanan atas → pilih **Instal aplikasi** / **Tambahkan ke Layar Utama**.

> **Catatan:** Untuk bisa diinstal penuh sebagai PWA dengan Service Worker aktif di internet umum (di luar `localhost`), nantinya aplikasi cukup di-deploy ke server yang memakai **HTTPS**. Di `localhost` laptop, seluruh fitur PWA sudah langsung aktif.

---

## 3. Bagaimana Aplikasi Ini Bekerja? (Logika Inti)

### Analogi Restoran
Agar mudah membayangkan cara kerja aplikasi ini, anggap saja aplikasi ini seperti sebuah **restoran**:
- **Tampilan / *Frontend* (`public/`):** seperti **ruang makan & buku menu**. Ini semua yang dilihat dan disentuh ustadz di layar HP (tombol tab bawah ala iPhone, form setoran, daftar santri).
- **Server / *Backend* (`src/`):** seperti **dapur restoran**. Tempat memproses permintaan, mengecek izin login, dan menyusun data sebelum disimpan.
- **API (`/api/...`):** seperti **pelayan restoran**. Mengantar pesanan dari layar HP (*frontend*) ke dapur (*backend*) lalu membawa jawabannya kembali.
- **Database SQLite (`data/santri_al_hajj.sqlite`):** seperti **lemari arsip / gudang**. Tempat semua data ustadz, santri, dan riwayat setoran tersimpan rapi dan tidak hilang meskipun aplikasi ditutup.

### Alur Perjalanan Data: Saat Ustadz Klik "Simpan & Kirim ke WhatsApp Ortu"

```mermaid
sequenceDiagram
    participant U as Ustadz (Layar HP)
    participant F as Frontend (app.js & whatsapp.js)
    participant S as Server Express (setoran.routes.js)
    participant D as Database SQLite
    participant W as Aplikasi WhatsApp

    U->>F: Pilih santri, isi Hafalan/Bacaan & klik Simpan & Kirim WA
    F->>F: Cek kelengkapan form (validasi awal)
    F->>S: Kirim data via API POST /api/setoran
    S->>S: Cek cookie login ustadz (requireAuth)
    S->>D: Simpan setoran baru ke tabel setoran
    D-->>S: Kembalikan data setoran + nomor WA ortu
    S-->>F: Kirim balasan berhasil (HTTP 201)
    F->>F: Susun teks laporan Islami & ubah 08xx menjadi 628xx
    F->>W: Buka link wa.me/628xx?text=...
    F->>S: Tandai wa_sent = 1 (PATCH /api/setoran/:id/wa-sent)
```

### Logika Fitur Utama
1. **Login Pengajar (`src/auth.js` & `src/routes/auth.routes.js`):** Password tidak pernah disimpan apa adanya. Password diacak menggunakan fungsi `scrypt` + *salt* acak (`hashPassword`), lalu saat login berhasil, server memberi **cookie sesi bertanda tangan digital (`HMAC-SHA256`)** yang berlaku 7 hari.
2. **Data Santri (`src/routes/santri.routes.js`):** Mendukung pencarian cepat berdasarkan nama, kelompok, atau nama orang tua, serta menampilkan jumlah total setoran per santri.
3. **Setoran 2 Jenis (`public/js/app.js`):** Tombol *Segmented Control* ala iPhone mengubah kolom input secara dinamis — jika memilih **Hafalan**, muncul kolom *Nama Surat & Ayat*; jika memilih **Bacaan**, muncul pilihan *Iqro Jilid 1–6 / Tilawah Al-Qur'an & Halaman*.
4. **Laporan WhatsApp (`public/js/whatsapp.js`):** Nomor HP orang tua (misal `0812...`) otomatis diubah menjadi format internasional `62812...`, lalu digabung dengan template pesan Islami yang rapi dan dibuka melalui tautan resmi `https://wa.me/...`.

---

## 4. Peta Folder & File Penting

| Folder / File | Fungsinya (Bahasa Sederhana) |
| :--- | :--- |
| `src/server.js` | Pintu masuk utama server: menyalakan aplikasi, menyambungkan API, dan menampilkan halaman. |
| `src/db.js` | Pengatur database SQLite: membuat tabel `ustadz`, `santri`, `setoran` serta mengisi contoh data awal. |
| `src/auth.js` | Penjaga keamanan: mengacak password dan memeriksa tiket login (*cookie* sesi). |
| `src/routes/auth.routes.js` | Rute API untuk login, logout, cek profil, dan tambah akun ustadz baru. |
| `src/routes/santri.routes.js` | Rute API untuk melihat, mencari, menambah, mengubah, dan menghapus data santri. |
| `src/routes/setoran.routes.js` | Rute API untuk ringkasan Beranda, menyimpan setoran, dan menandai status kirim WA. |
| `public/index.html` | Kerangka tampilan utama halaman login, 4 tab aplikasi, dan jendela *bottom sheet*. |
| `public/css/ios.css` | Pengatur gaya visual agar tampilan mirip aplikasi iPhone (kaca buram, kartu membulat, tab bar). |
| `public/js/app.js` | Otak tampilan di browser: mengatur pindah tab, form setoran, daftar santri, dan modal. |
| `public/js/api.js` | Jembatan komunikasi dari browser ke rute `/api/...` di server. |
| `public/js/whatsapp.js` | Pembuat pesan laporan WhatsApp dan pengubah format nomor `08xx` ke `628xx`. |
| `public/manifest.json` & `public/sw.js` | Konfigurasi **PWA** agar aplikasi bisa diinstal di layar utama HP layaknya App Store. |
| `public/icons/` | Kumpulan ikon aplikasi Masjid Al-Hajj (ukuran 180px, 192px, dan 512px). |
| `.env` | File rahasia berisi port, kunci sesi, dan akun awal ustadz (jangan dibagikan ke publik). |

---

## 5. Kamus Mini Istilah
- **PWA (*Progressive Web App*):** Teknologi web yang membuat sebuah situs bisa dipasang ke layar utama HP dan dibuka layar penuh seperti aplikasi App Store/Play Store.
- **SQLite:** Sistem penyimpanan database ringan yang menyimpan seluruh data aplikasi ke dalam satu file (`.sqlite`) tanpa perlu menginstal program database tambahan.
- **Cookie Sesi (*HttpOnly*):** "Tiket masuk" kecil yang disimpan aman oleh browser setelah ustadz login, sehingga tidak perlu mengetik ulang password setiap kali pindah halaman.
- **Hashing (`scrypt`):** Teknik mengacak password menjadi kode unik satu arah sebelum disimpan ke database agar tidak bisa dibaca orang lain.
- **Service Worker (`sw.js`):** Pekerja di balik layar browser yang menyimpan tampilan dasar aplikasi agar tetap cepat dibuka.

---

## 6. Ide Pengembangan Selanjutnya
1. **Rekap Rapor Bulanan (PDF):** Menambahkan tombol unduh laporan bulanan per santri untuk dibagikan saat pertemuan wali santri.
2. **Absensi Kehadiran Santri:** Menambah status *Hadir / Izin / Sakit* setiap kali sesi mengaji dimulai.
3. **Hosting Online (HTTPS):** Mengunggah aplikasi ke layanan cloud (seperti Railway, Render, atau VPS) agar ustadz bisa mengakses dari mana saja melalui internet dan fitur instalasi PWA aktif di semua HP.
