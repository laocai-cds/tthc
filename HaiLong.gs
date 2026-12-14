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
 * Mỗi thiết bị chỉ có 1 phiếu cho mỗi đơn vị trong mỗi tháng (gửi lại thì phiếu mới thay phiếu cũ).
 * hl_get chỉ trả điểm trung bình và số phiếu theo đơn vị; họ tên, số điện thoại, email, số thẻ đảng viên CHỈ nằm trong Sheet (không công khai).
 * Nên giữ Sheet ở chế độ riêng tư, chỉ người có thẩm quyền được xem.
 */
const HL_TAB = 'HAI LONG';

function hlSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sh = ss.getSheetByName(HL_TAB);
  if (!sh) {
    sh = ss.insertSheet(HL_TAB);
    sh.getRange(1, 1, 1, 11).setValues([['Thời gian', 'Tháng', 'Đơn vị', 'Điểm', 'Góp ý', 'Mã thiết bị', 'Nguồn', 'Họ tên', 'Số điện thoại', 'Email', 'Số thẻ đảng viên']]).setFontWeight('bold');
    sh.getRange('B:B').setNumberFormat('@'); // giữ nguyên "2026-12", không để Sheets đổi thành ngày
    sh.getRange('I:I').setNumberFormat('@'); // giữ số 0 đầu của số điện thoại
    sh.getRange('K:K').setNumberFormat('@'); // giữ số 0 đầu của số thẻ
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, 11, 110); sh.setColumnWidth(3, 280); sh.setColumnWidth(5, 380);
  }
  return sh;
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
    if (last > 1) {
      const n = Math.min(last - 1, 6000), start = last - n + 1;
      const vals = sh.getRange(start, 1, n, 6).getValues();
      for (let i = vals.length - 1; i >= 0; i--) {
        const r = vals[i];
        if (hlMonthOf_(r[1]) === m && String(r[2]) === unit && String(r[5]) === key) {
          sh.getRange(start + i, 1, 1, 5).setValues([[new Date(), m, unit, s, c]]);
          sh.getRange(start + i, 8, 1, 3).setValues([[name, phone, mail]]);
          sh.getRange(start + i, 11).setNumberFormat('@').setValue(cccd);
          sh.getRange(start + i, 12).setNumberFormat('@').setValue(tc);
          CacheService.getScriptCache().remove('hl_' + m);
          return { ok: true, updated: true };
        }
      }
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
