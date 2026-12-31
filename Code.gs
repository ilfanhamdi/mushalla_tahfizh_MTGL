/**
 * Sistem Informasi Mushalla Tahfizh Gratis Labuang (v2.0)
 * Google Apps Script Backend — Sesuai Skema Database PRD
 *
 * Tab Google Sheets:
 * - users         : id_user | nama | username | password | role
 * - santri        : id_santri | nama_lengkap | ttl | nama_ayah | nama_ibu | no_wa_ortu | jumlah_hafalan | detail_juz | tahun_masuk | status
 * - rombel        : id_rombel | nama_rombel | id_guru | tahun_ajaran
 * - rombel_santri : id_relasi | id_rombel | id_santri
 * - absensi       : id_absen | id_santri | id_rombel | tanggal | status_hadir
 * - setoran       : id_setoran | id_santri | id_guru | tanggal | jenis | surah | ayat_awal | ayat_akhir | halaman | jumlah_baris | nilai_tajwid | nilai_kelancaran | predikat | komentar
 * - pengaturan    : key | value
 */

function doGet(e) {
  const allowed = [
    'index', 'dashboard', 'absen', 'setoran', 'rombel', 'rafor',
    'dashboard_admin', 'santri_admin', 'rombel_admin', 'target_admin'
  ];
  const req = (e && e.parameter && e.parameter.page) ? String(e.parameter.page).replace('.html', '') : 'index';
  const page = allowed.indexOf(req) !== -1 ? req : 'index';
  return HtmlService.createHtmlOutputFromFile(page)
    .setTitle('Mushalla Tahfizh Gratis Labuang')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function getSheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers && headers.length) sh.appendRow(headers);
  }
  return sh;
}

function readAll_(name) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) return [];
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0].map(String);
  return data.slice(1).map(row => {
    const obj = {};
    headers.forEach((h, i) => {
      let val = row[i];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
      }
      obj[h] = val !== undefined && val !== null ? String(val) : '';
    });
    return obj;
  });
}

function writeAll_(name, headers, rows) {
  const sh = getSheet_(name, headers);
  sh.clearContents();
  sh.appendRow(headers);
  if (rows.length) {
    const matrix = rows.map(r => headers.map(h => r[h] !== undefined ? r[h] : ''));
    sh.getRange(2, 1, matrix.length, headers.length).setValues(matrix);
  }
}

function uid_(prefix) {
  return prefix + Utilities.getUuid().slice(0, 8).toUpperCase();
}

function sortSantriAZ_(arr) {
  return arr.slice().sort((a, b) =>
    String(a.nama_lengkap || '').localeCompare(String(b.nama_lengkap || ''), 'id', { sensitivity: 'base' })
  );
}

// ===== AUTH =====
function loginUser(username, password) {
  const users = readAll_('users');
  const found = users.find(u =>
    String(u.username).toLowerCase() === String(username).trim().toLowerCase() &&
    String(u.password) === String(password).trim()
  );
  if (!found) return { success: false, message: 'Username atau password salah.' };
  return { success: true, user: found };
}

function getInitialData(idUser, role) {
  return {
    success: true,
    data: {
      users: readAll_('users'),
      santri: sortSantriAZ_(readAll_('santri')),
      rombel: readAll_('rombel'),
      rombel_santri: readAll_('rombel_santri'),
      absensi: readAll_('absensi'),
      setoran: readAll_('setoran'),
      pengaturan: readAll_('pengaturan')
    }
  };
}

// ===== SANTRI =====
const SANTRI_HEADERS = ['id_santri','nama_lengkap','ttl','nama_ayah','nama_ibu','no_wa_ortu','jumlah_hafalan','detail_juz','tahun_masuk','status'];

function saveSantri(payload) {
  let rows = readAll_('santri');
  if (payload.id_santri) {
    const idx = rows.findIndex(r => r.id_santri === payload.id_santri);
    if (idx !== -1) rows[idx] = Object.assign({}, rows[idx], payload);
  } else {
    payload.id_santri = uid_('S');
    rows.push(payload);
  }
  rows = sortSantriAZ_(rows);
  writeAll_('santri', SANTRI_HEADERS, rows);
  return { success: true };
}

function deleteSantri(id) {
  const rows = readAll_('santri').filter(r => r.id_santri !== id);
  writeAll_('santri', SANTRI_HEADERS, sortSantriAZ_(rows));
  const rel = readAll_('rombel_santri').filter(r => r.id_santri !== id);
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], rel);
  return { success: true };
}

function bulkImportSantri(items) {
  let rows = readAll_('santri');
  (items || []).forEach(it => {
    it.id_santri = uid_('S');
    rows.push(it);
  });
  rows = sortSantriAZ_(rows);
  writeAll_('santri', SANTRI_HEADERS, rows);
  return { success: true, count: (items || []).length };
}

