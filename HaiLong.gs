/**
 * MỨC ĐỘ HÀI LÒNG của đảng viên đối với 103 đơn vị – phiếu đánh giá (popup trong hai-long.js) + số liệu hiển thị trên cổng tthc.
 * Dán vào dự án Apps Script "Input DangPhi" (file riêng HaiLong.gs, dùng chung SPREADSHEET_ID của Code.gs), rồi thêm vào doGet:
 *   else if (p.action === 'hl_get') out = hlGet_(p);
 * và vào doPost (cạnh các nhánh data.type): data.type === 'hl' ? hlSubmit_(data) : ...
 *   (phiếu gửi bằng POST để họ tên, số điện thoại, email không nằm trên đường dẫn)
 * Sau đó: Triển khai → Quản lý bản triển khai → Phiên bản mới.
 *
 * Dữ liệu lưu ở tab "HAI LONG": Thời gian | Tháng (yyyy-MM) | Đơn vị | Điểm (1-5) | Góp ý | Mã thiết bị | Nguồn | Họ tên | Số điện thoại | Email | Số thẻ đảng viên (lưu dạng văn bản) | Điểm 6 tiêu chí (vd "5,4,,3,,5", ô trống = bỏ qua).
 * Phiếu có tiêu chí thì cột Điểm = trung bình các tiêu chí đã chấm.
 * Mỗi đảng viên (theo số thẻ) chỉ được đánh giá 1 lần trong mỗi tháng, cho 1 đơn vị (không đánh giá thêm đơn vị khác); gửi lần sau bị từ chối, phiếu đầu giữ nguyên.
 * Nhiều đảng viên dùng chung một máy vẫn gửi được (không còn thay phiếu theo mã thiết bị).
 * hl_get chỉ trả điểm trung bình và số phiếu theo đơn vị; họ tên, số điện thoại, email, số thẻ đảng viên CHỈ nằm trong Sheet (không công khai).
 * Phiếu có dữ liệu cá nhân: phải lưu ở Sheet riêng tư (xem hlTachSheet), không để trong Sheet chia sẻ qua liên kết.
 *
 * TÁCH SHEET (dự án đang chạy để mã này trong Mã.gs):
 *   1. Thay hàm hlSheet_ cũ bằng đoạn từ HL_PROP đến hết hlSoSanh_; lưu.
 *   2. Triển khai → Quản lý bản triển khai → Phiên bản mới.
 *   3. Chọn hàm hlTachSheet → Chạy. Mở file mới, kiểm tra, gửi thử 1 phiếu.
 *   4. Chọn hàm hlXoaTabCu → Chạy.
 */
const HL_TAB = 'HAI LONG';

/**
 * Nơi lưu phiếu: Sheet RIÊNG TƯ, ID nằm trong Thuộc tính tập lệnh HL_SHEET_ID (không ghi vào mã).
 * Chưa chạy hlTachSheet() thì vẫn dùng tab cũ trong Sheet đảng phí, nên có thể triển khai mã này trước rồi mới tách.
 */
const HL_PROP = 'HL_SHEET_ID';

function hlSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(HL_PROP);
  // Đã cấu hình Sheet riêng mà mở không được thì báo lỗi, KHÔNG ghi ngược về Sheet công khai.
  const ss = SpreadsheetApp.openById(id || SPREADSHEET_ID);
  const sh = ss.getSheetByName(HL_TAB);
  if (!sh) throw new Error('Không tìm thấy tab ' + HL_TAB + ' ở nơi lưu phiếu.');
  return sh;
}

