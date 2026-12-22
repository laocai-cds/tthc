/**
 * ĐẢNG PHÍ – API đồng bộ Excel → Google Sheet cho trang laocai-cds.github.io/tthc
 * Bảng tính 1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g – MỖI THÁNG MỘT TAB (Thang10, Thang11, …).
 *
 * Phiên bản 4 = bản đang chạy (v3) + chia tab theo tháng:
 *  - Excel luôn đồng bộ vào tab của THÁNG HIỆN TẠI (giờ Việt Nam). Trang web gửi kèm `month`;
 *    nếu lệch tháng hiện tại của máy chủ thì từ chối (tránh ghi nhầm vào tháng khác).
 *  - Lần đồng bộ đầu tiên của tháng mới tự tạo tab "Thang{M}" bằng cách sao chép tab tháng gần nhất
 *    (giữ 2 dòng tiêu đề, ô gộp, độ rộng cột), xóa dữ liệu cũ, rồi ghi dữ liệu mới.
 *  - Tab "DANH MUC THANG" (THANG | TEN TAB | CAP NHAT | SO DON VI) được dựng lại sau mỗi lần đồng bộ; trang web đọc danh sách tháng từ đây
 *    và chỉ hiện các tháng có dữ liệu. 12 tab Thang1…Thang12 có thể tạo sẵn; tab thiếu sẽ tự tạo khi cần.
 *  - Tab các tháng trước không bị đụng tới nữa.
 *
 * Phiên bản 5: nút API (dấu trang trên gqtthc.dcs.vn, gửi source = 'api-month') được chọn tháng:
 *  - ghi vào tab của tháng đã chọn (tháng hiện tại hoặc các tháng trước, không nhận tháng tương lai);
 *  - đồng bộ Excel vẫn chỉ ghi vào tháng hiện tại như phiên bản 4.
 *
 * Phiên bản 6: thêm 3 cột sổ S02 (gqtthc: report/s02/danh-sach) vào mỗi tab tháng, cột O, P, Q:
 *  - O = Đảng phí phải nộp cấp trên (kỳ báo cáo), P = Đảng phí đã nộp cấp trên (kỳ báo cáo), Q = Còn nợ cấp trên cuối kỳ.
 *  - Mỗi dòng gửi lên có 17 phần tử (14 cột cũ + 3 cột S02). Gói cũ chỉ có 14 phần tử vẫn nhận được, khi đó không đụng tới cột O:Q.
 *
 * Phiên bản 8: nút ĐP của từng xã gửi thêm đúng MỘT dòng đơn vị của xã đó (payload.unit, source 'unit-row'):
 *  - cập nhật tại chỗ hàng của đơn vị trong tab tháng (không xóa các đơn vị khác); không thấy đơn vị thì báo lỗi, không thêm dòng;
 *  - gói không có payload.unit thì chạy như cũ; bản cũ gặp gói này sẽ từ chối vì thiếu `rows` (không ghi gì);
 *  - doGet ?action=unit&month=yyyy-MM&name=... đọc lại hàng đó để nút ĐP xác nhận.
 *
 * Cài đặt:
 *  1. Dán toàn bộ file này vào Code.gs (thay thế code cũ).
 *  2. Thuộc tính tập lệnh SYNC_TOKEN (hoặc MAT_KHAU) giữ nguyên.
 *  3. Chạy hàm testAuthorize một lần để cấp quyền (nếu được hỏi).
 *  4. Triển khai → Quản lý các bản triển khai → Sửa (✎) → Phiên bản: "Phiên bản mới" → Triển khai.
 *     (Giữ nguyên URL /exec cũ nên không phải cấu hình lại trên trang.)
 */
const SPREADSHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
const DATA_SHEET_GID = 193289320;            // tab tháng đầu tiên (Thang10) – dùng làm mẫu khi chưa có tab tháng trước
const LOG_SHEET_NAME = 'Nhật ký đồng bộ';
const REGISTRY_SHEET_NAME = 'DANH MUC THANG'; // THANG yyyy-MM | TEN TAB | CAP NHAT
const BASE_YEAR = 2026;                      // "Thang10" = tháng 10/2026; năm khác → "Thang10_2027"
const HEADER_ROWS = 2;                       // 2 dòng tiêu đề giữ nguyên
const COLS = 14;                             // STT, Tên đơn vị, (1)…(9), tiền khai báo, tiền đã nộp, tỷ lệ
const COLS_S02 = 17;                         // 14 cột trên + 3 cột sổ S02 (O, P, Q)
const S02_HEADERS = ['Phải nộp cấp trên (đ)', 'Đã nộp cấp trên (đ)', 'Còn nợ cấp trên cuối kỳ (đ)'];
const VERSION = 15; // v15: phải nộp không trừ hai lần người đã chuyển SH tạm thời. v14: biểu B02/ĐP nhận số B03 cả quý (kỳ 'yyyy-Qn'). v13: thêm sổ S02 của 103 đơn vị theo quý (tab S02, gói type 's02'). v12: thêm biểu B02/ĐP (tab B02, số lấy từ report/b03 theo tháng). v11: thêm Theo dõi phân bổ đảng phí (tab PhanBo). v10: tự đọc Sheet các xã có site (SITES) và ghi hàng của xã đúng theo các đơn vị site xã hiển thị; sau mỗi lần đồng bộ cả tỉnh cũng chạy lại; hẹn giờ 10 phút (setupSiteSync). v9: unit-row nhận thêm unit.delta (= số cấp tỉnh − tổng các đơn vị hiển thị trên site xã); đồng bộ cả tỉnh trừ delta này để hàng của xã luôn khớp site xã. v8: thêm cập nhật MỘT hàng đơn vị (nút ĐP của xã, source 'unit-row', payload.unit) + doGet?action=unit. v7: ghi nhanh hơn (bỏ xóa-rồi-ghi, định dạng 1 lần), báo LAST_SYNC trước phần nhật ký/danh mục
const TZ = 'Asia/Ho_Chi_Minh';

/** Định dạng số chỉ để cho đẹp: nếu ô thuộc "bảng"/cột có kiểu dữ liệu cố định thì Sheets từ chối → bỏ qua, không làm hỏng đồng bộ. */
function fmt_(range, f) { try { range.setNumberFormat(f); } catch (e) { /* bỏ qua */ } }

/* ---------- Tháng ---------- */
function monthKey_(d) { return Utilities.formatDate(d || new Date(), TZ, 'yyyy-MM'); }
function monthTab_(key) {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5));
  return 'Thang' + m + (y === BASE_YEAR ? '' : '_' + y);
}
function parseMonthTab_(name) {
  const m = /^Thang(\d{1,2})(?:_(\d{4}))?$/.exec(String(name));
  if (!m || Number(m[1]) < 1 || Number(m[1]) > 12) return null;
  return (m[2] ? m[2] : String(BASE_YEAR)) + '-' + ('0' + m[1]).slice(-2);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  let out;
  try {
    if (p.action === 'unit') out = readUnit_(p);
    else if (p.action === 'chunk') out = saveChunk_(p);
    else if (p.action === 'commit') out = commit_(p);
    else if (p.action === 'phanbo') out = pbRead_(p.idToken);
    else if (p.action === 'phanbo_status') out = pbStatus_();
    else if (p.action === 's02_status') out = s02Status_();
    else out = status_();
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
  }
  return reply_(out, p.callback);
}

