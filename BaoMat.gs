/* Tách các tab chỉ dành cho quản trị sang một Sheet riêng tư (file thêm vào project "Input DangPhi").
 * Chưa đặt PRIVATE_SHEET_ID thì mọi thứ vẫn đọc/ghi Sheet cũ như trước. */
const PRIV_PROP = 'PRIVATE_SHEET_ID';
const PRIV_TABS = ['PhanBo', 'PhanBoTreo', 'PhanBoTreoLo', 'B02', 'S02'];

function privBook_() {
  return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty(PRIV_PROP) || SPREADSHEET_ID);
}

/* Trang web đọc tab qua đây, bắt buộc đăng nhập quản trị. */
function adminTab_(name, idToken) {
  if (['PhanBo', 'B02', 'S02'].indexOf(String(name)) < 0) return { ok: false, error: 'Tab không hợp lệ.' };
  if (!pbIsAdmin_(idToken)) return { ok: false, error: 'forbidden' };
  const sh = privBook_().getSheetByName(name);
  const last = sh ? sh.getLastRow() : 0;
  return { ok: true, values: last ? sh.getRange(1, 1, last, sh.getLastColumn()).getDisplayValues() : [] };
}

/* Bước 1 (Run tay): tạo Sheet riêng và chép các tab, chưa xoá gì. */
function tachSheetRiengTu() {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (props.getProperty(PRIV_PROP)) { console.log('Đã tách từ trước, không làm lại.'); return; }
    const src = SpreadsheetApp.openById(SPREADSHEET_ID);
    const dst = SpreadsheetApp.create('DANG PHI - du lieu quan tri (RIENG TU)');
    dst.setSpreadsheetTimeZone(src.getSpreadsheetTimeZone());
    const blank = dst.getSheets()[0];
    PRIV_TABS.forEach(function (name) {
      const old = src.getSheetByName(name);
      if (!old) return;
      const copy = old.copyTo(dst).setName(name);
      if (copy.getLastRow() !== old.getLastRow()) throw new Error('Chép thiếu dòng ở tab ' + name);
    });
    if (dst.getSheets().length > 1) dst.deleteSheet(blank);
    props.setProperty(PRIV_PROP, dst.getId());
    console.log('Xong. Mở file riêng: ' + dst.getUrl());
  } finally { lock.releaseLock(); }
}

/* Bước 3 (Run tay, sau khi đã kiểm trang chạy đúng): xoá các tab khỏi Sheet công khai. */
function xoaTabCongKhai() {
  const id = PropertiesService.getScriptProperties().getProperty(PRIV_PROP);
  if (!id) throw new Error('Chưa chạy tachSheetRiengTu().');
  const src = SpreadsheetApp.openById(SPREADSHEET_ID), dst = SpreadsheetApp.openById(id);
  PRIV_TABS.forEach(function (name) {
    const old = src.getSheetByName(name);
    if (!old) return;
    if (!dst.getSheetByName(name)) throw new Error('File riêng thiếu tab ' + name + ', dừng lại.');
    src.deleteSheet(old);
    console.log('Đã xoá tab ' + name);
  });
}
