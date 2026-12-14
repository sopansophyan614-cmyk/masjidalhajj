/**
 * Logika utama Frontend PWA Santri Masjid Al-Hajj.
 */
(function () {
  const API = window.AlHajjAPI;
  const WA = window.AlHajjWA;
  const QURAN_SURAH = window.QURAN_SURAH || [];

  const HALAQOH_LIST = ['Ust. Budi', 'Ust. Alif / Ust. Darul'];

  const state = {
    ustadz: null,
    santriList: [],
    activeTab: 'beranda',
    jenisSetoran: 'hafalan',
    predikat: 'Mumtaz',
    santriFilterHalaqoh: '',
    absenFilterHalaqoh: '',
    absenItems: [],
    riwayatFilterJenis: '',
    riwayatFilterSantri: '',
    deferredInstallPrompt: null,
  };

  // Elemen DOM utama
  const el = {
    toast: document.getElementById('ios-toast'),
    loginScreen: document.getElementById('login-screen'),
    loginForm: document.getElementById('login-form'),
    loginUsername: document.getElementById('login-username'),
    loginPassword: document.getElementById('login-password'),
    appShell: document.getElementById('app-shell'),
    navbarTitle: document.getElementById('navbar-title'),
    ustadzInitial: document.getElementById('ustadz-initial'),
    todayDateLabel: document.getElementById('today-date-label'),
    statHariIni: document.getElementById('stat-hari-ini'),
    statBreakdown: document.getElementById('stat-breakdown'),
    statTotalSantri: document.getElementById('stat-total-santri'),
    statWaSent: document.getElementById('stat-wa-sent'),
    dashboardRecentList: document.getElementById('dashboard-recent-list'),
    setoranForm: document.getElementById('setoran-form'),
    setoranSantri: document.getElementById('setoran-santri'),
    setoranTanggal: document.getElementById('setoran-tanggal'),
    setoranPembimbing: document.getElementById('setoran-pembimbing'),
    hafalanSurat: document.getElementById('hafalan-surat'),
    hafalanAyatMulai: document.getElementById('hafalan-ayat-mulai'),
    hafalanAyatSampai: document.getElementById('hafalan-ayat-sampai'),
    bacaanJilid: document.getElementById('bacaan-jilid'),
    bacaanHalamanMulai: document.getElementById('bacaan-halaman-mulai'),
    bacaanHalamanSampai: document.getElementById('bacaan-halaman-sampai'),
    setoranCatatan: document.getElementById('setoran-catatan'),
    fieldGroupHafalan: document.getElementById('field-group-hafalan'),
    fieldGroupBacaan: document.getElementById('field-group-bacaan'),
    santriSearchInput: document.getElementById('santri-search-input'),
    santriList: document.getElementById('santri-list'),
    absenTanggal: document.getElementById('absen-tanggal'),
    absenProgram: document.getElementById('absen-program'),
    absenPembimbing: document.getElementById('absen-pembimbing'),
    absenSantriList: document.getElementById('absen-santri-list'),
    absenCntHadir: document.getElementById('absen-cnt-hadir'),
    absenCntIzin: document.getElementById('absen-cnt-izin'),
    absenCntSakit: document.getElementById('absen-cnt-sakit'),
    absenCntAlpa: document.getElementById('absen-cnt-alpa'),
    riwayatSantriFilter: document.getElementById('riwayat-santri-filter'),
    riwayatList: document.getElementById('riwayat-list'),
    sheetBackdrop: document.getElementById('ios-sheet-backdrop'),
    sheetTitle: document.getElementById('sheet-title'),
    sheetBody: document.getElementById('sheet-body'),
    btnInstallPwa: document.getElementById('btn-install-pwa'),
    pwaInstallBanner: document.getElementById('pwa-install-banner'),
    btnBannerInstall: document.getElementById('btn-banner-install'),
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  let toastTimer = null;
  function showToast(message, isError = false) {
    el.toast.textContent = message;
    el.toast.classList.toggle('error', isError);
    el.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.add('hidden'), 3200);
  }

  function openSheet(title, htmlContent) {
    el.sheetTitle.textContent = title;
    el.sheetBody.innerHTML = htmlContent;
    el.sheetBackdrop.classList.remove('hidden');
    el.sheetBackdrop.setAttribute('aria-hidden', 'false');
  }

  function closeSheet() {
    el.sheetBackdrop.classList.add('hidden');
    el.sheetBackdrop.setAttribute('aria-hidden', 'true');
    el.sheetBody.innerHTML = '';
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const titles = {
      beranda: 'Beranda',
      absen: 'Absen Program',
      setoran: 'Catat Setoran',
      santri: 'Data Santri',
      riwayat: 'Riwayat Progres',
    };
    el.navbarTitle.textContent = titles[tabName] || 'Masjid Al-Hajj';

    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tabName}`);
    });
    document.querySelectorAll('.tab-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    if (tabName === 'beranda') loadDashboard();
    if (tabName === 'absen') loadAbsen();
    if (tabName === 'santri') loadSantriList(el.santriSearchInput.value, state.santriFilterHalaqoh);
    if (tabName === 'riwayat') loadRiwayat();
  }

  function setJenisSetoran(jenis) {
    state.jenisSetoran = jenis;
    document.querySelectorAll('#setoran-form .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.jenis === jenis);
    });
    el.fieldGroupHafalan.classList.toggle('hidden', jenis !== 'hafalan');
    el.fieldGroupBacaan.classList.toggle('hidden', jenis !== 'bacaan');
  }

  function buildNumberOptions(max) {
    let html = '';
    for (let i = 1; i <= max; i++) {
      html += `<option value="${i}">${i}</option>`;
    }
    return html;
  }

  function populateAyatDropdowns(namaSurah) {
    const found = QURAN_SURAH.find((s) => s.nama === namaSurah) || QURAN_SURAH[0];
    const maxAyat = found ? found.ayat : 7;
    const options = buildNumberOptions(maxAyat);
    el.hafalanAyatMulai.innerHTML = options;
    el.hafalanAyatSampai.innerHTML = options;
    el.hafalanAyatMulai.value = '1';
    el.hafalanAyatSampai.value = String(Math.min(5, maxAyat));
  }

  function populateSurahDropdown() {
    el.hafalanSurat.innerHTML = QURAN_SURAH.map(
      (s) =>
        `<option value="${escapeHtml(s.nama)}">${s.nomor}. ${escapeHtml(s.nama)} (${s.ayat} ayat)</option>`
    ).join('');
    // Default ke An-Naba' jika tersedia agar praktis untuk tahfidz Juz 30
    const defaultSurah = QURAN_SURAH.find((s) => s.nama === "An-Naba'") || QURAN_SURAH[0];
    if (defaultSurah) {
      el.hafalanSurat.value = defaultSurah.nama;
      populateAyatDropdowns(defaultSurah.nama);
    }
  }

  function populateBacaanHalamanDropdowns(jilid) {
    const maxHalaman = jilid === "Tilawah Al-Qur'an" ? 604 : 40;
    const options = buildNumberOptions(maxHalaman);
    el.bacaanHalamanMulai.innerHTML = options;
    el.bacaanHalamanSampai.innerHTML = options;
    el.bacaanHalamanMulai.value = '1';
    el.bacaanHalamanSampai.value = '1';
  }

  function populateSantriDropdowns() {
    const options = state.santriList
      .map(
        (s) =>
          `<option value="${s.id}">${escapeHtml(s.nama)} (${escapeHtml(s.kelompok)})</option>`
      )
      .join('');
    const currentSetoranVal = el.setoranSantri.value;
    el.setoranSantri.innerHTML = `<option value="">-- Pilih Santri --</option>${options}`;
    if (currentSetoranVal) el.setoranSantri.value = currentSetoranVal;

    const currentFilterVal = el.riwayatSantriFilter.value;
    el.riwayatSantriFilter.innerHTML = `<option value="">Semua Santri</option>${options}`;
    if (currentFilterVal) el.riwayatSantriFilter.value = currentFilterVal;
  }

  function renderSetoranItem(item) {
    const isHafalan = item.jenis === 'hafalan';
    const badgeJenis = isHafalan
      ? '<span class="badge badge-hafalan">Hafalan</span>'
      : '<span class="badge badge-bacaan">Bacaan</span>';
    const badgeWa = item.wa_sent
      ? '<span class="badge badge-wa-done">✓ Terkirim WA</span>'
      : '<span class="badge badge-wa-pending">Belum Kirim WA</span>';

    return `
      <div class="list-item" data-setoran-id="${item.id}">
        <div class="item-main">
          <div class="item-title">
            <span>${escapeHtml(item.nama_santri)}</span>
            ${badgeJenis}
          </div>
          <div class="item-sub">
            <strong>${escapeHtml(item.surat_atau_jilid)}</strong> &bull; ${escapeHtml(item.ayat_atau_halaman)}<br/>
            Predikat: <strong>${escapeHtml(item.predikat)}</strong> &bull; ${escapeHtml(WA.formatTanggalIndo(item.tanggal))}
          </div>
          ${item.catatan ? `<div class="item-note">"${escapeHtml(item.catatan)}"</div>` : ''}
        </div>
        <div class="item-right">
          ${badgeWa}
          <button type="button" class="wa-mini-btn" data-action="kirim-wa" data-id="${item.id}">
            💬 ${item.wa_sent ? 'Kirim Ulang' : 'Kirim WA'}
          </button>
        </div>
      </div>
    `;
  }

  let cachedSetoranMap = new Map();
  function cacheSetoranRows(rows) {
    rows.forEach((r) => cachedSetoranMap.set(Number(r.id), r));
  }

  async function handleKirimWaById(setoranId) {
    const item = cachedSetoranMap.get(Number(setoranId));
    if (!item) return;
    if (!item.no_wa_ortu) {
      showToast('Nomor WA orang tua belum diisi — silakan lengkapi di tab Santri.', true);
      return;
    }
    const pesan = WA.buatPesanLaporan(item);
    const opened = WA.bukaWhatsApp(item.no_wa_ortu, pesan);
    if (!opened) {
      showToast('Nomor WhatsApp orang tua tidak valid.', true);
      return;
    }
    try {
      await API.markWaSent(item.id);
      showToast('WhatsApp dibuka & status laporan diperbarui.');
      loadDashboard();
      if (state.activeTab === 'riwayat') loadRiwayat();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadDashboard() {
    try {
      const { data } = await API.getDashboard();
      el.statHariIni.textContent = data.total_hari_ini;
      el.statBreakdown.textContent = `${data.hafalan_hari_ini} Hafalan • ${data.bacaan_hari_ini} Bacaan`;
      el.statTotalSantri.textContent = data.total_santri;
      el.statWaSent.textContent = `${data.wa_terkirim_hari_ini} laporan terkirim WA`;

      cacheSetoranRows(data.terbaru);
      if (data.terbaru.length === 0) {
        el.dashboardRecentList.innerHTML =
          '<div class="empty-state">Belum ada setoran tercatat. Mulai dari tab Setoran!</div>';
      } else {
        el.dashboardRecentList.innerHTML = data.terbaru.map(renderSetoranItem).join('');
      }
    } catch (err) {
      if (err.status === 401) showLogin();
      else showToast(err.message, true);
    }
  }

  async function loadSantriList(query = '', halaqoh = state.santriFilterHalaqoh) {
    try {
      const { data } = await API.getSantriList(query, halaqoh);
      if (!query && !halaqoh) {
        state.santriList = data;
        populateSantriDropdowns();
      }

      if (data.length === 0) {
        el.santriList.innerHTML =
          '<div class="empty-state">Tidak ada data santri yang cocok.</div>';
        return;
      }

      el.santriList.innerHTML = data
        .map((s) => {
          const waInfo = s.no_wa_ortu
            ? `WA: ${escapeHtml(s.no_wa_ortu)}`
            : `<span style="color: var(--ios-amber); font-weight: 600;">WA belum diisi</span>`;
          return `
          <div class="list-item clickable" data-santri-id="${s.id}">
            <div class="item-main">
              <div class="item-title">
                <span>${escapeHtml(s.nama)}</span>
                <span class="badge badge-hafalan">${escapeHtml(s.kelompok)}</span>
              </div>
              <div class="item-sub">
                ${escapeHtml(s.nama_ortu)} &bull; ${waInfo}
              </div>
            </div>
            <div class="item-right">
              <span class="stat-foot">${s.total_setoran} setoran</span>
              <span style="color: var(--ios-tertiary); font-size: 16px;">›</span>
            </div>
          </div>
        `;
        })
        .join('');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function loadRiwayat() {
    try {
      const { data } = await API.getSetoranList({
        jenis: state.riwayatFilterJenis,
        santri_id: state.riwayatFilterSantri,
      });
      cacheSetoranRows(data);

      if (data.length === 0) {
        el.riwayatList.innerHTML =
          '<div class="empty-state">Belum ada riwayat setoran sesuai filter.</div>';
        return;
      }
      el.riwayatList.innerHTML = data.map(renderSetoranItem).join('');
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function renderAbsenList() {
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpa: 0 };
    state.absenItems.forEach((item) => {
      if (counts[item.status] !== undefined) counts[item.status] += 1;
    });

    el.absenCntHadir.textContent = counts.Hadir;
    el.absenCntIzin.textContent = counts.Izin;
    el.absenCntSakit.textContent = counts.Sakit;
    el.absenCntAlpa.textContent = counts.Alpa;

    if (state.absenItems.length === 0) {
      el.absenSantriList.innerHTML =
        '<div class="empty-state">Tidak ada santri pada halaqoh ini.</div>';
      return;
    }

    el.absenSantriList.innerHTML = state.absenItems
      .map((item) => {
        const st = item.status;
        return `
        <div class="absen-row">
          <div class="item-main">
            <div class="item-title" style="margin-bottom:2px;">${escapeHtml(item.nama)}</div>
            <div class="item-sub" style="font-size:12px;">${escapeHtml(item.kelompok)}</div>
          </div>
          <div class="absen-status-group">
            <button type="button" class="absen-pill ${st === 'Hadir' ? 'active-hadir' : ''}" data-santri-id="${item.santri_id}" data-absen-status="Hadir" title="Hadir">H</button>
            <button type="button" class="absen-pill ${st === 'Izin' ? 'active-izin' : ''}" data-santri-id="${item.santri_id}" data-absen-status="Izin" title="Izin">I</button>
            <button type="button" class="absen-pill ${st === 'Sakit' ? 'active-sakit' : ''}" data-santri-id="${item.santri_id}" data-absen-status="Sakit" title="Sakit">S</button>
            <button type="button" class="absen-pill ${st === 'Alpa' ? 'active-alpa' : ''}" data-santri-id="${item.santri_id}" data-absen-status="Alpa" title="Alpa">A</button>
          </div>
        </div>
      `;
      })
      .join('');
  }

  async function loadAbsen() {
    try {
      const tanggal = el.absenTanggal.value || new Date().toLocaleDateString('en-CA');
      const program = el.absenProgram.value;
      const { data } = await API.getAbsensi({
        tanggal,
        program,
        halaqoh: state.absenFilterHalaqoh,
      });
      // Default ke 'Hadir' untuk santri yang belum diabsen pada tanggal/program ini agar ustadz cepat
      state.absenItems = data.items.map((item) => ({
        ...item,
        status: item.status || 'Hadir',
      }));
      renderAbsenList();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function submitAbsen(mode) {
    if (state.absenItems.length === 0) {
      showToast('Tidak ada daftar santri untuk diabsen.', true);
      return;
    }

    const tanggal = el.absenTanggal.value || new Date().toLocaleDateString('en-CA');
    const program = el.absenProgram.value;

    try {
      await API.saveAbsensiBulk({
        tanggal,
        program,
        items: state.absenItems.map((i) => ({
          santri_id: i.santri_id,
          status: i.status,
        })),
      });

      const pesan = WA.buatPesanAbsenGrup({
        tanggal,
        program,
        halaqoh: state.absenFilterHalaqoh,
        namaUstadz: el.absenPembimbing.value || state.ustadz?.nama || 'Pengajar TPA',
        items: state.absenItems,
      });

      if (mode === 'group') {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(pesan).catch(() => {});
        }
        WA.bukaGrupWA();
        showToast('Absen tersimpan & teks disalin! Tinggal Tempel (Paste) di Grup WA.');
      } else if (mode === 'share') {
        WA.bukaWaShareText(pesan);
        showToast('Absen tersimpan & WhatsApp dibuka.');
      } else {
        showToast('Absen program berhasil disimpan.');
      }
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function openLaporanBulananModal(santriId, bulanParam = '') {
    const bulan = bulanParam || new Date().toLocaleDateString('en-CA').slice(0, 7);
    try {
      const { data } = await API.getLaporanBulanan(santriId, bulan);
      const { santri, kehadiran, setoran, daftar_setoran } = data;
      const totalPredikat = Math.max(1, setoran.total_setoran);

      const listHtml =
        daftar_setoran.length === 0
          ? '<div class="empty-state">Belum ada setoran di bulan ini.</div>'
          : daftar_setoran
              .map(
                (r) => `
                <div class="list-item">
                  <div class="item-main">
                    <div class="item-title">
                      <span>${escapeHtml(r.surat_atau_jilid)}</span>
                      <span class="badge ${r.jenis === 'hafalan' ? 'badge-hafalan' : 'badge-bacaan'}">${escapeHtml(r.jenis)}</span>
                    </div>
                    <div class="item-sub">${escapeHtml(r.ayat_atau_halaman)} &bull; ${escapeHtml(r.predikat)} &bull; ${escapeHtml(WA.formatTanggalIndo(r.tanggal))}</div>
                  </div>
                </div>
              `
              )
              .join('');

      openSheet(
        `Laporan ${WA.formatBulanIndo(data.bulan)}`,
        `
        <div class="ios-inset-group" style="margin-bottom: 12px;">
          <div class="ios-input-row">
            <label for="laporan-bulan-picker">Pilih Bulan</label>
            <input id="laporan-bulan-picker" type="month" value="${escapeHtml(data.bulan)}" />
          </div>
        </div>

        <div class="ios-card" style="margin-bottom: 12px;">
          <div class="item-title">${escapeHtml(santri.nama)}</div>
          <div class="item-sub">Halaqoh: ${escapeHtml(santri.kelompok)}</div>

          <div class="stat-bar-row">
            <div class="stat-bar-label">
              <span>Kehadiran Program</span>
              <span>${kehadiran.persentase_hadir}% (${kehadiran.hadir}/${kehadiran.total_pertemuan})</span>
            </div>
            <div class="stat-bar-track">
              <div class="stat-bar-fill" style="width:${kehadiran.persentase_hadir}%;"></div>
            </div>
            <div class="item-sub" style="margin-top:6px; font-size:12px;">
              Izin: ${kehadiran.izin} &bull; Sakit: ${kehadiran.sakit} &bull; Alpa: ${kehadiran.alpa}
            </div>
          </div>

          <div class="stat-bar-row" style="margin-top:14px;">
            <div class="stat-bar-label">
              <span>Setoran Bulan Ini</span>
              <span>${setoran.total_setoran}x (${setoran.total_hafalan} Hafalan, ${setoran.total_bacaan} Bacaan)</span>
            </div>
            <div class="stat-bar-track">
              <div class="stat-bar-fill" style="width:${Math.round((setoran.mumtaz / totalPredikat) * 100)}%; background:#16A34A;"></div>
            </div>
            <div class="item-sub" style="margin-top:6px; font-size:12px;">
              🌟 Mumtaz: ${setoran.mumtaz} &bull; ✅ Lancar: ${setoran.lancar} &bull; 🔁 Murojaah: ${setoran.perlu_murojaah}
            </div>
          </div>

          ${
            setoran.capaian_hafalan_terakhir || setoran.capaian_bacaan_terakhir
              ? `<div class="item-sub" style="margin-top:10px; padding-top:10px; border-top:0.5px solid var(--ios-separator);">
                  ${setoran.capaian_hafalan_terakhir ? `📖 <strong>Hafalan Terakhir:</strong> ${escapeHtml(setoran.capaian_hafalan_terakhir)}<br/>` : ''}
                  ${setoran.capaian_bacaan_terakhir ? `🕌 <strong>Bacaan Terakhir:</strong> ${escapeHtml(setoran.capaian_bacaan_terakhir)}` : ''}
                </div>`
              : ''
          }
        </div>

        <button type="button" id="btn-kirim-laporan-bulanan-wa" class="ios-btn ios-btn-wa" style="margin-bottom: 14px;">
          💬 Kirim Laporan 1 Bulan ke WA Ortu
        </button>

        <div class="ios-section-label">RINCIAN SETORAN BULAN INI (${daftar_setoran.length})</div>
        <div class="ios-list-card">${listHtml}</div>
        `
      );

      document.getElementById('laporan-bulan-picker').addEventListener('change', (e) => {
        if (e.target.value) openLaporanBulananModal(santriId, e.target.value);
      });

      document.getElementById('btn-kirim-laporan-bulanan-wa').addEventListener('click', () => {
        const pesan = WA.buatPesanLaporanBulanan(data);
        if (!santri.no_wa_ortu) {
          WA.bukaWaShareText(pesan);
          showToast('Nomor WA ortu belum diisi — silakan pilih kontak di WhatsApp.');
        } else {
          WA.bukaWhatsApp(santri.no_wa_ortu, pesan);
          showToast('Laporan bulanan dibuka di WhatsApp orang tua.');
        }
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function openSantriFormModal(santri = null) {
    const isEdit = Boolean(santri);
    const currentHalaqoh = santri?.kelompok || HALAQOH_LIST[0];
    const halaqohOptions = Array.from(new Set([...HALAQOH_LIST, currentHalaqoh]))
      .map(
        (h) =>
          `<option value="${escapeHtml(h)}" ${h === currentHalaqoh ? 'selected' : ''}>${escapeHtml(h)}</option>`
      )
      .join('');

    openSheet(
      isEdit ? 'Edit Data Santri' : 'Tambah Santri Baru',
      `
      <form id="modal-santri-form">
        <div class="ios-inset-group">
          <div class="ios-input-row">
            <label for="m-santri-nama">Nama Santri</label>
            <input id="m-santri-nama" type="text" value="${escapeHtml(santri?.nama || '')}" placeholder="Nama lengkap" required />
          </div>
          <div class="ios-input-row">
            <label for="m-santri-kelompok">Halaqoh</label>
            <select id="m-santri-kelompok" required>${halaqohOptions}</select>
          </div>
          <div class="ios-input-row">
            <label for="m-santri-ortu">Nama Ortu</label>
            <input id="m-santri-ortu" type="text" value="${escapeHtml(santri?.nama_ortu || '')}" placeholder="Opsional (Bapak/Ibu ...)" />
          </div>
          <div class="ios-input-row">
            <label for="m-santri-wa">No. WA Ortu</label>
            <input id="m-santri-wa" type="tel" value="${escapeHtml(santri?.no_wa_ortu || '')}" placeholder="628xxxxxxxxxx (opsional)" />
          </div>
        </div>
        <div class="form-submit-stack">
          <button type="submit" class="ios-btn ios-btn-primary">
            ${isEdit ? 'Simpan Perubahan' : 'Simpan Santri'}
          </button>
          ${
            isEdit
              ? `<button type="button" id="btn-delete-santri" class="ios-btn ios-btn-danger">Hapus Santri</button>`
              : ''
          }
        </div>
      </form>
      `
    );

    document.getElementById('modal-santri-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        nama: document.getElementById('m-santri-nama').value,
        kelompok: document.getElementById('m-santri-kelompok').value,
        nama_ortu: document.getElementById('m-santri-ortu').value,
        no_wa_ortu: document.getElementById('m-santri-wa').value,
      };
      try {
        if (isEdit) {
          await API.updateSantri(santri.id, payload);
          showToast('Data santri berhasil diperbarui.');
        } else {
          await API.createSantri(payload);
          showToast('Santri baru berhasil ditambahkan.');
        }
        closeSheet();
        await loadSantriList('');
        loadDashboard();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    if (isEdit) {
      document.getElementById('btn-delete-santri').addEventListener('click', async () => {
        if (!confirm(`Yakin ingin menghapus santri ${santri.nama}? Semua riwayat setorannya juga akan terhapus.`)) {
          return;
        }
        try {
          await API.deleteSantri(santri.id);
          showToast('Santri telah dihapus.');
          closeSheet();
          await loadSantriList('');
          loadDashboard();
        } catch (err) {
          showToast(err.message, true);
        }
      });
    }
  }

  async function openSantriDetailModal(id) {
    try {
      const { data } = await API.getSantriDetail(id);
      const { santri, riwayat } = data;
      const riwayatHtml =
        riwayat.length === 0
          ? '<div class="empty-state">Santri ini belum memiliki catatan setoran.</div>'
          : riwayat
              .map(
                (r) => `
                <div class="list-item">
                  <div class="item-main">
                    <div class="item-title">
                      <span>${escapeHtml(r.surat_atau_jilid)}</span>
                      <span class="badge ${r.jenis === 'hafalan' ? 'badge-hafalan' : 'badge-bacaan'}">${escapeHtml(r.jenis)}</span>
                    </div>
                    <div class="item-sub">${escapeHtml(r.ayat_atau_halaman)} &bull; ${escapeHtml(r.predikat)} &bull; ${escapeHtml(WA.formatTanggalIndo(r.tanggal))}</div>
                  </div>
                </div>
              `
              )
              .join('');

      openSheet(
        santri.nama,
        `
        <div class="ios-card" style="margin-bottom: 14px;">
          <div class="item-sub">
            <strong>Halaqoh:</strong> ${escapeHtml(santri.kelompok)}<br/>
            <strong>Orang Tua:</strong> ${escapeHtml(santri.nama_ortu)}<br/>
            <strong>No. WhatsApp:</strong> ${santri.no_wa_ortu ? escapeHtml(santri.no_wa_ortu) : '<em>Belum diisi</em>'}
          </div>
          <div style="display:flex; gap:8px; margin-top:12px; flex-wrap:wrap;">
            <button type="button" id="btn-sheet-catat" class="ios-btn-small" style="flex:1;">+ Catat Setoran</button>
            <button type="button" id="btn-sheet-laporan" class="ios-btn-small" style="flex:1; background:#16A34A;">📊 Laporan 1 Bulan</button>
            <button type="button" id="btn-sheet-edit" class="ios-btn-small" style="flex:1; background:#007AFF;">Edit Data</button>
          </div>
        </div>
        <div class="ios-section-label">RIWAYAT SETORAN (${riwayat.length})</div>
        <div class="ios-list-card">${riwayatHtml}</div>
        `
      );

      document.getElementById('btn-sheet-laporan').addEventListener('click', () => {
        openLaporanBulananModal(santri.id);
      });
      document.getElementById('btn-sheet-edit').addEventListener('click', () => {
        openSantriFormModal(santri);
      });
      document.getElementById('btn-sheet-catat').addEventListener('click', () => {
        closeSheet();
        el.setoranSantri.value = String(santri.id);
        switchTab('setoran');
      });
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function openAccountSheet() {
    let ustadzRows = [];
    try {
      const res = await API.getUstadzList();
      ustadzRows = res.data;
    } catch {
      ustadzRows = [];
    }

    const listHtml = ustadzRows
      .map(
        (u) => `
        <div class="list-item">
          <div class="item-main">
            <div class="item-title">${escapeHtml(u.nama)}</div>
            <div class="item-sub">@${escapeHtml(u.username)}</div>
          </div>
        </div>
      `
      )
      .join('');

    openSheet(
      'Akun Pengajar',
      `
      <div class="ios-card" style="margin-bottom:14px;">
        <div class="item-title">${escapeHtml(state.ustadz?.nama || '')}</div>
        <div class="item-sub">Login sebagai @${escapeHtml(state.ustadz?.username || '')}</div>
      </div>

      <div class="ios-section-label">TAMBAH AKUN USTADZ / USTADZAH</div>
      <form id="modal-ustadz-form" class="ios-inset-group">
        <div class="ios-input-row">
          <label for="u-nama">Nama</label>
          <input id="u-nama" type="text" placeholder="Ustadzah Fatimah" required />
        </div>
        <div class="ios-input-row">
          <label for="u-username">Username</label>
          <input id="u-username" type="text" placeholder="fatimah" required />
        </div>
        <div class="ios-input-row">
          <label for="u-password">Password</label>
          <input id="u-password" type="password" placeholder="Min. 6 karakter" required />
        </div>
        <div style="padding:12px 16px;">
          <button type="submit" class="ios-btn ios-btn-primary">Tambah Pengajar</button>
        </div>
      </form>

      <div class="ios-section-label">DAFTAR PENGAJAR TERDAFTAR</div>
      <div class="ios-list-card" style="margin-bottom:18px;">${listHtml}</div>

      <button type="button" id="btn-logout" class="ios-btn ios-btn-danger">Keluar (Logout)</button>
      `
    );

    document.getElementById('modal-ustadz-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await API.createUstadz({
          nama: document.getElementById('u-nama').value,
          username: document.getElementById('u-username').value,
          password: document.getElementById('u-password').value,
        });
        showToast('Akun pengajar baru berhasil dibuat.');
        openAccountSheet();
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
      await API.logout();
      closeSheet();
      showLogin();
      showToast('Berhasil keluar.');
    });
  }

  function openInstallGuideSheet() {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      state.deferredInstallPrompt.userChoice.then(() => {
        state.deferredInstallPrompt = null;
        el.btnInstallPwa.classList.add('hidden');
        el.pwaInstallBanner.classList.add('hidden');
      });
      return;
    }

    openSheet(
      'Pasang di Layar Utama',
      `
      <div class="ios-card" style="line-height:1.6; font-size:14px;">
        <p style="margin-top:0;"><strong>Untuk iPhone (Safari):</strong></p>
        <ol style="padding-left:18px; margin:0 0 14px;">
          <li>Ketuk ikon <strong>Bagikan (Share)</strong> kotak dengan panah ke atas di bagian bawah layar.</li>
          <li>Gulir ke bawah lalu pilih <strong>Tambahkan ke Layar Utama (Add to Home Screen)</strong>.</li>
          <li>Ketuk <strong>Tambah (Add)</strong> di pojok kanan atas.</li>
        </ol>
        <p style="margin:0;"><strong>Untuk Android (Chrome):</strong></p>
        <ol style="padding-left:18px; margin:4px 0 0;">
          <li>Ketuk menu titik tiga (⋮) di pojok kanan atas Chrome.</li>
          <li>Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke Layar Utama</strong>.</li>
        </ol>
      </div>
      `
    );
  }

  async function submitSetoran(sendWa) {
    const santriId = el.setoranSantri.value;
    if (!santriId) {
      showToast('Pilih santri terlebih dahulu.', true);
      return;
    }

    const isHafalan = state.jenisSetoran === 'hafalan';
    const suratAtauJilid = isHafalan
      ? el.hafalanSurat.value
      : el.bacaanJilid.value;

    let ayatAtauHalaman = '';
    if (isHafalan) {
      const mulai = Number(el.hafalanAyatMulai.value);
      const sampai = Number(el.hafalanAyatSampai.value);
      if (sampai < mulai) {
        showToast('Ayat akhir tidak boleh lebih kecil dari ayat awal.', true);
        return;
      }
      ayatAtauHalaman = mulai === sampai ? `Ayat ${mulai}` : `Ayat ${mulai} - ${sampai}`;
    } else {
      const mulai = Number(el.bacaanHalamanMulai.value);
      const sampai = Number(el.bacaanHalamanSampai.value);
      if (sampai < mulai) {
        showToast('Halaman akhir tidak boleh lebih kecil dari halaman awal.', true);
        return;
      }
      ayatAtauHalaman = mulai === sampai ? `Halaman ${mulai}` : `Halaman ${mulai} - ${sampai}`;
    }

    if (!suratAtauJilid || !ayatAtauHalaman) {
      showToast('Lengkapi nama surah/jilid dan ayat/halaman.', true);
      return;
    }

    try {
      const { data: created } = await API.createSetoran({
        santri_id: Number(santriId),
        tanggal: el.setoranTanggal.value,
        pembimbing: el.setoranPembimbing.value,
        jenis: state.jenisSetoran,
        surat_atau_jilid: suratAtauJilid,
        ayat_atau_halaman: ayatAtauHalaman,
        predikat: state.predikat,
        catatan: el.setoranCatatan.value.trim(),
      });

      cachedSetoranMap.set(Number(created.id), created);

      // Reset catatan agar siap untuk santri berikutnya
      el.setoranCatatan.value = '';

      if (sendWa) {
        if (!created.no_wa_ortu) {
          showToast('Setoran tersimpan. Nomor WA ortu belum diisi — lengkapi di tab Santri.');
        } else {
          const pesan = WA.buatPesanLaporan(created);
          WA.bukaWhatsApp(created.no_wa_ortu, pesan);
          await API.markWaSent(created.id);
          showToast('Setoran tersimpan & WhatsApp orang tua dibuka!');
        }
      } else {
        showToast('Setoran berhasil disimpan.');
      }

      loadDashboard();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  function showLogin() {
    state.ustadz = null;
    el.appShell.classList.add('hidden');
    el.loginScreen.classList.remove('hidden');
  }

  async function showApp(ustadz) {
    state.ustadz = ustadz;
    el.ustadzInitial.textContent = (ustadz.nama || 'U').charAt(0).toUpperCase();
    el.loginScreen.classList.add('hidden');
    el.appShell.classList.remove('hidden');

    const today = new Date();
    const todayIso = today.toLocaleDateString('en-CA');
    el.setoranTanggal.value = todayIso;
    el.absenTanggal.value = todayIso;
    el.todayDateLabel.textContent = today.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    await loadSantriList('');
    await loadDashboard();
  }

  function bindEvents() {
    el.loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await API.login(el.loginUsername.value, el.loginPassword.value);
        el.loginPassword.value = '';
        await showApp(res.ustadz);
        showToast(`Selamat datang, ${res.ustadz.nama}!`);
      } catch (err) {
        showToast(err.message, true);
      }
    });

    document.querySelectorAll('.tab-item').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll('[data-go-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.goTab));
    });

    document.getElementById('btn-quick-hafalan').addEventListener('click', () => {
      setJenisSetoran('hafalan');
      switchTab('setoran');
    });

    document.getElementById('btn-quick-bacaan').addEventListener('click', () => {
      setJenisSetoran('bacaan');
      switchTab('setoran');
    });

    document.querySelectorAll('#setoran-form .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => setJenisSetoran(btn.dataset.jenis));
    });

    el.hafalanSurat.addEventListener('change', () => {
      populateAyatDropdowns(el.hafalanSurat.value);
    });

    el.hafalanAyatMulai.addEventListener('change', () => {
      if (Number(el.hafalanAyatSampai.value) < Number(el.hafalanAyatMulai.value)) {
        el.hafalanAyatSampai.value = el.hafalanAyatMulai.value;
      }
    });

    el.bacaanJilid.addEventListener('change', () => {
      populateBacaanHalamanDropdowns(el.bacaanJilid.value);
    });

    el.bacaanHalamanMulai.addEventListener('change', () => {
      if (Number(el.bacaanHalamanSampai.value) < Number(el.bacaanHalamanMulai.value)) {
        el.bacaanHalamanSampai.value = el.bacaanHalamanMulai.value;
      }
    });

    document.querySelectorAll('#predikat-pills .predikat-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.predikat = btn.dataset.val;
        document.querySelectorAll('#predikat-pills .predikat-pill').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
      });
    });

    el.setoranForm.addEventListener('submit', (e) => {
      e.preventDefault();
      submitSetoran(true);
    });

    document.getElementById('btn-simpan-saja').addEventListener('click', () => {
      submitSetoran(false);
    });

    document.getElementById('btn-add-santri').addEventListener('click', () => {
      openSantriFormModal(null);
    });

    let searchTimer = null;
    el.santriSearchInput.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(
        () => loadSantriList(el.santriSearchInput.value, state.santriFilterHalaqoh),
        200
      );
    });

    document.querySelectorAll('#santri-halaqoh-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.santriFilterHalaqoh = btn.dataset.halaqoh;
        document.querySelectorAll('#santri-halaqoh-filter .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        loadSantriList(el.santriSearchInput.value, state.santriFilterHalaqoh);
      });
    });

    el.santriList.addEventListener('click', (e) => {
      const row = e.target.closest('[data-santri-id]');
      if (row) openSantriDetailModal(Number(row.dataset.santriId));
    });

    // Event Tab Absen Program
    el.absenTanggal.addEventListener('change', loadAbsen);
    el.absenProgram.addEventListener('change', loadAbsen);

    document.querySelectorAll('#absen-halaqoh-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.absenFilterHalaqoh = btn.dataset.halaqoh;
        document.querySelectorAll('#absen-halaqoh-filter .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        loadAbsen();
      });
    });

    document.getElementById('btn-absen-semua-hadir').addEventListener('click', () => {
      state.absenItems = state.absenItems.map((item) => ({ ...item, status: 'Hadir' }));
      renderAbsenList();
      showToast('Semua santri ditandai Hadir.');
    });

    el.absenSantriList.addEventListener('click', (e) => {
      const pill = e.target.closest('[data-absen-status]');
      if (!pill) return;
      const santriId = Number(pill.dataset.santriId);
      const status = pill.dataset.absenStatus;
      const target = state.absenItems.find((i) => Number(i.santri_id) === santriId);
      if (target) {
        target.status = status;
        renderAbsenList();
      }
    });

    document.getElementById('btn-absen-kirim-grup').addEventListener('click', () => submitAbsen('group'));
    document.getElementById('btn-absen-share-wa').addEventListener('click', () => submitAbsen('share'));
    document.getElementById('btn-absen-simpan').addEventListener('click', () => submitAbsen('save'));

    document.querySelectorAll('#riwayat-jenis-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.riwayatFilterJenis = btn.dataset.filter;
        document.querySelectorAll('#riwayat-jenis-filter .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        loadRiwayat();
      });
    });

    el.riwayatSantriFilter.addEventListener('change', () => {
      state.riwayatFilterSantri = el.riwayatSantriFilter.value;
      loadRiwayat();
    });

    // Delegasi tombol Kirim WA di daftar Beranda & Riwayat
    [el.dashboardRecentList, el.riwayatList].forEach((container) => {
      container.addEventListener('click', (e) => {
        const waBtn = e.target.closest('[data-action="kirim-wa"]');
        if (waBtn) {
          handleKirimWaById(waBtn.dataset.id);
        }
      });
    });

    document.getElementById('btn-account-sheet').addEventListener('click', openAccountSheet);
    document.getElementById('sheet-close-btn').addEventListener('click', closeSheet);
    el.sheetBackdrop.addEventListener('click', (e) => {
      if (e.target === el.sheetBackdrop) closeSheet();
    });

    el.btnInstallPwa.addEventListener('click', openInstallGuideSheet);
    el.btnBannerInstall.addEventListener('click', openInstallGuideSheet);
  }

  function setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (!isStandalone) {
      el.btnInstallPwa.classList.remove('hidden');
      el.pwaInstallBanner.classList.remove('hidden');
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      el.btnInstallPwa.classList.remove('hidden');
      el.pwaInstallBanner.classList.remove('hidden');
    });
  }

  async function init() {
    populateSurahDropdown();
    populateBacaanHalamanDropdowns(el.bacaanJilid.value);
    bindEvents();
    setupPWA();

    try {
      const { ustadz } = await API.me();
      await showApp(ustadz);
    } catch {
      showLogin();
    }
  }

  init();
})();