function doPost(e) { // nhận cả gói trong 1 lần POST (payload=JSON) — cách nhanh nhất
  let out, data = null;
  try {
    const raw = (e.parameter && e.parameter.payload) || (e.postData && e.postData.contents) || '{}';
    data = JSON.parse(raw);
    out = data.type === 'phanbo' ? pbWrite_(data) : data.type === 'b02' ? b02Write_(data) : data.type === 's02' ? s02Write_(data) : write_(data);
  } catch (err) {
    out = { ok: false, error: String(err && err.message || err) };
    saveError_(data && data.syncId, out.error);
  }
  return reply_(out);
}

/* ---------- Theo dõi phân bổ đảng phí (tab 'PhanBo') ----------
 * Dữ liệu tổng hợp theo tổ chức đảng từ gqtthc (không có thông tin cá nhân). Cột đầu tiên luôn là kỳ (mm/yyyy).
 * Mỗi lần đồng bộ thay các dòng của kỳ đó, giữ nguyên các kỳ khác. */

function pbSheet_() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  return ss.getSheetByName('PhanBo') || ss.insertSheet('PhanBo');
}

function pbWrite_(data) {
  const props = PropertiesService.getScriptProperties();
  const want = props.getProperty('SYNC_TOKEN') || props.getProperty('MAT_KHAU');
  if (!want) throw new Error('Chưa đặt SYNC_TOKEN (hoặc MAT_KHAU) trong Thuộc tính tập lệnh.');
  if (String(data.token || '') !== want) throw new Error('Mật khẩu đồng bộ không đúng.');
  const ky = String(data.ky || '').slice(0, 10);
  if (!/^\d{2}\/\d{4}$/.test(ky)) throw new Error('Kỳ không hợp lệ.');
  const cols = (Array.isArray(data.cols) ? data.cols : []).map(function (c) { return String(c).slice(0, 120); });
  const rows = (Array.isArray(data.rows) ? data.rows : []).slice(0, 20000);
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
    const nowText = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
    props.setProperty('PB_LAST', JSON.stringify({ syncId: String(data.syncId || ''), rowCount: body.length, ky: ky, updatedAtText: nowText }));
    return { ok: true, rowCount: body.length, ky: ky, updatedAtText: nowText };
  } finally {
    lock.releaseLock();
  }
}

/* Biểu B02/ĐP: mỗi kỳ (quý 'yyyy-Qn'; bản cũ gửi tháng 'yyyy-MM') 18 dòng (mã 01..18) × 3 cột nhóm đảng bộ; gửi lại kỳ nào thì thay đúng kỳ đó. */
function b02Write_(data) {
  const props = PropertiesService.getScriptProperties();
  const want = props.getProperty('SYNC_TOKEN') || props.getProperty('MAT_KHAU');
  if (!want) throw new Error('Chưa đặt SYNC_TOKEN (hoặc MAT_KHAU) trong Thuộc tính tập lệnh.');
  if (String(data.token || '') !== want) throw new Error('Mật khẩu đồng bộ không đúng.');
  const months = (Array.isArray(data.months) ? data.months : []).slice(0, 12).filter(function (m) {
    return m && /^\d{4}-(\d{2}|Q[1-4])$/.test(m.month) && Array.isArray(m.rows) && m.rows.length === 18;
  });
  if (!months.length) throw new Error('Không có số liệu B02.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('B02') || ss.insertSheet('B02', ss.getNumSheets());
    const now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    const sent = months.map(function (m) { return m.month; });
    const last = sh.getLastRow();
    let all = last >= 2 ? sh.getRange(2, 1, last - 1, 6).getDisplayValues().filter(function (r) { return r[0] && sent.indexOf(r[0]) < 0; }) : [];
    months.forEach(function (m) {
      m.rows.forEach(function (r, i) {
        all.push([m.month, ('0' + (i + 1)).slice(-2)].concat([0, 1, 2].map(function (g) { return String(Math.round(Number(r[g]) || 0)); }), [now]));
      });
    });
    all.sort(function (a, b) { return (a[0] + a[1]).localeCompare(b[0] + b[1]); });
    sh.clearContents();
    sh.getRange(1, 1, all.length + 1, 6).setNumberFormat('@');
    sh.getRange(1, 1, 1, 6).setValues([['Kỳ B02', 'Mã số', 'Đảng bộ xã, phường', 'Lực lượng vũ trang', 'Đảng bộ khác', 'Cập nhật']]).setFontWeight('bold');
    sh.getRange(2, 1, all.length, 6).setValues(all);
    SpreadsheetApp.flush();
    return { ok: true, months: sent, updatedAtText: now };
  } finally {
    lock.releaseLock();
  }
}
/* Sổ S02 theo quý: mỗi đơn vị một dòng (đã cộng các đảng bộ cấp dưới); gửi lại quý nào thì thay đúng quý đó. Chỉ có số tổng hợp theo tổ chức đảng. */
const S02Q_HEAD = ['Kỳ S02', 'Tên đơn vị', 'Số chi bộ', 'Đảng viên', 'Đã thu', 'Giữ lại ở chi bộ', 'Cấp dưới phải nộp', 'Được trích giữ lại', 'Phải nộp cấp trên', 'Nợ đầu kỳ', 'Đã nộp cấp trên', 'Nợ cuối kỳ', 'Đã thu từ đầu năm', 'Giữ lại ở chi bộ từ đầu năm', 'Phải nộp cấp trên từ đầu năm', 'Cập nhật'];
function s02Write_(data) {
  const props = PropertiesService.getScriptProperties();
  const want = props.getProperty('SYNC_TOKEN') || props.getProperty('MAT_KHAU');
  if (!want) throw new Error('Chưa đặt SYNC_TOKEN (hoặc MAT_KHAU) trong Thuộc tính tập lệnh.');
  if (String(data.token || '') !== want) throw new Error('Mật khẩu đồng bộ không đúng.');
  const ky = String(data.ky || '');
  if (!/^\d{4}-Q[1-4]$/.test(ky)) throw new Error('Kỳ không hợp lệ.');
  const n = S02Q_HEAD.length;
  const rows = (Array.isArray(data.rows) ? data.rows : []).slice(0, 500).filter(function (r) { return Array.isArray(r) && r.length === n - 2 && r[0]; });
  if (rows.length < 100) throw new Error('Sổ S02 thiếu đơn vị (' + rows.length + '), không ghi.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName('S02') || ss.insertSheet('S02', ss.getNumSheets());
    const last = sh.getLastRow();
    if (last >= 1 && sh.getRange(1, 1).getDisplayValue() !== S02Q_HEAD[0]) throw new Error('Tab S02 đang chứa dữ liệu khác, không ghi đè.');
    const now = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm');
    let all = last >= 2 ? sh.getRange(2, 1, last - 1, n).getDisplayValues().filter(function (r) { return r[0] && r[0] !== ky; }) : [];
    rows.forEach(function (r) {
      all.push([ky, String(r[0]).slice(0, 200)].concat(r.slice(1).map(function (v) { return String(Math.round(Number(v) || 0)); }), [now]));
    });
    sh.clearContents();
    sh.getRange(1, 1, all.length + 1, n).setNumberFormat('@');
    sh.getRange(1, 1, 1, n).setValues([S02Q_HEAD]).setFontWeight('bold');
    sh.getRange(2, 1, all.length, n).setValues(all);
    SpreadsheetApp.flush();
    const out = { ok: true, syncId: String(data.syncId || ''), ky: ky, rowCount: rows.length, updatedAtText: now };
    props.setProperty('S02_LAST', JSON.stringify(out));
    return out;
  } finally {
    lock.releaseLock();
  }
}
function s02Status_() {
  const m = JSON.parse(PropertiesService.getScriptProperties().getProperty('S02_LAST') || '{}');
  return { ok: true, syncId: m.syncId || '', ky: m.ky || '', rowCount: m.rowCount || 0, updatedAtText: m.updatedAtText || '' };
}
function pbStatus_() {
  const m = JSON.parse(PropertiesService.getScriptProperties().getProperty('PB_LAST') || '{}');
  return { ok: true, syncId: m.syncId || '', rowCount: m.rowCount || 0, ky: m.ky || '', updatedAtText: m.updatedAtText || '' };
}
function pbRead_(idToken) {
  if (!pbIsAdmin_(idToken)) return { ok: false, error: 'forbidden' };
  const sh = pbSheet_();
  const last = sh.getLastRow(), lc = sh.getLastColumn();
  const meta = JSON.parse(PropertiesService.getScriptProperties().getProperty('PB_LAST') || '{}');
  if (last < 2 || lc < 2) return { ok: true, cols: [], rows: [], updatedAtText: meta.updatedAtText || '' };
  const vals = sh.getRange(1, 1, last, lc).getDisplayValues();
  return { ok: true, cols: vals[0], rows: vals.slice(1), updatedAtText: meta.updatedAtText || '' };
}


