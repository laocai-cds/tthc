/**
 * HỒ SƠ CHỜ XỬ LÝ (gqtthc.dcs.vn) -> Google Sheet -> popup "Quản trị hệ thống" của laocai-cds.github.io/tthc
 *
 * Dự án Apps Script RIÊNG (tạo từ một Google Sheet mới, ví dụ "Hồ sơ chờ xử lý"), giống cách làm của
 * dự án "link website". KHÔNG dán vào dự án "Input DangPhi" hoặc "03 thủ tục" vì trùng hàm doGet/doPost.
 *
 * Quyền riêng tư: chỉ lưu các cột trong danh sách cho phép (HS_COLS). Họ tên người nộp (chuHoSo),
 * số định danh, tờ khai, file thành phần, tên cán bộ xử lý KHÔNG được lưu dù bên gửi có gửi kèm.
 *
 * Cài đặt:
 *  1. Tạo Google Sheet mới > Tiện ích mở rộng > Apps Script > dán toàn bộ file này > Lưu.
 *  2. Cài đặt dự án > Thuộc tính tập lệnh > thêm:
 *       SYNC_TOKEN     = mật khẩu đồng bộ (tự đặt, dùng khi bấm nút API trên gqtthc)
 *       AUTH_ENDPOINT  = (không bắt buộc) URL /exec của dự án "03 thủ tục" nếu khác mặc định bên dưới
 *  3. Triển khai > Tùy chọn triển khai mới > Loại: Ứng dụng web
 *       Thực thi: Tôi · Truy cập: Bất kỳ ai > Triển khai (cấp quyền khi được hỏi).
 *  4. Sao chép URL kết thúc bằng /exec, dán vào mục "Đồng bộ" trong popup "Hồ sơ chờ xử lý" trên trang.
 *  Mỗi lần sửa code: Triển khai > Quản lý bản triển khai > bút chì > Phiên bản mới > Triển khai.
 */

const HS = {
  SHEET: 'HoSoChoXuLy',
  TZ: 'Asia/Ho_Chi_Minh',
  // Dự án đang xử lý đăng nhập quản trị (action=whoami). Quyền xem lấy từ đây, không tạo danh sách mới.
  AUTH_DEFAULT: 'https://script.google.com/macros/s/AKfycbym3FHqtE20kg8F3SCuc6LizXSwGhSFT-KBY90c58BuOuRigFbOdyruPkTx4uBscZ-ibw/exec',
  PERM_OK: ['all', 'dl'],   // nhóm quyền được xem: Toàn quyền hoặc "Dữ liệu"
  MAX_ROWS: 3000,
  MAX_CELL: 300,
  SAP_HAN: 3,   // "sắp hết hạn" = còn không quá 3 ngày
};

// [khóa trong dữ liệu gửi lên, tiêu đề cột trong Sheet]
const HS_COLS = [
  ['ma', 'Mã hồ sơ'],
  ['tthc', 'Tên TTHC'],
  ['linhVuc', 'Lĩnh vực'],
  ['coQuan', 'Đảng bộ xã, phường'],
  ['ngayNop', 'Ngày nộp'],
  ['han', 'Hạn xử lý toàn quy trình'],
  ['hen', 'Ngày hẹn trả'],
  ['tt', 'Trạng thái'],
  ['buoc', 'Bước xử lý'],
  ['ht', 'Hình thức tiếp nhận (mã)'],
  ['bs', 'Cần bổ sung'],
];

/* ---------- Điểm vào ---------- */