/** CHẠY TAY 1 LẦN trong trình soạn thảo, SAU KHI đã triển khai phiên bản mới. Chép tab HAI LONG sang Sheet riêng rồi chuyển nơi ghi. */
function hlTachSheet() {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000); // phiếu gửi đến trong lúc chép sẽ chờ, không bị mất
  try {
    if (props.getProperty(HL_PROP)) { console.log('Đã tách từ trước, không làm lại.'); return; }
    const src = SpreadsheetApp.openById(SPREADSHEET_ID), old = src.getSheetByName(HL_TAB);
    if (!old) throw new Error('Không thấy tab ' + HL_TAB + ' trong Sheet cũ.');
    const dst = SpreadsheetApp.create('HAI LONG - phiếu đánh giá (RIÊNG TƯ)'); // file mới tạo mặc định chỉ mình chủ sở hữu xem
    dst.setSpreadsheetTimeZone(src.getSpreadsheetTimeZone());
    const copy = old.copyTo(dst).setName(HL_TAB);
    dst.getSheets().forEach(s => { if (s.getSheetId() !== copy.getSheetId()) dst.deleteSheet(s); });
    SpreadsheetApp.flush();
    hlSoSanh_(old, copy);
    props.setProperty(HL_PROP, dst.getId());
    CacheService.getScriptCache().remove('hl_' + hlNow_());
    console.log('Đã tách ' + Math.max(copy.getLastRow() - 1, 0) + ' phiếu. Mở file: ' + dst.getUrl());
  } finally { lock.releaseLock(); }
}

/** CHẠY TAY sau khi đã kiểm tra: gửi thử được, số phiếu trên cổng đúng. Xoá tab cũ khỏi Sheet đang chia sẻ công khai. */
function hlXoaTabCu() {
  const id = PropertiesService.getScriptProperties().getProperty(HL_PROP);
  if (!id) throw new Error('Chưa chạy hlTachSheet().');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const src = SpreadsheetApp.openById(SPREADSHEET_ID), old = src.getSheetByName(HL_TAB);
    if (!old) { console.log('Tab cũ đã được xoá.'); return; }
    const moi = SpreadsheetApp.openById(id).getSheetByName(HL_TAB);
    // Mọi dòng của tab cũ phải có y nguyên ở đầu tab mới (tab mới được phép nhiều hơn).
    hlSoSanh_(old, moi);
    src.deleteSheet(old);
    console.log('Đã xoá tab ' + HL_TAB + ' khỏi Sheet cũ.');
  } finally { lock.releaseLock(); }
}

function hlSoSanh_(cu, moi) {
  const n = cu.getLastRow(), c = cu.getLastColumn();
  if (!moi || moi.getLastRow() < n) throw new Error('Tab mới thiếu dòng, dừng lại.');
  if (!n) return;
  const a = cu.getRange(1, 1, n, c).getDisplayValues(), b = moi.getRange(1, 1, n, c).getDisplayValues();
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error('Dữ liệu hai tab không khớp, dừng lại.');
}
function hlMonthOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'yyyy-MM');
  return String(v || '').trim();
}
function hlNow_() { return Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'yyyy-MM'); }