/* Quyền xem: dùng lại whoami của dự án đăng nhập quản trị (nhóm Toàn quyền hoặc Thu đảng phí). */
const PB_AUTH_DEFAULT = 'https://script.google.com/macros/s/AKfycbym3FHqtE20kg8F3SCuc6LizXSwGhSFT-KBY90c58BuOuRigFbOdyruPkTx4uBscZ-ibw/exec';
function pbIsAdmin_(idToken) {
  if (!idToken) return false;
  const cache = CacheService.getScriptCache();
  const key = 'pbadm_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken), Utilities.Charset.UTF_8));
  const hit = cache.get(key);
  if (hit) return hit === '1';
  const base = PropertiesService.getScriptProperties().getProperty('AUTH_ENDPOINT') || PB_AUTH_DEFAULT;
  let ok = false;
  try {
    const res = UrlFetchApp.fetch(base + '?action=whoami&idToken=' + encodeURIComponent(idToken), { muteHttpExceptions: true, followRedirects: true });
    const d = JSON.parse(res.getContentText());
    const perms = Array.isArray(d.perms) && d.perms.length ? d.perms : ['all'];
    ok = !!(d && d.ok && d.role === 'admin' && ['all', 'dp'].some(function (k) { return perms.indexOf(k) >= 0; }));
  } catch (err) { ok = false; }
  cache.put(key, ok ? '1' : '0', ok ? 300 : 30);
  return ok;
}

function saveError_(syncId, error) {
  try {
    PropertiesService.getScriptProperties().setProperty('LAST_ERROR', JSON.stringify({
      syncId: String(syncId || ''), error: String(error || ''), at: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss')
    }));
  } catch (_) {}
}

