/**
 * Utilitas pemformatan nomor & penyusunan pesan laporan WhatsApp untuk orang tua santri Masjid Al-Hajj.
 */
window.AlHajjWA = (function () {
  function formatNomorWA(raw) {
    let digits = String(raw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.startsWith('0')) {
      digits = '62' + digits.slice(1);
    } else if (digits.startsWith('8')) {
      digits = '62' + digits;
    }
    return digits;
  }

  function formatTanggalIndo(isoDate) {
    if (!isoDate) return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const bulan = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    const [y, m, d] = parts;
    const namaBulan = bulan[Number(m) - 1] || m;
    return `${Number(d)} ${namaBulan} ${y}`;
  }

  function buatPesanLaporan(setoran) {
    const jenisLabel = setoran.jenis === 'hafalan' ? 'Hafalan (Tahfidz)' : 'Bacaan (Iqro / Tilawah)';
    const tanggal = formatTanggalIndo(setoran.tanggal);
    const catatanBaris = setoran.catatan
      ? `\nCatatan Ustadz: _"${setoran.catatan}"_`
      : '';

    return [
      `Assalamu'alaikum warahmatullahi wabarakatuh,`,
      `Yth. *${setoran.nama_ortu}*`,
      ``,
      `Berikut laporan progres setoran ananda di *Masjid Al-Hajj*:`,
      ``,
      `• *Nama Santri:* ${setoran.nama_santri} (${setoran.kelompok_santri})`,
      `• *Tanggal:* ${tanggal}`,
      `• *Jenis Setoran:* ${jenisLabel}`,
      `• *Capaian:* ${setoran.surat_atau_jilid} — ${setoran.ayat_atau_halaman}`,
      `• *Predikat:* *${setoran.predikat}*${catatanBaris}`,
      ``,
      `Pembimbing: ${setoran.nama_ustadz}`,
      ``,
      `Mohon dukungan Ayah/Bunda untuk mendampingi murojaah ananda di rumah. Jazakumullahu khairan katsiran. 🤲`,
    ].join('\n');
  }

  function buatLinkWA(nomorRaw, pesan) {
    const nomor = formatNomorWA(nomorRaw);
    if (!nomor) return null;
    return `https://wa.me/${nomor}?text=${encodeURIComponent(pesan)}`;
  }

  function bukaWhatsApp(nomorRaw, pesan) {
    const url = buatLinkWA(nomorRaw, pesan);
    if (!url) return false;
    window.open(url, '_blank', 'noopener,noreferrer');
    return true;
  }

  return {
    formatNomorWA,
    formatTanggalIndo,
    buatPesanLaporan,
    buatLinkWA,
    bukaWhatsApp,
  };
})();
