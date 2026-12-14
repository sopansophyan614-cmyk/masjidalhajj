/**
 * Utilitas pemformatan nomor & penyusunan pesan laporan WhatsApp untuk orang tua santri Masjid Al-Hajj.
 */
window.AlHajjWA = (function () {
  const WA_GROUP_URL = 'https://chat.whatsapp.com/DgVV8jGTJbsDvitayelhRD?s=cl&p=a&iam=2';

  const NAMA_BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];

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
    const [y, m, d] = parts;
    const namaBulan = NAMA_BULAN[Number(m) - 1] || m;
    return `${Number(d)} ${namaBulan} ${y}`;
  }

  function formatBulanIndo(yyyyMm) {
    if (!yyyyMm || !yyyyMm.includes('-')) return yyyyMm || '';
    const [y, m] = yyyyMm.split('-');
    const namaBulan = NAMA_BULAN[Number(m) - 1] || m;
    return `${namaBulan} ${y}`;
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

  function buatPesanAbsenGrup({ tanggal, program, halaqoh, namaUstadz, items }) {
    const tglLabel = formatTanggalIndo(tanggal);
    const halaqohLabel = halaqoh || 'Semua Halaqoh';

    const hadir = items.filter((i) => i.status === 'Hadir');
    const izin = items.filter((i) => i.status === 'Izin');
    const sakit = items.filter((i) => i.status === 'Sakit');
    const alpa = items.filter((i) => i.status === 'Alpa');

    const lines = [
      `*ABSENSI PROGRAM TPA MASJID AL-HAJJ*`,
      `📅 Tanggal: ${tglLabel}`,
      `📘 Program: *${program}*`,
      `🕌 Halaqoh: ${halaqohLabel}`,
      `👤 Pengajar: ${namaUstadz}`,
      ``,
      `*Ringkasan Kehadiran (${items.length} Santri):*`,
      `✅ Hadir: ${hadir.length}`,
      `📝 Izin: ${izin.length}`,
      `🤒 Sakit: ${sakit.length}`,
      `❌ Alpa: ${alpa.length}`,
      ``,
    ];

    if (hadir.length > 0) {
      lines.push(`*Daftar Santri Hadir:*`);
      hadir.forEach((s, idx) => {
        lines.push(`${idx + 1}. ${s.nama}`);
      });
      lines.push(``);
    }

    const tidakHadir = [...izin, ...sakit, ...alpa];
    if (tidakHadir.length > 0) {
      lines.push(`*Keterangan Berhalangan:*`);
      tidakHadir.forEach((s) => {
        lines.push(`• ${s.nama} — *${s.status}*`);
      });
      lines.push(``);
    }

    lines.push(`Jazakumullahu khairan katsiran Ayah/Bunda. 🤲`);
    return lines.join('\n');
  }

  function buatPesanLaporanBulanan(laporan) {
    const { santri, bulan, kehadiran, setoran } = laporan;
    const bulanLabel = formatBulanIndo(bulan);

    return [
      `Assalamu'alaikum warahmatullahi wabarakatuh,`,
      `Yth. *${santri.nama_ortu}*`,
      ``,
      `Berikut *Laporan Perkembangan 1 Bulan* ananda di *TPA Masjid Al-Hajj*:`,
      ``,
      `👤 *Nama Santri:* ${santri.nama}`,
      `🕌 *Halaqoh:* ${santri.kelompok}`,
      `🗓️ *Periode:* ${bulanLabel}`,
      ``,
      `*1. Kehadiran Program:*`,
      `• Persentase Hadir: *${kehadiran.persentase_hadir}%* (${kehadiran.hadir} dari ${kehadiran.total_pertemuan} pertemuan)`,
      `• Izin: ${kehadiran.izin} | Sakit: ${kehadiran.sakit} | Alpa: ${kehadiran.alpa}`,
      ``,
      `*2. Progres Setoran (Total ${setoran.total_setoran}x):*`,
      `• Hafalan (Tahfidz): ${setoran.total_hafalan}x`,
      `• Bacaan (Iqro/Tilawah): ${setoran.total_bacaan}x`,
      `• Predikat: 🌟 Mumtaz (${setoran.mumtaz}) | ✅ Lancar (${setoran.lancar}) | 🔁 Murojaah (${setoran.perlu_murojaah})`,
      setoran.capaian_hafalan_terakhir
        ? `• Hafalan Terakhir: *${setoran.capaian_hafalan_terakhir}*`
        : null,
      setoran.capaian_bacaan_terakhir
        ? `• Bacaan Terakhir: *${setoran.capaian_bacaan_terakhir}*`
        : null,
      ``,
      `Terima kasih atas dukungan Ayah/Bunda mendampingi ananda di rumah. Jazakumullahu khairan katsiran. 🤲`,
    ]
      .filter((line) => line !== null)
      .join('\n');
  }

  function bukaWaShareText(pesan) {
    window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank', 'noopener,noreferrer');
  }

  function bukaGrupWA() {
    window.open(WA_GROUP_URL, '_blank', 'noopener,noreferrer');
  }

  return {
    WA_GROUP_URL,
    formatNomorWA,
    formatTanggalIndo,
    formatBulanIndo,
    buatPesanLaporan,
    buatLinkWA,
    bukaWhatsApp,
    buatPesanAbsenGrup,
    buatPesanLaporanBulanan,
    bukaWaShareText,
    bukaGrupWA,
  };
})();