function reply_(obj, callback) {
  obj.version = VERSION;
  obj.b02 = 2; // báo cho nút đồng bộ biết máy chủ này nhận được biểu B02
  const json = JSON.stringify(obj);
  if (callback && /^[\w.$]+$/.test(callback)) {
    return ContentService.createTextOutput(callback + '(' + json + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Gửi theo từng phần ---------- */
function saveChunk_(p) {
  if (!/^[\w-]{4,40}$/.test(p.id || '')) throw new Error('Mã đồng bộ không hợp lệ.');
  const i = Number(p.i);
  if (!(i >= 0 && i < 500)) throw new Error('Số thứ tự phần không hợp lệ.');
  CacheService.getScriptCache().put('dp_' + p.id + '_' + i, String(p.d || ''), 21600);
  return { ok: true, i: i };
}

function commit_(p) {
  const n = Number(p.n);
  if (!/^[\w-]{4,40}$/.test(p.id || '') || !(n > 0 && n < 500)) throw new Error('Thiếu thông tin đồng bộ.');
  const cache = CacheService.getScriptCache();
  const keys = [];
  for (let i = 0; i < n; i++) keys.push('dp_' + p.id + '_' + i);
  const got = cache.getAll(keys);
  const missing = keys.filter(k => got[k] == null);
  if (missing.length) return { ok: false, retry: true, error: 'Thiếu ' + missing.length + ' phần dữ liệu, hãy đồng bộ lại.' };
  const payload = JSON.parse(keys.map(k => got[k]).join(''));
  if (payload.syncId !== p.id) throw new Error('Mã đồng bộ không khớp.');
  let res;
  try { res = write_(payload); } catch (err) { saveError_(p.id, err && err.message || err); throw err; }
  cache.removeAll(keys);
  return res;
}

/* ---------- Ghi vào tab của tháng hiện tại ---------- */
function write_(payload) {
  const res = writeCore_(payload);
  if (res && res.ok && !(payload.source === 'unit-row' && payload.unit)) {
    try { syncFromSites_(res.month || monthKey_()); }   // đồng bộ cả tỉnh xong: đặt lại hàng các xã có site theo số site xã hiển thị
    catch (e) { Logger.log('syncFromSites_: ' + e); PropertiesService.getScriptProperties().setProperty('SITES_ERROR', String(e)); }
  }
  return res;
}

function writeCore_(payload) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('SYNC_TOKEN') || props.getProperty('MAT_KHAU');
  if (!token) throw new Error('Chưa đặt SYNC_TOKEN (hoặc MAT_KHAU) trong Thuộc tính tập lệnh.');
  if (String(payload.token || '') !== token) throw new Error('Mật khẩu đồng bộ không đúng.');

  const nowKey = monthKey_();
  let key = nowKey;                                // tháng sẽ ghi
  if (payload.source === 'api-month' || (payload.source === 'unit-row' && payload.unit)) {            // nút API chọn tháng: nhận tháng hiện tại hoặc tháng trước
    const pk = String(payload.month || '');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(pk) || pk > nowKey) throw new Error('Tháng không hợp lệ: ' + pk + ' (chỉ nhận đến tháng hiện tại ' + nowKey + ').');
    key = pk;
  } else if (payload.month && String(payload.month) !== nowKey) {
    throw new Error('Chỉ được đồng bộ vào tháng hiện tại (' + nowKey + '), trang đang mở là tháng ' + String(payload.month) + '. Hãy tải lại trang rồi đồng bộ lại.');
  }

  if (payload.source === 'unit-row' && payload.unit) return writeUnitRow_(payload.unit, key, nowKey);

  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  if (!rows.length) throw new Error('Không có dòng dữ liệu.');

  const hasS02 = rows.every(r => Array.isArray(r) && r.length >= COLS_S02);   // gói mới có đủ 3 cột S02
  const width = hasS02 ? COLS_S02 : COLS;
  const data = rows.map(r => {
    if (!Array.isArray(r) || r.length < COLS) throw new Error('Dòng dữ liệu thiếu cột.');
    const row = [Number(r[0]) || '', String(r[1]).trim()];
    for (let c = 2; c < 13; c++) row.push(Number(r[c]) || 0);
    row.push((Number(r[13]) || 0) / 100);          // tỷ lệ % → phân số, định dạng 0,00%
    if (hasS02) for (let c = 14; c < COLS_S02; c++) row.push(Number(r[c]) || 0);
    return row;
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = monthSheet_(ss, key);               // tab Thang{M} của tháng cần ghi (tự tạo nếu chưa có)

    ensureCols_(sh);
    const last = sh.getLastRow();
    /* Một lệnh ghi cả bảng; chỉ xóa phần dòng thừa của lần trước (nhanh hơn xóa rồi ghi lại) */
    sh.getRange(HEADER_ROWS + 1, 1, data.length, width).setValues(data);
    if (last > HEADER_ROWS + data.length) sh.getRange(HEADER_ROWS + data.length + 1, 1, last - HEADER_ROWS - data.length, Math.max(width, COLS)).clearContent();
    /* Định dạng số/tiêu đề chỉ làm 1 lần cho mỗi tab (định dạng được giữ nguyên giữa các lần đồng bộ) */
    const fk = 'FMT_' + sh.getName() + (hasS02 ? '_17' : '_14'), pr = PropertiesService.getScriptProperties();
    if (!pr.getProperty(fk)) {
      fmt_(sh.getRange(HEADER_ROWS + 1, 3, 400, 11), '#,##0');
      fmt_(sh.getRange(HEADER_ROWS + 1, 14, 400, 1), '0.00%');
      if (hasS02) { fmt_(sh.getRange(HEADER_ROWS + 1, 15, 400, 3), '#,##0'); s02Headers_(sh); }
      pr.setProperty(fk, '1');
    }

    const now = new Date();
    const when = Utilities.formatDate(now, TZ, 'dd/MM/yyyy HH:mm:ss');
    SpreadsheetApp.flush();
    const info = { syncId: String(payload.syncId || ''), updatedAtText: when, rowCount: data.length, fileName: payload.fileName || '', spreadsheetId: SPREADSHEET_ID, month: key, tab: sh.getName() };
    PropertiesService.getScriptProperties().setProperty('LAST_SYNC', JSON.stringify(info));
    /* Ghi nhận đơn vị hoàn thành 100%: chạy riêng, TRƯỚC nhật ký/danh mục, để lỗi ở các bước sau không làm mất dòng ghi nhận (giờ ghi = giờ đồng bộ) */
    if (key === nowKey) { try { recordFirstDone_(ss, key, data, when); PropertiesService.getScriptProperties().deleteProperty('FIRST_DONE_ERROR'); } catch (e) { Logger.log('recordFirstDone_: ' + e); PropertiesService.getScriptProperties().setProperty('FIRST_DONE_ERROR', when + ' · ' + e); } }
    /* Các việc phụ (nhật ký, danh mục tháng, hoàn thành sớm) làm SAU khi đã báo LAST_SYNC để trang xác nhận ngay */
    try {
      const t = payload.totals || {};
      let log = ss.getSheetByName(LOG_SHEET_NAME);
      if (!log) {
        log = ss.insertSheet(LOG_SHEET_NAME);
        log.appendRow(['Thời gian', 'Tên file', 'Số đơn vị', 'Tổng ĐV', 'ĐV đã nộp (8)', 'Tổng tiền khai báo', 'Tổng tiền đã nộp', 'Tỷ lệ thực tế chung (%)', 'Mã đồng bộ']);
        log.setFrozenRows(1);
      }
      log.insertRowAfter(1);
      log.getRange(2, 1, 1, 9).setValues([[when, payload.fileName || '', data.length, t.members || 0, t.paidProfiles || 0, t.declared || 0, t.paid || 0, t.rate || 0, payload.syncId || '']]);

      updateRegistry_(ss, key, when);

    } catch (e9) { Logger.log('phụ: ' + e9); PropertiesService.getScriptProperties().setProperty('AFTER_ERROR', when + ' · ' + e9); }
    return { ok: true, syncId: payload.syncId, rowCount: data.length, updatedAtText: when, spreadsheetId: SPREADSHEET_ID, month: key, tab: sh.getName() };
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Cập nhật MỘT đơn vị (nút ĐP của xã) ---------- */
function duesNameKey_(s) { return String(s == null ? '' : s).normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(); }

function findDuesUnitRow_(sh, name) {
  const last = sh.getLastRow();
  if (last <= HEADER_ROWS) return 0;
  const want = duesNameKey_(name), names = sh.getRange(HEADER_ROWS + 1, 2, last - HEADER_ROWS, 1).getValues();
  for (let i = 0; i < names.length; i++) if (duesNameKey_(names[i][0]) === want) return HEADER_ROWS + 1 + i;
  return 0;
}

function writeUnitRow_(unit, key, nowKey) {
  const r = unit && unit.row;
  if (!Array.isArray(r) || r.length < COLS) throw new Error('Dòng đơn vị thiếu cột.');
  const name = String(r[1]).trim();
  if (!name) throw new Error('Thiếu tên đơn vị.');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = ss.getSheetByName(monthTab_(key));
    if (!sh) throw new Error('Chưa có tab ' + monthTab_(key) + ' — hãy bấm ĐP Tỉnh Lào Cai một lần để tạo tab tháng.');
    const row = findDuesUnitRow_(sh, name);
    if (!row) throw new Error('Không thấy "' + name + '" trong tab ' + sh.getName() + ' — hãy bấm ĐP Tỉnh Lào Cai một lần.');
    const vals = [];
    for (let c = 2; c < 13; c++) vals.push(Number(r[c]) || 0);
    vals.push((Number(r[13]) || 0) / 100);          // tỷ lệ % → phân số, giống đồng bộ cả tỉnh
    sh.getRange(row, 3, 1, 12).setValues([vals]);
    fmt_(sh.getRange(row, 3, 1, 11), '#,##0');
    fmt_(sh.getRange(row, 14, 1, 1), '0.00%');
    if (r.length >= COLS_S02) {
      ensureCols_(sh);
      sh.getRange(row, 15, 1, 3).setValues([[Number(r[14]) || 0, Number(r[15]) || 0, Number(r[16]) || 0]]);
      fmt_(sh.getRange(row, 15, 1, 3), '#,##0');
    }
    const when = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
    if (key === nowKey) { try { recordFirstDone_(ss, key, sh.getRange(row, 1, 1, 10).getValues(), when); } catch (e) { Logger.log('recordFirstDone_: ' + e); } }
    SpreadsheetApp.flush();
    return { ok: true, unit: name, month: key, tab: sh.getName(), row: row, updatedAtText: when };
  } finally {
    lock.releaseLock();
  }
}

/** Đọc lại hàng một đơn vị (chỉ số liệu tổng hợp, công khai như bảng xếp hạng) để nút ĐP xác nhận. */
function readUnit_(p) {
  const key = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(p.month || '')) ? String(p.month) : monthKey_();
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(monthTab_(key));
  if (!sh) return { ok: false, error: 'Chưa có tab tháng.' };
  const row = findDuesUnitRow_(sh, p.name);
  if (!row) return { ok: false, error: 'Không thấy đơn vị.' };
  return { ok: true, month: key, row: sh.getRange(row, 1, 1, 14).getValues()[0] };
}

/** Số đảng viên phải nộp dùng để xét "đạt 100%". Khớp với xqAdj ở dues-ranking.js: Xuân Quang không tính Chi bộ thôn Cóc Mằn (1 đảng viên),
 *  nếu không số phải nộp thô lớn hơn đã nộp 1 người nên đơn vị không bao giờ được ghi giờ đạt 100%. */
function rowNeed_(r) { const n = i => Number(r[i]) || 0; return n(3) + n(4) - movedCut_(n(2), n(3), n(4), n(5)) - n(6); }
/* người đã chuyển SH tạm thời: chỉ trừ khi họ còn nằm trong (2)+(3). Nếu (1) = (2)+(3)+(4) thì đã tách riêng, trừ nữa là trừ hai lần */
function movedCut_(t, ct, tt, moved) { return moved > 0 && t === ct + tt + moved ? 0 : moved; }
function doneNeed_(name, den, dn) {
  const n = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  return (n === 'dang bo xa xuan quang' && den > dn) ? den - 1 : den;
}

/* ---------- Ghi nhận đơn vị hoàn thành đảng phí (100% đảng viên phải nộp đã nộp) ---------- */
const FIRST_DONE_SHEET = 'HOAN THANH SOM';

/** Mỗi lần đồng bộ tháng hiện tại: đơn vị nào vừa đạt 100% (đã nộp ≥ phải nộp > 0) mà chưa được ghi nhận trong tháng
 *  thì thêm một dòng (THANG | DON VI | THOI DIEM | PHAI NOP | DA NOP). Dòng ghi sớm nhất = đơn vị hoàn thành đầu tiên. */
function recordFirstDone_(ss, key, data, when) {
  try { recordAllDone_(ss, key, data, when); } catch (e) { Logger.log('recordAllDone_: ' + e); }   // sheet HT 100 THEO DON VI: mọi đơn vị
  let sh = ss.getSheetByName(FIRST_DONE_SHEET);
  if (!sh) {
    sh = ss.insertSheet(FIRST_DONE_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['THANG', 'DON VI', 'THOI DIEM', 'PHAI NOP', 'DA NOP']]).setFontWeight('bold').setBackground('#eef3fb');
    sh.setFrozenRows(1);
    sh.getRange('A:C').setNumberFormat('@');
  }
  /* Mỗi tháng chỉ ghi nhận MỘT đơn vị hoàn thành đầu tiên: đã có dòng của tháng này thì thôi */
  if (sh.getLastRow() > 1 && sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().some(r => String(r[0]).trim() === key && String(r[1]).trim())) return;
  const seen = {};
  const add = [];
  data.forEach(r => {
    const dn = Number(r[9]) || 0;
    const name = String(r[1]).trim();
    const den = doneNeed_(name, rowNeed_(r), dn);
    if (den > 0 && dn >= den && !seen[key + '|' + name]) add.push([key, name, when, den, dn]);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, 1, 5).setValues([add[0]]);   // chỉ đơn vị đầu danh sách khi nhiều đơn vị cùng đạt trong một lần
}

/* ---------- Giờ đạt 100% đảng phí của MỌI đơn vị (sheet HT 100 THEO DON VI) ---------- */
const ALL_DONE_SHEET = 'HT 100 THEO DON VI';

/** Mỗi đơn vị trong mỗi tháng có đúng 1 dòng (THANG | DON VI | THOI DIEM | PHAI NOP | DA NOP), ghi khi lần đầu thấy đạt 100%
 *  (đã nộp ≥ phải nộp > 0). Lần tạo sheet: chép các dòng có giờ thật từ HOAN THANH SOM; đơn vị ĐÃ đạt 100% từ trước (chưa rõ giờ)
 *  được ghi với THOI DIEM trống để web hiện "—" thay vì giờ sai. Giờ ghi = lúc phát hiện (trễ tối đa vài phút so với thực tế). */
function recordAllDone_(ss, key, data, when) {
  let sh = ss.getSheetByName(ALL_DONE_SHEET), fresh = false;
  if (!sh) {
    fresh = true;
    sh = ss.insertSheet(ALL_DONE_SHEET);
    sh.getRange(1, 1, 1, 5).setValues([['THANG', 'DON VI', 'THOI DIEM', 'PHAI NOP', 'DA NOP']]).setFontWeight('bold').setBackground('#eef3fb');
    sh.setFrozenRows(1);
    sh.getRange('A:C').setNumberFormat('@');
  }
  const have = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => { have[String(r[0]).trim() + '|' + String(r[1]).trim()] = true; });
  const add = [];
  if (fresh) {
    const f = ss.getSheetByName(FIRST_DONE_SHEET);
    if (f && f.getLastRow() > 1) f.getRange(2, 1, f.getLastRow() - 1, 5).getValues().forEach(r => {
      const k = String(r[0]).trim(), n = String(r[1]).trim();
      if (k && n && !have[k + '|' + n]) { have[k + '|' + n] = true; add.push([k, n, String(r[2]), r[3], r[4]]); }
    });
  }
  data.forEach(r => {
    const dn = Number(r[9]) || 0, name = String(r[1]).trim();
    const den = doneNeed_(name, rowNeed_(r), dn);
    if (!name || !(den > 0 && dn >= den) || have[key + '|' + name]) return;
    have[key + '|' + name] = true;
    add.push([key, name, fresh ? '' : when, den, dn]);
  });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 5).setValues(add);
}