// ===== GURU & ROMBEL =====
function saveGuru(payload) {
  const users = readAll_('users');
  if (payload.id_user) {
    const idx = users.findIndex(u => u.id_user === payload.id_user);
    if (idx !== -1) {
      users[idx].nama = payload.nama;
      users[idx].username = payload.username;
      if (payload.password) users[idx].password = payload.password;
    }
    writeAll_('users', ['id_user','nama','username','password','role'], users);
  } else {
    const newId = uid_('U');
    users.push({ id_user: newId, nama: payload.nama, username: payload.username, password: payload.password, role: 'guru' });
    writeAll_('users', ['id_user','nama','username','password','role'], users);

    // Otomatis buat 3 rombel default (A, B, C)
    const rombels = readAll_('rombel');
    const yr = String(new Date().getFullYear());
    const shortName = String(payload.nama).replace(/ustadz(ah)?\s*/i, '').trim() || payload.nama;
    ['A', 'B', 'C'].forEach(lbl => {
      rombels.push({ id_rombel: uid_('R'), nama_rombel: 'Rombel ' + lbl + ' - ' + shortName, id_guru: newId, tahun_ajaran: yr });
    });
    writeAll_('rombel', ['id_rombel','nama_rombel','id_guru','tahun_ajaran'], rombels);
  }
  return { success: true };
}

function deleteGuru(id) {
  const users = readAll_('users').filter(u => u.id_user !== id);
  writeAll_('users', ['id_user','nama','username','password','role'], users);
  return { success: true };
}

function saveRombel(payload) {
  const rombels = readAll_('rombel');
  rombels.push({ id_rombel: uid_('R'), nama_rombel: payload.nama_rombel, id_guru: payload.id_guru, tahun_ajaran: payload.tahun_ajaran });
  writeAll_('rombel', ['id_rombel','nama_rombel','id_guru','tahun_ajaran'], rombels);
  return { success: true };
}

function deleteRombel(id) {
  writeAll_('rombel', ['id_rombel','nama_rombel','id_guru','tahun_ajaran'], readAll_('rombel').filter(r => r.id_rombel !== id));
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], readAll_('rombel_santri').filter(r => r.id_rombel !== id));
  return { success: true };
}

function addSantriToRombel(idRombel, idSantri) {
  const rel = readAll_('rombel_santri');
  if (rel.some(r => r.id_rombel === idRombel && r.id_santri === idSantri)) {
    return { success: false, message: 'Santri sudah ada di rombel ini.' };
  }
  rel.push({ id_relasi: uid_('RS'), id_rombel: idRombel, id_santri: idSantri });
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], rel);
  return { success: true };
}

function removeSantriFromRombel(idRombel, idSantri) {
  const rel = readAll_('rombel_santri').filter(r => !(r.id_rombel === idRombel && r.id_santri === idSantri));
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], rel);
  return { success: true };
}

function removeSelectedSantriFromRombel(idRombel, ids) {
  const rel = readAll_('rombel_santri').filter(r => !(r.id_rombel === idRombel && ids.indexOf(r.id_santri) !== -1));
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], rel);
  return { success: true };
}

function clearRombelSantri(idRombel) {
  const rel = readAll_('rombel_santri').filter(r => r.id_rombel !== idRombel);
  writeAll_('rombel_santri', ['id_relasi','id_rombel','id_santri'], rel);
  return { success: true };
}

// ===== ABSENSI & SETORAN =====
function saveAbsensiBulk(records) {
  const rows = readAll_('absensi');
  (records || []).forEach(rec => {
    const idx = rows.findIndex(a => a.id_santri === rec.id_santri && a.id_rombel === rec.id_rombel && a.tanggal === rec.tanggal);
    if (idx !== -1) rows[idx].status_hadir = rec.status_hadir;
    else rows.push({ id_absen: uid_('A'), id_santri: rec.id_santri, id_rombel: rec.id_rombel, tanggal: rec.tanggal, status_hadir: rec.status_hadir });
  });
  writeAll_('absensi', ['id_absen','id_santri','id_rombel','tanggal','status_hadir'], rows);
  return { success: true };
}

function saveSetoran(payload) {
  const headers = ['id_setoran','id_santri','id_guru','tanggal','jenis','surah','ayat_awal','ayat_akhir','halaman','jumlah_baris','nilai_tajwid','nilai_kelancaran','predikat','komentar'];
  const rows = readAll_('setoran');
  payload.id_setoran = uid_('ST');
  rows.push(payload);
  writeAll_('setoran', headers, rows);
  return { success: true };
}

function savePengaturan(targetBaris, targetJuz) {
  writeAll_('pengaturan', ['key','value'], [
    { key: 'target_baris_harian', value: Number(targetBaris) || 7 },
    { key: 'target_juz_tahunan', value: Number(targetJuz) || 1 }
  ]);
  return { success: true };
}