function doGet(e) {
  const p = (e && e.parameter) || {};
  let out;
  try {
    if (p.action === 'hoso') out = hsRead_(p.idToken);
    else if (p.action === 'hoso_status') out = hsStatus_();
    else if (p.action === 'hoso_ton') out = hsTon_(p.days);
    else if (p.action === 'phanbo') out = pbRead_(p.idToken);
    else out = { ok: true, service: 'ho-so-cho-xu-ly' };
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return hsReply_(out, p.callback);
}

function doPost(e) {
  let out, data = null;
  try {
    const raw = (e.parameter && e.parameter.payload) || (e.postData && e.postData.contents) || '{}';
    data = JSON.parse(raw);
    if (data.type === 'phanbo') out = pbWrite_(data);
    else if (data.type !== 'hoso') throw new Error('Sai loại dữ liệu.');
    else out = hsWrite_(data);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
    hsSaveError_(data && data.syncId, out.error);
  }
  return hsReply_(out);
}

/* ---------- Ghi ---------- */

function hsWrite_(data) {
  const props = PropertiesService.getScriptProperties();
  const want = props.getProperty('SYNC_TOKEN');
  if (!want) throw new Error('Máy chủ chưa cấu hình SYNC_TOKEN.');
  if (hsHash_(String(data.token || '')) !== hsHash_(want)) throw new Error('Mật khẩu đồng bộ không đúng.');

  const rows = Array.isArray(data.rows) ? data.rows : [];
  if (rows.length > HS.MAX_ROWS) throw new Error('Quá nhiều dòng (' + rows.length + ').');

  const header = HS_COLS.map(function (c) { return c[1]; });
  const values = rows.map(function (r) {
    return HS_COLS.map(function (c) { return hsCell_(c[0], r && r[c[0]]); });
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = hsSheet_();
    if (values.length) {
      // Đặt định dạng văn bản trước và ép ghi ngay. Nếu sheet là "Bảng" (cột đã định kiểu), Sheets báo lỗi tại đây
      // và BỎ CẢ LÔ thao tác đang chờ, nên mọi bước ghi dữ liệu phải làm sau khối này.
      try { sh.getRange(2, 1, values.length, header.length).setNumberFormat('@'); SpreadsheetApp.flush(); } catch (fmtErr) { /* bỏ qua */ }
    }
    sh.clearContents();
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#f3e6e6');
    if (values.length) sh.getRange(2, 1, values.length, header.length).setValues(values);
    SpreadsheetApp.flush(); // ghi xong dữ liệu trước khi làm việc khác
    try { sh.setFrozenRows(1); SpreadsheetApp.flush(); } catch (frzErr) { /* sheet đã là Bảng: hàng tiêu đề đã cố định sẵn, bỏ qua */ }
    const nowText = Utilities.formatDate(new Date(), HS.TZ, 'dd/MM/yyyy HH:mm:ss');
    props.setProperty('LAST', JSON.stringify({ syncId: String(data.syncId || ''), rowCount: values.length, updatedAtText: nowText }));
    props.deleteProperty('LAST_ERROR');
    return { ok: true, rowCount: values.length, updatedAtText: nowText };
  } finally {
    lock.releaseLock();
  }
}

function hsCell_(key, v) {
  if (key === 'bs') return v && Number(v) ? 1 : 0;
  if (v == null) return '';
  return String(v).slice(0, HS.MAX_CELL);
}

/* ---------- Đọc (chỉ quản trị) ---------- */

function hsRead_(idToken) {
  if (!hsIsAdmin_(idToken)) return { ok: false, error: 'forbidden' };
  const sh = hsSheet_();
  const last = sh.getLastRow();
  const meta = JSON.parse(PropertiesService.getScriptProperties().getProperty('LAST') || '{}');
  if (last < 2) return { ok: true, total: 0, rows: [], updatedAtText: meta.updatedAtText || '' };
  const vals = sh.getRange(2, 1, last - 1, HS_COLS.length).getDisplayValues();
  const rows = vals.map(function (r) {
    const o = {};
    HS_COLS.forEach(function (c, i) { o[c[0]] = c[0] === 'bs' ? (Number(r[i]) ? 1 : 0) : r[i]; });
    return o;
  });
  return { ok: true, total: rows.length, rows: rows, updatedAtText: meta.updatedAtText || '' };
}

/* Số đếm hồ sơ tồn theo đơn vị và TTHC (CÔNG KHAI, chỉ số đếm, không có họ tên/mã hồ sơ):
 * quaN = số hồ sơ đã nộp quá `days` ngày; quaHan = số hồ sơ đã quá "Hạn xử lý toàn quy trình";
 * sapHan = số hồ sơ còn hạn nhưng sẽ hết hạn trong HS.SAP_HAN ngày tới;
 * conHan = số hồ sơ còn hạn (hoặc chưa có hạn); maxDays = tuổi (ngày) của hồ sơ nộp cũ nhất. */
function hsTon_(daysRaw) {
  const days = Math.min(90, Math.max(1, Number(daysRaw) || 7));
  const sh = hsSheet_(), last = sh.getLastRow();
  const meta = JSON.parse(PropertiesService.getScriptProperties().getProperty('LAST') || '{}');
  if (last < 2) return { ok: true, days: days, rows: [], updatedAtText: meta.updatedAtText || '' };
  const idx = {}; HS_COLS.forEach(function (c, i) { idx[c[0]] = i; });
  const vals = sh.getRange(2, 1, last - 1, HS_COLS.length).getDisplayValues();
  const now = new Date().getTime(), DAY = 86400000, agg = {};
  vals.forEach(function (r) {
    const unit = String(r[idx.coQuan] || '').trim(); if (!unit) return;
    const tthc = String(r[idx.tthc] || '').trim();
    const key = unit + '||' + tthc;
    const o = agg[key] || (agg[key] = { coQuan: unit, tthc: tthc, tong: 0, quaN: 0, quaHan: 0, sapHan: 0, conHan: 0, maxDays: 0 });
    o.tong++;
    const nop = hsParseDate_(r[idx.ngayNop]), han = hsParseDate_(r[idx.han]);
    if (nop && now - nop > days * DAY) o.quaN++;
    if (nop) { const age = Math.floor((now - nop) / DAY); if (age > o.maxDays) o.maxDays = age; }
    if (han && now > han) o.quaHan++; else { o.conHan++; if (han && han - now <= HS.SAP_HAN * DAY) o.sapHan++; }
  });
  return { ok: true, days: days, sapHan: HS.SAP_HAN, rows: Object.keys(agg).map(function (k) { return agg[k]; }), updatedAtText: meta.updatedAtText || '' };
}

/* Đọc "dd/MM/yyyy", "dd/MM/yyyy HH:mm(:ss)" hoặc ISO "yyyy-MM-dd..." -> mili giây, hoặc 0 nếu không đọc được. */
function hsParseDate_(v) {
  const t = String(v || '').trim(); if (!t) return 0;
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  return 0;
}

function hsStatus_() {
  const props = PropertiesService.getScriptProperties();
  return {
    ok: true,
    last: JSON.parse(props.getProperty('LAST') || 'null'),
    lastError: JSON.parse(props.getProperty('LAST_ERROR') || 'null'),
  };
}

/* ---------- Quyền: dùng lại whoami của dự án đăng nhập quản trị ---------- */

function hsIsAdmin_(idToken) {
  if (!idToken) return false;
  const cache = CacheService.getScriptCache();
  const key = 'adm_' + hsHash_(idToken);
  const hit = cache.get(key);
  if (hit) return hit === '1';

  const base = PropertiesService.getScriptProperties().getProperty('AUTH_ENDPOINT') || HS.AUTH_DEFAULT;
  let ok = false;
  try {
    const res = UrlFetchApp.fetch(base + '?action=whoami&idToken=' + encodeURIComponent(idToken),
      { muteHttpExceptions: true, followRedirects: true });
    const d = JSON.parse(res.getContentText());
    const perms = Array.isArray(d.perms) && d.perms.length ? d.perms : ['all'];
    ok = !!(d && d.ok && d.role === 'admin' && HS.PERM_OK.some(function (k) { return perms.indexOf(k) >= 0; }));
  } catch (err) {
    ok = false;
  }
  cache.put(key, ok ? '1' : '0', ok ? 300 : 30);
  return ok;
}

/* ---------- Theo dõi phân bổ đảng phí (tab 'PhanBo') ----------
 * Dữ liệu tổng hợp theo tổ chức đảng từ gqtthc (không có thông tin cá nhân). Cột đầu tiên luôn là kỳ (mm/yyyy).
 * Mỗi lần đồng bộ thay các dòng của kỳ đó, giữ nguyên các kỳ khác. */

function pbSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  return ss.getSheetByName('PhanBo') || ss.insertSheet('PhanBo');
}

function pbWrite_(data) {
  const props = PropertiesService.getScriptProperties();
  const want = props.getProperty('SYNC_TOKEN');
  if (!want) throw new Error('Máy chủ chưa cấu hình SYNC_TOKEN.');
  if (hsHash_(String(data.token || '')) !== hsHash_(want)) throw new Error('Mật khẩu đồng bộ không đúng.');
  const ky = String(data.ky || '').slice(0, 10);
  if (!/^\d{2}\/\d{4}$/.test(ky)) throw new Error('Kỳ không hợp lệ.');
  const cols = (Array.isArray(data.cols) ? data.cols : []).map(function (c) { return String(c).slice(0, 120); });
  const rows = (Array.isArray(data.rows) ? data.rows : []).slice(0, 3000);
  if (!cols.length || !rows.length) throw new Error('Không có dữ liệu.');
  const width = cols.length + 1;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = pbSheet_();
    const last = sh.getLastRow();
    let keep = [];
    if (last >= 2 && sh.getLastColumn() >= 1) {
      keep = sh.getRange(2, 1, last - 1, Math.max(sh.getLastColumn(), width)).getValues().filter(function (r) { return String(r[0]) !== ky; });
    }
    const body = rows.map(function (r) { return [ky].concat(cols.map(function (_, i) { const v = r[i]; return v == null ? '' : String(v).slice(0, 300); })); });
    // Nếu cột khác bộ cột đang lưu, bỏ các kỳ cũ để không lệch cột.
    const oldHead = last >= 1 ? sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].slice(1, width).join('|') : '';
    if (oldHead && oldHead !== cols.join('|')) keep = [];
    const all = keep.map(function (r) { return r.slice(0, width); }).concat(body);
    sh.clearContents();
    try { sh.getRange(1, 1, all.length + 1, width).setNumberFormat('@'); SpreadsheetApp.flush(); } catch (e) { /* bỏ qua */ }
    sh.getRange(1, 1, 1, width).setValues([['Kỳ'].concat(cols)]).setFontWeight('bold').setBackground('#f3e6e6');
    sh.getRange(2, 1, all.length, width).setValues(all);
    SpreadsheetApp.flush();
    const nowText = Utilities.formatDate(new Date(), HS.TZ, 'dd/MM/yyyy HH:mm:ss');
    props.setProperty('PB_LAST', JSON.stringify({ syncId: String(data.syncId || ''), rowCount: body.length, ky: ky, updatedAtText: nowText }));
    return { ok: true, rowCount: body.length, ky: ky, updatedAtText: nowText };
  } finally {
    lock.releaseLock();
  }
}