/** Chạy tay 1 lần (Run) để ghi bù các đơn vị đã đạt 100% ở tab tháng hiện tại vào tab HOAN THANH SOM. */
function backfillFirstDone() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID), key = monthKey_();
  const sh = ss.getSheetByName(monthTab_(key));
  if (!sh) throw new Error('Chưa có tab ' + monthTab_(key));
  const vals = sh.getRange(HEADER_ROWS + 1, 1, Math.max(1, sh.getLastRow() - HEADER_ROWS), 10).getValues().filter(r => r[1]);
  recordFirstDone_(ss, key, vals, Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'));
}

/** Chạy theo lịch (trigger 5 phút/lần): tự ghi nhận đơn vị vừa đạt 100% ở tab tháng hiện tại vào HOAN THANH SOM,
 *  không phụ thuộc đường đồng bộ nào ghi số liệu. Giờ ghi = lúc trigger phát hiện (trễ tối đa ~5 phút). */
function autoRecordFirstDone() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID), key = monthKey_();
    const sh = ss.getSheetByName(monthTab_(key));
    if (!sh || sh.getLastRow() <= HEADER_ROWS) return;
    const vals = sh.getRange(HEADER_ROWS + 1, 1, sh.getLastRow() - HEADER_ROWS, 10).getValues().filter(r => r[1]);
    recordFirstDone_(ss, key, vals, Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'));
    PropertiesService.getScriptProperties().deleteProperty('FIRST_DONE_ERROR');
  } catch (e) {
    Logger.log('autoRecordFirstDone: ' + e);
    PropertiesService.getScriptProperties().setProperty('FIRST_DONE_ERROR', Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss') + ' · auto · ' + e);
  } finally { lock.releaseLock(); }
}

/** CHẠY TAY 1 LẦN (Run) để cài trigger 5 phút/lần cho autoRecordFirstDone (gọi lại không tạo trùng). */
function installFirstDoneTrigger() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'autoRecordFirstDone').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('autoRecordFirstDone').timeBased().everyMinutes(5).create();
  autoRecordFirstDone();
}

