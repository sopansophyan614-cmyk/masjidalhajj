require('dotenv').config();
const os = require('os');
const path = require('path');
const express = require('express');

const { seedInitialData } = require('./db');
const { hashPassword } = require('./auth');
const authRoutes = require('./routes/auth.routes');
const santriRoutes = require('./routes/santri.routes');
const setoranRoutes = require('./routes/setoran.routes');
const absensiRoutes = require('./routes/absensi.routes');

// Pastikan data awal (akun ustadz default & contoh santri) tersedia saat pertama dijalankan
seedInitialData(hashPassword);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Izinkan Express mengenali HTTPS di balik proxy hosting (Railway/Render)
app.set('trust proxy', 1);
app.use(express.json());

// Endpoint pemeriksaan kesehatan server untuk platform hosting
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', app: 'santri-al-hajj' });
});

// Sajikan file frontend & PWA statis dari folder public/
const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

// Daftarkan rute API
app.use('/api/auth', authRoutes);
app.use('/api/santri', santriRoutes);
app.use('/api/setoran', setoranRoutes);
app.use('/api/absensi', absensiRoutes);

// Fallback ke index.html untuk navigasi halaman SPA/PWA
app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  for (const list of Object.values(interfaces)) {
    for (const iface of list || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return null;
}

app.listen(PORT, '0.0.0.0', () => {
  const localIp = getLocalNetworkIp();
  console.log('====================================================');
  console.log('  Aplikasi Santri Masjid Al-Hajj (PWA) Siap!');
  console.log(`  Buka di laptop : http://localhost:${PORT}`);
  if (localIp) {
    console.log(`  Buka di HP/WiFi: http://${localIp}:${PORT}`);
  }
  console.log('====================================================');
});