function hlTxt_(v, n) { // văn bản an toàn: bỏ xuống dòng, cắt độ dài, chặn công thức (=, +, -, @ ở đầu)
  let t = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n);
  if (/^[=+\-@]/.test(t)) t = "'" + t;
  return t;
}
function hlSubmit_(p) {
  const unit = hlTxt_(p.u, 120);
  let s = Number(p.s);
  const key = String(p.k || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const c = hlTxt_(p.c, 300), name = hlTxt_(p.n, 80), phone = String(p.p || '').replace(/[^\d+ .()-]/g, '').slice(0, 20), mail = hlTxt_(p.e, 80);
  if (!unit || !(s >= 1 && s <= 5) || Math.floor(s) !== s || key.length < 8) return { ok: false, error: 'Dữ liệu không hợp lệ.' };
  if (name.length < 2) return { ok: false, error: 'Vui lòng nhập họ tên.' };
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return { ok: false, error: 'Email không hợp lệ.' };
  if (phone.replace(/\D/g, '').length < 9) return { ok: false, error: 'Vui lòng nhập số điện thoại hợp lệ.' };
  const cccd = String(p.i == null ? '' : p.i).replace(/\s/g, ''); // số thẻ đảng viên
  if (!/^\d{12}$/.test(cccd)) return { ok: false, error: 'Số thẻ đảng viên phải đủ 12 chữ số.' };
  if (hlFakeId_(cccd)) return { ok: false, error: 'Số thẻ đảng viên không hợp lệ.' };
  if (p.h) return { ok: true }; // ô bẫy (honeypot): bỏ qua im lặng
  let tc = String(p.tc || '');
  if (!/^[1-5]?(,[1-5]?){5}$/.test(tc) || !/[1-5]/.test(tc)) tc = '';
  if (tc) { const l = tc.split(',').filter(String).map(Number); s = Math.round(l.reduce((a, b) => a + b, 0) / l.length * 100) / 100; }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = hlSheet_(), m = hlNow_(), last = sh.getLastRow();
    if (!sh.getRange(1, 12).getValue()) sh.getRange(1, 12).setValue('Điểm tiêu chí (1→6)').setFontWeight('bold');
    if (last > 1) { // mỗi đảng viên (số thẻ) chỉ đánh giá 1 lần trong mỗi tháng, cho 1 đơn vị duy nhất
      const vals = sh.getRange(2, 2, last - 1, 10).getValues(); // cột B (tháng) → K (số thẻ)
      const done = vals.some(r => hlMonthOf_(r[0]) === m && r[9] !== '' && String(r[9]).replace(/\D/g, '').padStart(12, '0') === cccd);
      if (done) return { ok: false, duplicate: true, error: 'Số thẻ đảng viên này đã đánh giá trong tháng. Mỗi đảng viên chỉ đánh giá 1 lần/tháng, cho 1 đơn vị.' };
    }
    sh.appendRow([new Date(), m, unit, s, c, key, 'web', name, phone, mail, '']);
    sh.getRange(sh.getLastRow(), 11).setNumberFormat('@').setValue(cccd);
    sh.getRange(sh.getLastRow(), 12).setNumberFormat('@').setValue(tc);
    CacheService.getScriptCache().remove('hl_' + m);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

function hlGet_(p) {
  const m = /^\d{4}-\d{2}$/.test(String(p.month || '')) ? String(p.month) : hlNow_();
  const cache = CacheService.getScriptCache(), ck = 'hl_' + m;
  const hit = cache.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (_) {} }
  const sh = hlSheet_(), last = sh.getLastRow();
  const mon = {}, all = {};
  if (last > 1) {
    const vals = sh.getRange(2, 1, Math.min(last - 1, 30000), 4).getValues();
    vals.forEach(r => {
      const u = String(r[2] || '').trim(), s = Number(r[3]);
      if (!u || !(s >= 1 && s <= 5)) return;
      const si = Math.round(s) - 1;
      const a = all[u] || (all[u] = [0, 0, 0, 0, 0, 0, 0]); a[0] += s; a[1]++; a[2 + si]++;
      if (hlMonthOf_(r[1]) === m) { const b = mon[u] || (mon[u] = [0, 0, 0, 0, 0, 0, 0]); b[0] += s; b[1]++; b[2 + si]++; }
    });
  }
  const pack = o => Object.keys(o).map(u => [u, Math.round(o[u][0] / o[u][1] * 100) / 100, o[u][1], o[u][2], o[u][3], o[u][4], o[u][5], o[u][6]]); // 3..7 = số phiếu 1..5 sao
  const tot = o => { let s = 0, n = 0; Object.keys(o).forEach(u => { s += o[u][0]; n += o[u][1]; }); return { n: n, avg: n ? Math.round(s / n * 100) / 100 : 0 }; };
  const out = { ok: true, month: m, rows: pack(mon), all: pack(all), total: tot(mon), totalAll: tot(all),
    at: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm') };
  try { cache.put(ck, JSON.stringify(out), 120); } catch (_) {}
  return out;
}

/** Số gõ bừa: cả dãy một chữ số, dãy tăng/giảm liên tiếp, hoặc một khối 2-6 chữ số lặp lại. */
function hlFakeId_(d) {
  if (/^(\d)\1+$/.test(d)) return true;
  let up = true, dn = true;
  for (let i = 1; i < d.length; i++) { const df = (Number(d[i]) - Number(d[i - 1]) + 10) % 10; if (df !== 1) up = false; if (df !== 9) dn = false; }
  if (up || dn) return true;
  for (let L = 2; L <= 6; L++) if (d.length % L === 0 && d.slice(0, L).repeat(d.length / L) === d) return true;
  return false;
}