/** Bảo đảm tab có ít nhất 17 cột (tab cũ có thể chỉ có 14 cột). */
function ensureCols_(sh) {
  const need = COLS_S02 - sh.getMaxColumns();
  if (need > 0) sh.insertColumnsAfter(sh.getMaxColumns(), need);
}

/** Ghi tiêu đề 3 cột S02 (O:Q) ở dòng 1 (tên cột) và dòng 2 (ký hiệu), để tab cũ và tab mới tạo đều có. */
function s02Headers_(sh) {
  try {
    sh.getRange(1, 15, 1, 3).setValues([S02_HEADERS]).setFontWeight('bold').setHorizontalAlignment('center').setWrap(true);
    sh.getRange(2, 15, 1, 3).setValues([['S02', 'S02', 'S02']]).setHorizontalAlignment('center');
    sh.setColumnWidths(15, 3, 130);
  } catch (e) { /* chỉ là định dạng, bỏ qua */ }
}

/* ---------- Tab theo tháng ---------- */

/** Tab của tháng `key`; chưa có thì tạo từ tab tháng gần nhất để giữ nguyên tiêu đề, ô gộp, độ rộng cột. */
function monthSheet_(ss, key) {
  const name = monthTab_(key);
  let sh = ss.getSheetByName(name);
  if (sh) return sh;
  const src = templateSheet_(ss, key);
  if (!src) throw new Error('Không tìm thấy tab mẫu (Thang10 / gid ' + DATA_SHEET_GID + ') để tạo tab ' + name + '.');
  sh = src.copyTo(ss);
  sh.setName(name);
  ensureCols_(sh);
  const last = sh.getLastRow();
  if (last > HEADER_ROWS) sh.getRange(HEADER_ROWS + 1, 1, last - HEADER_ROWS, COLS_S02).clearContent();   // giữ 2 dòng tiêu đề
  if (key === monthKey_()) { try { ss.setActiveSheet(sh); ss.moveActiveSheet(1); } catch (_) {} }     // tab tháng hiện tại đứng đầu; tab tháng cũ (nút API) giữ ở cuối
  return sh;
}

function templateSheet_(ss, key) {
  const prior = ss.getSheets()
    .map(s => ({ s: s, k: parseMonthTab_(s.getName()) }))
    .filter(x => x.k && x.k < key)
    .sort((a, b) => (a.k < b.k ? 1 : -1));
  if (prior.length) return prior[0].s;
  return ss.getSheets().find(s => s.getSheetId() === DATA_SHEET_GID) || null;
}

/** Dựng lại danh mục tháng từ tên các tab "Thang{M}"; giữ giờ cập nhật cũ, đặt giờ mới cho tháng vừa đồng bộ.
 *  Cột D "SO DON VI" là công thức COUNT trên cột STT của từng tab – trang web chỉ hiện các tháng có dữ liệu. */
function updateRegistry_(ss, nowKey, when) {
  let reg = ss.getSheetByName(REGISTRY_SHEET_NAME);
  const old = {};
  if (reg && reg.getLastRow() > 1) {
    reg.getRange(2, 1, reg.getLastRow() - 1, 3).getDisplayValues().forEach(r => { old[String(r[0]).trim()] = String(r[2]); });
  }
  if (!reg) {
    reg = ss.insertSheet(REGISTRY_SHEET_NAME);
    reg.setFrozenRows(1);
  }
  reg.getRange(1, 1, 1, 4).setValues([['THANG', 'TEN TAB', 'CAP NHAT', 'SO DON VI']]).setFontWeight('bold').setBackground('#eef3fb');
  const stamp = when || Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss');
  const rows = ss.getSheets().map(s => ({ k: parseMonthTab_(s.getName()), n: s.getName() })).filter(x => x.k)
    .sort((a, b) => (a.k < b.k ? -1 : 1))
    .map(x => [x.k, x.n, x.k === nowKey ? stamp : (old[x.k] || ''), "=COUNT('" + x.n + "'!A" + (HEADER_ROWS + 1) + ":A400)"]);
  const prevLast = reg.getLastRow();
  fmt_(reg.getRange(2, 1, Math.max(rows.length, 1), 1), '@');     // THANG phải là văn bản, không bị đổi thành ngày
  fmt_(reg.getRange(2, 4, Math.max(rows.length, 1), 1), '0');
  if (rows.length) reg.getRange(2, 1, rows.length, 4).setValues(rows);
  if (prevLast > rows.length + 1) reg.getRange(rows.length + 2, 1, prevLast - rows.length - 1, 4).clearContent();
}

/** Chạy tay khi cần dựng lại danh mục từ các tab tháng đang có (Thang9, Thang10, …). */
function rebuildMonthRegistry() {
  updateRegistry_(SpreadsheetApp.openById(SPREADSHEET_ID), monthKey_());
}

/* ---------- Trạng thái: đọc từ chính Nhật ký của Sheet đích ---------- */
function status_() {
  // Nhanh: đọc trạng thái đã lưu (có mã đồng bộ) — không phải mở bảng tính
  const props = PropertiesService.getScriptProperties();
  const rawLast = props.getProperty('LAST_SYNC'), rawErr = props.getProperty('LAST_ERROR');
  const cur = monthKey_(), curTab = monthTab_(cur);
  if (rawLast) {
    let last = null, lastError = null;
    try { last = JSON.parse(rawLast); } catch (_) {}
    try { lastError = rawErr ? JSON.parse(rawErr) : null; } catch (_) {}
    if (last) return { ok: true, last: last, lastError: lastError, spreadsheetId: SPREADSHEET_ID, currentMonth: cur, currentTab: curTab, sites: props.getProperty('SITES_LAST') || null, sitesError: props.getProperty('SITES_ERROR') || null };
  }
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const log = ss.getSheetByName(LOG_SHEET_NAME);
  let last = null;
  if (log && log.getLastRow() >= 2) {
    const v = log.getRange(2, 1, 1, 3).getDisplayValues()[0];
    last = { updatedAtText: v[0], fileName: v[1], rowCount: Number(String(v[2]).replace(/\D/g, '')) || 0 };
  }
  return { ok: true, last: last, spreadsheetId: SPREADSHEET_ID, spreadsheetName: ss.getName(), currentMonth: cur, currentTab: curTab };
}

function testAuthorize() {
  Logger.log(JSON.stringify(status_()));
  Logger.log('Tab tháng hiện tại: ' + monthTab_(monthKey_()));
}

