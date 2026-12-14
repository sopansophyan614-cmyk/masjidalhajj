/**
 * Helper komunikasi HTTP dengan backend Express (/api/*).
 */
window.AlHajjAPI = (function () {
  async function request(url, options = {}) {
    const config = {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    };

    const response = await fetch(url, config);
    const text = await response.text();
    let payload = {};
    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      payload = {};
    }

    if (!response.ok) {
      const err = new Error(payload.error || 'Terjadi kesalahan pada server.');
      err.status = response.status;
      throw err;
    }
    return payload;
  }

  return {
    me: () => request('/api/auth/me'),
    login: (username, password) =>
      request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      }),
    logout: () => request('/api/auth/logout', { method: 'POST' }),
    getUstadzList: () => request('/api/auth/ustadz'),
    createUstadz: (data) =>
      request('/api/auth/ustadz', {
        method: 'POST',
        body: JSON.stringify(data),
      }),

    getDashboard: () => request('/api/setoran/dashboard'),
    getSantriList: (q = '', halaqoh = '') => {
      const sp = new URLSearchParams();
      if (q) sp.set('q', q);
      if (halaqoh) sp.set('halaqoh', halaqoh);
      const qs = sp.toString();
      return request(`/api/santri${qs ? `?${qs}` : ''}`);
    },
    getSantriDetail: (id) => request(`/api/santri/${id}`),
    createSantri: (data) =>
      request('/api/santri', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateSantri: (id, data) =>
      request(`/api/santri/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    deleteSantri: (id) =>
      request(`/api/santri/${id}`, { method: 'DELETE' }),

    getSetoranList: (params = {}) => {
      const sp = new URLSearchParams();
      if (params.jenis) sp.set('jenis', params.jenis);
      if (params.santri_id) sp.set('santri_id', params.santri_id);
      if (params.wa_sent !== undefined && params.wa_sent !== '') {
        sp.set('wa_sent', params.wa_sent);
      }
      const qs = sp.toString();
      return request(`/api/setoran${qs ? `?${qs}` : ''}`);
    },
    createSetoran: (data) =>
      request('/api/setoran', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    markWaSent: (id) =>
      request(`/api/setoran/${id}/wa-sent`, { method: 'PATCH' }),
    deleteSetoran: (id) =>
      request(`/api/setoran/${id}`, { method: 'DELETE' }),

    getAbsensi: (params = {}) => {
      const sp = new URLSearchParams();
      if (params.tanggal) sp.set('tanggal', params.tanggal);
      if (params.program) sp.set('program', params.program);
      if (params.halaqoh) sp.set('halaqoh', params.halaqoh);
      const qs = sp.toString();
      return request(`/api/absensi${qs ? `?${qs}` : ''}`);
    },
    saveAbsensiBulk: (data) =>
      request('/api/absensi/bulk', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    getLaporanBulanan: (santriId, bulan = '') =>
      request(`/api/santri/${santriId}/laporan-bulanan${bulan ? `?bulan=${encodeURIComponent(bulan)}` : ''}`),
  };
})();
