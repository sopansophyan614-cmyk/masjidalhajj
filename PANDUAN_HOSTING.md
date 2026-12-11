# Panduan Hosting Online (HTTPS): Santri Masjid Al-Hajj

Agar aplikasi **Santri Masjid Al-Hajj** bisa dibuka dari mana saja lewat internet dan langsung bisa diinstal ke layar utama **iPhone (Safari)** atau **Android (Chrome)** layaknya aplikasi App Store (**PWA**), kita perlu menaruhnya di layanan hosting online yang otomatis menyediakan alamat **HTTPS** (gembok aman).

Seluruh file persiapan hosting sudah saya siapkan di folder proyek ini (`Dockerfile`, `render.yaml`, `railway.json`).

---

## Istilah Penting (Bahasa Sederhana)
1. **HTTPS (Gembok Aman):** Alamat web berawalan `https://`. iPhone dan Android **mewajibkan** HTTPS agar tombol *"Tambahkan ke Layar Utama / Instal Aplikasi"* muncul penuh dengan fitur PWA.
2. **Environment Variables (Pengaturan Rahasia):** Tempat menyimpan nilai penting seperti `SESSION_SECRET` dan password akun awal di dashboard hosting (bukan ditulis di dalam kode), sehingga aman.
3. **Persistent Volume / Disk (Gudang Permanen):** Ruang penyimpanan khusus yang dipasang ke folder `/app/data`. **Wajib dipasang** agar data santri dan setoran di database SQLite tidak ikut terhapus saat server melakukan pembaruan atau restart.

---

## Langkah 1: Simpan Proyek ke GitHub
1. Buat akun gratis di [GitHub](https://github.com) jika belum punya, lalu buat **New Repository** (misalnya bernama `santri-al-hajj`, pilih *Private* agar khusus untuk internal Masjid Al-Hajj).
2. Buka terminal di folder `c:\Developer Aplikasi\santri-al-hajj` lalu hubungkan ke repositori GitHub Anda (ganti `USERNAME` dengan username GitHub Anda):
   ```powershell
   git branch -M main
   git remote add origin https://github.com/USERNAME/santri-al-hajj.git
   git push -u origin main
   ```
   *(Tenang, file `.env` dan database lokal Anda sudah otomatis diabaikan oleh `.gitignore` sehingga tidak ikut terunggah ke GitHub.)*

---

## Langkah 2: Pilih Platform Hosting (Railway atau Render)

### Opsi A — Railway (Paling Cepat & Praktis)
1. Buka [Railway.app](https://railway.app) dan login menggunakan akun **GitHub** Anda.
2. Klik **New Project** → **Deploy from GitHub repo** → pilih `santri-al-hajj`. Railway otomatis membaca `Dockerfile` dan `railway.json`.
3. Masuk ke tab **Variables** lalu tambahkan:
   - `NODE_ENV` = `production`
   - `SESSION_SECRET` = *(isi kalimat acak panjang minimal 32 karakter)*
   - `DATABASE_PATH` = `/app/data/santri_al-hajj.sqlite`
   - `DEFAULT_USTADZ_NAMA` = `Ustadz Ahmad`
   - `DEFAULT_USTADZ_USERNAME` = `ustadz`
   - `DEFAULT_USTADZ_PASSWORD` = *(ganti dengan password aman pilihan Anda)*
4. **Penting (Agar Data Santri Awet):** Di service Railway Anda, klik **+ New** / **Add Volume**, lalu atur **Mount Path** ke: `/app/data`.
5. Buka tab **Settings** → **Networking** → klik **Generate Domain** untuk mendapatkan link `https://...up.railway.app`.

### Opsi B — Render
1. Buka [Render.com](https://render.com) dan login dengan **GitHub**.
2. Klik **New +** → **Blueprint** (atau **Web Service**), lalu pilih repositori `santri-al-hajj`. Render otomatis mengenali file `render.yaml`.
3. Untuk menyimpan database SQLite secara permanen di Render, tambahkan **Persistent Disk** pada service tersebut dengan **Mount Path** `/app/data` (catatan: fitur *Disk* di Render biasanya memerlukan paket *Starter* berbayar; jika ingin yang menyediakan *Volume* dengan kredit gratis awal, gunakan **Railway**).
4. Setelah statusnya **Live**, salin link `https://...onrender.com` di bagian atas dashboard.

---

## Langkah 3: Instal di iPhone & Android Ustadz/Ustadzah
Begitu link `https://...` sudah aktif:
- **Di iPhone (Safari):** Buka link tersebut → ketuk ikon **Bagikan (Share)** → **Tambahkan ke Layar Utama (Add to Home Screen)** → **Tambah**.
- **Di Android (Chrome):** Buka link tersebut → ketuk banner **Pasang / Instal aplikasi** (atau menu titik tiga ⋮ → **Instal aplikasi**).

Aplikasi siap dipakai di Masjid Al-Hajj dari mana saja! 🕌