/* ---------- Đọc số liệu từ Sheet của các xã có site (đúng các đơn vị site xã hiển thị) ---------- */
const SITES = [{"id":"vanban","n":"Đảng bộ xã Văn Bàn","ep":"https://script.google.com/macros/s/AKfycbwA6gO_3VpRmqjs1qIPprnFzo-Ala4uBqsYK3620rzqv3bl_27N623RFnf9V9wXxV12/exec","max":0,"f":1},{"id":"xuanhoa","n":"Đảng bộ xã Xuân Hòa","ep":"https://script.google.com/macros/s/AKfycbxNpIwIdSufuR51f3iLL1eKILxo9Km3BjvhGiyeXVZ7d1_3SBXWexRBaSBbTY9LEbYu/exec","max":33},{"id":"pungluong","n":"Đảng bộ xã Púng Luông","ep":"https://script.google.com/macros/s/AKfycbzb0GE2RWwHftri7SGaW8uh4l8bt58e01bzWW1xgZiwVHBVUNkoAnd1mOePbSny16nh7Q/exec","max":34},{"id":"baothang","n":"Đảng bộ xã Bảo Thắng","ep":"https://script.google.com/macros/s/AKfycbxAaE46jDGIDki4cYGffdymtqMqJDfnutoP7QsVgLM8kyMu-3gpBxfdEZGn8HMsWrR1/exec","list":["chibộbanquảnlýrừngphònghộkhuvựcvănbàn","chibộbanxâydựngđảng","chibộbanquảnlýdựánđầutưxâydựng","chibộbưuđiện","chibộchinhánhvănphòngđăngkíđấtđaikhuvựcbảothắng","chibộcôngtycplâmnghiệp","chibộcôngtycpđườngbộ242","chibộdoanhnghiệptưnhânnguyễncôngchiểu","chibộhạtkiểmlâm","chibộngânhàngchínhsáchxãhội","chibộphòngkinhtế","chibộphòngvănhoáxãhội","chibộquảnlýthịtrường","chibộtrungtâmchínhtrịbảothắng","chibộtrungtâmdịchvụtổnghợp","chibộtrungtâmgdnngdtx","chibộtrungtâmphụcvụhànhchínhcông","chibộtrạmytế","chibộubktđảnguỷ","chibộuỷbanmttqviệtnamxã","chibộvnptbảothắng","chibộvănphònghđndubnd","chibộvănphòngđảnguỷ","chibộthônanthắng","chibộthônantrà","chibộthôncánhđịa","chibộthôncườngthịnh","chibộthônhảiniên","chibộthônkhemụ","chibộthônkheđền","chibộthônlàngchưng","chibộthônlànggiàng","chibộthônlượt","chibộthônmomđào","chibộthônmúc","chibộthônphúlong","chibộthônphúthành","chibộthônphúthịnh","chibộthônphốlu","chibộthônquyếttâm","chibộthônsơnhà","chibộthônsơnhải","chibộthôntháiniên","chibộthôntânthành","chibộthônđongoài","chibộthônđồngtâm","chibộđiệnlựcbảothắng","đảngbộtrungtâmytếkhuvựcbảothắng","đảngbộtrườngmầmnonhọami","đảngbộtrườngptdtntthcsthpt","đảngbộtrườngthcsphốlu","đảngbộtrườngthcstháiniên","đảngbộtrườngthptsố1","đảngbộtrườngtiểuhọcphốlu","đảngbộtrườngtiểuhọctháiniên","đảngbộtrườngmầmnonbìnhminh"]},{"id":"luongthinh","n":"Đảng bộ xã Lương Thịnh","ep":"https://script.google.com/macros/s/AKfycbw8NhU4T_iEjgoQebNAGVbjTs9rcaTIzkeDTtztpdFEkMwgNc1gRqk7jsmsBMgNxI6MKA/exec","list":["chibộbanxâydựngđảng","chibộcôngtytnhhmộtthànhviênlâmnghiệpviệthưng","chibộcơquanthườngtrựchộiđồngnhândân","chibộcơquanủybankiểmtrađảngủy","chibộcơquanủybanmttqviệtnamxã","chibộphòngkinhtế","chibộphòngvănhóaxãhội","chibộtrungtâmdịchvụtổnghợp","chibộtrungtâmphụcvụhànhchínhcông","chibộtrạmytếlươngthịnh","chibộvănphònghộiđồngnhândânvàủybannhândân","chibộvănphòngđảngủy","chibộthônkhangchính","chibộthônkhelụa","chibộthônliênthịnh","chibộthônlươngthiện","chibộthônphươngđạo","chibộthônquangvinh","chibộthônyênthành","chibộthônyênthịnh","chibộthônyênđịnh","chibộthônđồngbằng","chibộthônđồnghào","đảngbộtrườngmầmnonlươngthịnh","đảngbộtrườngtiểuhọclươngthịnh","đảngbộtrườngtrunghọccơsởlươngthịnh"]},{"id":"nghiado","n":"Đảng bộ xã Nghĩa Đô","ep":"https://script.google.com/macros/s/AKfycbyA58Z6sF1diN5q_xLTRW8Eb7z6RHBB6sODiluiw3dqWDDIORLV84BD4VMm07c2YHs6gg/exec","max":33},{"id":"phinhho","n":"Đảng bộ xã Phình Hồ","ep":"https://script.google.com/macros/s/AKfycbxVbYRtH1aYVo3gkA7lMPpfu7gCShvAvozkh71d7kJTkjXHltAvfVp8O2yW1CS31pc1UQ/exec","list":["chibộbanxâydựngđảng","chibộcơquanmặttrậntổquốc","chibộtrungtâmphụcvụhànhchínhcông","chibộtrạmytế","chibộvănphònghđndvàubnd","chibộvănphòngđảngủy","chibộphòngkinhtế","chibộphòngvănhoáxãhội","chibộthôncangdông","chibộthôngiaolâu","chibộthônhánggàng","chibộthônhángtầu","chibộthônkm1417","chibộthônlànglinh","chibộthônlàngtống","chibộthônmonhangkm21","chibộthônpate","chibộthônpáhu","chibộthônpákhoang","chibộthônpálau","chibộthôntàtầu","chibộthôntấudưới","chibộthôntấutrên","chibộủybankiểmtra","chibộtrungtâmdịchvụtổnghơp","đảngbộtrườngmầmnonbôngsen","đảngbộtrườngmầmnonhoaphượng","đảngbộtrườngphổthôngdântộcbántrútiểuhọcvàtrunghọccơsởtrạmtấu","đảngbộtrườngphổthôngdântộcbántrútiểuhọcvàtrunghọccơsởtúcđán","chibộtrườngptdtbtththcspálau","chibộthôngiaolâu","chibộthônhángtây","chibộthônpálau","chibộthôntàngghênh","chibộthôntốngngoài","chibộthôntốngtrong","chibộtrườngmầmnonbôngsen","chibộtrườngmầmnonhoaphượng","chibộtrườngmầmnonhoađào","chibộtrườngptdtbtththcstúcđán","chibộtrườngptdtbtththcspáhu","chibộtrườngptdtbtththcstrạmtấu","chibộtrườngmầmnonhoaban","đảngbộuỷbannhândân"]},{"id":"phuckhanh","n":"Đảng bộ xã Phúc Khánh","ep":"https://script.google.com/macros/s/AKfycbzmZKP2MNQ8Hgeh4Qc1QjZp98ddQLyjqrIohVUrbaRaHO0sJg4_KMxJLF9Znhem876dmQ/exec","max":33},{"id":"simacai","n":"Đảng bộ xã Si Ma Cai","ep":"https://script.google.com/macros/s/AKfycbyb0fvQHdmdDwKMOnF4qM-K5CniGORlNzRKjKaxKe6Whc19PLj8myU3yQ7aiYXPYlcylQ/exec","max":999,"tot":1},{"id":"tramtau","n":"Đảng bộ xã Trạm Tấu","ep":"https://script.google.com/macros/s/AKfycbyDJxQWv3T9ESqRZAPYhyP-HyKEIgJa3oxiYmG4qcs-RR-ha9gZb1374VxhAm3iWq_W/exec","list":["chibộbanxâydựngđảng","chibộcơquanmặttrậntổquốc","chibộtrungtâmphụcvụhànhchínhcông","chibộtrạmytế","chibộvănphònghđndvàubnd","chibộvănphòngđảngủy","chibộphòngkinhtế","chibộphòngvănhoáxãhội","chibộthôncangdông","chibộthôngiaolâu","chibộthônhánggàng","chibộthônhángtầu","chibộthônkm1417","chibộthônlànglinh","chibộthônlàngtống","chibộthônmonhangkm21","chibộthônpate","chibộthônpáhu","chibộthônpákhoang","chibộthônpálau","chibộthôntàtầu","chibộthôntấudưới","chibộthôntấutrên","chibộủybankiểmtra","chibộtrungtâmdịchvụtổnghơp","đảngbộtrườngmầmnonbôngsen","đảngbộtrườngmầmnonhoaphượng","đảngbộtrườngphổthôngdântộcbántrútiểuhọcvàtrunghọccơsởtrạmtấu","đảngbộtrườngphổthôngdântộcbántrútiểuhọcvàtrunghọccơsởtúcđán","chibộtrườngptdtbtththcspálau","chibộthôngiaolâu","chibộthônhángtây","chibộthônpálau","chibộthôntàngghênh","chibộthôntốngngoài","chibộthôntốngtrong","chibộtrườngmầmnonbôngsen","chibộtrườngmầmnonhoaphượng","chibộtrườngmầmnonhoađào","chibộtrườngptdtbtththcstúcđán","chibộtrườngptdtbtththcspáhu","chibộtrườngptdtbtththcstrạmtấu","chibộtrườngmầmnonhoaban","đảngbộuỷbannhândân"]},{"id":"volao","n":"Đảng bộ xã Võ Lao","ep":"https://script.google.com/macros/s/AKfycbyZuNu5E1HxfD7kAL195eZ2JpTaElgViDjGDHTauIhXpC7lnqjPixHd49VpuhsIbXmh/exec","max":0,"f":1},{"id":"densang","n":"Đảng bộ xã Dền Sáng","ep":"https://script.google.com/macros/s/AKfycbzABnJRJPBsEx0qQ5GtEK05nRHjsbUZQHKu23adXPwTAiVG_1CZ8pFnhZf1gS6gqDVpmw/exec","max":33},{"id":"xuanquang","x":["cocman"],"n":"Đảng bộ xã Xuân Quang","ep":"https://script.google.com/macros/s/AKfycbyfW_GQckCdByg0recIU4Hgjjrv6l_UGjijxs-272FZrAI3ZPmtl1Oj0NR_XWg-pj9J/exec","max":120},{"id":"baoyen","n":"Đảng bộ xã Bảo Yên","ep":"https://script.google.com/macros/s/AKfycbx7DepxIeL4cMMPNnH_aHMpSf8n3FWwzodoXaHG6yBjlVOYzmInEX2UstUbHIN7T_ep/exec","max":120}];