function pbRead_(idToken) {
  if (!hsIsAdmin_(idToken)) return { ok: false, error: 'forbidden' };
  const sh = pbSheet_();
  const last = sh.getLastRow(), lc = sh.getLastColumn();
  const meta = JSON.parse(PropertiesService.getScriptProperties().getProperty('PB_LAST') || '{}');
  if (last < 2 || lc < 2) return { ok: true, cols: [], rows: [], updatedAtText: meta.updatedAtText || '' };
  const vals = sh.getRange(1, 1, last, lc).getDisplayValues();
  return { ok: true, cols: vals[0], rows: vals.slice(1), updatedAtText: meta.updatedAtText || '' };
}

/* ---------- Tiện ích ---------- */

function hsSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  const ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  return ss.getSheetByName(HS.SHEET) || ss.insertSheet(HS.SHEET);
}

function hsHash_(s) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8));
}

function hsSaveError_(syncId, error) {
  try {
    PropertiesService.getScriptProperties().setProperty('LAST_ERROR',
      JSON.stringify({ syncId: String(syncId || ''), error: String(error || '') }));
  } catch (_) {}
}

function hsReply_(obj, callback) {
  const json = JSON.stringify(obj);
  if (callback && /^[\w.$]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/** Chạy một lần từ trình soạn thảo để cấp quyền UrlFetch/Sheet. */
function testAuthorize() {
  hsSheet_();
  UrlFetchApp.fetch(HS.AUTH_DEFAULT + '?action=whoami', { muteHttpExceptions: true });
  Logger.log('Đã cấp quyền.');
}
