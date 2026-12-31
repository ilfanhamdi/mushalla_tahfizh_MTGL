/* ==========================================================================
   Tahfizh Labuang — Core App Layer
   Works seamlessly with Google Apps Script (`google.script.run`)
   AND standalone local browser preview (localStorage seed data fallback)
   ========================================================================== */

(function () {
  // ===== KONFIGURASI DEPLOY GITHUB PAGES + GOOGLE SHEETS =====
  // Tempel URL Web App Google Apps Script (.../exec) di sini agar PWA di GitHub Pages
  // langsung terhubung ke Google Sheets Anda. Kosongkan ('') untuk mode demo lokal.
  if (typeof window.GAS_API_URL === 'undefined') {
    window.GAS_API_URL = 'https://script.google.com/macros/s/AKfycbzHz4lDl2NUgUU4bS-B7G5XZyK_NsA_VvYTGY1XcfsvvUiR4-Hmz9kz9FrD8elx1YXo5A/exec';
  }

  const THEME_KEY = 'mtgl_theme';
  const USER_KEY = 'mtgl_user';
  const TOKEN_KEY = 'mtgl_token';
  const DB_KEY = 'mtgl_local_db_v2';
  const REMOTE_CACHE_KEY = 'mtgl_remote_cache_v2';
  const REMOTE_TS_KEY = 'mtgl_remote_ts_v2';
  const CACHE_TTL_MS = 2 * 60 * 1000;

  const hasGAS = () => typeof window.google !== 'undefined' && google.script && google.script.run;
  const hasRemoteAPI = () => !!(window.GAS_API_URL && /^https:\/\/script\.google\.com\//i.test(window.GAS_API_URL.trim()));

  function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function setToken(t) { try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

  function escHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function remoteCall(action, ...args) {
    return fetch(window.GAS_API_URL.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, args, token: getToken() })
    }).then(r => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(res => {
      if (res && res.authError) {
        setToken('');
        setUser(null);
        clearRemoteCache();
        if (!/index\.html$/i.test(location.pathname)) {
          alert('Sesi Anda telah berakhir. Silakan login kembali.');
          window.location.href = 'index.html';
        }
      }
      return res;
    });
  }

  function readRemoteCache() {
    try { const raw = localStorage.getItem(REMOTE_CACHE_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeRemoteCache(data) {
    try {
      localStorage.setItem(REMOTE_CACHE_KEY, JSON.stringify(data));
      localStorage.setItem(REMOTE_TS_KEY, String(Date.now()));
    } catch (e) {}
  }
  function clearRemoteCache() {
    try { localStorage.removeItem(REMOTE_TS_KEY); } catch (e) {}
  }
  function isRemoteCacheFresh() {
    const ts = Number(localStorage.getItem(REMOTE_TS_KEY) || 0);
    return ts > 0 && (Date.now() - ts) < CACHE_TTL_MS && !!readRemoteCache();
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDaysISO(base, delta) {
    const d = new Date(base + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function createSeedDB() {
    const t = todayISO();
    const t1 = addDaysISO(t, -2);
    const t2 = addDaysISO(t, -5);
    const t3 = addDaysISO(t, -7);

    return {
      users: [
        { id_user: 'U001', nama: 'Admin Labuang', username: 'admin', password: '123', role: 'admin' },
        { id_user: 'U002', nama: 'Ustadz Ilfan', username: 'ilfan', password: '123', role: 'guru' },
        { id_user: 'U003', nama: 'Ustadzah Sabrina', username: 'sabrina', password: '123', role: 'guru' },
        { id_user: 'U004', nama: 'Pengurus Lembaga', username: 'pengurus', password: '123', role: 'pengurus' }
      ],
      santri: [
        { id_santri: 'S001', nama_lengkap: 'Ahmad Fathir Al-Ghifari', ttl: 'Labuang, 14 Mar 2014', nama_ayah: 'H. Rahmat', nama_ibu: 'Siti Aminah', no_wa_ortu: '6281234567801', jumlah_hafalan: '3', detail_juz: '30, 29, 1', tahun_masuk: '2025', status: 'Aktif' },
        { id_santri: 'S002', nama_lengkap: 'Aisyah Humaira', ttl: 'Bukittinggi, 22 Jan 2015', nama_ayah: 'Budi Santoso', nama_ibu: 'Nurlaila', no_wa_ortu: '6281234567802', jumlah_hafalan: '2', detail_juz: '30, 29', tahun_masuk: '2025', status: 'Aktif' },
        { id_santri: 'S003', nama_lengkap: 'Bilal Ramadhan', ttl: 'Padang, 09 Agu 2014', nama_ayah: 'Zulkifli', nama_ibu: 'Mariam', no_wa_ortu: '6281234567803', jumlah_hafalan: '1', detail_juz: '30', tahun_masuk: '2026', status: 'Aktif' },
        { id_santri: 'S004', nama_lengkap: 'Fatimah Az-Zahra', ttl: 'Labuang, 03 Nov 2015', nama_ayah: 'Syamsul', nama_ibu: 'Kartini', no_wa_ortu: '6281234567804', jumlah_hafalan: '4', detail_juz: '30, 29, 28, 1', tahun_masuk: '2024', status: 'Aktif' },
        { id_santri: 'S005', nama_lengkap: 'Hamzah Al-Khattab', ttl: 'Payakumbuh, 18 Mei 2013', nama_ayah: 'Fauzi', nama_ibu: 'Rosmawati', no_wa_ortu: '6281234567805', jumlah_hafalan: '2', detail_juz: '30, 1', tahun_masuk: '2025', status: 'Aktif' },
        { id_santri: 'S006', nama_lengkap: 'Khadijah Nurul Huda', ttl: 'Labuang, 11 Feb 2016', nama_ayah: 'Hendra', nama_ibu: 'Yulia', no_wa_ortu: '6281234567806', jumlah_hafalan: '1', detail_juz: '30', tahun_masuk: '2026', status: 'Aktif' },
        { id_santri: 'S007', nama_lengkap: 'Muhammad Rayyan', ttl: 'Agam, 27 Sep 2014', nama_ayah: 'Darmawan', nama_ibu: 'Fitri', no_wa_ortu: '6281234567807', jumlah_hafalan: '3', detail_juz: '30, 1, 2', tahun_masuk: '2025', status: 'Aktif' },
        { id_santri: 'S008', nama_lengkap: 'Nabila Safitri', ttl: 'Labuang, 05 Des 2015', nama_ayah: 'Irfan', nama_ibu: 'Desi', no_wa_ortu: '6281234567808', jumlah_hafalan: '1', detail_juz: '30', tahun_masuk: '2026', status: 'Cuti' },
        { id_santri: 'S009', nama_lengkap: 'Umar Al-Faruq', ttl: 'Bukittinggi, 19 Apr 2014', nama_ayah: 'Ridwan', nama_ibu: 'Lestari', no_wa_ortu: '6281234567809', jumlah_hafalan: '5', detail_juz: '30, 29, 1, 2, 3', tahun_masuk: '2024', status: 'Lulus' },
        { id_santri: 'S010', nama_lengkap: 'Zaid Bin Tsabit', ttl: 'Labuang, 30 Jun 2015', nama_ayah: 'Arifin', nama_ibu: 'Wati', no_wa_ortu: '6281234567810', jumlah_hafalan: '2', detail_juz: '30, 29', tahun_masuk: '2026', status: 'Aktif' }
      ],
      rombel: [
        { id_rombel: 'R001', nama_rombel: 'Rombel A - Ilfan', id_guru: 'U002', tahun_ajaran: '2026' },
        { id_rombel: 'R002', nama_rombel: 'Rombel B - Ilfan', id_guru: 'U002', tahun_ajaran: '2026' },
        { id_rombel: 'R003', nama_rombel: 'Rombel C - Ilfan', id_guru: 'U002', tahun_ajaran: '2026' },
        { id_rombel: 'R004', nama_rombel: 'Rombel A - Sabrina', id_guru: 'U003', tahun_ajaran: '2026' },
        { id_rombel: 'R005', nama_rombel: 'Rombel B - Sabrina', id_guru: 'U003', tahun_ajaran: '2026' },
        { id_rombel: 'R006', nama_rombel: 'Rombel C - Sabrina', id_guru: 'U003', tahun_ajaran: '2026' }
      ],
      rombel_santri: [
        { id_relasi: 'RS1', id_rombel: 'R001', id_santri: 'S001' },
        { id_relasi: 'RS2', id_rombel: 'R001', id_santri: 'S002' },
        { id_relasi: 'RS3', id_rombel: 'R001', id_santri: 'S003' },
        { id_relasi: 'RS4', id_rombel: 'R001', id_santri: 'S004' },
        { id_relasi: 'RS5', id_rombel: 'R002', id_santri: 'S005' },
        { id_relasi: 'RS6', id_rombel: 'R002', id_santri: 'S006' },
        { id_relasi: 'RS7', id_rombel: 'R002', id_santri: 'S007' },
        { id_relasi: 'RS8', id_rombel: 'R002', id_santri: 'S010' }
      ],
      absensi: [
        // Hari ini
        { id_absen: 'A1', id_santri: 'S001', id_rombel: 'R001', tanggal: t, status_hadir: 'H' },
        { id_absen: 'A2', id_santri: 'S002', id_rombel: 'R001', tanggal: t, status_hadir: 'H' },
        { id_absen: 'A3', id_santri: 'S003', id_rombel: 'R001', tanggal: t, status_hadir: 'A' },
        { id_absen: 'A4', id_santri: 'S004', id_rombel: 'R001', tanggal: t, status_hadir: 'H' },
        { id_absen: 'A5', id_santri: 'S005', id_rombel: 'R002', tanggal: t, status_hadir: 'H' },
        { id_absen: 'A6', id_santri: 'S006', id_rombel: 'R002', tanggal: t, status_hadir: 'S' },
        { id_absen: 'A7', id_santri: 'S007', id_rombel: 'R002', tanggal: t, status_hadir: 'H' },
        { id_absen: 'A8', id_santri: 'S010', id_rombel: 'R002', tanggal: t, status_hadir: 'H' },
        // Pertemuan sebelumnya (Bilal Alfa 3x berturut-turut untuk demo alert)
        { id_absen: 'A9', id_santri: 'S003', id_rombel: 'R001', tanggal: t1, status_hadir: 'A' },
        { id_absen: 'A10', id_santri: 'S003', id_rombel: 'R001', tanggal: t2, status_hadir: 'A' },
        { id_absen: 'A11', id_santri: 'S001', id_rombel: 'R001', tanggal: t1, status_hadir: 'H' },
        { id_absen: 'A12', id_santri: 'S002', id_rombel: 'R001', tanggal: t1, status_hadir: 'H' },
        { id_absen: 'A13', id_santri: 'S004', id_rombel: 'R001', tanggal: t1, status_hadir: 'H' },
        { id_absen: 'A14', id_santri: 'S005', id_rombel: 'R002', tanggal: t2, status_hadir: 'I' }
      ],
      setoran: [
        { id_setoran: 'ST1', id_santri: 'S001', id_guru: 'U002', tanggal: t, jenis: 'Ziyadah', surah: 'An-Naba\'', ayat_awal: 1, ayat_akhir: 16, halaman: 582, jumlah_baris: 9, nilai_tajwid: 90, nilai_kelancaran: 88, predikat: 'Mumtaz', komentar: 'Lancar, pertahankan' },
        { id_setoran: 'ST2', id_santri: 'S001', id_guru: 'U002', tanggal: t, jenis: 'Murajaah', surah: 'An-Nas', ayat_awal: 1, ayat_akhir: 6, halaman: 604, jumlah_baris: 7, nilai_tajwid: 92, nilai_kelancaran: 95, predikat: 'Mumtaz', komentar: 'Sangat baik' },
        { id_setoran: 'ST3', id_santri: 'S002', id_guru: 'U002', tanggal: t, jenis: 'Ziyadah', surah: 'Al-Mulk', ayat_awal: 1, ayat_akhir: 8, halaman: 562, jumlah_baris: 8, nilai_tajwid: 86, nilai_kelancaran: 84, predikat: 'Jayyid Jiddan', komentar: 'Perbaiki mad & ghunnah' },
        { id_setoran: 'ST4', id_santri: 'S004', id_guru: 'U002', tanggal: t, jenis: 'Ziyadah', surah: 'Al-Baqarah', ayat_awal: 1, ayat_akhir: 7, halaman: 2, jumlah_baris: 10, nilai_tajwid: 94, nilai_kelancaran: 92, predikat: 'Mumtaz', komentar: 'Lancar, pertahankan' },
        { id_setoran: 'ST5', id_santri: 'S005', id_guru: 'U002', tanggal: t, jenis: 'Murajaah', surah: 'Al-Ikhlas', ayat_awal: 1, ayat_akhir: 4, halaman: 604, jumlah_baris: 5, nilai_tajwid: 82, nilai_kelancaran: 80, predikat: 'Jayyid', komentar: 'Perlu murajaah di rumah' },
        { id_setoran: 'ST6', id_santri: 'S007', id_guru: 'U002', tanggal: t, jenis: 'Ziyadah', surah: 'Yasin', ayat_awal: 1, ayat_akhir: 12, halaman: 440, jumlah_baris: 7, nilai_tajwid: 88, nilai_kelancaran: 87, predikat: 'Jayyid Jiddan', komentar: 'Lancar, pertahankan' },
        { id_setoran: 'ST7', id_santri: 'S010', id_guru: 'U002', tanggal: t, jenis: 'Ziyadah', surah: 'Al-Fajr', ayat_awal: 1, ayat_akhir: 14, halaman: 593, jumlah_baris: 6, nilai_tajwid: 80, nilai_kelancaran: 78, predikat: 'Jayyid', komentar: 'Perlu murajaah di rumah' },
        // Riwayat sebelumnya untuk grafik mingguan & progres
        { id_setoran: 'ST8', id_santri: 'S001', id_guru: 'U002', tanggal: t1, jenis: 'Ziyadah', surah: 'Al-Mursalat', ayat_awal: 35, ayat_akhir: 50, halaman: 581, jumlah_baris: 8, nilai_tajwid: 88, nilai_kelancaran: 86, predikat: 'Jayyid Jiddan', komentar: 'Lancar, pertahankan' },
        { id_setoran: 'ST9', id_santri: 'S004', id_guru: 'U002', tanggal: t1, jenis: 'Ziyadah', surah: 'Al-Fatihah', ayat_awal: 1, ayat_akhir: 7, halaman: 1, jumlah_baris: 7, nilai_tajwid: 92, nilai_kelancaran: 90, predikat: 'Mumtaz', komentar: 'Lancar' },
        { id_setoran: 'ST10', id_santri: 'S002', id_guru: 'U002', tanggal: t2, jenis: 'Ziyadah', surah: 'Al-Qalam', ayat_awal: 1, ayat_akhir: 15, halaman: 564, jumlah_baris: 9, nilai_tajwid: 86, nilai_kelancaran: 85, predikat: 'Jayyid Jiddan', komentar: 'Mantap' },
        { id_setoran: 'ST11', id_santri: 'S007', id_guru: 'U002', tanggal: t3, jenis: 'Ziyadah', surah: 'Ad-Duha', ayat_awal: 1, ayat_akhir: 11, halaman: 596, jumlah_baris: 10, nilai_tajwid: 90, nilai_kelancaran: 89, predikat: 'Mumtaz', komentar: 'Sangat lancar' },
        { id_setoran: 'ST12', id_santri: 'S001', id_guru: 'U002', tanggal: t3, jenis: 'Ziyadah', surah: 'Al-Insan', ayat_awal: 1, ayat_akhir: 12, halaman: 578, jumlah_baris: 12, nilai_tajwid: 91, nilai_kelancaran: 90, predikat: 'Mumtaz', komentar: 'Bagus sekali' }
      ],
      pengaturan: [
        { key: 'target_baris_harian', value: 7 },
        { key: 'target_juz_tahunan', value: 1 }
      ]
    };
  }

  function loadLocalDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    const db = createSeedDB();
    localStorage.setItem(DB_KEY, JSON.stringify(db));
    return db;
  }

  function saveLocalDB(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function sortSantriAZ(arr) {
    return (arr || []).slice().sort((a, b) =>
      String(a.nama_lengkap || '').localeCompare(String(b.nama_lengkap || ''), 'id', { sensitivity: 'base' })
    );
  }

  function uid(prefix) {
    return prefix + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 90 + 10);
  }

  // ===== Backend API Adapter (GAS / Remote JSON API / localStorage fallback) =====
  const API = {
    isGAS: hasGAS,
    isRemote: hasRemoteAPI,

    login(username, password) {
      if (hasRemoteAPI()) {
        return remoteCall('loginUser', username, password).then(res => {
          if (res && res.success && res.token) setToken(res.token);
          return res;
        });
      }
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).loginUser(username, password);
          return;
        }
        const db = loadLocalDB();
        const found = db.users.find(u =>
          String(u.username).toLowerCase() === String(username).toLowerCase() &&
          String(u.password) === String(password)
        );
        if (found) resolve({ success: true, user: found });
        else resolve({ success: false, message: 'Username atau password salah.' });
      });
    },

    getInitialData(user, opts = {}) {
      if (hasRemoteAPI()) {
        const cached = readRemoteCache();
        const sync = () => remoteCall('getInitialData', user.id_user, user.role).then(res => {
          if (res && res.success && res.data) {
            res.data.santri = sortSantriAZ(res.data.santri);
            writeRemoteCache(res.data);
            window.dispatchEvent(new CustomEvent('mtgl:data-updated', { detail: res.data }));
          }
          return res;
        });
        if (cached && !opts.forceNetwork) {
          if (!isRemoteCacheFresh()) sync().catch(() => {});
          return Promise.resolve({ success: true, data: cached, fromCache: true });
        }
        return sync();
      }
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run
            .withSuccessHandler(res => {
              if (res && res.success) {
                res.data.santri = sortSantriAZ(res.data.santri);
              }
              resolve(res);
            })
            .withFailureHandler(reject)
            .getInitialData(user.id_user, user.role);
          return;
        }
        const db = loadLocalDB();
        db.santri = sortSantriAZ(db.santri);
        resolve({ success: true, data: db });
      });
    },

    saveSantri(payload) {
      if (hasRemoteAPI()) return remoteCall('saveSantri', payload).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).saveSantri(payload);
          return;
        }
        const db = loadLocalDB();
        if (payload.id_santri) {
          const idx = db.santri.findIndex(s => s.id_santri === payload.id_santri);
          if (idx >= 0) db.santri[idx] = { ...db.santri[idx], ...payload };
        } else {
          db.santri.push({ ...payload, id_santri: uid('S') });
        }
        db.santri = sortSantriAZ(db.santri);
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    deleteSantri(id) {
      if (hasRemoteAPI()) return remoteCall('deleteSantri', id).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).deleteSantri(id);
          return;
        }
        const db = loadLocalDB();
        db.santri = db.santri.filter(s => s.id_santri !== id);
        db.rombel_santri = db.rombel_santri.filter(rs => rs.id_santri !== id);
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    bulkImportSantri(rows) {
      if (hasRemoteAPI()) return remoteCall('bulkImportSantri', rows).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).bulkImportSantri(rows);
          return;
        }
        const db = loadLocalDB();
        rows.forEach(r => db.santri.push({ ...r, id_santri: uid('S') }));
        db.santri = sortSantriAZ(db.santri);
        saveLocalDB(db);
        resolve({ success: true, count: rows.length });
      });
    },

    saveGuru(payload) {
      if (hasRemoteAPI()) return remoteCall('saveGuru', payload).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).saveGuru(payload);
          return;
        }
        const db = loadLocalDB();
        if (payload.id_user) {
          const idx = db.users.findIndex(u => u.id_user === payload.id_user);
          if (idx >= 0) {
            db.users[idx].nama = payload.nama;
            db.users[idx].username = payload.username;
            if (payload.password) db.users[idx].password = payload.password;
          }
        } else {
          const newId = uid('U');
          db.users.push({ id_user: newId, nama: payload.nama, username: payload.username, password: payload.password, role: 'guru' });
          const yr = String(new Date().getFullYear());
          const shortName = payload.nama.replace(/ustadz(ah)?\s*/i, '').trim() || payload.nama;
          ['A', 'B', 'C'].forEach(lbl => {
            db.rombel.push({ id_rombel: uid('R'), nama_rombel: `Rombel ${lbl} - ${shortName}`, id_guru: newId, tahun_ajaran: yr });
          });
        }
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    deleteGuru(id) {
      if (hasRemoteAPI()) return remoteCall('deleteGuru', id).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).deleteGuru(id);
          return;
        }
        const db = loadLocalDB();
        db.users = db.users.filter(u => u.id_user !== id);
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    saveRombel(payload) {
      if (hasRemoteAPI()) return remoteCall('saveRombel', payload).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).saveRombel(payload);
          return;
        }
        const db = loadLocalDB();
        db.rombel.push({ ...payload, id_rombel: uid('R') });
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    deleteRombel(id) {
      if (hasRemoteAPI()) return remoteCall('deleteRombel', id).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).deleteRombel(id);
          return;
        }
        const db = loadLocalDB();
        db.rombel = db.rombel.filter(r => r.id_rombel !== id);
        db.rombel_santri = db.rombel_santri.filter(rs => rs.id_rombel !== id);
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    addSantriToRombel(idRombel, idSantri) {
      if (hasRemoteAPI()) return remoteCall('addSantriToRombel', idRombel, idSantri).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).addSantriToRombel(idRombel, idSantri);
          return;
        }
        const db = loadLocalDB();
        const exists = db.rombel_santri.some(rs => matchId(rs.id_santri, idSantri));
        if (exists) {
          resolve({ success: false, message: 'Santri sudah ada di salah satu rombel.' });
          return;
        }
        db.rombel_santri.push({ id_relasi: uid('RS'), id_rombel: idRombel, id_santri: idSantri });
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    addSantriToRombelBulk(idRombel, ids) {
      if (hasRemoteAPI()) return remoteCall('addSantriToRombelBulk', idRombel, ids).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).addSantriToRombelBulk(idRombel, ids);
          return;
        }
        const db = loadLocalDB();
        const existing = new Set(db.rombel_santri.map(rs => String(rs.id_santri).trim().toLowerCase()));
        let added = 0;
        (ids || []).forEach(idSantri => {
          const k = String(idSantri).trim().toLowerCase();
          if (!k || existing.has(k)) return;
          existing.add(k);
          db.rombel_santri.push({ id_relasi: uid('RS'), id_rombel: idRombel, id_santri: idSantri });
          added++;
        });
        saveLocalDB(db);
        resolve({ success: true, added });
      });
    },

    removeSantriFromRombel(idRombel, idSantri) {
      if (hasRemoteAPI()) return remoteCall('removeSantriFromRombel', idRombel, idSantri).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).removeSantriFromRombel(idRombel, idSantri);
          return;
        }
        const db = loadLocalDB();
        db.rombel_santri = db.rombel_santri.filter(rs => !(rs.id_rombel === idRombel && rs.id_santri === idSantri));
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    removeSelectedSantriFromRombel(idRombel, ids) {
      if (hasRemoteAPI()) return remoteCall('removeSelectedSantriFromRombel', idRombel, ids).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).removeSelectedSantriFromRombel(idRombel, ids);
          return;
        }
        const db = loadLocalDB();
        db.rombel_santri = db.rombel_santri.filter(rs => !(rs.id_rombel === idRombel && ids.includes(rs.id_santri)));
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    clearRombelSantri(idRombel) {
      if (hasRemoteAPI()) return remoteCall('clearRombelSantri', idRombel).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).clearRombelSantri(idRombel);
          return;
        }
        const db = loadLocalDB();
        db.rombel_santri = db.rombel_santri.filter(rs => rs.id_rombel !== idRombel);
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    saveAbsensiBulk(records) {
      if (hasRemoteAPI()) return remoteCall('saveAbsensiBulk', records).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).saveAbsensiBulk(records);
          return;
        }
        const db = loadLocalDB();
        records.forEach(rec => {
          const idx = db.absensi.findIndex(a =>
            a.id_santri === rec.id_santri && a.id_rombel === rec.id_rombel && a.tanggal === rec.tanggal
          );
          if (idx >= 0) db.absensi[idx].status_hadir = rec.status_hadir;
          else db.absensi.push({ ...rec, id_absen: uid('A') });
        });
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    saveSetoran(payload) {
      if (hasRemoteAPI()) return remoteCall('saveSetoran', payload).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).saveSetoran(payload);
          return;
        }
        const db = loadLocalDB();
        db.setoran.push({ ...payload, id_setoran: uid('ST') });
        saveLocalDB(db);
        resolve({ success: true });
      });
    },

    savePengaturan(targetBaris, targetJuz) {
      if (hasRemoteAPI()) return remoteCall('savePengaturan', targetBaris, targetJuz).then(r => { clearRemoteCache(); return r; });
      return new Promise((resolve, reject) => {
        if (hasGAS()) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).savePengaturan(targetBaris, targetJuz);
          return;
        }
        const db = loadLocalDB();
        db.pengaturan = [
          { key: 'target_baris_harian', value: Number(targetBaris) || 7 },
          { key: 'target_juz_tahunan', value: Number(targetJuz) || 1 }
        ];
        saveLocalDB(db);
        resolve({ success: true });
      });
    }
  };

  // ===== Theme Manager (Siang / Malam) =====
  function getTheme() {
    return localStorage.getItem(THEME_KEY) || 'dark';
  }

  function applyTheme(theme) {
    const t = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem(THEME_KEY, t);
    const btn = document.getElementById('theme-toggle-btn');
    if (btn) {
      btn.innerHTML = t === 'dark'
        ? '<i class="fa-solid fa-moon"></i>'
        : '<i class="fa-solid fa-sun" style="color:#f59e0b"></i>';
      btn.title = t === 'dark' ? 'Mode Malam (klik untuk Siang)' : 'Mode Siang (klik untuk Malam)';
    }
    if (window.Diorama && typeof window.Diorama.setTimeMode === 'function') {
      window.Diorama.setTimeMode(t);
    }
    window.dispatchEvent(new CustomEvent('mtgl:theme', { detail: { theme: t } }));
  }

  function toggleTheme() {
    applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
  }

  // ===== Auth Helpers =====
  function getUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setUser(user) {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  }

  function requireAuth(expectedRole) {
    let user = getUser();
    if (!user && !hasGAS()) {
      // Friendly local preview: auto sign in matching role so opening any html file directly works
      const db = loadLocalDB();
      user = expectedRole === 'admin'
        ? db.users.find(u => u.role === 'admin')
        : db.users.find(u => u.role === 'guru');
      setUser(user);
    }
    if (!user) {
      window.location.href = 'index.html';
      return null;
    }
    return user;
  }

  function logout() {
    if (hasRemoteAPI() && getToken()) {
      remoteCall('logoutUser').catch(() => {});
    }
    setToken('');
    setUser(null);
    clearRemoteCache();
    try { localStorage.removeItem(DB_KEY); } catch (e) {}
    window.location.href = 'index.html';
  }

  // ===== Toast & Loader =====
  function ensureOverlays() {
    if (!document.getElementById('hl-toast')) {
      const el = document.createElement('div');
      el.id = 'hl-toast';
      el.className = 'hl-toast';
      document.body.appendChild(el);
    }
    if (!document.getElementById('hl-loader')) {
      const el = document.createElement('div');
      el.id = 'hl-loader';
      el.className = 'hl-loader';
      el.innerHTML = '<div class="hl-spinner"></div><div id="hl-loader-text" style="font-size:13px;font-weight:600">Memproses...</div>';
      document.body.appendChild(el);
    }
  }

  let toastTimer = null;
  function showToast(msg, type = 'success') {
    ensureOverlays();
    const el = document.getElementById('hl-toast');
    el.className = `hl-toast show ${type}`;
    el.innerHTML = `<i class="fa-solid ${type === 'error' ? 'fa-circle-exclamation' : 'fa-circle-check'}"></i><span>${msg}</span>`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('show'); }, 3200);
  }

  function showLoading(msg = 'Memproses data...') {
    ensureOverlays();
    document.getElementById('hl-loader-text').textContent = msg;
    document.getElementById('hl-loader').classList.add('show');
  }

  function hideLoading() {
    const el = document.getElementById('hl-loader');
    if (el) el.classList.remove('show');
  }

  // ===== Header & Floating Bottom Pill Navigation =====
  function isReadOnly() {
    const u = getUser();
    return !!(u && u.role === 'pengurus');
  }

  function mountShell({ activePage, role = 'guru', showOrbitToggle = false }) {
    applyTheme(getTheme());
    ensureOverlays();

    const user = getUser();
    const effRole = (user && user.role) || role;
    const isAdminLike = effRole === 'admin' || effRole === 'pengurus';
    const readonly = effRole === 'pengurus';
    if (document.body) {
      document.body.classList.toggle('is-readonly', readonly);
    }

    const headerMount = document.getElementById('app-header');
    if (headerMount) {
      headerMount.innerHTML = `
        <header class="hl-header no-print">
          <a href="${isAdminLike ? 'dashboard_admin.html' : 'dashboard.html'}" class="brand-wrap">
            <img src="assets/logo.svg" alt="Logo Labuang" class="brand-logo">
            <div class="brand-text">
              <span class="brand-title">Mushalla Tahfizh Gratis</span>
              <span class="brand-sub">Labuang</span>
            </div>
          </a>
          <div class="hl-header-right">
            ${readonly ? `<span class="readonly-banner" title="Akun Pengurus: hanya dapat melihat & mengunduh laporan"><i class="fa-regular fa-eye"></i><span>Lihat</span></span>` : ''}
            <span class="hl-clock" id="hl-live-clock">--:--</span>
            ${showOrbitToggle ? `
              <button type="button" class="hl-icon-btn ring-active" id="orbit-toggle-btn" title="Putar otomatis kamera 3D">
                <i class="fa-solid fa-play" style="font-size:11px"></i>
              </button>` : ''}
            <button type="button" class="hl-icon-btn" id="theme-toggle-btn" onclick="App.toggleTheme()" title="Ganti Siang / Malam">
              <i class="fa-solid ${getTheme() === 'dark' ? 'fa-moon' : 'fa-sun'}"></i>
            </button>
            <button type="button" class="hl-icon-btn" onclick="App.logout()" title="Keluar">
              <i class="fa-solid fa-right-from-bracket" style="font-size:12px"></i>
            </button>
          </div>
        </header>
      `;
      updateClock();
      setInterval(updateClock, 15000);
    }

    const navMount = document.getElementById('app-bottom-nav');
    if (navMount) {
      const items = isAdminLike
        ? [
            { id: 'dashboard_admin', href: 'dashboard_admin.html', label: 'Dashboard' },
            { id: 'santri_admin', href: 'santri_admin.html', label: 'Santri' },
            { id: 'rombel_admin', href: 'rombel_admin.html', label: 'Rombel' },
            { id: 'rafor', href: 'rafor.html', label: 'Rapor' },
            { id: 'target_admin', href: 'target_admin.html', label: 'Target' }
          ]
        : [
            { id: 'dashboard', href: 'dashboard.html', label: 'Home' },
            { id: 'absen', href: 'absen.html', label: 'Absen' },
            { id: 'setoran', href: 'setoran.html', label: 'Setoran' },
            { id: 'rombel', href: 'rombel.html', label: 'Rombel' },
            { id: 'rafor', href: 'rafor.html', label: 'Rapor' }
          ];

      navMount.innerHTML = `
        <div class="bottom-nav-wrap no-print">
          <nav class="bottom-nav" aria-label="Navigasi Utama">
            ${items.map(it => `
              <a href="${it.href}" class="${activePage === it.id ? 'active' : ''}">
                <span class="nav-label">${it.label}</span>
              </a>
            `).join('')}
          </nav>
        </div>
      `;
    }
  }

  function updateClock() {
    const el = document.getElementById('hl-live-clock');
    if (!el) return;
    const now = new Date();
    const h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    el.textContent = `${h12}:${m} ${ampm}`;
  }

  // ===== Animated Segmented Radial Tick Gauge (Fairlead Goal 85% Style) =====
  function renderTickGauge(container, { percent = 0, label = 'Kehadiran', rightNote = '', subText = '' }) {
    if (!container) return;
    const totalTicks = 44;
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    const activeTicks = Math.round((clamped / 100) * totalTicks);
    const startAngle = -140;
    const endAngle = 140;
    const cx = 120;
    const cy = 122;
    const rInner = 82;
    const rOuter = 104;

    let ticksSVG = '';
    for (let i = 0; i < totalTicks; i++) {
      const angleDeg = startAngle + (i / (totalTicks - 1)) * (endAngle - startAngle);
      const rad = (angleDeg - 90) * (Math.PI / 180);
      const x1 = cx + rInner * Math.cos(rad);
      const y1 = cy + rInner * Math.sin(rad);
      const x2 = cx + rOuter * Math.cos(rad);
      const y2 = cy + rOuter * Math.sin(rad);
      ticksSVG += `<line class="gauge-tick" data-idx="${i}" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#27272e" stroke-width="3.4" stroke-linecap="round" />`;
    }

    container.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:13px;font-weight:700;color:#f4f4f5">${label}</span>
        <span style="font-size:11.5px;font-weight:600;color:#71717a">${rightNote}</span>
      </div>
      <div class="tick-gauge-wrap">
        <svg viewBox="0 0 240 205" width="240" height="205" aria-label="${label} ${clamped}%">
          ${ticksSVG}
        </svg>
        <div class="tick-gauge-center">
          <div class="tick-gauge-pct" id="tg-pct-val" style="color:#f4f4f5">0%</div>
          <div class="tick-gauge-sub">${subText}</div>
        </div>
      </div>
    `;

    const ticks = container.querySelectorAll('.gauge-tick');
    const pctEl = container.querySelector('#tg-pct-val');
    const duration = 850;
    const startTime = performance.now();

    function step(now) {
      const p = Math.min(1, (now - startTime) / duration);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - p, 3);
      const currPct = Math.round(eased * clamped);
      const currActive = Math.round(eased * activeTicks);
      if (pctEl) pctEl.textContent = `${currPct}%`;
      ticks.forEach((tk, i) => {
        if (i < currActive) {
          // subtle Fairlead electric blue gradient across arc
          tk.setAttribute('stroke', i === currActive - 1 ? '#60a5fa' : '#3b82f6');
        } else {
          tk.setAttribute('stroke', '#27272e');
        }
      });
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // ===== Shared Calculation Helpers =====
  function parsePengaturan(arr) {
    const out = { target_baris_harian: 7, target_juz_tahunan: 1 };
    (arr || []).forEach(p => {
      out[p.key] = Number(p.value) || p.value;
    });
    return out;
  }

  function formatTanggalIndo(dateStr) {
    if (!dateStr) return '-';
    const parts = String(dateStr).split('-');
    if (parts.length !== 3) return dateStr;
    const bulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return `${Number(parts[2])} ${bulan[Number(parts[1]) - 1] || ''} ${parts[0]}`;
  }

  function getTotalBarisZiyadah(setoran, idSantri) {
    return (setoran || [])
      .filter(s => s.id_santri === idSantri && s.jenis === 'Ziyadah')
      .reduce((sum, x) => sum + (Number(x.jumlah_baris) || 0), 0);
  }

  function getAlfaStreak(absensi, idSantri) {
    const logs = (absensi || [])
      .filter(a => a.id_santri === idSantri)
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
    let streak = 0;
    for (const l of logs) {
      if (l.status_hadir === 'A') streak++;
      else break;
    }
    return streak;
  }

  function getInitials(name) {
    const parts = String(name || 'S').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }

  function matchId(a, b) {
    return String(a === undefined || a === null ? '' : a).trim().toLowerCase() ===
      String(b === undefined || b === null ? '' : b).trim().toLowerCase();
  }

  function getSapaan(user) {
    if (!user) return 'Ustadz';
    let nama = String(user.nama || user.nama_lengkap || '').trim();
    if (!nama && user.username) {
      nama = String(user.username).trim().replace(/\b\w/g, c => c.toUpperCase());
    }
    if (/^ustadzah\b/i.test(nama) || /^ustadz\b/i.test(nama)) return nama;
    const jk = String(user.jenis_kelamin || '').trim().toLowerCase();
    let title = '';
    if (jk === 'l' || jk.startsWith('laki') || jk === 'pria' || jk === 'male') {
      title = 'Ustadz';
    } else if (jk === 'p' || jk.startsWith('peremp') || jk === 'wanita' || jk === 'female') {
      title = 'Ustadzah';
    } else {
      const uname = String(user.username || '').toLowerCase();
      title = (uname.includes('ilfan') || nama.toLowerCase().includes('ilfan')) ? 'Ustadz' : 'Ustadzah';
    }
    return nama ? `${title} ${nama}` : title;
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  window.App = {
    API,
    todayISO,
    getTheme,
    applyTheme,
    toggleTheme,
    getUser,
    setUser,
    requireAuth,
    logout,
    mountShell,
    showToast,
    showLoading,
    hideLoading,
    renderTickGauge,
    parsePengaturan,
    formatTanggalIndo,
    getTotalBarisZiyadah,
    getAlfaStreak,
    getInitials,
    sortSantriAZ,
    escHtml,
    isReadOnly,
    matchId,
    getSapaan,
    openModal,
    closeModal
  };
})();
