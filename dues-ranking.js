/*
 * DuesRanking – "Bảng xếp hạng thu đảng phí trong kỳ": popup 103 đơn vị (nút dưới thẻ Top 03 đơn vị hoàn thành thu đảng phí).
 *
 * Kỳ = tháng đang chọn ở bộ chọn tháng đảng phí (DuesMonth); kỳ trước = tháng liền trước.
 * Tỷ lệ nộp = (8) ÷ ((2)+(3)−(4)−(5)), cùng công thức thẻ Top 03; "So với kỳ trước" = chênh lệch điểm %.
 * Hạng liên tục 1, 2, 3…: xếp theo tỷ lệ, cùng tỷ lệ thì số đảng viên đã nộp nhiều hơn (đơn vị lớn thu vất vả hơn), rồi số tiền đã nộp nhiều hơn; tìm kiếm theo tên đơn vị (không dấu) và lọc theo nhóm tỷ lệ.
 */
(function (root) {
  'use strict';
  const card = document.getElementById('top3Dues');
  if (!card || document.getElementById('duesRankOpen')) return;

  const SHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const TITLE = 'Bảng xếp hạng thu đảng phí trong kỳ';
  const GROUPS = [
    { id: 'all', label: 'Tất cả', test: () => true },
    { id: 'h', label: '100%', cls: 'gh', x: 1, test: r => r >= 100 - 1e-9 },
    { id: 'a', label: 'Từ 95%', cls: 'ga', test: r => r >= 95 },
    { id: 'b', label: '80 – dưới 95%', cls: 'gb', test: r => r >= 80 && r < 95 },
    { id: 'c', label: '50 – dưới 80%', cls: 'gc', test: r => r >= 50 && r < 80 },
    { id: 'd', label: '20 – dưới 50%', cls: 'gd', test: r => r >= 20 && r < 50 },
    { id: 'e', label: 'Dưới 20%', cls: 'ge', test: r => r > 0 && r < 20 },
    { id: 'z', label: 'Chưa nộp', cls: 'gz', test: r => r <= 0 }
  ];
  /* Nhóm đơn vị theo tên: xã, phường, còn lại là đảng bộ cơ quan cấp tỉnh. Chọn nhóm thì hạng tính riêng trong nhóm */
  const TYPES = [
    { id: 'all', label: 'Tất cả', name: 'Tất cả đơn vị' },
    { id: 'xa', label: 'Xã', name: 'Nhóm xã' },
    { id: 'phuong', label: 'Phường', name: 'Nhóm phường' },
    { id: 'tinh', label: 'Cơ quan tỉnh', name: 'Nhóm cơ quan tỉnh' }
  ];
  const typeOf = key => /^dang bo xa /.test(key) ? 'xa' : /^dang bo phuong /.test(key) ? 'phuong' : 'tinh';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const num2 = n => { const r = Math.round(n * 100) / 100; return r.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  // Làm tròn 2 số, chưa đủ 100% thì không hiện 100,00%; khớp thẻ Top 03 ở trang chính (pctF)
  const pct = n => { n = Number(n) || 0; const t = n >= 100 - 1e-9 ? 100 : Math.min(9999, Math.round(n * 100 + 1e-7)) / 100; return t.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; };
  const groupOf = r => GROUPS.slice(1).find(g => !g.x && g.test(r));
  const cellText = c => String(c ? (c.v != null ? c.v : (c.f != null ? c.f : '')) : '').trim();
  const cellNum = c => { if (!c) return 0; if (typeof c.v === 'number') return c.v; const s = String(c.f != null ? c.f : (c.v != null ? c.v : '')).replace(/[^\d-]/g, ''); return s ? parseInt(s, 10) : 0; };

  /* ---------- Dữ liệu ---------- */
  const keyOf = (y, m) => y + '-' + String(m).padStart(2, '0');
  const prevKey = k => { const y = +k.slice(0, 4), m = +k.slice(5); return m === 1 ? keyOf(y - 1, 12) : keyOf(y, m - 1); };
  const monthLabel = k => 'tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4);
  function tabFor(k) {
    const dm = root.DuesMonth, y = +k.slice(0, 4), m = +k.slice(5);
    try { const t = dm && dm.sourceFor(k).spec.tab; if (t) return t; } catch (e) { /* dùng tên tab mặc định */ }
    return 'Thang' + m + (y === 2026 ? '' : '_' + y);
  }
  function fetchTab(tab) {
    return new Promise(resolve => {
      const cb = '__duesRank_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = v => { if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove(); resolve(v); };
      const timer = setTimeout(() => finish(null), 20000);
      root[cb] = p => finish(p && p.table ? p : null);
      sc.onerror = () => finish(null);
      sc.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=2&_=' + Date.now();
      sc.async = true; document.head.appendChild(sc);
    });
  }
/* người đã chuyển SH tạm thời: chỉ trừ khi họ còn nằm trong (2)+(3). Nếu (1) ≥ (2)+(3)+(4) thì đã tách riêng, trừ nữa là trừ hai lần */
const chtOf = d => (d.chuyen > 0 && d.t >= d.ct + d.tt + d.chuyen ? 0 : d.chuyen);
const xqAdj = d => { /* Xuân Quang: không tính Chi bộ thôn Cóc Mằn (1 đảng viên) vào thu trong kỳ */ if (/^dang bo xa xuan quang$/.test(String(d.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()) && d.ct > 0 && d.t > 0 && d.ct + d.tt - d.chuyen - d.mien > d.dn) { d.t -= 1; d.ct -= 1; } return d; };
  function parse(p) {
    const rows = ((p && p.table && p.table.rows) || []).map(r => r.c || [])
      .filter(c => /^\d+$/.test(cellText(c[0]).replace(/\.0$/, '')) && cellText(c[1]))
      .map(c => {
        const d = { name: cellText(c[1]), t: cellNum(c[2]), ct: cellNum(c[3]), tt: cellNum(c[4]), chuyen: cellNum(c[5]), mien: cellNum(c[6]), cd: cellNum(c[7]), dcn: cellNum(c[8]), dn: cellNum(c[9]), kb: cellNum(c[11]), nop: cellNum(c[12]) };
        return calc(d);
      }).filter(d => d.t > 0);
    return rows.length ? rows : null;
  }
  function calc(d) { xqAdj(d); d.need = Math.max(0, d.ct + d.tt - chtOf(d) - d.mien); d.rate = d.need > 0 ? Math.min(100, d.dn / d.need * 100) : 0; return d; }
  /* Số của một tháng. Tháng đã qua và đã chốt: lấy bản chốt (chot/yyyy-mm.json) như báo cáo và bảng cả năm, để đồng bộ lại tháng cũ (nút "Đồng bộ nợ" trong app) không làm đổi xếp hạng.
     live: lấy thẳng số mới nhất trên Google Sheets (mục Đơn vị còn nợ tiền). */
  async function rowsOf(k, live) {
    const z = !live && root.ReportPeriod && root.ReportPeriod.frozen ? await root.ReportPeriod.frozen(+k.slice(0, 4), +k.slice(5)).catch(() => null) : null;
    if (z && z.cotDangPhi) { const F = z.cotDangPhi, L = z.dues.map(a => { const o = {}; F.forEach((f, i) => { o[f] = a[i]; }); return calc({ name: o.ten, t: o.t, ct: o.ct, tt: o.tt, chuyen: o.chuyen, mien: o.mien, cd: o.cd, dcn: o.dcn, dn: o.dn, kb: o.kb, nop: o.nop }); }).filter(d => d.t > 0); if (L.length) return L; }
    const dm = root.DuesMonth; if (dm && dm.ready) { await dm.ready; if (dm.sourceFor(k).spec.zero) return parse(await dm.fetchMonth(k).catch(() => null)); }   // tháng chưa đồng bộ: số thu để 0
    return parse(await fetchTab(tabFor(k)));
  }
  /* Giờ đạt 100% đảng phí của từng đơn vị (sheet HT 100 THEO DON VI, do Apps Script ghi). Map: tên chuẩn hóa → mốc ms (0 = đã đạt nhưng chưa rõ giờ) */
  const doneCache = new Map();
  const parseWhen = x => { const m = String(x || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?/); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime() : 0; };
  const fmtWhen = t => { const d = new Date(t), z = n => String(n).padStart(2, '0'); return z(d.getHours()) + ':' + z(d.getMinutes()) + ' ngày ' + z(d.getDate()) + '/' + z(d.getMonth() + 1); };
  async function doneTimes(k) {
    const c = doneCache.get(k); if (c && Date.now() - c.at < 60000) return c.map;
    const p = await fetchSheet('HT 100 THEO DON VI', 1), map = new Map();
    ((p && p.table && p.table.rows) || []).forEach(r => {
      const c2 = r.c || []; if (cellText(c2[0]) !== k) return;
      const n = norm(cellText(c2[1])); if (!n) return;
      const w = c2[2] ? (c2[2].f != null ? c2[2].f : c2[2].v) : '', dm = String(w).match(/^Date\((\d+),(\d+),(\d+),(\d+),(\d+),(\d+)\)/), t = dm ? new Date(+dm[1], +dm[2], +dm[3], +dm[4], +dm[5], +dm[6]).getTime() : parseWhen(w), cur = map.get(n);
      if (cur == null || (t && (!cur || t < cur))) map.set(n, t);
    });
    if (p) doneCache.set(k, { at: Date.now(), map });
    return map;
  }
  const tOf = t => (t > 0 ? t : Infinity);
  const tCmp = (a, b) => { const x = tOf(a), y = tOf(b); return x === y ? 0 : x < y ? -1 : 1; };
  async function load(k, live) {
    const pk = prevKey(k);
    const [cur, prev, done] = await Promise.all([rowsOf(k, live), rowsOf(pk, live), doneTimes(k).catch(() => new Map())]);
    if (!cur) throw new Error('Chưa đọc được số liệu đảng phí ' + monthLabel(k) + '.');
    const before = new Map((prev || []).map(d => [norm(d.name), d]));
    const rows = cur.map(d => { const b = before.get(norm(d.name)); return Object.assign({}, d, { prev: b ? b.rate : null, diff: b ? d.rate - b.rate : null, t100: done.get(norm(d.name)) }); })
              .sort((a, b) => Math.round(b.rate * 100) - Math.round(a.rate * 100) || tCmp(a.t100, b.t100) || b.dn - a.dn || b.nop - a.nop || a.name.localeCompare(b.name, 'vi'));
    rows.forEach((r, i) => { r.rank = i + 1; r.key = norm(r.name); r.type = typeOf(r.key); r.grank = rows.slice(0, i).filter(x => x.type === r.type).length + 1; });   // hạng liên tục: cùng tỷ lệ thì đơn vị đạt 100% sớm hơn, rồi nhiều đảng viên đã nộp hơn, rồi nhiều tiền hơn
    return { k, pk, rows, hasPrev: !!prev };
  }

  /* ---------- Giao diện ---------- */
  const css = document.createElement('style');
  css.id = 'dues-ranking-css';
  css.textContent = [
    '.dr-open{flex:none;display:flex;width:100%;justify-content:center;align-items:center;gap:6px;margin-top:6px;border:1px solid #efc98a;background:linear-gradient(135deg,#fff7e6,#ffe9c2);color:#b4400e;font-family:inherit;font-weight:700;font-size:10.5px;line-height:1.2;padding:5px 10px;border-radius:999px;cursor:pointer;white-space:nowrap;transition:transform .15s,box-shadow .15s}',
    '.dr-open:hover{transform:translateY(-1px);box-shadow:0 4px 12px rgba(214,120,20,.25);border-color:#e3a84a}.dr-open:focus-visible{outline:2px solid #e3a84a;outline-offset:2px}',
    '.dr-ov{position:fixed;inset:0;height:100vh;height:100dvh;box-sizing:border-box;z-index:10060;display:none;place-items:center;padding:16px;background:rgba(10,24,46,.62);backdrop-filter:blur(3px)}.dr-ov.open{display:grid}',
    '.dr-panel{width:min(1060px,100%);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);display:flex;flex-direction:column;background:#fff;border-radius:16px;box-shadow:0 24px 70px rgba(10,24,46,.45);overflow:hidden;font-family:inherit;color:#1f2f45}',
    '.dr-head{display:flex;align-items:flex-start;gap:12px;padding:16px 18px 12px;background:linear-gradient(110deg,#8f0b12,#c51620 60%,#e15a36);color:#fff}',
    '.dr-head h2{margin:0;font-size:17px;line-height:1.3}.dr-head .dr-sub{margin-top:3px;font-size:11.5px;opacity:.9}.dr-head .sp{flex:1}',
    '.dr-x{flex:none;width:32px;height:32px;border:0;border-radius:9px;background:rgba(255,255,255,.18);color:#fff;font-size:18px;cursor:pointer}.dr-x:hover{background:rgba(255,255,255,.3)}',
    '.dr-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:12px 18px;border-bottom:1px solid #eef0f4;background:#fbfbfd}',
    '.dr-search{flex:1 1 220px;min-width:0;height:34px;border:1px solid #dfe4eb;border-radius:9px;padding:0 12px;font-family:inherit;font-size:13px;outline:0}.dr-search:focus{border-color:#c51620;box-shadow:0 0 0 3px rgba(197,22,32,.12)}',
    '.dr-types{display:inline-flex;flex:none;border:1px solid #d9a7a4;border-radius:9px;overflow:hidden;background:#fff}.dr-types button{height:32px;padding:0 12px;border:0;border-left:1px solid #eed3d1;background:none;color:#45566d;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap}.dr-types button:first-child{border-left:0}.dr-types button:hover{background:#fff1f1}.dr-types button.on{background:#c51620;color:#fff}.dr-types b{font-weight:800;opacity:.85;margin-left:2px}.dr-pr{display:block;margin-top:1px;font-size:11px;color:#728198}@media(max-width:760px){.dr-types{display:flex;flex:1 0 100%}.dr-types button{flex:1 1 auto;padding:0 5px;font-size:11.5px}}',
    '.dr-warn{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:9px 18px;border-bottom:1px solid #f1c9b4;background:#fff3ec;font-size:12.5px;line-height:1.4}.dr-warn[hidden]{display:none}.dr-warn p{flex:1 1 380px;margin:0;color:#5a4336}.dr-warn p b{color:#b3131c;font-weight:800;font-size:13.5px}.dr-warn p b.ok{color:#0a7a3d}.dr-warn p span{display:block}.dr-warn div{display:flex;flex-wrap:wrap;gap:6px}.dr-warn button{height:32px;padding:0 12px;border:1px solid #e3b9a4;border-radius:9px;background:#fff;color:#7a2a10;font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer}.dr-warn button[data-r=late]{border-color:#c51620;color:#b3131c}.dr-warn button[aria-pressed=true]{background:#c51620;border-color:#c51620;color:#fff}.dr-risk{display:block;margin-top:3px;font-size:11.5px;line-height:1.4;color:#5b6b80;white-space:normal}.dr-risk b{color:#8a5a00}.dr-risk.l b{color:#c1121f}',
    '.dr-nm{display:block;font-size:15px;font-weight:700;line-height:1.3;color:#0f2342}@media(max-width:760px){.dr-nm{font-size:13.5px}}',
    '.dr-how summary{cursor:pointer;font-weight:700;color:#3d4c63}@media(max-width:700px){.dr-warn{padding:8px 12px;gap:6px}.dr-warn p{flex-basis:100%}.dr-warn p span{display:none}.dr-warn button{padding:0 10px}}',
    '.dr-chips{display:flex;flex-wrap:wrap;gap:6px}',
    '.dr-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;flex:1 0 100%;min-width:0}',
    '@media(min-width:1172px){.dr-panel{width:min(1140px,100%)}.dr-row{flex-wrap:nowrap;gap:5px;overflow-x:auto}.dr-row .dr-chips{flex-wrap:nowrap;gap:5px}.dr-row .dr-chip{flex:0 0 auto;white-space:nowrap;padding:0 8px;gap:5px;font-size:11.5px}.dr-row .dr-chip b{padding:1px 5px}}',
    '.dr-chip{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 11px;border:1px solid #e1e5ec;border-radius:999px;background:#fff;color:#45566d;font-family:inherit;font-weight:600;font-size:12px;cursor:pointer}',
    '.dr-chip b{min-width:18px;padding:1px 6px;border-radius:999px;background:#eef1f6;font-size:11px;text-align:center}.dr-chip i{width:9px;height:9px;border-radius:50%}',
    '.dr-chip.on{border-color:#c51620;background:#fff1f1;color:#a90e17}.dr-chip.on b{background:#c51620;color:#fff}',
    '.dr-chip.dr-img{border-color:#0d8a62;background:#0d8a62;color:#fff;font-weight:700}',
    '.dr-body{overflow:auto;flex:1;min-height:0}',
    '.dr-sm-only{display:none}',
    '.dr-tb{width:100%;border-collapse:collapse;font-size:13px}',
    '.dr-tb th{position:sticky;top:0;z-index:1;background:#f4f6fa;color:#5d6d83;font-size:11.5px;font-weight:700;text-align:left;padding:9px 10px;border-bottom:1px solid #e6e9ef;white-space:nowrap}',
    '.dr-panel .dr-tb td{padding:8px 10px;border-bottom:1px solid #f0f2f6;vertical-align:middle;font-size:13px;line-height:1.35;color:#1f2f45}.dr-tb tr:hover td{background:#fffaf3}',
    '.dr-tb .c{text-align:center}.dr-tb .r{text-align:right;white-space:nowrap}',
    '.dr-rk{display:inline-grid;place-items:center;min-width:28px;height:28px;padding:0 6px;border-radius:999px;background:#eef1f6;color:#45566d;font-weight:800;font-size:12px}',
    '.dr-rk.g1{background:linear-gradient(135deg,#ffe07a,#f2b51e);color:#6b4a00}.dr-rk.g2{background:linear-gradient(135deg,#eef2f7,#c4ccd8);color:#3c4a5c}.dr-rk.g3{background:linear-gradient(135deg,#f6c9a4,#d98c55);color:#5a2c08}',
    '.dr-t100{margin-top:3px;font-size:11px;font-weight:600;color:#8a5a00}.dr-t100.none{color:#8a96a8;font-weight:500}.dr-sortable{cursor:pointer;user-select:none}.dr-sortable i{font-style:normal;color:#9aa7b8;margin-left:2px}.dr-sortable:hover,.dr-sortable.on{color:#a90e17}.dr-sortable.on i{color:#c51620}.dr-t100c{white-space:nowrap;font-variant-numeric:tabular-nums}.dr-t100c b{display:block;font-weight:800;color:#0b7a63}.dr-t100c b.nt{font-weight:600;font-size:12px;color:#5b9c88}.dr-t100c .ck{display:inline-grid;place-items:center;width:15px;height:15px;margin-right:3px;border-radius:50%;background:#0d8a62;color:#fff;font-size:10px;line-height:1;vertical-align:1px}.dr-t100c small{display:block;font-size:11px;color:#4f8f7a}.dr-t100c .none{color:#c9d0db;font-weight:500;font-size:13px}.dr-panel .dr-tb tr.dr-done td{background:#f1faf5}.dr-panel .dr-tb tr.dr-done:hover td{background:#e6f6ed}.dr-panel .dr-tb tr.dr-done td:first-child{box-shadow:inset 3px 0 0 #0d8a62}' +
    '.dr-rate{display:flex;align-items:center;gap:8px;min-width:150px}.dr-rate b{min-width:58px;text-align:right;font-variant-numeric:tabular-nums}',
    '.dr-bar{flex:1;height:7px;border-radius:99px;background:#eef1f6;overflow:hidden}.dr-bar i{display:block;height:100%;border-radius:99px}',
    '.dr-d{font-weight:700;font-variant-numeric:tabular-nums}.dr-d.up{color:#0d8a62}.dr-d.dn{color:#c5302a}.dr-d.eq{color:#8290a2}.dr-d small{display:block;font-weight:400;color:#8290a2;font-size:11px}',
    '.dr-panel .gh{--gc:#0a7a3d}.dr-panel .ga{--gc:#0d8a62}.dr-panel .gb{--gc:#2f6df0}.dr-panel .gc{--gc:#d99412}.dr-panel .gd{--gc:#e07b2f}.dr-panel .ge{--gc:#e0623f}.dr-panel .gz{--gc:#9aa7b8}',
    '.dr-bar i,.dr-chip i{background:var(--gc)}',
    '.dr-empty{padding:28px;text-align:center;color:#8290a2}',
    '.dr-foot{padding:9px 18px;border-top:1px solid #eef0f4;font-size:11px;color:#728198;background:#fbfbfd}',
    '@media(max-width:760px){.dr-panel{max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px)}.dr-ov{padding:8px}.dr-head{padding:12px 12px 10px}.dr-tools{padding:10px 12px;gap:6px}.dr-chips{gap:5px}.dr-chip{height:27px;padding:0 8px;font-size:11px;gap:4px}.dr-chip b{min-width:0;padding:1px 5px;font-size:10px}',
    /* Điện thoại: giữ đủ 6 cột, vuốt ngang để xem; cột Hạng và Đơn vị đứng yên */
    '.dr-body{-webkit-overflow-scrolling:touch;overscroll-behavior:contain}.dr-panel .dr-tb{width:max-content;min-width:100%;border-collapse:separate;border-spacing:0}.dr-panel .dr-tb th,.dr-panel .dr-tb td{padding:7px 8px;font-size:12px;white-space:nowrap}.dr-tb th{font-size:10.5px}',
    /* 5 cột đầu rộng đúng bằng khung (36 + tên + 60 + 62 + 62 = 100vw − 16px); cột "So với" vuốt sang */
    '.dr-panel .dr-tb th:nth-child(-n+5),.dr-panel .dr-tb td:nth-child(-n+5){box-sizing:border-box;padding-left:3px;padding-right:3px}',
    '.dr-panel .dr-tb th:nth-child(1),.dr-panel .dr-tb td:nth-child(1){position:sticky;left:0;z-index:2;width:36px;min-width:36px;max-width:36px}',
    '.dr-panel .dr-tb th:nth-child(2),.dr-panel .dr-tb td:nth-child(2){position:sticky;left:36px;z-index:2;width:calc(100vw - 236px);min-width:calc(100vw - 236px);max-width:calc(100vw - 236px);padding-left:6px;white-space:normal;box-shadow:2px 0 5px -2px rgba(10,24,46,.22)}',
    '.dr-panel .dr-tb th:nth-child(3),.dr-panel .dr-tb td:nth-child(3){width:60px;min-width:60px;max-width:60px}.dr-panel .dr-tb th:nth-child(4),.dr-panel .dr-tb td:nth-child(4),.dr-panel .dr-tb th:nth-child(5),.dr-panel .dr-tb td:nth-child(5){width:62px;min-width:62px;max-width:62px}',
    '.dr-panel .dr-tb th:nth-child(3),.dr-panel .dr-tb th:nth-child(4),.dr-panel .dr-tb th:nth-child(5){white-space:normal;line-height:1.25;text-align:center}.dr-nd span{display:block}.dr-t100c .ck{width:12px;height:12px;font-size:8px;margin-right:2px}.dr-t100c b.nt{white-space:normal;font-size:10.5px}',
    '.dr-panel .dr-tb thead th:nth-child(-n+2){z-index:3}.dr-panel .dr-tb tbody td{background:#fff}.dr-panel .dr-tb tbody tr.dr-done td{background:#f1faf5}.dr-panel .dr-tb td.dr-empty{position:static;max-width:none;width:auto;box-shadow:none}',
    '.dr-rate{min-width:0;justify-content:flex-end}.dr-rate b{min-width:0}.dr-bar{display:none}.dr-rk{min-width:26px;height:26px}.dr-d small{font-size:10px}.dr-head h2{font-size:15px}.dr-foot{padding:8px 12px;font-size:10.5px;line-height:1.4}.dr-search{flex-basis:100%}#drMonth{width:100%!important}}'
  ].join('\n');
  document.head.appendChild(css);

  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'dr-open'; btn.id = 'duesRankOpen'; btn.setAttribute('aria-haspopup', 'dialog');
  btn.innerHTML = '📊 ' + TITLE + ' <span aria-hidden="true">›</span>';
  const status = document.getElementById('top3DuesStatus');
  if (status) status.before(btn); else card.appendChild(btn);   // dòng "Tự động đồng bộ…" nằm dưới nút

  const ov = document.createElement('div');
  ov.className = 'dr-ov'; ov.id = 'duesRankOverlay'; ov.setAttribute('aria-hidden', 'true');
  ov.innerHTML = '<section class="dr-panel" role="dialog" aria-modal="true" aria-labelledby="drTitle">' +
    '<header class="dr-head"><div><h2 id="drTitle">🏆 ' + TITLE + ' <span id="drPeriod"></span></h2><div class="dr-sub" id="drSub">Đang tải dữ liệu…</div></div><span class="sp"></span><button type="button" class="dr-x" id="drClose" aria-label="Đóng">✕</button></header>' +
    '<div class="dr-tools"><select class="dr-search" id="drMonth" aria-label="Chọn tháng" style="flex:0 0 auto;width:auto;min-width:130px"></select><input class="dr-search" id="drSearch" type="search" placeholder="Tìm đơn vị…" aria-label="Tìm đơn vị"><div class="dr-types" id="drTypes" role="group" aria-label="Chọn nhóm xã, phường"></div><div class="dr-row"><div class="dr-chips" id="drChips" role="group" aria-label="Lọc theo nhóm tỷ lệ nộp"></div><button type="button" class="dr-chip dr-img" id="drImg" title="Xuất ảnh danh sách nhóm đang chọn">🖼️ Xuất ảnh</button><button type="button" class="dr-chip dr-img" id="drXlsx" title="Tải file Excel danh sách nhóm đang chọn">⬇ Excel</button></div></div>' +
    '<div class="dr-warn" id="drWarn" role="status" hidden></div><div class="dr-body"><table class="dr-tb"><thead><tr><th class="c">Hạng</th><th>Đơn vị</th><th class="r dr-hide-sm">ĐV đã nộp / phải nộp</th><th>Tỷ lệ nộp</th><th class="c dr-hide-sm dr-sortable" id="drTimeHead" role="button" tabindex="0" aria-sort="none" title="Bấm để xếp theo thời gian đạt 100% (sớm nhất lên đầu)">Thời gian đạt 100% <i>⇅</i></th><th class="r" id="drPrevHead">So với kỳ trước</th></tr></thead><tbody id="drRows"><tr><td colspan="6" class="dr-empty">Đang tải…</td></tr></tbody></table></div>' +
    '<footer class="dr-foot"><details class="dr-how"><summary>Cách tính</summary>Tỷ lệ nộp = số đảng viên đã duyệt, đã nộp (8) ÷ số đảng viên phải nộp ((2)+(3)−(4)−(5); không trừ (4) khi (1) ≥ (2)+(3)+(4)). "So với kỳ trước" là chênh lệch điểm % so với tháng liền trước; đơn vị bằng tỷ lệ được xếp theo thời gian đạt 100% (sớm hơn đứng trước), rồi số đảng viên đã nộp, rồi số tiền đã nộp. "Nguy cơ không kịp" (từ ngày 10 hằng tháng): lấy tỷ lệ hiện nay cộng mức tăng bình quân mỗi ngày của 7 ngày gần nhất nhân số ngày còn lại, nếu vẫn dưới 100% thì cảnh báo; đây là ước tính.</details><div id="drSyncs" style="margin-top:6px;font-weight:600;color:#3d4c63"></div></footer></section>';
  document.body.appendChild(ov);

  const $ = id => document.getElementById(id);
  const ui = { data: null, risk: '', type: 'all', group: 'all', q: '', seq: 0, month: null, sortT: false };

  /* ---------- Cảnh báo nguy cơ không thu đủ 100% trước hết tháng ----------
     Tốc độ = mức tăng tỷ lệ 7 ngày gần nhất (ảnh chụp số liệu 23h30 hằng ngày, tab LICH SU TIEN DO); dự kiến cuối tháng = tỷ lệ hiện nay + tốc độ × số ngày còn lại.
     Thử lại bằng số tháng 11/2026 (dự báo từ ngày 27): báo không kịp đúng 36/39 đơn vị, báo kịp chỉ đúng 6/26 nên nhóm sau chỉ ghi "có thể kịp". */
  const DAY = 864e5, RISK_FROM = 10;
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  function history(from, to) {
    return new Promise(resolve => {
      let url = ''; try { url = GS_ENDPOINT_URL; } catch (_) { /* chưa cấu hình */ } if (!url) return resolve(null);
      const cb = '__duesHis_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script'); let ended = false;
      const finish = v => { if (ended) return; ended = true; clearTimeout(timer); root[cb] = () => {}; sc.remove(); resolve(v); };
      const timer = setTimeout(() => finish(null), 30000); root[cb] = v => finish(v && v.ok ? v : null); sc.onerror = () => finish(null);
      sc.src = url + '?action=history&from=' + from + '&to=' + to + '&callback=' + cb; sc.async = true; document.head.appendChild(sc);
    });
  }
  let hisC = null;
  async function addRisk(data) {
    const now = new Date(), k = data.k; if (k !== keyOf(now.getFullYear(), now.getMonth() + 1) || now.getDate() < RISK_FROM) return false;
    const from = iso(new Date(now.getTime() - 6 * DAY)), to = iso(now);
    if (!hisC || hisC.from !== from) { const h = await history(from, to); if (!h || !h.base || h.base.date.slice(0, 7) !== k || !(h.base.fee || []).length) return false; hisC = { from, h }; }
    const b = hisC.h.base, old = new Map(b.fee.map(x => [norm(x.unit), Number(x.collected) * 100])), gone = (now - new Date(b.date + 'T23:30:00')) / DAY; if (!(gone >= 3)) return false;
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1), left = (end - now) / DAY, days = Math.max(1, Math.ceil(left));
    data.rows.forEach(r => {
      if (r.rate >= 100 - 1e-9 || !old.has(r.key)) return;
      const speed = Math.max(0, (r.rate - old.get(r.key)) / gone), fc = r.rate + speed * left, con = Math.max(1, r.need - r.dn);
      r.risk = { fc: Math.min(100, fc), late: fc < 100 - 1e-9, con, day: Math.ceil(con / days), pace: speed / 100 * r.need };
    });
    data.risk = { days, last: new Date(end - 1).getDate() + '/' + (now.getMonth() + 1), since: b.date.slice(8) + '/' + b.date.slice(5, 7) }; return true;
  }
  const dvn = n => Math.round(n).toLocaleString('vi-VN'), paceTxt = p => p < .05 ? 'chưa tăng' : p < 1 ? 'chưa đến 1 người/ngày' : 'khoảng ' + dvn(p) + ' người/ngày';
  function renderWarn() {
    const w = $('drWarn'), d = ui.data; if (!w) return; if (!d || !d.risk) { w.hidden = true; if (ui.risk) ui.risk = ''; return; }
    const L = d.rows.filter(r => inType(r) && r.risk), a = L.filter(r => r.risk.late).length, b = L.length - a; if (!L.length) { w.hidden = true; ui.risk = ''; return; }
    w.hidden = false;
    w.innerHTML = '<p>' + (a ? '<b>⚠ ' + a + ' đơn vị có nguy cơ không thu đủ 100% trước hết ngày ' + d.risk.last + '</b>' : '<b class="ok">Chưa thấy đơn vị nào có nguy cơ rõ rệt</b>') + ' <span>Còn ' + d.risk.days + ' ngày tính cả hôm nay.' + (b ? ' ' + b + ' đơn vị khác có thể kịp nếu giữ tốc độ 7 ngày qua, vẫn cần theo dõi.' : '') + '</span></p><div>' + (a ? '<button type="button" data-r="late" aria-pressed="' + (ui.risk === 'late') + '">Nguy cơ không kịp (' + a + ')</button>' : '') + (b ? '<button type="button" data-r="near" aria-pressed="' + (ui.risk === 'near') + '">Có thể kịp (' + b + ')</button>' : '') + (ui.risk ? '<button type="button" data-r="" class="x">Bỏ lọc</button>' : '') + '</div>';
  }
  const inType = r => ui.type === 'all' || r.type === ui.type;
  const rk = r => ui.type === 'all' ? r.rank : r.grank;
  function setSub() {
    const d = ui.data; if (!d || !d.k) return;
    const L = d.rows.filter(inType), avg = L.reduce((s, r) => s + r.dn, 0) / Math.max(1, L.reduce((s, r) => s + r.need, 0)) * 100;
    $('drSub').textContent = (ui.type === 'all' ? '' : TYPES.find(t => t.id === ui.type).name + ': ') + L.length + ' đơn vị · tỷ lệ chung ' + pct(avg) + ' · so với ' + monthLabel(d.pk) + (d.hasPrev ? '' : ' (chưa có số liệu kỳ trước)');
  }
  function renderChips() {
    const all = ui.data ? ui.data.rows : [], rows = all.filter(inType);
    $('drTypes').innerHTML = TYPES.map(t => '<button type="button" class="' + (ui.type === t.id ? 'on' : '') + '" data-t="' + t.id + '" aria-pressed="' + (ui.type === t.id) + '">' + t.label + ' <b>' + (t.id === 'all' ? all.length : all.filter(r => r.type === t.id).length) + '</b></button>').join('');
    $('drChips').innerHTML = GROUPS.map(g => '<button type="button" class="dr-chip ' + (g.cls || '') + (ui.group === g.id ? ' on' : '') + '" data-g="' + g.id + '" aria-pressed="' + (ui.group === g.id) + '">' + (g.cls ? '<i></i>' : '') + esc(g.label) + ' <b>' + rows.filter(r => g.test(r.rate)).length + '</b></button>').join('');
  }
  /* Danh sách đang hiển thị (nhóm + ô tìm + cách sắp xếp): bảng và ảnh xuất dùng chung */
  function view() {
    const g = GROUPS.find(x => x.id === ui.group) || GROUPS[0], q = norm(ui.q);
    let list = ui.data.rows.filter(r => inType(r) && g.test(r.rate) && (!q || r.key.includes(q)) && (!ui.risk || (r.risk && r.risk.late === (ui.risk === 'late'))));
    if (ui.risk) return { g, list: list.slice().sort((a, b) => a.risk.fc - b.risk.fc || b.risk.con - a.risk.con) };   // dự kiến thấp nhất lên đầu
    if (ui.sortT) list = list.slice().sort((a, b) => tCmp(a.t100, b.t100) || a.rank - b.rank);   // sớm nhất lên đầu; chưa có giờ giữ thứ tự hạng
    return { g, list };
  }
  const COLORS = { gh: '#0a7a3d', ga: '#0d8a62', gb: '#2f6df0', gc: '#d99412', gd: '#e07b2f', ge: '#e0623f', gz: '#9aa7b8' };
  /* Excel: đúng danh sách đang lọc trên bảng, kèm dòng tổng; tháng đang chạy có thêm cột cảnh báo không kịp */
  function exportXlsx() {
    if (!ui.data || !ui.data.rows.length) return;
    const { g, list } = view(); if (!list.length) { alert('Không có đơn vị nào để xuất Excel.'); return; }
    const H = v => ({ v, s: 3 }), T = v => ({ v, s: 4 }), N = v => ({ v, s: 5 }), P = v => ({ v: pctN(v) / 10000, s: 6 }), z2 = n => String(n).padStart(2, '0'), d = new Date(), risk = ui.data.risk, S = f => list.reduce((a, r) => a + f(r), 0), miss = r => Math.max(0, r.need - r.dn);
    const LB = { xa: 'Xã', phuong: 'Phường', tinh: 'Cơ quan tỉnh' }, prevL = monthLabel(ui.data.pk);
    const head = ['Hạng', 'Đơn vị', 'Nhóm', 'Đảng viên phải nộp', 'Đảng viên đã nộp', 'Còn thiếu', 'Tỷ lệ nộp', 'Tiền đã nộp (đồng)', 'Thời gian đạt 100%', 'Tỷ lệ ' + prevL, 'Tăng, giảm so với ' + prevL + ' (điểm %)'].concat(risk ? ['Cảnh báo cuối tháng', 'Cần thu mỗi ngày (người)', 'Dự kiến cuối tháng'] : []);
    const body = list.map(r => [N(rk(r)), { v: r.name, s: 7 }, T(LB[r.type] || ''), N(r.need), N(r.dn), N(miss(r)), { v: pctN(r.rate) / 10000, s: 9 }, N(r.nop), T(r.t100 > 0 ? fmtWhen(r.t100) : '–'), r.prev == null ? T('–') : P(r.prev), r.diff == null ? T('–') : { v: Math.round(r.diff * 100) / 10000, s: 6 }]
      .concat(risk ? (r.risk ? [T(r.risk.late ? 'Nguy cơ không kịp' : 'Có thể kịp'), N(r.risk.day), P(r.risk.fc)] : [T(r.rate >= 100 - 1e-9 ? 'Đã đạt 100%' : '–'), T(''), T('')]) : []));
    const need = S(r => r.need), dn = S(r => r.dn), B = v => ({ v, s: 7 });
    const total = [B(''), B('Tổng cộng ' + list.length + ' đơn vị'), B(''), N(need), N(dn), N(S(miss)), { v: need ? pctN(Math.min(100, dn / need * 100)) / 10000 : 0, s: 9 }, N(S(r => r.nop)), B(''), B(''), B('')].concat(risk ? [B(''), B(''), B('')] : []);
    const L = String.fromCharCode(64 + head.length), scope = TYPES.find(t => t.id === ui.type).name + (ui.risk ? (ui.risk === 'late' ? ' · Nguy cơ không thu đủ 100% trước hết ngày ' + risk.last : ' · Có thể kịp nếu giữ tốc độ hiện nay') : g.id === 'all' ? '' : ' · tỷ lệ nộp: ' + g.label) + (ui.q.trim() ? ' · tìm theo tên "' + ui.q.trim() + '"' : '') + ' · ' + list.length + ' đơn vị';
    const note = 'Tỷ lệ nộp = đảng viên đã nộp ÷ đảng viên phải nộp. Cùng tỷ lệ thì đơn vị đạt 100% sớm hơn đứng trước, rồi đến số đảng viên đã nộp, số tiền đã nộp. "Còn thiếu" cộng theo từng đơn vị.' + (risk ? ' Dự kiến cuối tháng tính theo tốc độ thu 7 ngày gần nhất, là số ước tính.' : '');
    const blob = root.rptXlsxBlob([{ name: 'Thu đảng phí ' + ui.data.k.slice(5) + '-' + ui.data.k.slice(0, 4), cols: [7, 46, 13, 12, 12, 10, 11, 17, 19, 12, 15].concat(risk ? [20, 14, 13] : []), freeze: 5, filter: 'A5:' + L + (5 + body.length), merges: ['A1:' + L + '1', 'A2:' + L + '2', 'A3:' + L + '3'], heights: { 0: 28, 2: 32, 4: 48 },
      rows: [[{ v: 'BẢNG XẾP HẠNG THU ĐẢNG PHÍ TRONG KỲ – ' + monthLabel(ui.data.k).toUpperCase(), s: 1 }], [{ v: scope + ' · Xuất lúc ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ' ' + z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear(), s: 2 }], [{ v: note, s: 8 }], [], head.map(H), ...body, total] }]);
    const slug = norm((ui.type === 'all' ? '' : TYPES.find(t => t.id === ui.type).label + ' ') + (ui.risk ? (ui.risk === 'late' ? 'nguy co khong kip' : 'co the kip') : g.id === 'all' ? 'tat ca' : g.label)).replace(/ /g, '-');
    root.rptDownload(blob, 'Thu-dang-phi-' + ui.data.k + '-' + slug + '.xlsx');
  }
  function exportImage() {
    if (!ui.data || !ui.data.rows.length) return;
    const { g, list } = view();
    if (!list.length) { alert('Không có đơn vị nào để xuất ảnh.'); return; }
    const W = 1100, HEAD = 132, TH = 40, RH = 42, FOOT = 46, H = HEAD + TH + RH * list.length + FOOT;
    const scale = Math.min(2, Math.sqrt(16000000 / (W * H)));   // giới hạn điểm ảnh để điện thoại vẫn tạo được
    const cv = document.createElement('canvas'); cv.width = Math.round(W * scale); cv.height = Math.round(H * scale);
    const c = cv.getContext('2d'); c.scale(scale, scale);
    const F = (size, weight) => { c.font = (weight || 400) + ' ' + size + 'px "Segoe UI",Roboto,Arial,sans-serif'; };
    const text = (t, x, y, color, align) => { c.fillStyle = color; c.textAlign = align || 'left'; c.fillText(t, x, y); };
    const box = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    c.textBaseline = 'middle';
    box(0, 0, W, H, '#ffffff');
    const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#8f0b12'); gr.addColorStop(.6, '#c51620'); gr.addColorStop(1, '#e15a36');
    box(0, 0, W, HEAD, gr);
    F(26, 800); text('BẢNG XẾP HẠNG THU ĐẢNG PHÍ TRONG KỲ – ' + monthLabel(ui.data.k).toUpperCase(), W / 2, 36, '#ffffff', 'center');
    F(20, 700); text(TYPES.find(t => t.id === ui.type).name + (ui.risk ? (ui.risk === 'late' ? ' · Nguy cơ không thu đủ 100% trước hết ngày ' + ui.data.risk.last : ' · Có thể kịp nếu giữ tốc độ hiện nay') : g.id === 'all' ? '' : ' · tỷ lệ nộp: ' + g.label) + ' · ' + list.length + ' đơn vị' + (ui.q.trim() ? ' (đang lọc theo tên)' : ''), W / 2, 74, '#ffe9a8', 'center');
    F(15); text($('drSub').textContent, W / 2, 106, '#ffffff', 'center');
    box(0, HEAD, W, TH, '#f4f6fa');
    F(14, 700);
    const y0 = HEAD + TH / 2;
    text('Hạng', 42, y0, '#5d6d83', 'center'); text('Đơn vị', 84, y0, '#5d6d83'); text('Đã nộp / phải nộp', 566, y0, '#5d6d83', 'right');
    text('Tỷ lệ nộp', 682, y0, '#5d6d83', 'right'); text(ui.risk ? 'Dự kiến cuối tháng' : 'Thời gian đạt 100%', 835, y0, '#5d6d83', 'center'); text(ui.risk ? 'Còn thiếu · cần mỗi ngày' : 'So với ' + monthLabel(ui.data.pk), W - 18, y0, '#5d6d83', 'right');
    list.forEach((r, i) => {
      const top = HEAD + TH + i * RH, y = top + RH / 2, color = COLORS[groupOf(r.rate).cls], d = r.diff;
      if (i % 2) box(0, top, W, RH, '#fafbfd');
      box(0, top + RH - 1, W, 1, '#eceff4'); box(0, top, 5, RH - 1, color);
      F(15, 800); text(String(rk(r)), 42, y, '#45566d', 'center');
      F(16, 600);
      F(16, 700); let name = r.name; while (c.measureText(name).width > 340 && name.length > 4) name = name.slice(0, -2) + '…';
      text(name, 84, y, '#1f2f45');
      F(15); text(r.dn.toLocaleString('vi-VN') + ' / ' + r.need.toLocaleString('vi-VN'), 566, y, '#1f2f45', 'right');
      F(16, 800); text(pct(r.rate), 682, y, color, 'right');
      if (ui.risk) { F(16, 800); text(pct(r.risk.fc), 835, y, r.risk.late ? '#c1121f' : '#0b7a63', 'center'); F(15, 700); text(dvn(r.risk.con) + ' người · ' + dvn(r.risk.day) + '/ngày', W - 18, y, '#1f2f45', 'right'); return; }
      F(14); text(r.t100 > 0 ? fmtWhen(r.t100) : '–', 835, y, r.t100 > 0 ? '#0b7a63' : '#9aa7b8', 'center');
      F(15, 700); text(d == null ? '—' : (d > 0.005 ? '▲ +' : d < -0.005 ? '▼ ' : '') + num2(d) + ' điểm', W - 18, y, d > 0.005 ? '#0d8a62' : d < -0.005 ? '#c5302a' : '#8290a2', 'right');
    });
    F(13); text('Tỷ lệ nộp = số đảng viên đã nộp ÷ số đảng viên phải nộp · Cổng theo dõi TTHC trong Đảng tỉnh Lào Cai', W / 2, H - FOOT / 2, '#728198', 'center');
    const slug = norm((ui.type === 'all' ? '' : TYPES.find(t => t.id === ui.type).label + ' ') + (ui.risk ? (ui.risk === 'late' ? 'nguy co khong kip' : 'co the kip') : g.id === 'all' ? 'tat ca' : g.label)).replace(/ /g, '-');
    cv.toBlob(b => {
      if (!b) { alert('Trình duyệt không tạo được ảnh.'); return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'Thu-dang-phi-' + ui.data.k + '-' + slug + '.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    }, 'image/png');
  }
  function renderRows() {
    const tb = $('drRows');
    if (!ui.data) return;
    const { list } = view();
    const th = $('drTimeHead'); if (th) { th.classList.toggle('on', ui.sortT); th.setAttribute('aria-sort', ui.sortT ? 'ascending' : 'none'); th.querySelector('i').textContent = ui.sortT ? '▲' : '⇅'; }
    if (!list.length) { tb.innerHTML = '<tr><td colspan="6" class="dr-empty">Không có đơn vị phù hợp.</td></tr>'; return; }
    tb.innerHTML = list.map(r => {
      const gr = groupOf(r.rate), d = r.diff;
      const diff = d == null ? '<span class="dr-d eq">—<small>chưa có số liệu</small></span>'
        : '<span class="dr-d ' + (d > 0.005 ? 'up' : d < -0.005 ? 'dn' : 'eq') + '">' + (d > 0.005 ? '▲ +' : d < -0.005 ? '▼ ' : '') + num2(d) + ' điểm<small>kỳ trước ' + pct(r.prev) + '</small></span>';
      return '<tr' + (r.rate >= 100 - 1e-9 ? ' class="dr-done"' : '') + '><td class="c"><span class="dr-rk' + (rk(r) <= 3 ? ' g' + rk(r) : '') + '">' + rk(r) + '</span></td><td>' + '<b class="dr-nm">' + esc(r.name) + '</b>' + (ui.type === 'all' ? '' : '<small class="dr-pr">Hạng toàn tỉnh: ' + r.rank + '</small>') + (r.risk ? '<small class="dr-risk' + (r.risk.late ? ' l' : '') + '"><b>' + (r.risk.late ? '⚠ Nguy cơ không kịp' : 'Có thể kịp') + '</b>' + (r.risk.late ? ' · dự kiến ' + pct(r.risk.fc) : '') + '<br>Còn ' + dvn(r.risk.con) + ' người, cần ' + dvn(r.risk.day) + '/ngày<br>Đang thu: ' + paceTxt(r.risk.pace) + '</small>' : '') + '<small class="dr-sm-only">' + r.dn.toLocaleString('vi-VN') + ' / ' + r.need.toLocaleString('vi-VN') + ' đảng viên</small></td>' +
        '<td class="r dr-hide-sm dr-nd"><span>' + r.dn.toLocaleString('vi-VN') + ' </span><span>/ ' + r.need.toLocaleString('vi-VN') + '</span></td>' +
        '<td><div class="dr-rate ' + gr.cls + '"><b>' + pct(r.rate) + '</b><span class="dr-bar"><i style="width:' + Math.min(100, r.rate).toFixed(2) + '%"></i></span></div>' + (r.t100 != null && r.t100 > 0 ? '<small class="dr-t100 dr-sm-only">Đạt 100% lúc ' + fmtWhen(r.t100) + '</small>' : '') + '</td><td class="c dr-hide-sm dr-t100c">' + (r.t100 > 0 ? '<b><span class="ck" aria-hidden="true">✓</span> ' + fmtWhen(r.t100).replace(' ngày ', '</b><small>') + '</small>' : r.t100 === 0 ? '<b class="nt"><span class="ck" aria-hidden="true">✓</span> Chưa rõ giờ</b>' : '<span class="none" aria-label="Chưa đạt 100%">–</span>') + '</td><td class="r">' + diff + '</td></tr>';
    }).join('');
  }
  function fillMonths(k) {
    const dm = root.DuesMonth, sel = $('drMonth'), cy = new Date().getFullYear();
    const ys = new Set([+k.slice(0, 4), cy]);
    try { (dm && dm.available ? dm.available() : []).forEach(x => ys.add(+x.slice(0, 4))); } catch (_) {}
    const has = key => { try { return !dm || !dm.hasData || dm.hasData(key) || key === (dm.currentKey && dm.currentKey()); } catch (_) { return true; } };
    let h = '';
    [...ys].sort((a, b) => b - a).forEach(y => {
      h += '<optgroup label="Năm ' + y + '">';
      for (let m = 12; m >= 1; m--) { const key = keyOf(y, m); h += '<option value="' + key + '"' + (key === k ? ' selected' : '') + '>Tháng ' + m + '/' + y + (has(key) ? '' : ' (chưa có)') + '</option>'; }
      h += '</optgroup>';
    });
    sel.innerHTML = h;
  }
  function fetchSheet(tab, hdr) {
    return new Promise(resolve => {
      const cb = '__duesSync_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = v => { if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove(); resolve(v); };
      const timer = setTimeout(() => finish(null), 15000);
      root[cb] = p => finish(p && p.table ? p : null);
      sc.onerror = () => finish(null);
      sc.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=' + hdr + '&_=' + Date.now();
      sc.async = true; document.head.appendChild(sc);
    });
  }
  /* Trạng thái đồng bộ lấy từ Apps Script (action=status) – chính là nơi app ĐP / nút ĐP ghi kết quả mỗi lần chạy */
  function fetchStatus(api) {
    return new Promise(resolve => {
      const cb = '__duesSt_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = v => { if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove(); resolve(v); };
      const timer = setTimeout(() => finish(null), 15000);
      root[cb] = v => finish(v || null);
      sc.onerror = () => finish(null);
      sc.src = api + (api.indexOf('?') < 0 ? '?' : '&') + 'action=status&callback=' + cb + '&_=' + Date.now();
      sc.async = true; document.head.appendChild(sc);
    });
  }
  const parseVN = t => { const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(t || '')); return m ? new Date(+m[3], +m[2] - 1, +m[1], +m[4], +m[5], +(m[6] || 0)).getTime() : 0; };
  async function loadSyncs(k) {
    const box = $('drSyncs'); if (!box) return;
    box.textContent = 'Đang tải thời gian đồng bộ…';
    let api = ''; try { api = (localStorage.getItem('dangphi.api') || localStorage.getItem('dp.api') || '').trim(); } catch (_) {}
    const [st, reg, log] = await Promise.all([api ? fetchStatus(api) : Promise.resolve(null), fetchSheet('DANH MUC THANG', 1), fetchSheet('Nhật ký đồng bộ', 1)]);
    if (ui.month && k !== ui.month) return;
    const G = 'color:#0d8a62', R = 'color:#c5302a', put = (c, t) => { box.innerHTML = '<span style="' + c + ';font-weight:700">' + t + '</span>'; };
    const txt = c => String(c ? (c.f != null ? c.f : (c.v == null ? '' : c.v)) : '').trim();
    const cands = [];
    const l = st && st.last, e = st && st.lastError;
    if (l && l.updatedAtText && (!l.month || l.month === k)) cands.push(l.updatedAtText);
    if (reg) { const r = (reg.table.rows || []).map(x => x.c || []).find(c => cellText(c[0]) === k); if (r) cands.push(txt(r[2])); }
    if (log && k === keyOf(new Date().getFullYear(), new Date().getMonth() + 1)) { const r0 = (log.table.rows || [])[0]; if (r0 && r0.c) cands.push(txt(r0.c[0])); }
    const best = cands.filter(t => parseVN(t)).sort((x, y) => parseVN(y) - parseVN(x))[0] || '';
    const te = e ? parseVN(e.at) : 0;
    if (e && te > parseVN(best)) { put(R, '✖ Đồng bộ lần cuối thất bại: ' + esc(e.at || '') + (e.error ? ' — ' + esc(String(e.error).slice(0, 120)) : '')); return; }
    if (best) put(G, '✔ Đồng bộ mới nhất thành công (' + monthLabel(k) + '): ' + esc(best));
    else box.textContent = 'Chưa có thời gian đồng bộ cho ' + monthLabel(k);
  }
  async function refresh() {
    const dm = root.DuesMonth, k = ui.month || (dm && dm.state && dm.state.month) || keyOf(new Date().getFullYear(), new Date().getMonth() + 1), my = ++ui.seq;
    fillMonths(k);
    loadSyncs(k);
    $('drPeriod').textContent = '– ' + monthLabel(k).replace(/^t/, 'T');
    $('drSub').textContent = 'Đang tải số liệu ' + monthLabel(k) + ' và ' + monthLabel(prevKey(k)) + ' từ Google Sheets…';
    try {
      const data = await load(k);
      if (my !== ui.seq) return;
      ui.data = data;
      setSub();
      $('drPrevHead').textContent = 'So với ' + monthLabel(data.pk);
    } catch (e) {
      if (my !== ui.seq) return;
      ui.data = { rows: [] };
      $('drSub').textContent = (e && e.message) || 'Không tải được dữ liệu.';
    }
    renderChips(); renderWarn(); renderRows();
    const cur = ui.data; if (cur && cur.k) addRisk(cur).then(ok => { if (ok && my === ui.seq && ui.data === cur) { renderWarn(); renderRows(); } }).catch(e => console.error(e));
  }
  function open() { ov.classList.add('open'); ov.setAttribute('aria-hidden', 'false'); refresh(); setTimeout(() => $('drSearch').focus(), 50); document.addEventListener('keydown', onKey); }
  function close() { ov.classList.remove('open'); ov.setAttribute('aria-hidden', 'true'); document.removeEventListener('keydown', onKey); btn.focus(); }
  function onKey(e) { if (e.key === 'Escape') close(); }

  btn.addEventListener('click', () => { ui.month = null; open(); });
  $('drMonth').addEventListener('change', e => { ui.month = e.target.value; refresh(); });
  $('drClose').addEventListener('click', close);
  $('drImg').addEventListener('click', exportImage);
  $('drXlsx').addEventListener('click', () => { try { exportXlsx(); } catch (e) { console.error(e); alert('Không xuất được Excel: ' + ((e && e.message) || e)); } });
  ov.addEventListener('click', e => { if (e.target === ov) close(); });
  $('drSearch').addEventListener('input', e => { ui.q = e.target.value; renderRows(); });
  const toggleSortT = () => { ui.sortT = !ui.sortT; renderRows(); };
  $('drTimeHead').addEventListener('click', toggleSortT);
  $('drTimeHead').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSortT(); } });
  $('drTypes').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (!b) return; ui.type = b.dataset.t; setSub(); renderChips(); renderWarn(); renderRows(); ov.querySelector('.dr-body').scrollTop = 0; });
  $('drWarn').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (!b) return; ui.risk = ui.risk === b.dataset.r ? '' : b.dataset.r; if (ui.risk) ui.group = 'all'; renderChips(); renderWarn(); renderRows(); ov.querySelector('.dr-body').scrollTop = 0; });
  $('drChips').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; ui.group = b.dataset.g; ui.risk = ''; renderChips(); renderWarn(); renderRows(); });
  root.addEventListener('dues-month-change', () => { ui.month = null; if (ov.classList.contains('open')) refresh(); });
  async function rates(k) {
    const rows = await rowsOf(k);
    return rows ? new Map(rows.map(r => [norm(r.name), Math.round(r.rate * 100) / 100])) : null;
  }
  /* Mốc đồng bộ thành công gần nhất của tháng k (ms; 0 = chưa rõ): từ DANH MUC THANG và Nhật ký đồng bộ */
  /* Lần đồng bộ gần nhất của từng tháng, theo Nhật ký đồng bộ (tên file "API gqtthc kỳ Tm/yyyy"). Map: "yyyy-mm" → mốc ms */
  async function syncTimes() {
    const p = await fetchSheet('Nhật ký đồng bộ', 1), m = new Map();
    ((p && p.table && p.table.rows) || []).forEach(r => { const c = r.c || [], k = /kỳ T(\d{1,2})\/(\d{4})/.exec(cellText(c[1])); if (!k || !c[0]) return; const id = keyOf(+k[2], +k[1]), t = parseVN(String(c[0].f != null ? c[0].f : c[0].v)); if (t > (m.get(id) || 0)) m.set(id, t); });
    return m;
  }
  async function lastSync(k) {
    const [reg, log] = await Promise.all([fetchSheet('DANH MUC THANG', 1), fetchSheet('Nhật ký đồng bộ', 1)]);
    const txt = c => String(c ? (c.f != null ? c.f : (c.v == null ? '' : c.v)) : '').trim(), cands = [];
    if (reg) { const r = (reg.table.rows || []).map(x => x.c || []).find(c => cellText(c[0]) === k); if (r) cands.push(txt(r[2])); }
    if (log && k === keyOf(new Date().getFullYear(), new Date().getMonth() + 1)) { const r0 = (log.table.rows || [])[0]; if (r0 && r0.c) cands.push(txt(r0.c[0])); }
    return Math.max(0, ...cands.map(parseVN));
  }
  /* Số liệu từng đơn vị trong tháng k: tỷ lệ, số đảng viên đã nộp, số tiền đã nộp (dùng để phân hạng khi bằng tiến độ) */
  async function stats(k) {
    const rows = await rowsOf(k);
    return rows ? new Map(rows.map(r => [norm(r.name), { rate: r.rate, dn: r.dn, nop: r.nop }])) : null;
  }
  root.DuesRanking = { open, refresh, rates, load, doneTimes, lastSync, syncTimes, stats, norm };
  /* Mở thẳng bảng xếp hạng khi vào từ liên kết 'Xếp hạng toàn tỉnh' của site xã (?xephang=1) */
  if (/[?&]xephang=1(?:&|$)/.test(root.location.search)) setTimeout(() => { try { open(); } catch (e) { /* bỏ qua */ } }, 900);
  /* Bản đồ giờ 100% của tháng đang xem, cho các nơi khác (Top 03 04 thủ tục) dùng làm tiêu chí phụ khi bằng điểm */
  let preTries = 0;
  const preload = () => {
    const dm = root.DuesMonth, k = dm && dm.currentKey ? dm.currentKey() : '';
    if (!/^\d{4}-\d{2}$/.test(k)) { if (++preTries < 20) setTimeout(preload, 1500); return; }
    doneTimes(k).then(m => { root.__t100 = { k, map: m, norm }; root.dispatchEvent(new Event('t100-ready')); if (typeof root.renderOverview === 'function') root.renderOverview(); }).catch(() => {});
  };
  setTimeout(preload, 800); setInterval(preload, 120000); root.addEventListener('dues-month-change', () => { preTries = 0; preload(); });
})(window);