function siteTabName_(key) {
  const y = Number(key.slice(0, 4)), m = Number(key.slice(5));
  return 'Thang' + m + (y === 2026 ? '' : '-' + y);
}
function foldVi_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase(); }
function nkeyVi_(s) { return String(s == null ? '' : s).toLocaleLowerCase('vi').replace(/[^\p{L}\p{N}]+/gu, ''); }

/** Cộng các đơn vị mà site xã hiển thị; trả về hàng 14 cột như bảng tthc (STT = 0), hoặc null nếu tab trống. */
function siteVisibleRow_(site, d) {
  let rows = (d && d.rows) || [];
  if (rows.length && rows.some(c => /\(1\)/.test(String(c)))) rows = rows.slice(1); // dòng phụ đề cột
  const num = v => Number(String(v == null ? '' : v).replace(/[^\d-]/g, '')) || 0;
  let list;
  if (site.list && site.strict) {                   // (không dùng) danh sách cố định: Sheet xã mới là nguồn chuẩn, tên có thể khác danh sách dự phòng
    const want = {}; site.list.forEach(k => { want[k] = 1; });
    list = rows.filter(r => want[nkeyVi_(r[1])]);
  } else {
    list = rows.filter(r => /^\d+$/.test(String(r[0] == null ? '' : r[0]).trim()) && String(r[1]).indexOf('›') < 0);   // bỏ chi bộ con của Đảng bộ trường (dòng 'Đảng bộ › Chi bộ'): site không cộng vào tổng

    list.sort((a, b) => Number(a[0]) - Number(b[0]));
    if (site.x) list = list.filter(r => !site.x.some(k => foldVi_(r[1]).replace(/\s+/g, '').slice(-k.length) === k));   // site ẩn riêng đơn vị này (vd Chi bộ thôn Cóc Mằn của Xuân Quang)
    if (site.f) list = list.filter(r => num(r[2]) > 0);          // site bỏ dòng 0 đảng viên
    if (site.max) list = list.slice(0, site.max);                // site chỉ lấy các đơn vị đầu theo STT
  }
  const seen = {}, v = new Array(11).fill(0);
  list.forEach(r => {
    const k = nkeyVi_(r[1]); if (!k || seen[k]) return; seen[k] = 1;
    for (let q = 0; q < 11; q++) v[q] += num(r[2 + q]);
  });
  if (!list.length) return null;
  if (site.tot) v[2] = Math.max(v[2], v[0] - v[1] - v[3]);   // site tính phải nộp theo tổng số (vd Si Ma Cai): phần chênh tổng − chính thức tính vào tạm thời
  const need = Math.max(0, v[1] + v[2] - movedCut_(v[0], v[1], v[2], v[3]) - v[4]);
  return [0, site.n].concat(v, [need ? Math.round(v[7] / need * 10000) / 100 : 0]);
}

/** Đọc Sheet các xã (song song) rồi ghi hàng của từng xã vào tab tháng của tthc. */
function syncFromSites_(key) {
  const tab = siteTabName_(key);
  const reqs = SITES.map(s => ({ url: s.ep + '?action=read&tab=' + encodeURIComponent(tab), muteHttpExceptions: true, followRedirects: true }));
  const res = UrlFetchApp.fetchAll(reqs), nowKey = monthKey_(), done = [], bad = [];
  SITES.forEach((s, i) => {
    try {
      const d = JSON.parse(res[i].getContentText());
      if (!d || !d.ok) { bad.push(s.id + ': không đọc được'); return; }
      const row = siteVisibleRow_(s, d);
      if (!row) { bad.push(s.id + ': tab trống'); return; }
      writeUnitRow_({ row: row }, key, nowKey);
      done.push(s.id);
    } catch (e) { bad.push(s.id + ': ' + String(e && e.message || e).slice(0, 80)); }
  });
  const msg = Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss') + ' · ' + key + ' · ghi ' + done.length + '/' + SITES.length + (bad.length ? ' · lỗi: ' + bad.join('; ') : '');
  PropertiesService.getScriptProperties().setProperty('SITES_LAST', msg);
  return { ok: true, done: done, bad: bad, at: msg };
}

/** Chạy theo hẹn giờ: cập nhật tháng hiện tại. */
function syncSitesTimer() { syncFromSites_(monthKey_()); }

/** CHẠY MỘT LẦN trong trình chỉnh sửa: cấp quyền gọi ra ngoài, tạo hẹn giờ 10 phút/lần và chạy thử. */
function setupSiteSync() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'syncSitesTimer').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncSitesTimer').timeBased().everyMinutes(10).create();
  return syncFromSites_(monthKey_());
}
