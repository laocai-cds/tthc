/* Chốt số liệu một tháng cho báo cáo: ghi chot/yyyy-mm.json từ Google Sheets (hồ sơ 03 thủ tục + thu đảng phí).
 * Chỉ lưu SỐ GỐC theo đơn vị, không có tên người. Tháng đã chốt thì giữ nguyên, trừ khi FORCE=1.
 * MONTHS="2026-10,2026-11" (bỏ trống = tháng trước, giờ Việt Nam). */
import fs from 'node:fs';
const DUES = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g', S03 = '1zWKZy2rMCsahX-f96bk9tMJuLcDp13OfKNcQq3T5oXA', UNITS = 103;
const COL = [['chinh-thuc', 1], ['tam-thoi', 4], ['nhan-xet', 7]];
const vn = new Date(Date.now() + 7 * 3600e3), keyOf = d => d.toISOString().slice(0, 7), cur = keyOf(vn);
const prev = keyOf(new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth() - 1, 1)));
const months = (process.env.MONTHS || '').split(',').map(s => s.trim()).filter(Boolean), force = process.env.FORCE === '1';
const txt = c => String(c ? (c.v ?? c.f ?? '') : '').trim();
const num = c => { if (!c) return 0; if (typeof c.v === 'number') return c.v; const s = String(c.f ?? c.v ?? '').replace(/[^\d-]/g, ''); return s ? parseInt(s, 10) : 0; };
async function tab(sid, name, headers) {
  const u = `https://docs.google.com/spreadsheets/d/${sid}/gviz/tq?tqx=out:json&headers=${headers}&sheet=${encodeURIComponent(name)}`;
  for (let i = 0; ; i++) {
    try { const r = await fetch(u, { signal: AbortSignal.timeout(30000) }), t = await r.text(); if (!r.ok) throw new Error('HTTP ' + r.status); return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).table; }
    catch (e) { if (i >= 3) throw new Error(`Không đọc được tab "${name}": ${e.message}`); await new Promise(z => setTimeout(z, 3000 * (i + 1))); }
  }
}
async function build(key) {
  const [y, m] = key.split('-').map(Number);
  /* danh mục tháng: tab chưa có thì gviz trả về trang đầu tiên, nên phải kiểm trước */
  const reg = (await tab(DUES, 'DANH MUC THANG', 1)).rows.map(r => r.c || []).find(c => txt(c[1]) === 'Thang' + m + (y === 2026 ? '' : '_' + y));
  if (!reg || !(num(reg[3]) > 0)) throw new Error('Chưa có tab đảng phí của tháng ' + key);
  const t = await tab(S03, '03 THANG ' + String(m).padStart(2, '0') + '-' + y, 1);
  if (String(t.cols[0].label || t.cols[0].id).trim() !== 'TEN DON VI') throw new Error('Chưa có tab hồ sơ của tháng ' + key);
  const m03 = {};
  t.rows.forEach(r => { const c = r.c || []; if (!txt(c[0])) return; COL.forEach(([p, i]) => { if (c[i] || c[i + 1] || c[i + 2]) (m03[p] ||= []).push([txt(c[0]), ...[0, 1, 2].map(k => Number(c[i + k]?.v) || 0)]); }); });
  const dues = (await tab(DUES, txt(reg[1]), 2)).rows.map(r => r.c || []).filter(c => /^\d+$/.test(txt(c[0]).replace(/\.0$/, '')) && txt(c[1])).map(c => [txt(c[1]), ...[2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(i => num(c[i]))]).filter(r => r[1] > 0);   // dòng không có đảng viên: báo cáo cũng bỏ
  for (const [p] of COL) if (new Set((m03[p] || []).map(r => r[0])).size !== UNITS) throw new Error(`${key} ${p}: ${(m03[p] || []).length} đơn vị, cần ${UNITS}`);
  if (new Set(dues.map(r => r[0])).size !== UNITS || dues.length !== UNITS) throw new Error(`${key} đảng phí: ${dues.length} đơn vị, cần ${UNITS}`);
  if (!dues.some(r => r[11] > 0)) throw new Error(key + ': chưa có tiền đảng phí');
  return { month: key, at: new Date().toISOString(), cotDangPhi: ['ten', 't', 'ct', 'tt', 'chuyen', 'mien', 'cd', 'dcn', 'dn', 'chua', 'kb', 'nop'], m03, dues };
}
let fail = 0;
for (const k of months.length ? months : [prev]) {
  const f = `chot/${k}.json`;
  try {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) throw new Error('Tháng không hợp lệ: ' + k);
    if (k >= cur) throw new Error(k + ' chưa kết thúc, chưa chốt được');
    if (fs.existsSync(f) && !force) { console.log(k + ': đã chốt, giữ nguyên'); continue; }
    const o = await build(k); fs.mkdirSync('chot', { recursive: true });
    fs.writeFileSync(f, JSON.stringify(o).replace(/\],\[/g, '],\n[') + '\n');
    console.log(k + ': đã chốt', Object.fromEntries(Object.entries(o.m03).map(([p, r]) => [p, r.reduce((a, x) => a + x[1] + x[2] + x[3], 0)])), 'tiền đã nộp', o.dues.reduce((a, r) => a + r[11], 0));
  } catch (e) { fail = 1; console.error('LỖI ' + e.message); }
}
const idx = {}; for (const f of fs.existsSync('chot') ? fs.readdirSync('chot').sort() : []) { const q = /^(\d{4}-\d\d)\.json$/.exec(f); if (q) idx[q[1]] = JSON.parse(fs.readFileSync('chot/' + f, 'utf8')).at; }
fs.mkdirSync('chot', { recursive: true }); fs.writeFileSync('chot/index.json', JSON.stringify({ months: idx }) + '\n');
process.exitCode = fail;
