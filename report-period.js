/*
 * ReportPeriod – lập báo cáo tiến độ 04 TTHC theo KỲ: lũy kế / tháng / quý (bộ chọn trên thanh cửa sổ báo cáo).
 *
 * Bảng thủ tục trên Google Sheets chỉ chứa số LŨY KẾ hiện tại, nên số liệu theo kỳ lấy từ ảnh chụp hằng ngày
 * do Apps Script (LichSu.gs) lưu vào tab "LICH SU TIEN DO" (đọc qua ?action=history&from=&to=):
 *  - Số cuối kỳ  = ảnh chụp ngày cuối kỳ (kỳ đang diễn ra: số liệu trực tiếp lúc lập báo cáo);
 *  - Phát sinh   = số cuối kỳ − ảnh chụp ngày cuối kỳ trước (chưa có thì lấy ngày lưu đầu tiên trong kỳ, có ghi chú).
 * Kỳ "theo tháng": số liệu hồ sơ của 3 thủ tục lấy trực tiếp từ tab "03 THANG mm-yyyy" của bảng 03 thủ tục
 * (số của chính tháng đó; so tiến độ với tab tháng trước nếu có). Chưa có tab thì quay về cách ảnh chụp ở trên.
 * Thu nộp đảng phí lấy theo tab tháng của bảng đảng phí (Thang{M}); quý = tháng cuối có số liệu, tiền cộng 3 tháng.
 *
 * Bọc các hàm sẵn có của trang (buildReportModel, rptHTML, rptNarrative, rptProcText, exportReportXlsx/Docx),
 * không sửa mã gốc; chọn "Lũy kế đến nay" cho kết quả y như trước.
 */
(function (root) {
  'use strict';
  if (typeof root.buildReportModel !== 'function' || typeof root.rptHTML !== 'function') return;

  const DUES_SHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const ROMAN = ['I', 'II', 'III', 'IV'];
  const orig = {
    model: root.buildReportModel, html: root.rptHTML, narrative: root.rptNarrative, procText: root.rptProcText,
    xlsx: root.exportReportXlsx, docx: root.exportReportDocx
  };

  /* ---------- Kỳ báo cáo ---------- */
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const dmy = s => { const [y, m, d] = String(s).split('-'); return d + '/' + m + '/' + y; };
  function period(type, y, n) {
    y = Number(y); n = Number(n);
    if (type === 'month') return { type, y, n, from: ymd(new Date(y, n - 1, 1)), to: ymd(new Date(y, n, 0)), months: [n], label: 'tháng ' + n + ' năm ' + y, tag: y + '-T' + String(n).padStart(2, '0') };
    if (type === 'quarter') return { type, y, n, from: ymd(new Date(y, (n - 1) * 3, 1)), to: ymd(new Date(y, n * 3, 0)), months: [n * 3 - 2, n * 3 - 1, n * 3], label: 'quý ' + ROMAN[n - 1] + ' năm ' + y, tag: y + '-Q' + n };
    if (type === 'year') return { type, y, n: 1, from: ymd(new Date(y, 0, 1)), to: ymd(new Date(y, 12, 0)), months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], label: 'năm ' + y, tag: y + '-N' };
    const t = new Date(); return { type: 'all', y: t.getFullYear(), n: 1, from: ymd(new Date(t.getFullYear(), 0, 1)), to: ymd(t), months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], label: 'lũy kế', tag: '' };
  }

  /* ---------- Đọc số liệu ---------- */
  function jsonp(url, cbParam, timeoutMs, timeoutMsg) {
    return new Promise((resolve, reject) => {
      const cb = '__rptPeriod_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = (err, v) => { if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove(); err ? reject(err) : resolve(v); };
      const timer = setTimeout(() => finish(new Error(timeoutMsg)), timeoutMs);
      root[cb] = v => finish(null, v);
      sc.onerror = () => finish(new Error('Không kết nối được máy chủ dữ liệu.'));
      sc.src = url + (cbParam ? '&' + cbParam + '=' : '') + cb + '&_=' + Date.now();
      sc.async = true; document.head.appendChild(sc);
    });
  }
  /* Đính chính số nhập nhầm trong ảnh chụp cũ (không sửa tab lịch sử trên Sheet): chỉ thay khi đúng đơn vị và đúng số sai.
     Phường Nghĩa Lộ, cuối tháng 11/2026: tổng tài khoản DVC gõ nhầm 3.128 (từ 31 sửa thành 28), đơn vị đã sửa lại 28 đầu tháng 12. Theo yêu cầu ngày 29/12/2026. */
  const SUA_NHAM = [{ unit: 'Đảng bộ phường Nghĩa Lộ', field: 'dvctotal', wrong: 3128, right: 28 }];
  const suaNham = e => { ((e && e.fee) || []).forEach(u => SUA_NHAM.forEach(x => { if (u.unit === x.unit && Number(u[x.field]) === x.wrong) u[x.field] = x.right; })); };
  async function readHistory(from, to) {
    const p = await jsonp(GS_ENDPOINT_URL + '?action=history&from=' + from + '&to=' + to, 'callback', 25000,
      'Apps Script chưa trả về lịch sử số liệu. Cần thêm tệp LichSu.gs vào Apps Script và triển khai lại (xem hướng dẫn trong LichSu.gs).');
    if (!p || !p.ok) throw new Error((p && p.error) || 'Không đọc được lịch sử số liệu.');
    suaNham(p.end); suaNham(p.base);
    return p;
  }
  const cellText = c => String(c ? (c.v != null ? c.v : (c.f != null ? c.f : '')) : '').trim();
  const cellNum = c => { if (!c) return 0; if (typeof c.v === 'number') return c.v; const s = String(c.f != null ? c.f : (c.v != null ? c.v : '')).replace(/[^\d-]/g, ''); return s ? parseInt(s, 10) : 0; };
  /* gviz cần responseHandler nằm trong tqx → dựng URL riêng */
  function gvizTab(tab, hdr, sid) {
    return new Promise(resolve => {
      const cb = '__rptDues_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = v => { if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove(); resolve(v); };
      const timer = setTimeout(() => finish(null), 20000);
      root[cb] = p => finish(p && p.table ? p : null);
      sc.onerror = () => finish(null);
      sc.src = 'https://docs.google.com/spreadsheets/d/' + (sid || DUES_SHEET_ID) + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=' + (hdr || 2) + '&_=' + Date.now();
      sc.async = true; document.head.appendChild(sc);
    });
  }
  /* ---------- Số liệu hồ sơ theo tháng: tab "03 THANG mm-yyyy" (cột: tên đơn vị; [đang chờ, đang xử lý, hoàn thành] × Chuyển chính thức, Chuyển tạm thời, Nhận xét) ---------- */
  const SH03 = '1zWKZy2rMCsahX-f96bk9tMJuLcDp13OfKNcQq3T5oXA', M03COL = [['chinh-thuc', 1], ['tam-thoi', 4], ['nhan-xet', 7]];
  const nf03 = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  /* ---------- Bản chốt tháng (chot/yyyy-mm.json): tháng đã qua dùng số đã chốt, đồng bộ lại Sheet không làm đổi báo cáo cũ ---------- */
  const CHOT = (document.currentScript && document.currentScript.src) ? new URL('chot/', document.currentScript.src).href : 'chot/';
  let chotIdx = null, chotAt = 0; const chotMem = new Map();
  const getJson = u => fetch(u, { cache: 'no-store' }).then(z => z.ok ? z.json() : null).catch(() => null);
  async function frozen(y, m) {
    const k = y + '-' + String(m).padStart(2, '0'), n = new Date();
    if (y > n.getFullYear() || (y === n.getFullYear() && m > n.getMonth())) return null;   // tháng đang chạy: luôn lấy số trực tiếp
    if (!chotIdx || Date.now() - chotAt > 300000) { chotAt = Date.now(); chotIdx = getJson(CHOT + 'index.json'); }
    const at = ((await chotIdx) || {}).months; if (!at || !at[k]) return null;
    const id = k + '|' + at[k];
    if (!chotMem.has(id)) chotMem.set(id, getJson(CHOT + k + '.json?v=' + encodeURIComponent(at[k])).then(o => o && o.month === k && o.m03 && Array.isArray(o.dues) ? o : null));
    const o = await chotMem.get(id); if (!o) chotMem.delete(id);
    return o;
  }
  async function loadMonth03(y, m) {
    const z = await frozen(y, m);
    if (z) { const q = {}; Object.keys(z.m03).forEach(p => { q[p] = new Map(z.m03[p].map(a => [nf03(a[0]), a.slice(1, 4)])); }); return q; }
    const p = await gvizTab('03 THANG ' + String(m).padStart(2, '0') + '-' + y, 1, SH03);
    const c0 = p && (p.table.cols || [])[0];
    if (!c0 || String(c0.label || c0.id).trim() !== 'TEN DON VI') return null;   // tab chưa có: gviz trả về trang đầu tiên
    const o = {};
    (p.table.rows || []).forEach(rw => {
      const c = rw.c || []; if (!c[0] || !c[0].v) return;
      const nm = nf03(c[0].v), g = i => Number(c[i] && c[i].v) || 0;
      M03COL.forEach(([pid, i]) => { if (!c[i] && !c[i + 1] && !c[i + 2]) return; (o[pid] || (o[pid] = new Map())).set(nm, [g(i), g(i + 1), g(i + 2)]); });
    });
    return Object.keys(o).length ? o : null;
  }
  /* Thay số hồ sơ của các thủ tục dạng hồ sơ bằng số của tháng (cùng công thức với bảng xếp hạng theo tháng trên trang) */
  function applyMonth03(procs, mp) {
    return procs.map(p => p.kind === 'fee' ? p : Object.assign({}, p, {
      units: p.units.map(u => { const a = ((mp[p.id]) || new Map()).get(nf03(u.unit)) || [0, 0, 0], rc = a[0] + a[1] + a[2]; return Object.assign({}, u, { received: rc, total: rc, processed: a[2], need: rc - a[1], done: a[2] }); })
    }));
  }

  /* Đơn vị hoàn thành 100% đảng phí (tab HOAN THANH SOM do Apps Script ghi nhận); null = chưa có tab/không đọc được */
  async function loadFirstDone() {
    const p = await gvizTab('HOAN THANH SOM', 1);
    root.__firstDone = p ? ((p.table.rows || []).map(r => r.c || []).map(c => ({ month: cellText(c[0]), unit: cellText(c[1]), when: cellText(c[2]) })).filter(x => x.month && x.unit)) : null;
  }
  /* người đã chuyển SH tạm thời: chỉ trừ khi họ còn nằm trong (2)+(3). Nếu (1) ≥ (2)+(3)+(4) thì đã tách riêng, trừ nữa là trừ hai lần */
  const chtOf = d => (d.chuyen > 0 && d.t >= d.ct + d.tt + d.chuyen ? 0 : d.chuyen);
  const xqAdj = d => { /* Xuân Quang: không tính Chi bộ thôn Cóc Mằn (1 đảng viên) vào thu trong kỳ */ if (/^dang bo xa xuan quang$/.test(String(d.name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim()) && d.ct > 0 && d.t > 0 && d.ct + d.tt - d.chuyen - d.mien > d.dn) { d.t -= 1; d.ct -= 1; } return d; };
  function parseDues(p) {
    const rows = ((p && p.table && p.table.rows) || []).map(r => r.c || [])
      .filter(c => /^\d+$/.test(cellText(c[0]).replace(/\.0$/, '')) && cellText(c[1]))
      .map(c => xqAdj({ name: cellText(c[1]), t: cellNum(c[2]), ct: cellNum(c[3]), tt: cellNum(c[4]), chuyen: cellNum(c[5]), mien: cellNum(c[6]), cd: cellNum(c[7]), dcn: cellNum(c[8]), dn: cellNum(c[9]), chua: cellNum(c[10]), kb: cellNum(c[11]), nop: cellNum(c[12]) }))
      .map(d => { d.cht = chtOf(d); return d; })
      .filter(d => d.t > 0);
    return rows.length ? rows : null;
  }
  const duesMiss = new Set();   // tháng không tải được số đảng phí ở lần đọc gần nhất
  /* mỗi báo cáo đọc số đảng phí của một tháng đúng một lần, để các mục không lệch nhau khi Sheet đang được đồng bộ */
  const duesMemo = new Map();
  function duesRows(y, m) {
    const k = y + '-' + m, h = duesMemo.get(k);
    if (!h || Date.now() - h.t > 120000) { const q = duesRead(y, m); duesMemo.set(k, { t: Date.now(), q }); const drop = () => { if ((duesMemo.get(k) || {}).q === q) duesMemo.delete(k); }; q.then(v => { if (!v) drop(); }, drop); }
    return duesMemo.get(k).q.then(v => v && v.map(d => Object.assign({}, d)));
  }
  async function duesRead(y, m) {
    const z = await frozen(y, m);
    if (z) return z.dues.map(a => xqAdj({ name: a[0], t: a[1], ct: a[2], tt: a[3], chuyen: a[4], mien: a[5], cd: a[6], dcn: a[7], dn: a[8], chua: a[9], kb: a[10], nop: a[11] })).map(d => { d.cht = chtOf(d); return d; }).filter(d => d.t > 0);
    const k = y + '-' + String(m).padStart(2, '0'), dm = root.DuesMonth;
    if (dm && dm.ready) { await dm.ready; if (dm.sourceFor(k).spec.zero) { const z0 = await dm.fetchMonth(k).catch(() => null); if (z0) duesMiss.delete(k); else duesMiss.add(k); return z0 ? parseDues(z0) : null; } }   // tháng chưa đồng bộ: số thu để 0
    let tab = 'Thang' + m + (y === 2026 ? '' : '_' + y);
    try { if (dm && dm.hasData(k)) tab = dm.sourceFor(k).spec.tab || tab; } catch (e) { /* dùng tên tab mặc định */ }
    const p = (await gvizTab(tab)) || (await gvizTab(tab));   // tải lại một lần: lỗi mạng không được làm rơi mất tháng khỏi báo cáo
    if (p) duesMiss.delete(k); else duesMiss.add(k);
    return p ? parseDues(p) : null;
  }
  /* Đảng phí theo kỳ: tháng → tab tháng; quý → số đảng viên/hồ sơ theo tháng cuối có số liệu, tiền cộng các tháng */
  async function duesForPeriod(per) {
    const now = new Date(), months = per.months.filter(m => per.y < now.getFullYear() || m <= now.getMonth() + 1);
    const lists = (await Promise.all(months.map(m => duesRows(per.y, m)))).map((r, i) => ({ m: months[i], r })).filter(x => x.r);
    if (!lists.length) return null;
    const last = lists[lists.length - 1];
    if (lists.length === 1 && per.type !== 'year') return { rows: last.r, months: [last.m] };
    const sum = new Map();
    lists.forEach(x => x.r.forEach(d => { const s = sum.get(d.name) || { kb: 0, nop: 0 }; s.kb += d.kb; s.nop += d.nop; sum.set(d.name, s); }));
    /* từng tháng riêng: tháng chỉ có số liệu lẻ tẻ (dưới nửa số đơn vị) không tính tỷ lệ, gộp vào "Các tháng khác" */
    const den = d => Math.max(0, d.ct + d.tt - chtOf(d) - d.mien), add = (r, f) => r.reduce((a, d) => a + f(d), 0), has = d => d.kb > 0 || d.nop > 0 || d.dn > 0;
    const known = new Set(last.r.map(d => d.name)), full = [], part = [];
    lists.forEach(x => { const r = x.r.filter(d => known.has(d.name)); (r.filter(has).length >= last.r.length / 2 || x === last ? full : part).push({ m: x.m, r }); });
    const byMonth = full.map(x => { const need = add(x.r, den), dn = add(x.r, d => d.dn); return { m: x.m, by: new Map(x.r.map(d => [d.name, { need: den(d), dn: d.dn, chua: d.chua, nop: d.nop, r: den(d) > 0 ? Math.min(1, d.dn / den(d)) : 0 }])), label: 'tháng ' + x.m + ' năm ' + per.y, live: per.y === now.getFullYear() && x.m === now.getMonth() + 1, units: x.r.length, need, dn, rate: need > 0 ? Math.min(1, dn / need) : 0, done: x.r.filter(d => feeRate(d) === '100,00%').length, kb: add(x.r, d => d.kb), nop: add(x.r, d => d.nop) }; });
    const pr = part.flatMap(x => x.r).filter(has), other = pr.length ? { units: new Set(pr.map(d => d.name)).size, kb: add(pr, d => d.kb), nop: add(pr, d => d.nop) } : null;
    return { rows: last.r.map(d => Object.assign({}, d, sum.get(d.name))), months: lists.map(x => x.m), multi: { list: byMonth, other, miss: months.filter(m => duesMiss.has(per.y + '-' + String(m).padStart(2, '0'))), last: 'tháng ' + last.m + ' năm ' + per.y } };
  }

  /* "Hoàn thành thu trong kỳ" của đảng phí: trang tính lại = tỷ lệ đảng viên đã nộp (8)÷((2)+(3)−(4)−(5)) của tháng
     (applyFeeRates); ảnh chụp chỉ có giá trị thô trên Sheet nên áp lại theo bảng đảng phí của tháng chứa ngày ảnh chụp. */
  /* Tình trạng cán bộ phụ trách, hướng dẫn quy trình, tài khoản vào ngày cuối của một tháng ĐÃ QUA ("yyyy-mm"):
     Map(thủ tục → Map(mã đơn vị → các trường đó)). Tháng đang chạy hoặc không đọc được lịch sử: null (dùng số hiện nay).
     Bảng xếp hạng tiến độ tổng và Top 03 các tháng dùng, để khớp bảng xếp hạng cả năm và báo cáo tháng. */
  const endMem = new Map();
  function monthEnd(k) {
    const q = period('month', Number(k.slice(0, 4)), Number(k.slice(5, 7))); if (q.to >= ymd(new Date())) return Promise.resolve(null);
    if (!endMem.has(k)) {
      const p = readHistory(q.from, q.to).then(z => {
        const e = z && z.end; if (!e || String(e.date).slice(0, 7) !== k) return null;
        return new Map(data.procedures.map(x => {
          const fee = x.kind === 'fee', rows = (fee ? e.fee : (e.procedures || {})[x.id]) || [], by = new Map(rows.map(r => [Number(r.id), r]));
          return [x.id, new Map(x.units.map(u => { const r = by.get(Number(u.id)) || {}, o = { owner: r.owner || '', guided: r.guided || 'Chưa' }; if (fee) ['dvccreated', 'dvctotal', 'bankcreated', 'banktotal'].forEach(f => { o[f] = Number(r[f]) || 0; }); return [Number(u.id), o]; }))];
        }));
      }).catch(() => null);
      endMem.set(k, p); p.then(v => { if (!v) endMem.delete(k); });
    }
    return endMem.get(k);
  }
  const normName = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim().replace(/ tinh lao cai$/, ' tinh');
  function feeRate(d) { const den = d.ct + d.tt - chtOf(d) - d.mien; return (Math.round((den > 0 ? Math.min(100, d.dn / den * 100) : 0) * 100) / 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; }
  function procsFrom(snap, duesList) {
    const dues = duesList ? new Map(duesList.map(d => [normName(d.name), d])) : null;
    return data.procedures.map(p => {
      const rows = p.kind === 'fee' ? snap.fee : (snap.procedures || {})[p.id], by = new Map((rows || []).map(r => [Number(r.id), r]));
      const blank = p.kind === 'fee' ? { owner: '', guided: 'Chưa', dvccreated: 0, dvctotal: 0, bankcreated: 0, banktotal: 0, paid: '☐', collected: '' }
        : { owner: '', guided: 'Chưa', received: 0, total: 0, processed: 0, need: 0, done: 0, done10: false };
      return Object.assign({}, p, {
        units: p.units.map(u => {
          const x = Object.assign({}, u, by.get(Number(u.id)) || blank, { raw: null });
          if (p.kind === 'fee') { const d = dues && dues.get(normName(u.unit)); x.collected = d ? feeRate(d) : u.collected; }
          return x;
        })
      });
    });
  }
  const duesAt = date => duesRows(Number(date.slice(0, 4)), Number(date.slice(5, 7)));
  /* Số trực tiếp: giữ nguyên, chỉ áp lại tỷ lệ đảng phí của tháng hiện tại (phòng khi bảng đảng phí trên trang chưa tải) */
  function liveProcs(duesList) {
    if (!duesList) return data.procedures;
    const dues = new Map(duesList.map(d => [normName(d.name), d]));
    return data.procedures.map(p => p.kind !== 'fee' ? p : Object.assign({}, p, {
      units: p.units.map(u => { const d = dues.get(normName(u.unit)); return d ? Object.assign({}, u, { collected: feeRate(d) }) : u; })
    }));
  }
  /* Cộng số hồ sơ của nhiều tab tháng (quý, năm, lũy kế): cùng đơn vị cộng theo từng cột */
  function sumMaps(list) {
    const o = {};
    list.forEach(mp => Object.keys(mp).forEach(pid => mp[pid].forEach((a, nm) => { const m = o[pid] || (o[pid] = new Map()), c = m.get(nm) || [0, 0, 0]; m.set(nm, [c[0] + a[0], c[1] + a[1], c[2] + a[2]]); })));
    return Object.keys(o).length ? o : null;
  }
  async function loadSum03(y, months) {
    const now = new Date(), ms = months.filter(m => y < now.getFullYear() || (y === now.getFullYear() && m <= now.getMonth() + 1));
    const r = await Promise.all(ms.map(m => loadMonth03(y, m).catch(() => null)));
    return { sum: sumMaps(r.filter(Boolean)), tabs: ms.filter((m, i) => r[i]).map(m => String(m).padStart(2, '0') + '-' + y), list: ms.map((m, i) => ({ m, y, mp: r[i] })).filter(x => x.mp) };
  }
  /* Kỳ năm: xếp hạng riêng từng tháng, cùng cách tính với báo cáo tháng; tháng thiếu hồ sơ hoặc đảng phí thì bỏ qua */
  async function yearRanks(list, today) {
    const DR = root.DuesRanking, out = [];
    const got = await Promise.all(list.map(async x => {
      const q = period('month', x.y, x.m), k = x.y + '-' + String(x.m).padStart(2, '0');
      const [snap, dues, t100] = await Promise.all([q.to >= today ? null : readHistory(q.from, q.to).then(z => z && z.end || null).catch(() => null), duesRows(x.y, x.m).catch(() => null), DR && DR.doneTimes ? DR.doneTimes(k).catch(() => null) : null]);
      return { x, snap, dues, t100, live: q.to >= today };
    }));
    got.forEach(({ x, snap, dues, t100, live }) => {
      if (!dues) return;
      const by = new Map(dues.map(d => [normName(d.name), d])), at = u => { const t = t100 && DR.norm ? t100.get(DR.norm(u)) : 0; return t > 0 ? t : Infinity; };
      const keepP = data.procedures, keepM = window.__m03cur; let rows, ids;
      try {
        window.__m03cur = null; data.procedures = applyMonth03(snap ? procsFrom(snap, dues) : liveProcs(dues), x.mp);
        ids = data.procedures.map(p => p.id);
        rows = getOverallRankingRows().sort((a, b) => rankCmp(a, b, (p, q) => { const i = at(p), j = at(q); return i === j ? 0 : i < j ? -1 : 1; }, u => by.get(normName(u)) || { dn: 0, nop: 0 }));
      } finally { data.procedures = keepP; window.__m03cur = keepM; }
      out.push({ m: x.m, y: x.y, live, total: rows.length, by: new Map(rows.map((w, i) => { const d = by.get(normName(w.unit)), need = d ? Math.max(0, d.ct + d.tt - chtOf(d) - d.mien) : 0; return [w.unit, { rank: i + 1, avg: w.average, vals: new Map(ids.map((id, k) => [id, w.values[k]])), rate: need > 0 ? Math.min(1, d.dn / need) : 0, full: need > 0 && d.dn >= need }]; })) });
    });
    return out.length ? out : null;
  }
  /* Báo cáo năm chỉ dùng MỘT thang tiến độ: trung bình cộng tiến độ các tháng có số liệu (giống "Bảng xếp hạng cả năm").
     yearMeans: thủ tục → đơn vị → tiến độ trung bình. Số hồ sơ, số tiền vẫn là số cộng các tháng. */
  function yearMeans(list) {
    const acc = new Map();
    list.forEach(x => x.by.forEach((q, u) => q.vals.forEach((v, id) => { if (v == null) return; const k = String(id), a = acc.get(k) || acc.set(k, new Map()).get(k), c = a.get(u) || [0, 0]; a.set(u, [c[0] + v, c[1] + 1]); })));
    return new Map([...acc].map(([id, a]) => [id, new Map([...a].map(([u, c]) => [u, c[0] / c[1]]))]));
  }
  /* Đơn vị hoàn thành 100% ở TẤT CẢ các tháng có số liệu; đảng phí tính theo thu đủ 100% đảng viên phải nộp trong tháng */
  function yearWinners(list, id, fee) {
    const ok = q => q && (fee ? q.full : [...q.vals].some(([k, v]) => String(k) === String(id) && v >= RPT_FULL));
    return new Set([...list[0].by.keys()].filter(u => list.every(x => ok(x.by.get(u)))));
  }
  const meanTotals = (t, a, win) => { const vs = [...a.values()]; return Object.assign({}, t, { average: vs.reduce((s, v) => s + v, 0) / Math.max(1, vs.length), doneUnits: win.size, active: [...a].filter(([u, v]) => v > 0 && !win.has(u)).length }); };
  function applyYearMean(m, list) {
    const M = yearMeans(list);
    m.procs.forEach(x => {
      const a = M.get(String(x.p.id)); if (!a) return;
      const win = yearWinners(list, x.p.id, x.p.kind === 'fee'); x.win = { n: list.length, ms: list.map(q => q.m), units: win };
      x.rows.forEach(r => { const v = a.get(String(r.u.unit || '').trim()); r.v = v == null ? 0 : v; r.st = win.has(String(r.u.unit || '').trim()) ? 'Hoàn thành' : r.v > 0 ? 'Đang triển khai' : 'Chưa triển khai'; });
      x.rows.sort((p, q) => q.v - p.v || String(p.u.unit).localeCompare(String(q.u.unit), 'vi'));
      x.t = meanTotals(x.t, a, win); x.notStarted = Math.max(0, x.t.count - x.t.active - x.t.doneUnits);
    });
    const old = new Map(m.ranking.map(r => [r.unit, r])), S = f => m.procs.reduce((s, x) => s + f(x), 0), by = [...m.procs].sort((a, b) => b.t.average - a.t.average);
    m.ranking = root.YearSum.table(list).map(r => Object.assign({}, old.get(r.unit), { unit: r.unit, average: r.avg, values: m.procs.map(x => { const a = M.get(String(x.p.id)), v = a && a.get(r.unit); return v == null ? null : v; }) }));
    m.avg = S(x => x.t.average) / Math.max(1, m.procs.length); m.best = by[0]; m.worst = by[by.length - 1];
    m.all = Object.assign({}, m.all, { done: S(x => x.t.doneUnits), active: S(x => x.t.active), none: S(x => x.notStarted) });
    m.zeroUnits = m.ranking.filter(r => r.average <= 0).map(r => r.unit);
    return M;
  }
  /* Báo cáo năm: số đảng viên và tỷ lệ thu nộp đảng phí tính cho cả năm (cộng lượt đảng viên các tháng đủ số liệu), không lấy riêng tháng cuối.
     Tháng nộp dư không bù cho tháng nộp thiếu; "full" = đủ 100% ở tất cả các tháng. */
  function applyYearDues(m, M) {
    const D = m.dues, L = M.list, n = L.length, sum = k => D.rows.reduce((a, x) => a + x[k], 0), band = (lo, hi) => D.rows.filter(x => !x.full && x.r >= lo && x.r < hi);
    M.year = true; M.ms = L.map(x => x.m); M.ky = n > 1 ? 'cả ' + n + ' tháng' : 'tháng ' + L[0].m;
    D.rows.forEach(x => {
      let need = 0, dn = 0, ok = 0, chua = 0, full = n > 0;
      L.forEach(q => { const d = q.by.get(x.name); if (!d || !(d.need > 0) || d.dn < d.need) full = false; if (d) { need += d.need; dn += d.dn; ok += Math.min(d.dn, d.need); chua += Number(d.chua || 0); } });
      Object.assign(x, { need, dn, chua, full, r: need > 0 ? ok / need : 0 });
    });
    D.rows.sort((a, b) => b.full - a.full || b.r - a.r || b.nop - a.nop || a.name.localeCompare(b.name, 'vi'));
    D.need = sum('need'); D.dn = sum('dn'); D.chua = sum('chua'); D.rate = D.need > 0 ? Math.min(1, D.dn / D.need) : 0;
    D.full = D.rows.filter(x => x.full); D.honor = D.full; D.near = band(RPT_HONOR, 2); D.good = band(.8, RPT_HONOR); D.mid = band(.5, .8); D.low = band(.2, .5); D.weak = band(1e-9, .2); D.zero = D.rows.filter(x => x.r <= 0);
    const by = new Map(D.rows.map(x => [normName(x.name), x]));
    m.procs.forEach(x => {
      if (x.p.kind !== 'fee') return;
      x.when = 'ở ' + M.ky; x.whenNo = n > 1 ? 'còn ít nhất một tháng chưa thu đủ 100%' : ''; x.t = Object.assign({}, x.t, { collected: D.full.length });
      x.rows = x.rows.map(w => { const d = by.get(normName(w.u.unit)); return d ? Object.assign({}, w, { u: Object.assign({}, w.u, { collected: rptPctD(d.r) }) }) : w; });
    });
  }
  const WD = { month: 'tháng', quarter: 'quý', year: 'năm', all: 'kỳ' };
  async function context(per) {
    duesMemo.clear();
    const today = ymd(new Date());
    if (per.from > today) throw new Error('Kỳ ' + per.label + ' chưa bắt đầu.');
    const live = per.to >= today, isM = per.type === 'month', pY = per.n === 1 ? per.y - 1 : per.y, pM = per.n === 1 ? 12 : per.n - 1;
    let curS = null, prevS = null, prevLabelS = '';
    if (!isM) {   // quý, năm, lũy kế: cộng các tab tháng "03 THANG"
      curS = await loadSum03(per.y, per.months);
      if (per.type === 'quarter') { const q = per.n === 1 ? 4 : per.n - 1, y0 = per.n === 1 ? per.y - 1 : per.y; prevS = await loadSum03(y0, [q * 3 - 2, q * 3 - 1, q * 3]); prevLabelS = 'quý ' + ROMAN[q - 1] + ' năm ' + y0; }
      else if (per.type === 'year') { prevS = await loadSum03(per.y - 1, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]); prevLabelS = 'năm ' + (per.y - 1); }
      if (!curS.sum && per.type === 'all') return null;   // chưa có tab tháng nào: dùng số trên trang như cũ
    }
    const [h0, dues, cur, prev, prevDues] = await Promise.all([per.type === 'all' ? Promise.resolve({}) : readHistory(per.from, per.to).catch(e => ({ err: e })), duesForPeriod(per), isM ? loadMonth03(per.y, per.n) : (curS && curS.sum), isM ? loadMonth03(pY, pM) : (prevS && prevS.sum), isM ? duesRows(pY, pM) : null]);
    if (h0.err && !cur) throw h0.err;
    const h = h0.err ? {} : h0;
    if (!live && !h.end && !cur) throw new Error('Chưa có số liệu lưu trữ cho ' + per.label + '. ' + (h.first ? 'Hệ thống bắt đầu lưu số liệu hằng ngày từ ngày ' + dmy(h.first) + '.' : 'Hệ thống chưa lưu ảnh chụp số liệu nào (chạy installDailySnapshotOnce() trong Apps Script).'));
    let base = h.base || null;
    if (base && !live && (!h.end || base.date >= h.end.date)) base = null;   // đầu kỳ trùng cuối kỳ: không tính được phát sinh
    const endDate = live ? today : (h.end ? h.end.date : per.to);
    const [endDues, baseDues] = await Promise.all([duesAt(endDate), base ? duesAt(base.date) : null]);
    let endProcs = live || !h.end ? liveProcs(endDues) : procsFrom(h.end, endDues), baseProcs = base ? procsFrom(base, baseDues) : null;
    let monthly = null;
    const yearly = per.type === 'year' && root.YearSum && curS && curS.list.length ? await yearRanks(curS.list, today) : null;
    if (!isM && curS && curS.list.length > 1) {
      /* tháng đã qua: cán bộ phụ trách, hướng dẫn quy trình lấy theo ảnh chụp cuối tháng đó, để khớp với báo cáo của chính tháng */
      const snaps = await Promise.all(curS.list.map(x => { const q = period('month', x.y, x.m); return q.to >= today ? null : readHistory(q.from, q.to).then(z => z && z.end || null).catch(() => null); }));
      const keep = window.__m03cur; try { monthly = curS.list.map((x, i) => { window.__m03cur = x.mp; return { m: x.m, y: x.y, procs: applyMonth03((snaps[i] ? procsFrom(snaps[i], null) : endProcs).filter(p => p.kind !== 'fee'), x.mp).map(p => ({ id: p.id, short: p.short, t: rptTotals(p), units: p.units })) }; }); } finally { window.__m03cur = keep; } }
    if (cur) {   // tháng có tab "03 THANG": hồ sơ lấy theo tab; đảng phí vẫn theo ảnh chụp đầu kỳ (nếu có)
      const caseBase = prev ? applyMonth03((base && base.date < per.from ? procsFrom(base, prevDues) : endProcs).filter(p => p.kind !== 'fee'), prev) : [], feeBase = base && prevDues ? procsFrom(base, prevDues).filter(p => p.kind === 'fee') : [];   // đảng phí: tỷ lệ thu so với tab tháng trước
      endProcs = applyMonth03(endProcs, cur); baseProcs = caseBase.concat(feeBase); if (!baseProcs.length) baseProcs = null;
    }
    let hl = null;
    if (root.hlFetch) { const nw = new Date(), cm = nw.getFullYear() + '-' + String(nw.getMonth() + 1).padStart(2, '0'), want = isM ? per.y + '-' + String(per.n).padStart(2, '0') : cm; hl = await root.hlFetch(want).catch(() => null); }
    const frz = (await Promise.all((isM ? [per.n] : per.months).map(m => frozen(per.y, m).then(z => z && { m, at: dmy(ymd(new Date(z.at))) })))).filter(Boolean);
    const yearly0 = yearly && baseProcs ? await yearData(per.y - 1).catch(() => null) : null;
    if (yearly && !yearly0) baseProcs = null;   // không có tiến độ trung bình của năm trước thì không so sánh, tránh so hai cách tính khác nhau
    /* Bằng điểm thì xét giờ đạt 100% đảng phí của CHÍNH kỳ báo cáo (quý, lũy kế: tháng cuối có số liệu), không phải của tháng hiện tại */
    const DR = root.DuesRanking, dm = dues && dues.months.length ? dues.months[dues.months.length - 1] : isM ? per.n : 0;
    const t100 = dm && DR && DR.doneTimes ? await DR.doneTimes(per.y + '-' + String(dm).padStart(2, '0')).catch(() => null) : null;
    return { t100, yearly, yearly0, frz, hl, hlAll: !isM, per, live, endDate, endProcs, base, baseProcs, first: h.first || null, dues, monthTab: cur ? { y: per.y, n: per.n } : null, prevTab: cur && prev ? { y: pY, n: pM } : null, monthly, prevLabel: isM ? '' : prevLabelS, tabs: isM ? [String(per.n).padStart(2, '0') + '-' + per.y] : (curS ? curS.tabs : []), prevTabs: isM ? (prev ? [String(pM).padStart(2, '0') + '-' + pY] : []) : (prevS ? prevS.tabs : []) };
  }

  /* ---------- Mô hình báo cáo theo kỳ ---------- */
  const today0 = () => ymd(new Date());
  function buildModel(ctx) {
    if (!ctx) return orig.model();
    const keepProcs = data.procedures, keepDues = root.__duesDetailData, keepM03 = window.__m03cur, keepT = root.__t100, DR = root.DuesRanking;
    let m, baseT = null;
    /* Kỳ có tab "03 THANG": số hồ sơ đã được thay đúng số của kỳ (applyMonth03), nên phải tắt số tháng hiện tại
       (window.__m03cur, trang đặt là tháng 11) kẻo effU() đè số tháng 11 lên khi tính % tiến độ của tháng 10. */
    if (ctx.monthTab) window.__m03cur = null;
    try {
      if (ctx.baseProcs) { data.procedures = ctx.baseProcs; baseT = new Map(data.procedures.map(p => [p.id, rptTotals(p)])); }
      data.procedures = ctx.endProcs;
      root.__duesDetailData = ctx.dues ? ctx.dues.rows : (ctx.live ? keepDues : []);
      if (DR && DR.norm) root.__t100 = { k: '', map: ctx.t100 || new Map(), norm: DR.norm };
      m = orig.model();
    } finally { data.procedures = keepProcs; root.__duesDetailData = keepDues; window.__m03cur = keepM03; root.__t100 = keepT; }
    const per = ctx.per, N = v => Number(v || 0);
    if (per.type === 'month') { const nw = new Date(), cur = per.y === nw.getFullYear() && per.n === nw.getMonth() + 1, dd = cur ? nw.getDate() : new Date(per.y, per.n, 0).getDate(); m.dateLine = 'Lào Cai, ngày ' + String(dd).padStart(2, '0') + ' tháng ' + String(per.n).padStart(2, '0') + ' năm ' + per.y; }   // báo cáo theo tháng: ngày cuối của tháng báo cáo (tháng đang diễn ra thì lấy hôm nay)
    const mean0 = ctx.yearly && ctx.yearly0 && baseT ? yearMeans(ctx.yearly0) : null;
    if (ctx.yearly) applyYearMean(m, ctx.yearly);
    if (mean0) baseT.forEach((t, id) => { const a = mean0.get(String(id)); if (a) baseT.set(id, meanTotals(t, a, yearWinners(ctx.yearly0, id, m.procs.some(x => String(x.p.id) === String(id) && x.p.kind === 'fee')))); });
    const bp = new Map((ctx.baseProcs || []).map(p => [p.id, p])), MT = !!ctx.monthTab;
    m.procs.forEach(x => {
      const fee = x.p.kind === 'fee', mt = MT && !fee, b = baseT ? baseT.get(x.p.id) : null, bP = bp.get(x.p.id);
      if (!mt && (!b || !bP)) return;
      const bu = new Map((bP ? bP.units : []).map(u => [Number(u.id), u]));
      x.rows.forEach(r => {
        const o = bu.get(Number(r.u.id)) || {};
        r.v0 = mean0 && mean0.get(String(x.p.id)) ? mean0.get(String(x.p.id)).get(String(r.u.unit || '').trim()) || 0 : bP ? (bu.has(Number(r.u.id)) ? progress(bP, o) : 0) : null;
        r.d = fee ? { dvc: N(r.u.dvccreated) - N(o.dvccreated), bank: N(r.u.bankcreated) - N(o.bankcreated) }
          : mt ? { received: N(r.u.received), processed: N(r.u.processed), done: N(r.u.done) }   // tháng: số của chính tháng đó
          : { received: N(r.u.received) - N(o.received), processed: N(r.u.processed) - N(o.processed), done: N(r.u.done) - N(o.done) };
      });
      x.base = b || null; x.mt = mt; x.al = per.type === 'all'; x.wd = WD[per.type] || 'tháng';
      x.delta = fee ? { needChg: x.t.dvcNeed !== b.dvcNeed || x.t.bankNeed !== b.bankNeed,   // có đơn vị khai lại tổng số tài khoản cần tạo: số tăng/giảm tài khoản không còn ý nghĩa, không nêu
        dvc: x.t.dvc - b.dvc, bank: x.t.bank - b.bank, paid: x.t.paid - b.paid, doneUnits: x.t.doneUnits - b.doneUnits, avg: x.t.average - b.average }
        : mt ? { received: x.t.received, processed: x.t.processed, done: x.t.done, doneUnits: b ? x.t.doneUnits - b.doneUnits : null, avg: b ? x.t.average - b.average : null }
        : { received: x.t.received - b.received, processed: x.t.processed - b.processed, done: x.t.done - b.done, doneUnits: x.t.doneUnits - b.doneUnits, avg: x.t.average - b.average };
    });
    const hasBase = m.procs.some(x => x.delta), cmp = m.procs.filter(x => x.delta && x.base && (!MT || x.p.kind === 'case')), mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);
    m.period = Object.assign({}, per, {
      range: 'từ ngày ' + dmy(per.from) + ' đến ngày ' + dmy(per.to), live: ctx.live, endDate: ctx.endDate, first: ctx.first,
      baseDate: ctx.base ? ctx.base.date : null, partial: !MT && !!(ctx.base && ctx.base.date >= per.from), hasBase: per.type === 'all' ? false : hasBase, wd: WD[per.type] || 'kỳ', monthly: ctx.monthly || null, yearly: ctx.yearly || null, tabs: ctx.tabs || [], prevTabs: ctx.prevTabs || [],
      monthTab: MT, prevTab: ctx.prevTab, prevLabel: ctx.prevLabel ? ctx.prevLabel : ctx.prevTab ? 'tháng ' + ctx.prevTab.n + ' năm ' + ctx.prevTab.y : (MT ? 'tháng ' + (per.n === 1 ? 12 : per.n - 1) + ' năm ' + (per.n === 1 ? per.y - 1 : per.y) : ''),
      baseAvg: cmp.length ? mean(cmp.map(x => x.base.average)) : null, endAvg: cmp.length ? mean(cmp.map(x => x.t.average)) : null
    });
    m.asOf = ctx.live ? m.stamp : (ctx.endDate === per.to ? 'hết ngày ' : 'ngày ') + dmy(ctx.endDate);
    if (!ctx.live && !MT) m.source = 'Google Sheets, số liệu lưu trữ ngày ' + dmy(ctx.endDate);
    if (MT) { const tl = a => a.map(t => '"03 THANG ' + t + '"').join(', '); m.source = 'Google Sheets, bảng theo dõi 03 thủ tục, ' + (m.period.tabs.length > 1 ? 'cộng các tab ' : 'tab ') + tl(m.period.tabs) + (m.period.prevTabs.length ? ' (so với ' + (m.period.prevTabs.length > 1 ? 'các tab ' : 'tab ') + tl(m.period.prevTabs) + ')' : '') + (ctx.live ? '; đảng phí và tình hình triển khai lập lúc ' + m.stamp : ''); }
    if (m.period.baseDate && !MT) m.source += '; số liệu đầu kỳ lưu ngày ' + dmy(m.period.baseDate);
    if (m.dues) m.dues.month = ctx.dues && ctx.dues.multi ? (per.type === 'all' ? 'lũy kế đến nay' : per.label) : ctx.dues ? 'tháng ' + ctx.dues.months[0] + ' năm ' + per.y : m.dues.month;
    if (m.dues && ctx.dues && ctx.dues.multi) { m.dues.multi = ctx.dues.multi; m.dues.inP = per.type === 'all' ? 'lũy kế đến nay' : 'trong ' + per.label; m.procs.forEach(x => { if (x.p.kind === 'fee') x.when = 'trong ' + ctx.dues.multi.last; }); if (per.type === 'year') applyYearDues(m, ctx.dues.multi); }
    m.hlRows = ctx.hl ? (ctx.hlAll ? ctx.hl.all : ctx.hl.rows) || [] : [];
    if (ctx.hl && root.hlTextOf) m.hlText = root.hlTextOf(ctx.hl, ctx.hlAll); else if (per.type === 'month' && !ctx.live) m.hlText = () => '—';
    if (per.type === 'month' && ctx.live) m.period.scope = 'tính đến ngày ' + dmy(today0());
    if (per.type !== 'month') { const f = m.period.tabs.length ? m.period.tabs[0].split('-') : null, late = f && Number(f[0]) > per.months[0]; m.period.scope = [late ? 'số liệu hồ sơ có từ tháng ' + Number(f[0]) + '/' + f[1] : '', ctx.live ? 'tính đến ngày ' + dmy(today0()) : ''].filter(Boolean).join(', '); }
    if (ctx.frz && ctx.frz.length) { const by = new Map(); ctx.frz.forEach(z => by.set(z.at, (by.get(z.at) || []).concat('tháng ' + z.m))); m.period.frozen = 'Số liệu hồ sơ và thu nộp đảng phí ' + [...by].map(([d, a]) => a.join(', ') + ' lấy theo bản chốt ngày ' + d).join('; ') + '.'; }
    m.fileStamp = per.tag + '_' + m.fileStamp;
    return m;
  }

  /* ---------- Nội dung phát sinh trong kỳ ---------- */
  const signed = n => { n = Number(n || 0); return (n > 0 ? '+' : '') + fmt(n); };
  const pts = v => { const n = Math.round(Number(v || 0) * 1e4) / 100; return (n > 0 ? '+' : '') + (n || 0).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' điểm %'; };
  const chg = n => { n = Number(n || 0); return n ? (n > 0 ? 'tăng ' : 'giảm ') + fmt(Math.abs(n)) : 'không đổi'; };
  const chgP = v => { const t = pts(Math.abs(Number(v || 0))).replace('+', ''); return /^0,00 /.test(t) ? 'không đổi' : (v > 0 ? 'tăng ' : 'giảm ') + t; };
  const sg = v => v == null ? '—' : signed(v);
  const DONE_NOTE = '; hoàn thành là đạt 100% ở tất cả các tháng';
  const YEAR_NOTE = 'Tiến độ nêu trong báo cáo (của từng thủ tục, từng đơn vị và bình quân chung) là trung bình cộng tiến độ của các tháng có số liệu; số hồ sơ và số tiền là số cộng các tháng.';
  function periodText(m) {
    const P = m.period; if (!P) return [];
    if (P.yearly) { const L = P.yearly.find(x => x.live); return periodText0(m).map(t => t.replace(/ Tiến độ thủ tục thu nộp đảng phí và tiến độ bình quân chung tính theo kết quả thu của [^;]*; kết quả từng tháng nêu tại mục III\./, '')).concat(YEAR_NOTE + (L ? ' Năm chưa kết thúc nên số liệu trong báo cáo là số tạm tính.' : '')); }
    return periodText0(m);
  }
  function periodText0(m) {
    const P = m.period;
    if (P.type === 'all') {   // lũy kế: cộng các tab tháng
      const cs = m.procs.filter(x => x.p.kind === 'case'), nm = cs.map(x => '“' + x.p.short + '”'), nmT = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' và ' + nm[nm.length - 1] : nm.join(''), rc = cs.reduce((a, x) => a + x.t.received, 0), dn = cs.reduce((a, x) => a + x.t.done, 0);
      return ['Lũy kế đến nay (cộng số liệu ' + fmt(P.tabs.length) + ' tháng có số liệu: ' + P.tabs.map(t => 'tháng ' + Number(t.slice(0, 2))).join(', ') + '), ba thủ tục về hồ sơ (' + nmT + ') ghi nhận ' + fmt(rc) + ' hồ sơ tiếp nhận; đã xử lý xong ' + fmt(dn) + ' hồ sơ' + (rc > 0 ? ', đạt ' + rptPct(dn / rc) + ' số hồ sơ tiếp nhận' : '') + '.'].concat(P.scope ? ['Phạm vi số liệu: ' + P.scope + '.' + (m.dues && m.dues.multi ? ' Tiến độ thủ tục thu nộp đảng phí và tiến độ bình quân chung tính theo kết quả thu của ' + m.dues.multi.last + '; kết quả từng tháng nêu tại mục III.' : '')] : []);
    }
    if (!P.hasBase) return ['Chưa tính được kết quả phát sinh trong ' + P.label + ' do chưa có số liệu lưu trữ đầu kỳ' + (P.first ? ' (hệ thống bắt đầu lưu số liệu hằng ngày từ ngày ' + dmy(P.first) + ')' : '') + '; số liệu trong báo cáo là số lũy kế đến ' + m.asOf + '.'];
    const c = m.procs.filter(x => x.delta && x.p.kind === 'case'), S = k => c.reduce((s, x) => s + x.delta[k], 0), du = m.procs.reduce((s, x) => s + (x.delta && x.delta.doneUnits != null && (!P.monthTab || x.p.kind === 'case') ? x.delta.doneUnits : 0), 0);
    if (P.monthTab) {
      const cmp = P.baseAvg != null && P.endAvg != null;
      const nm = c.map(x => '“' + x.p.short + '”'), nmTxt = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' và ' + nm[nm.length - 1] : nm.join(''), rc = S('received'), dn = S('done'), same = cmp && Math.abs(P.endAvg - P.baseAvg) < 0.0005;
      const cmpTxt = !cmp ? ' Chưa có số liệu ' + P.prevLabel + ' trên bảng theo dõi nên chưa so sánh được với ' + P.wd + ' trước.'
        : same ? ''
        : ' So với ' + P.prevLabel + ', tiến độ bình quân chung của ba thủ tục hồ sơ nêu trên ' + (P.endAvg < P.baseAvg ? 'giảm từ ' : 'tăng từ ') + rptPct(P.baseAvg) + (P.endAvg < P.baseAvg ? ' xuống ' : ' lên ') + rptPct(P.endAvg) + ' (' + pts(P.endAvg - P.baseAvg) + ').';
      return ['Trong ' + P.label + ' (' + P.range + '), ba thủ tục về hồ sơ (' + nmTxt + ') ghi nhận ' + fmt(rc) + ' hồ sơ tiếp nhận; đã xử lý xong ' + fmt(dn) + ' hồ sơ' + (rc > 0 ? ', đạt ' + rptPct(dn / rc) + ' số hồ sơ tiếp nhận' : '') + (P.type === 'month' ? ' (theo số liệu của chính tháng, lấy từ bảng theo dõi 03 thủ tục).' : ' (cộng số liệu các tháng có số liệu trong ' + P.label + ': ' + P.tabs.map(t => 'tháng ' + Number(t.slice(0, 2))).join(', ') + ').') + cmpTxt].concat(P.scope && P.type === 'month' ? ['Số liệu ' + P.label + ' ' + P.scope + '; tháng chưa kết thúc nên kết quả so với tháng trước chỉ là tạm tính.'] : P.scope ? ['Phạm vi số liệu: ' + P.scope + '.' + (m.dues && m.dues.multi ? ' Tiến độ thủ tục thu nộp đảng phí và tiến độ bình quân chung tính theo kết quả thu của ' + m.dues.multi.last + '; kết quả từng tháng nêu tại mục III.' : '')] : []);
    }
    const nmP = c.map(x => '“' + x.p.short + '”'), nmQ = nmP.length > 1 ? nmP.slice(0, -1).join(', ') + ' và ' + nmP[nmP.length - 1] : nmP.join('');
    return ['Trong ' + P.label + ' (' + P.range + (P.partial ? '; số liệu đầu kỳ tính từ ngày lưu đầu tiên ' + dmy(P.baseDate) : '') + '), ba thủ tục về hồ sơ (' + nmQ + ') tiếp nhận mới ' + signed(S('received')) + ' hồ sơ, xử lý xong ' + signed(S('done')) + ' hồ sơ. Tiến độ bình quân chung của ba thủ tục hồ sơ nêu trên ' + (Math.abs(P.endAvg - P.baseAvg) < 0.0005 ? 'giữ nguyên ở mức ' + rptPct(P.endAvg) : (P.endAvg < P.baseAvg ? 'giảm từ ' : 'tăng từ ') + rptPct(P.baseAvg) + (P.endAvg < P.baseAvg ? ' xuống ' : ' lên ') + rptPct(P.endAvg) + ' (' + pts(P.endAvg - P.baseAvg) + ')') + ' trong kỳ.'];
  }
  const HEAD = ['Thứ tự', 'Thủ tục', 'Tiến độ đầu kỳ', 'Tiến độ cuối kỳ', 'Tăng/giảm (điểm %)', 'Tiếp nhận mới', 'Hoàn thành mới', 'ĐV hoàn thành thay đổi'];
  const inP = P => P.type === 'all' ? '(lũy kế đến nay)' : 'trong ' + P.label;
  const monthlyTable = m => {
    const L = m.period.monthly; if (!L || !L.length) return null;
    if (m.period.yearly) {   // báo cáo năm: tỷ lệ tính trên hồ sơ phải xử lý, thống nhất với các mục khác
      const S = (x, k) => x.procs.reduce((a, p) => a + Number(p.t[k] || 0), 0);
      return { cap: 'Bảng 1a. Số liệu hồ sơ theo từng tháng ' + inP(m.period), head: ['Tháng', 'Hồ sơ tiếp nhận', 'Hồ sơ phải xử lý', 'Hồ sơ xử lý xong', 'Tỷ lệ xử lý xong', ...L[0].procs.map(p => 'Tiến độ ' + p.short)],
        rows: L.map(x => [ 'Tháng ' + x.m, fmt(S(x, 'received')), fmt(S(x, 'need')), fmt(S(x, 'done')), S(x, 'need') > 0 ? rptPct(S(x, 'done') / S(x, 'need')) : '—', ...x.procs.map(p => rptPct(p.t.average))]), w: [900, 1100, 1100, 1100, 1071, 1300, 1250, 1250].slice(0, 5 + L[0].procs.length) };
    }
    const head = ['Tháng', 'Hồ sơ tiếp nhận', 'Hồ sơ xử lý xong', 'Tỷ lệ xử lý xong', ...L[0].procs.map(p => 'Tiến độ ' + p.short)];
    const rows = L.map(x => { const rc = x.procs.reduce((a, p) => a + p.t.received, 0), dn = x.procs.reduce((a, p) => a + p.t.done, 0); return ['Tháng ' + x.m, fmt(rc), fmt(dn), rc > 0 ? rptPct(dn / rc) : '—', ...x.procs.map(p => rptPct(p.t.average))]; });
    return { cap: 'Bảng 1a. Số liệu hồ sơ theo từng tháng ' + inP(m.period), head, rows, w: [900, 1300, 1300, 1100, 1500, 1500, 1500].slice(0, head.length) };
  };
  /* Mục xếp hạng của báo cáo năm: câu dẫn và ghi chú phụ lục 01 theo cách tính cả năm */
  const RANK_INTRO = 'Tiến độ tổng của mỗi đơn vị là bình quân tiến độ các thủ tục';
  const RANK_P01 = /Phụ lục 01\. Tổng hợp tiến độ theo đơn vị \([^)<]*\)/;
  const rankIntro = no => 'Tiến độ cả năm của mỗi đơn vị là trung bình cộng tiến độ bình quân 04 thủ tục của các tháng có số liệu. Đơn vị bằng điểm thì xếp theo số tháng đạt 100% thu đảng phí, rồi thứ hạng tháng gần nhất. Bảng dưới đây nêu 10 đơn vị dẫn đầu và 10 đơn vị thấp nhất; danh sách đầy đủ theo từng tháng tại Phụ lục ' + no + ', số liệu chi tiết từng thủ tục tại Phụ lục 01.';
  const P01_NOTE = m => '; tiến độ là trung bình các tháng, số hồ sơ cộng cả năm' + (m.dues && m.dues.multi ? (m.dues.multi.year ? ', tỷ lệ thu đảng phí tính chung cả năm' : ', tỷ lệ thu đảng phí của ' + m.dues.multi.last) : '') + '; DVC là tài khoản dịch vụ công, NH là tài khoản ngân hàng';
  const yearOf = m => { const Y = m.period && m.period.yearly; return Y ? (m.yearSum || (m.yearSum = root.YearSum.province(Y, m.ranking))) : null; };
  const HEAD_M_F = w => ['Thứ tự', 'Thủ tục', 'Tiến độ ' + w + ' trước', 'Tiến độ trong ' + w, 'Tăng/giảm (điểm %)', 'Hồ sơ tiếp nhận', 'Hồ sơ hoàn thành', 'ĐV hoàn thành thay đổi'];
  const HEAD_M = HEAD_M_F('tháng');
  const headOf = m => m.period && m.period.monthTab ? HEAD_M_F(m.period.wd) : HEAD;
  const hasCmp = m => m.procs.some(x => x.delta && x.base);   // không có kỳ trước thì bỏ bảng so sánh (các cột đều trống)
  const capOf = m => (m.period.monthly && m.period.monthly.length ? 'Bảng 1b. ' : 'Bảng 1a. ') + (m.period.monthTab ? 'Kết quả hồ sơ trong ' + m.period.label + (m.period.prevTab ? ' (so với ' + m.period.prevLabel + ')' : ' (chưa có số liệu ' + m.period.wd + ' trước để so sánh)') : 'Kết quả phát sinh trong ' + m.period.label);
  const WID = [600, 2521, 1000, 1000, 900, 1000, 1000, 1050];
  const periodRows = m => { const MT = m.period.monthTab, cnt = v => MT ? fmt(v) : signed(v); return m.procs.filter(x => x.delta).map((x, i) => [i + 1, x.p.short, x.base ? rptPct(x.base.average) : '—', rptPct(x.t.average), x.delta.avg == null ? '—' : pts(x.delta.avg).replace(' điểm %', ''),
    x.p.kind === 'fee' ? '—' : cnt(x.delta.received), x.p.kind === 'fee' ? '—' : cnt(x.delta.done), sg(x.delta.doneUnits)]); };

  root.rptNarrative = function (m) {
    const out = orig.narrative(m);
    if (m && !m.period) {   // lũy kế: bổ sung tình hình hồ sơ như báo cáo tháng
      const cs = (m.procs || []).filter(x => x.p.kind === 'case'); if (!cs.length) return out;
      const nm = cs.map(x => '“' + x.p.short + '”'), nmT = nm.length > 1 ? nm.slice(0, -1).join(', ') + ' và ' + nm[nm.length - 1] : nm.join(''), rc = cs.reduce((a, x) => a + x.t.received, 0), dn = cs.reduce((a, x) => a + x.t.done, 0);
      return out.concat(['Lũy kế đến nay, ba thủ tục về hồ sơ (' + nmT + ') ghi nhận ' + fmt(rc) + ' hồ sơ tiếp nhận; đã xử lý xong ' + fmt(dn) + ' hồ sơ' + (rc > 0 ? ', đạt ' + rptPct(dn / rc) + ' số hồ sơ tiếp nhận' : '') + '.']);
    }
    if (!m || !m.period) return out;
    if (m.period.yearly && root.rptYearIntro) return root.rptYearIntro(m);
    return (m.period.live ? out : out.map(t => t.replace(/^Tài khoản quản trị dịch vụ công:/, 'Tài khoản quản trị dịch vụ công (số tại thời điểm xuất báo cáo):'))).concat(periodText(m), m.period.frozen ? [m.period.frozen] : []);
  };
  root.rptProcText = function (x) {
    const s = orig.procText(x), d = x && x.delta; if (!d) return s;
    if (x.p.kind === 'fee') return s + ' So với kỳ trước: ' + (d.needChg ? '' : 'tài khoản DVC ' + chg(d.dvc) + ', tài khoản ngân hàng ' + chg(d.bank) + '; ') + 'số đơn vị đã nộp ' + chg(d.paid) + '; tiến độ ' + chgP(d.avg) + '.';
    if (x.al) return s;
    if (x.mt && d.doneUnits == null) return s;   // chưa có kỳ trước: số trong kỳ trùng câu trên, không lặp lại
    return s + (x.mt ? ' So với ' + (x.wd || 'tháng') + ' trước, số đơn vị hoàn thành ' + chg(d.doneUnits) + '; tiến độ ' + chgP(d.avg) + '.'
      : ' Trong kỳ: tiếp nhận mới ' + signed(d.received) + ', xử lý ' + signed(d.processed) + ', hoàn thành ' + signed(d.done) + ' hồ sơ; số đơn vị hoàn thành thay đổi ' + signed(d.doneUnits) + '; tiến độ ' + pts(d.avg) + '.');
  };

  /* ---------- Xem trước HTML ---------- */
  const PICKER = '<span class="per"><label for="rptType">Kỳ báo cáo</label><select id="rptType"><option value="all">Lũy kế đến nay</option><option value="month">Theo tháng</option><option value="quarter">Theo quý</option><option value="year">Theo năm</option></select><select id="rptNum"></select><select id="rptYear"></select><input id="rptUnitQ" type="search" placeholder="🔍 Tìm đơn vị…" autocomplete="off" title="Gõ tên đơn vị (không cần dấu), Enter để lập báo cáo"><select id="rptUnit" title="Lập báo cáo riêng cho một đơn vị"></select><button id="rptApply" type="button">Lập báo cáo</button></span>';
  const PICKER_CSS = '.per{display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:10px;background:rgba(255,255,255,.14)}.per label{font-weight:700;font-size:12px}.per input{height:30px;width:150px;border:0;border-radius:7px;padding:0 8px;font:600 12.5px "Segoe UI",Arial,sans-serif;color:#1f2f45;background:#fff}.per select{height:30px;border:0;border-radius:7px;padding:0 8px;font:600 12.5px "Segoe UI",Arial,sans-serif;color:#1f2f45;background:#fff;cursor:pointer}.bar .per button,.per button{height:30px;padding:0 15px;border:0;border-radius:9px;font:700 12.5px "Segoe UI",Arial,sans-serif;background:#ffd76a;color:#5a3a00;cursor:pointer}@media print{.per{display:none}}';
  function htmlTable(head, rows, widths, bold) {
    const tw = widths.reduce((a, c) => a + c, 0);
    return '<table class="tb' + (rptSmall(rows) ? ' kt' : '') + '"><colgroup>' + widths.map(w => '<col style="width:' + (w / tw * 100).toFixed(2) + '%">').join('') + '</colgroup><thead><tr>' + head.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map((t, i) => '<td' + (i === 1 ? '' : ' class="c"') + '>' + (i === bold ? '<b>' + esc(t) + '</b>' : esc(t)) + '</td>').join('') + '</tr>').join('') + '</tbody></table><p class="sp"></p>';
  }
  root.rptHTML = function (m) {
    let h = orig.html(m);
    h = h.replace('</style>', PICKER_CSS + '</style>').replace('<span class="sp"></span>', PICKER + '<span class="sp"></span>');
    const P = m.period;
    if (!P || P.type === 'all') h = h.replace('môi trường điện tử</p><p class="t2">-----</p>', 'môi trường điện tử<br>(Lũy kế đến thời điểm hiện tại)</p>' + (P && P.scope ? '<p class="meta" style="margin:0 0 1pt;font-size:12pt;color:#000">(' + esc(P.scope) + ')</p>' : '') + '<p class="t2">-----</p>');
    if (!P) return h;
    h = h.replace('môi trường điện tử</p><p class="t2">-----</p>', 'môi trường điện tử<br>' + esc(P.label) + '</p><p class="meta" style="margin:0 0 1pt;font-size:12pt;color:#000">(' + esc(P.range) + (P.scope ? ';<br>' + esc(P.scope) : '') + ')</p><p class="t2">-----</p>');
    h = h.replace('Bảng 1. Tổng hợp tiến độ theo thủ tục', 'Bảng 1. Tổng hợp tiến độ theo thủ tục (' + (P.monthTab ? 'số liệu hồ sơ ' + esc(P.label) + (P.yearly ? DONE_NOTE : '') : 'lũy kế đến ' + esc(m.asOf)) + ')');
    { const mt = monthlyTable(m); if (mt) h = h.replace('<h2>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC</h2>', '<p class="cap">' + esc(mt.cap) + '</p>' + htmlTable(mt.head, mt.rows, mt.w) + '<h2>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC</h2>'); }
    if (P.hasBase && hasCmp(m)) h = h.replace('<h2>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC</h2>', '<p class="cap">' + esc(capOf(m)) + '</p>' + htmlTable(headOf(m), periodRows(m), WID) + '<h2>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC</h2>');
    { const ys = yearOf(m); if (ys) {   // tổng kết năm: nêu nổi bật sau bảng xếp hạng, bảng đầy đủ ở phụ lục cuối
      const no = '0' + (Math.max(1, ...[...h.matchAll(/<h2>Phụ lục 0(\d)/g)].map(z => +z[1])) + 1);
      h = h.replace(new RegExp(RANK_INTRO + '[\\s\\S]*?</p>'), () => esc(rankIntro(no)) + '</p>').replace(RANK_P01, z => z.slice(0, -1) + P01_NOTE(m) + ')')
        .replace(/(<p class="cap">Bảng \d+)\. Xếp hạng tiến độ tổng hợp \([^<]*<\/p>\s*(?:<div class="tw">)?<table[\s\S]*?<\/table>(?:<\/div>)?/, (z, a) => a + '. ' + esc(ys.mix.cap) + '</p>' + htmlTable(ys.mix.head, ys.mix.rows, ys.mix.w, 2).replace('<p class="sp"></p>', ''));
      const at2 = h.indexOf('</h2>', h.indexOf('TỔNG TIẾN ĐỘ BÌNH QUÂN</h2>')), nx2 = at2 < 0 ? -1 : h.indexOf('<h2>', at2 + 5);
      if (nx2 > 0) h = h.slice(0, nx2) + '<h3>Tổng kết năm ' + P.y + '</h3>' + ys.lines.map(t => '<p class="i">- ' + bdh(t) + '</p>').join('') + h.slice(nx2);
      h = h.replace('</body>', () => '<section class="page land"><h2>Phụ lục ' + no + '. ' + esc(ys.title) + '</h2>' + htmlTable(ys.head, ys.rows, ys.w, 2) + '</section></body>');
    } }
    return h;
  };

  /* ---------- Word: chèn vào document.xml do hàm gốc dựng ---------- */
  const X = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const wRun = (t, o = {}) => '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + '<w:sz w:val="' + (o.sz || 26) + '"/></w:rPr><w:t xml:space="preserve">' + X(t) + '</w:t></w:r>';
  const wPara = (t, o = {}) => '<w:p><w:pPr>' + (o.keep ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/><w:jc w:val="' + (o.jc || 'left') + '"/></w:pPr>' + wRun(t, o) + '</w:p>';
  function wTable(head, rows, widths, bold) {
    const cell = (t, w, o = {}) => '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.fill + '"/>' : '') + '<w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr>' + (o.kn ? '<w:keepNext/>' : '') + '<w:spacing w:before="20" w:after="20"/><w:jc w:val="' + (o.jc || 'center') + '"/></w:pPr>' + wRun(t, { b: o.b, color: o.color, sz: o.sz || 20 }) + '</w:p></w:tc>';
    const bd = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => '<w:' + k + ' w:val="single" w:sz="4" w:color="B8C0CC"/>').join('') + '</w:tblBorders>';
    return '<w:tbl><w:tblPr><w:tblW w:w="' + widths.reduce((a, c) => a + c, 0) + '" w:type="dxa"/>' + bd + '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + widths.map(w => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>' +
      '<w:tr><w:trPr><w:tblHeader/></w:trPr>' + head.map((t, i) => cell(t, widths[i], { b: true, fill: '8F0B12', color: 'FFFFFF', sz: 19, kn: true })).join('') + '</w:tr>' +
      rows.map((r, ri) => '<w:tr><w:trPr><w:cantSplit/></w:trPr>' + r.map((t, i) => cell(t, widths[i], { b: i === bold, jc: i === 1 ? 'left' : 'center', fill: ri % 2 ? 'F4F6FA' : '', kn: ri < rows.length - 1 && rptSmall(rows) })).join('') + '</w:tr>').join('') + '</w:tbl>' + wPara('', {});
  }
  function patchDocXml(doc, m) {
    const P = m.period;
    const title = '>tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử</w:t></w:r></w:p>';
    doc = doc.replace(title, P.type === 'all' ? '>tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử</w:t><w:br/><w:t xml:space="preserve">(Lũy kế đến thời điểm hiện tại)</w:t></w:r></w:p>' + (P.scope ? wPara('(' + P.scope + ')', { i: true, sz: 24, jc: 'center', after: 20 }) : '') : '>tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử</w:t><w:br/><w:t xml:space="preserve">' + X(P.label) + '</w:t></w:r></w:p>' + (P.scope ? wPara('(' + P.range + ';', { i: true, sz: 24, jc: 'center', after: 0 }) + wPara(P.scope + ')', { i: true, sz: 24, jc: 'center', after: 20 }) : wPara('(' + P.range + ')', { i: true, sz: 24, jc: 'center', after: 20 })));
    doc = doc.replace('>Bảng 1. Tổng hợp tiến độ theo thủ tục<', '>Bảng 1. Tổng hợp tiến độ theo thủ tục (' + (P.monthTab ? 'số liệu hồ sơ ' + X(P.label) + (P.yearly ? DONE_NOTE : '') : 'lũy kế đến ' + X(m.asOf)) + ')<');
    { const mt = monthlyTable(m); if (mt) { const at = doc.indexOf('>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC<'), p0 = at < 0 ? -1 : doc.lastIndexOf('<w:p>', at); if (p0 >= 0) doc = doc.slice(0, p0) + wPara(mt.cap, { b: true, sz: 24, keep: true, before: 80 }) + wTable(mt.head, mt.rows, mt.w) + doc.slice(p0); } }
    if (P.hasBase && hasCmp(m)) {
      const at = doc.indexOf('>II. KẾT QUẢ TRIỂN KHAI TỪNG THỦ TỤC<'), p0 = at < 0 ? -1 : doc.lastIndexOf('<w:p>', at);
      if (p0 >= 0) doc = doc.slice(0, p0) + wPara(capOf(m), { b: true, sz: 24, keep: true, before: 80 }) + wTable(headOf(m), periodRows(m), WID) + doc.slice(p0);
    }
    { const ys = yearOf(m), q = doc.indexOf('TỔNG TIẾN ĐỘ BÌNH QUÂN<'); if (ys) {
      const no = '0' + (Math.max(1, ...[...doc.matchAll(/>Phụ lục 0(\d)\. /g)].map(z => +z[1])) + 1), end = doc.lastIndexOf('<w:sectPr>');
      if (end > 0) doc = doc.slice(0, end) + wPara('Phụ lục ' + no + '. ' + ys.title, { b: true, sz: 27, color: '8F0B12', keep: true, before: 160 }) + wTable(ys.head, ys.rows, ys.w, 2) + doc.slice(end);
      { const i = doc.indexOf(RANK_INTRO), a = i < 0 ? -1 : doc.lastIndexOf('<w:p>', i), b = a < 0 ? -1 : doc.indexOf('</w:pPr>', a), e = doc.indexOf('</w:p>', i);
        if (b > a && b < i && a >= 0) doc = doc.slice(0, b + 8) + wRun(rankIntro(no)) + doc.slice(e); }
      doc = doc.replace(RANK_P01, z => z.slice(0, -1) + X(P01_NOTE(m)) + ')');
      { const c = />Bảng (\d+)\. Xếp hạng tiến độ tổng hợp \([^<]*</.exec(doc), a = c ? doc.indexOf('<w:tbl>', c.index) : -1, e = a < 0 ? -1 : doc.indexOf('</w:tbl>', a) + 8;
        if (e > 8) doc = doc.slice(0, c.index) + '>Bảng ' + c[1] + '. ' + X(ys.mix.cap) + '<' + doc.slice(c.index + c[0].length, a) + wTable(ys.mix.head, ys.mix.rows, ys.mix.w, 2).replace(/(<\/w:tbl>)[\s\S]*$/, '$1') + doc.slice(e); }
      const nx = q < 0 ? null : /<w:t[^>]*>[IVX]+\. /.exec(doc.slice(q)), p0 = nx ? doc.lastIndexOf('<w:p>', q + nx.index) : -1;
      if (p0 > q) doc = doc.slice(0, p0) + wPara('Tổng kết năm ' + P.y, { b: true, keep: true, before: 80 }) + ys.lines.map(t => wPara('- ' + nb(t), { jc: 'both' })).join('') + doc.slice(p0);
    } }
    return doc;
  }
  root.exportReportDocx = function (m, w) {
    if (!m) return orig.docx(m, w);
    const zip = root.rptZip;
    root.rptZip = function (files) { if (files && files['word/document.xml']) files['word/document.xml'] = m.period ? patchDocXml(files['word/document.xml'], m) : files['word/document.xml'].replace('>tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử</w:t>', '>tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử (Lũy kế đến thời điểm hiện tại)</w:t>'); return zip.apply(this, arguments); };
    try { return orig.docx(m, w); } finally { root.rptZip = zip; }
  };

  /* ---------- Excel: tiêu đề có kỳ + thêm trang "Phát sinh trong kỳ" ---------- */
  function periodSheet(m) {
    const P = m.period, T = v => ({ v, s: 4 }), N = v => ({ v: Number(v) || 0, s: 5 }), PC = v => ({ v: Number(v) || 0, s: 6 }), B = v => ({ v, s: 7 }), H = v => ({ v, s: 3 });
    const MT = P.monthTab, head = MT ? ['Thứ tự', 'Thủ tục', 'Đơn vị', 'Tiến độ ' + P.wd + ' trước', 'Tiến độ trong ' + P.wd, 'Tăng/giảm tiến độ', 'HS tiếp nhận / TK DVC tạo mới', 'HS xử lý / TK ngân hàng tạo mới', 'HS hoàn thành'] : ['Thứ tự', 'Thủ tục', 'Đơn vị', 'Tiến độ đầu kỳ', 'Tiến độ cuối kỳ', 'Tăng/giảm tiến độ', 'HS tiếp nhận mới / TK DVC tạo mới', 'HS xử lý mới / TK ngân hàng tạo mới', 'HS hoàn thành mới'], NA = T('—');
    const rows = [];
    m.procs.filter(x => x.delta).forEach(x => {
      const fee = x.p.kind === 'fee';
      rows.push([B(''), B(x.p.short), B('Cộng thủ tục'), x.base ? { v: x.base.average, s: 9 } : NA, { v: x.t.average, s: 9 }, x.delta.avg == null ? NA : { v: x.delta.avg, s: 9 }, ...(fee ? [N(x.delta.dvc), N(x.delta.bank), T('—')] : [N(x.delta.received), N(x.delta.processed), N(x.delta.done)])]);
      x.rows.forEach((r, k) => rows.push([N(k + 1), T(x.p.short), T(r.u.unit), r.v0 == null ? NA : PC(r.v0), PC(r.v), r.v0 == null ? NA : PC(r.v - r.v0), ...(fee ? [N(r.d.dvc), N(r.d.bank), T('—')] : [N(r.d.received), N(r.d.processed), N(r.d.done)])]));
    });
    return {
      name: MT ? 'Hồ sơ trong ' + P.wd : 'Phát sinh trong kỳ', cols: [6, 28, 40, 13, 13, 13, 18, 18, 14], freeze: 5, filter: 'A5:I' + (5 + rows.length), merges: ['A1:I1', 'A2:I2', 'A3:I3'], heights: { 0: 30, 4: 36 },
      rows: [[{ v: (MT ? 'KẾT QUẢ HỒ SƠ TRONG ' : 'KẾT QUẢ PHÁT SINH TRONG ') + P.label.toUpperCase(), s: 1 }], [{ v: P.range + (MT ? ' — số hồ sơ của chính ' + P.wd + '; tiến độ so với ' + (P.prevTab ? P.prevLabel : P.wd + ' trước (chưa có số liệu)') : ' — số cuối kỳ trừ số đầu kỳ'), s: 2 }], [{ v: 'Nguồn số liệu: ' + m.source, s: 8 }], [], head.map(H), ...rows]
    };
  }
  root.exportReportXlsx = function (m, w) {
    if (!m || !m.period) return orig.xlsx(m, w);
    const blob = root.rptXlsxBlob, P = m.period;
    root.rptXlsxBlob = function (sheets) {
      (sheets || []).forEach(s => {
        const r = s.rows || [];
        if (r[0] && r[0][0] && typeof r[0][0].v === 'string' && /^BÁO CÁO/.test(r[0][0].v)) r[0][0].v += ' ' + P.label.toUpperCase();
        if (r[2] && r[2][0] && typeof r[2][0].v === 'string' && /^Lập lúc/.test(r[2][0].v)) r[2][0].v = r[2][0].v.replace(' · Nguồn số liệu', ' · Kỳ báo cáo: ' + P.label + ' (' + P.range + ') · Nguồn số liệu');
      });
      if (P.hasBase && sheets && sheets.length) sheets.splice(1, 0, periodSheet(m));
      { const ys = yearOf(m); if (ys && sheets && sheets.length) { sheets.splice(1, 0, ys.sheet); sheets.forEach(s => { const c = s.rows && s.rows[1] && s.rows[1][0]; if (c && typeof c.v === 'string') c.v = c.v.replace(RANK_P01, z => z.slice(0, -1) + P01_NOTE(m) + ')'); }); } }
      return blob.apply(this, arguments);
    };
    try { return orig.xlsx(m, w); } finally { root.rptXlsxBlob = blob; }
  };
  root.buildReportModel = function (ctx) { return buildModel(ctx || null); };

  /* ---------- Báo cáo riêng từng đơn vị (gọn một trang) ---------- */
  const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  function unitNames() {
    const set = new Set(); let dd = null; try { dd = typeof data !== 'undefined' ? data : null; } catch (e) { dd = null; }
    ((dd && dd.procedures) || []).forEach(p => (p.units || []).forEach(u => { if (u.unit) set.add(u.unit); }));
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }
  function unitFacts(m, name) {
    const ri = m.ranking.findIndex(r => r.unit === name); if (ri < 0) return null;
    const rk = m.ranking[ri];
    const procs = m.procs.map((x, i) => ({ x, r: (x.rows || []).find(q => q.u.unit === name), v: rk.values[i] }));
    const D = m.dues, dr = D && D.rows.find(q => q.name === name);
    return { ri, rk, procs, D, dr };
  }
  function unitContent(m, name) {
    const f = unitFacts(m, name); if (!f) return null;
    const yd = !!(f.D && f.D.multi && f.D.multi.year), lu = yd ? ' lượt' : '', M_YD = D => fmt(D.multi.ms.length) + ' tháng có số liệu: tháng ' + D.multi.ms.join(', ');
    const N = m.ranking.length, avg = f.rk.average, diff = avg - m.avg, P = m.period;
    const when = P ? (P.type === 'all' ? 'Lũy kế đến nay' : P.label) : 'lũy kế đến thời điểm hiện tại', pc = v => rptPct(v);
    const cs = f.procs.filter(q => q.x.p.kind === 'case'), fee = f.procs.find(q => q.x.p.kind === 'fee');
    const sorted = [...f.procs].sort((a, b) => (b.v || 0) - (a.v || 0));
    const bd = t => '«' + t + '»', num = v => Number(v || 0), own = q => String(q.r && q.r.u.owner || '').trim(), gdd = q => !!(q.r && /^(có|co|x|1|true|☑)/i.test(String(q.r.u.guided || '').trim()));
    const half = f.ri + 1 <= Math.ceil(N / 2), gap = 0.5 - avg;
    const v0s = f.procs.map(q => (P && P.hasBase && q.r && q.r.v0 != null) ? Number(q.r.v0) : null), cmpOK = v0s.length > 0 && v0s.every(v => v != null), avg0 = cmpOK ? v0s.reduce((a, v) => a + v, 0) / v0s.length : null, pl = P ? (P.prevLabel || 'kỳ trước') : '';
    const sd = d => (d > 0.0005 ? '+' : d < -0.0005 ? '−' : '') + pc(Math.abs(d)).replace('%', ''), dd = f.procs.map((q, i) => cmpOK ? num(q.v) - v0s[i] : null);
    const paras = [];
    paras.push((P ? (P.type === 'all' ? when : 'Trong ' + when) : 'Tính đến thời điểm lập báo cáo') + ', ' + name + ' triển khai thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử, gồm: ' + f.procs.map(q => q.x.p.short).join('; ') + '. Qua số liệu tổng hợp từ hệ thống, đơn vị đạt tiến độ bình quân ' + bd(pc(avg)) + ', xếp hạng ' + bd(fmt(f.ri + 1) + '/' + fmt(N)) + ' đơn vị trực thuộc Tỉnh ủy (thuộc nhóm ' + (half ? 'nửa trên' : 'nửa dưới') + ' của bảng xếp hạng); ' + (diff >= 0 ? 'cao hơn' : 'thấp hơn') + ' mức bình quân chung (' + pc(m.avg) + ') là ' + bd(pc(Math.abs(diff)).replace('%', '') + ' điểm phần trăm') + (gap > 0.0005 ? ', và còn cách ngưỡng 50% là ' + pc(gap).replace('%', '') + ' điểm phần trăm.' : ', đã vượt ngưỡng 50%.'));
    if (cmpOK) { const dA = avg - avg0, up = f.procs.map((q, i) => ({ q, d: dd[i] })).filter(x => x.d > 0.0005).sort((a, b) => b.d - a.d), dn0 = f.procs.map((q, i) => ({ q, d: dd[i] })).filter(x => x.d < -0.0005).sort((a, b) => a.d - b.d), nm = a => a.map(x => '“' + x.q.x.p.short + '” (' + sd(x.d) + ' điểm %)').join('; ');
      paras.push('So với ' + pl + ', tiến độ bình quân của đơn vị ' + (Math.abs(dA) < 0.0005 ? 'không thay đổi, giữ ở mức ' + bd(pc(avg)) : (dA > 0 ? 'tăng từ ' : 'giảm từ ') + pc(avg0) + (dA > 0 ? ' lên ' : ' xuống ') + bd(pc(avg)) + ', tức ' + (dA > 0 ? 'tăng ' : 'giảm ') + bd(pc(Math.abs(dA)).replace('%', '') + ' điểm phần trăm')) + '. ' + (up.length ? 'Thủ tục có chuyển biến tích cực: ' + nm(up) + '. ' : 'Chưa có thủ tục nào cải thiện tiến độ. ') + (dn0.length ? 'Thủ tục giảm so với ' + pl + ': ' + nm(dn0) + '.' : 'Không có thủ tục nào giảm tiến độ.')); }
    const hi = sorted[0], lo = sorted[sorted.length - 1];
    paras.push('Kết quả giữa các thủ tục ' + (num(hi.v) - num(lo.v) >= 0.2 ? 'chênh lệch rõ rệt' : 'tương đối đồng đều') + ': cao nhất là “' + hi.x.p.short + '” đạt ' + bd(pc(hi.v)) + '; thấp nhất là “' + lo.x.p.short + '” đạt ' + bd(pc(lo.v)) + '. Chi tiết từng thủ tục: ' + sorted.map(q => '“' + q.x.p.short + '” ' + pc(q.v)).join('; ') + '.');
    const rc = cs.reduce((a, q) => a + num(q.r ? q.r.u.received : 0), 0), dn = cs.reduce((a, q) => a + num(q.r ? q.r.u.done : 0), 0), nd = cs.reduce((a, q) => a + num(q.r ? q.r.u.need : 0), 0), pend = cs.reduce((a, q) => a + Math.max(0, num(q.r ? q.r.u.need : 0) - num(q.r ? q.r.u.done : 0)), 0);
    const noNeed = q => q.x.p.kind === 'case' && !(num(q.r && q.r.u.need) > 0), nq = a => a.map(q => '“' + q.x.p.short + '”').join(', ');
    if (cs.length && !rc) paras.push('Về hồ sơ, trong kỳ chưa phát sinh hồ sơ tiếp nhận ở cả ba thủ tục.');
    else if (cs.length && !nd) paras.push('Về hồ sơ, ba thủ tục ghi nhận ' + bd(fmt(rc) + ' hồ sơ') + ' tiếp nhận nhưng đều bị từ chối, nên không có hồ sơ phải xử lý.');
    else if (cs.length) paras.push('Về hồ sơ, ba thủ tục ghi nhận ' + bd(fmt(rc) + ' hồ sơ') + ' tiếp nhận, trong đó có ' + bd(fmt(nd) + ' hồ sơ') + ' phải xử lý; đã xử lý xong ' + bd(fmt(dn) + ' hồ sơ') + (nd > 0 ? ', đạt ' + bd(pc(dn / nd)) + ' số hồ sơ phải xử lý' : '') + (pend ? '; còn ' + bd(fmt(pend) + ' hồ sơ') + ' chưa hoàn thành.' : '; không còn hồ sơ tồn.'));
    if (cs.some(noNeed)) paras.push('Thủ tục không có hồ sơ phải xử lý trong kỳ: ' + nq(cs.filter(noNeed)) + '; tiến độ các thủ tục này chỉ tính phần phân công cán bộ và hướng dẫn quy trình (tối đa 10%), không phản ánh việc chậm xử lý.');
    if (P && P.type === 'month' && P.scope) paras.push('Số liệu ' + P.label + ' ' + P.scope + '; tháng chưa kết thúc nên kết quả so với tháng trước chỉ là tạm tính.');
    if (f.dr) paras.push('Về thu nộp đảng phí ' + (f.D.multi && !yd ? f.D.multi.last : f.D.month) + (yd ? ' (cộng ' + M_YD(f.D) + ')' : '') + ', có ' + bd(fmt(f.dr.need) + lu) + ' đảng viên thuộc diện phải nộp; đã nộp ' + bd(fmt(f.dr.dn) + lu) + ' đảng viên (' + bd(rptPctD(f.dr.r)) + '); số tiền đã nộp ' + (f.D.multi ? (P && P.type === 'all' ? 'lũy kế đến nay là ' : 'cộng các tháng trong ' + f.D.month + ' là ') : '') + bd(fmt(f.dr.nop) + ' đồng') + (num(f.dr.chua) ? '; còn ' + fmt(f.dr.chua) + lu + ' đảng viên chưa có hồ sơ' : '') + '.' + (fee && fee.r && fee.r.u.dvctotal != null ? ' Tài khoản dịch vụ công ' + fmt(fee.r.u.dvccreated || 0) + '/' + fmt(fee.r.u.dvctotal || 0) + ', tài khoản ngân hàng ' + fmt(fee.r.u.bankcreated || 0) + '/' + fmt(fee.r.u.banktotal || 0) + '.' : ''));
    if (P && P.yearly) paras.push(YEAR_NOTE);
    if (P && P.frozen) paras.push(P.frozen);
    /* II. Kết quả từng thủ tục */
    const secs = f.procs.map((q, qi) => {
      const u = q.r ? q.r.u : {}, ps = [], sn = q.x.p.short;
      if (q.x.p.kind === 'fee') {
        if (f.dr) {
          const chua = Math.max(0, num(f.dr.need) - num(f.dr.dn));
          ps.push((yd ? 'Cộng ' + M_YD(f.D) + ', có ' : f.D.multi ? 'Trong ' + f.D.multi.last + ', có ' : 'Có ') + bd(fmt(f.dr.need) + lu) + ' đảng viên thuộc diện phải nộp; đã nộp ' + bd(fmt(f.dr.dn) + lu) + ' đảng viên, đạt ' + bd(rptPctD(f.dr.r)) + '. Về số tiền, đã nộp ' + (f.D.multi ? (P && P.type === 'all' ? 'lũy kế đến nay là ' : 'cộng các tháng trong ' + f.D.month + ' là ') : '') + bd(fmt(f.dr.nop) + ' đồng') + '. ' + (chua > 0 ? (yd ? 'Còn ' : 'Hiện còn ') + bd(fmt(chua) + lu) + ' đảng viên chưa nộp' : 'Toàn bộ đảng viên thuộc diện phải nộp đã hoàn thành nghĩa vụ') + (num(f.dr.chua) === 0 ? '; không còn đảng viên nào chưa có hồ sơ.' : '; trong đó ' + fmt(f.dr.chua) + lu + ' đảng viên chưa có hồ sơ.'));
        }
        if (u.dvctotal != null) { const dv = num(u.dvctotal) - num(u.dvccreated), bk = num(u.banktotal) - num(u.bankcreated); ps.push('Điều kiện thực hiện: tài khoản dịch vụ công ' + fmt(u.dvccreated || 0) + '/' + fmt(u.dvctotal || 0) + (dv > 0 ? ' (còn thiếu ' + fmt(dv) + ')' : num(u.dvctotal) > 0 ? ' (đầy đủ)' : ' (chưa có số liệu)') + '; tài khoản ngân hàng ' + fmt(u.bankcreated || 0) + '/' + fmt(u.banktotal || 0) + (bk > 0 ? ' (còn thiếu ' + fmt(bk) + ')' : num(u.banktotal) > 0 ? ' (đầy đủ)' : ' (chưa có số liệu)') + '. ' + (dv > 0 || bk > 0 ? 'Việc chưa hoàn tất tài khoản là một trong những yếu tố cần ưu tiên tháo gỡ để đảng viên có thể nộp đảng phí trực tuyến.' : !(num(u.dvctotal) > 0 && num(u.banktotal) > 0) ? 'Đề nghị đơn vị cập nhật số tài khoản cần tạo trên hệ thống theo dõi.' : f.dr && num(f.dr.need) > num(f.dr.dn) ? 'Điều kiện nền tảng đã đầy đủ; phần còn lại là đôn đốc đảng viên hoàn tất nghĩa vụ nộp.' : 'Điều kiện nền tảng đã đầy đủ.')); }
      } else {
        const rcv = num(u.received), nd1 = num(u.need), dn1 = num(u.done), pd = Math.max(0, nd1 - dn1);
        if (!rcv && !nd1) ps.push('Trong kỳ báo cáo chưa phát sinh hồ sơ ở thủ tục này; tiến độ phản ánh việc chuẩn bị điều kiện thực hiện (phân công cán bộ, hướng dẫn quy trình).');
        else if (!nd1) ps.push('Tiếp nhận ' + bd(fmt(rcv) + ' hồ sơ') + ', toàn bộ bị từ chối nên không có hồ sơ phải xử lý; cần rà soát nguyên nhân, hướng dẫn đảng viên hoàn thiện hồ sơ trước khi nộp lại.');
        else ps.push('Tiếp nhận ' + bd(fmt(rcv) + ' hồ sơ') + (rcv > nd1 ? ', trong đó từ chối ' + bd(fmt(rcv - nd1) + ' hồ sơ') : '') + ', phải xử lý ' + bd(fmt(nd1) + ' hồ sơ') + ', đã xử lý xong ' + bd(fmt(dn1) + ' hồ sơ') + (nd1 > 0 ? ' (' + bd(pc(dn1 / nd1)) + ')' : '') + (pd > 0 ? '; còn ' + bd(fmt(pd) + ' hồ sơ') + ' chưa hoàn thành, cần xử lý dứt điểm, không để quá thời hạn quy định.' : '; không còn hồ sơ tồn đọng.'));
      }
      if (cmpOK) ps.push('So với ' + pl + ': tiến độ thủ tục ' + (Math.abs(dd[qi]) < 0.0005 ? 'không thay đổi (' + bd(pc(q.v)) + ')' : (dd[qi] > 0 ? 'tăng từ ' : 'giảm từ ') + pc(v0s[qi]) + (dd[qi] > 0 ? ' lên ' : ' xuống ') + bd(pc(q.v)) + ' (' + sd(dd[qi]) + ' điểm phần trăm)') + '.');
      ps.push('Cán bộ phụ trách: ' + (own(q) || 'chưa phân công') + '; ' + (gdd(q) ? 'đã hướng dẫn quy trình thực hiện.' : 'chưa hướng dẫn quy trình thực hiện.'));
      return { title: sn + ' – tiến độ ' + pc(q.v), paras: ps };
    });
    /* III. Đánh giá chung */
    const good = [], weak = [];
    if (diff >= 0) good.push('Tiến độ bình quân (' + pc(avg) + ') cao hơn bình quân chung ' + pc(Math.abs(diff)).replace('%', '') + ' điểm phần trăm; xếp hạng ' + fmt(f.ri + 1) + '/' + fmt(N) + '.'); else if (half) good.push('Xếp hạng ' + fmt(f.ri + 1) + '/' + fmt(N) + ', thuộc nhóm nửa trên của bảng xếp hạng.');
    f.procs.filter(q => num(q.v) >= 0.9).forEach(q => good.push('Thủ tục “' + q.x.p.short + '” đạt ' + pc(q.v) + '.'));
    if (f.procs.every(q => own(q) && gdd(q))) good.push('Cả 04 thủ tục đều đã có cán bộ phụ trách và đã hướng dẫn quy trình thực hiện.');
    if (f.dr && f.dr.r >= 0.8) good.push('Thu nộp đảng phí đạt ' + rptPctD(f.dr.r) + ' số đảng viên thuộc diện phải nộp.');
    cs.filter(q => q.r && num(q.r.u.need) > 0 && num(q.r.u.done) >= num(q.r.u.need)).forEach(q => good.push('Đã xử lý xong toàn bộ ' + fmt(q.r.u.need) + ' hồ sơ thủ tục “' + q.x.p.short + '”.'));
    if (cmpOK && avg - avg0 > 0.0005) good.push('Tiến độ bình quân tăng ' + pc(avg - avg0).replace('%', '') + ' điểm phần trăm so với ' + pl + '.');
    if (!good.length) good.push('Đơn vị đã bước đầu triển khai các thủ tục trên hệ thống theo dõi.');
    if (cmpOK && avg - avg0 < -0.0005 && f.procs.reduce((a, q, i) => a + (noNeed(q) ? 0 : dd[i]), 0) < -0.0005) weak.push('Tiến độ bình quân giảm ' + pc(avg0 - avg).replace('%', '') + ' điểm phần trăm so với ' + pl + '.');
    f.procs.forEach((q, i) => { if (cmpOK && dd[i] < -0.0005 && !noNeed(q)) weak.push('Thủ tục “' + q.x.p.short + '” giảm ' + pc(-dd[i]).replace('%', '') + ' điểm phần trăm so với ' + pl + '.'); });
    if (gap > 0.0005) weak.push('Tiến độ bình quân ' + pc(avg) + ' chưa đạt ngưỡng 50%.');
    f.procs.filter(q => num(q.v) < 0.5 && !noNeed(q) && !(q.x.p.kind === 'case' && q.r && num(q.r.u.need) > num(q.r.u.done))).forEach(q => weak.push('Thủ tục “' + q.x.p.short + '” mới đạt ' + pc(q.v) + '.'));
    cs.filter(q => q.r && num(q.r.u.need) > num(q.r.u.done)).forEach(q => weak.push('Thủ tục “' + q.x.p.short + '” còn ' + fmt(num(q.r.u.need) - num(q.r.u.done)) + '/' + fmt(q.r.u.need) + ' hồ sơ phải xử lý chưa hoàn thành.'));
    const rejHi = cs.filter(q => q.r && num(q.r.u.received) >= 3 && (num(q.r.u.received) - num(q.r.u.need)) / num(q.r.u.received) >= 0.5);
    rejHi.forEach(q => { const a = num(q.r.u.received), b = a - num(q.r.u.need); weak.push('Thủ tục “' + q.x.p.short + '” có ' + fmt(b) + '/' + fmt(a) + ' hồ sơ tiếp nhận bị từ chối (' + pc(b / a) + ').'); });
    if (f.dr && f.dr.r < 0.95) weak.push('Còn ' + fmt(num(f.dr.need) - num(f.dr.dn)) + ' đảng viên chưa nộp đảng phí (tỷ lệ đã nộp ' + rptPctD(f.dr.r) + ').');
    const noOw = f.procs.filter(q => !own(q)).map(q => '“' + q.x.p.short + '”'), noGu = f.procs.filter(q => !gdd(q)).map(q => '“' + q.x.p.short + '”');
    if (noOw.length) weak.push('Chưa phân công cán bộ phụ trách thủ tục: ' + noOw.join(', ') + '.');
    if (noGu.length) weak.push('Chưa hướng dẫn quy trình thực hiện thủ tục: ' + noGu.join(', ') + '.');
    const owners = [...new Set(cs.map(own).filter(Boolean))];
    if (cs.length > 1 && owners.length === 1 && pend > 0) weak.push('Cả ba thủ tục về hồ sơ do một cán bộ phụ trách (' + owners[0] + ') trong khi còn ' + fmt(pend) + ' hồ sơ tồn; cần xem xét tải công việc và cơ chế phối hợp.');
    if (!weak.length) weak.push('Chưa ghi nhận tồn tại, hạn chế đáng kể trên hệ thống trong kỳ báo cáo.');
    const head = ['Thủ tục', 'Tiến độ bình quân', ...(cmpOK ? ['Tiến độ ' + pl, 'Tăng/giảm (điểm phần trăm)'] : []), 'Hồ sơ tiếp nhận', 'Hồ sơ phải xử lý', 'Hồ sơ xử lý xong', 'Cán bộ phụ trách', 'Đã hướng dẫn', 'Trạng thái'];
    const rows = f.procs.map((q, qi) => { const u = q.r ? q.r.u : {}, isC = q.x.p.kind === 'case'; return [q.x.p.short, pc(q.v), ...(cmpOK ? [pc(v0s[qi]), sd(dd[qi])] : []), isC ? fmt(u.received || 0) : '—', isC ? fmt(u.need || 0) : '—', isC ? fmt(u.done || 0) : '—', String(u.owner || '').trim() || 'Chưa phân công', u.guided || 'Chưa', q.r ? q.r.st : '—']; });
    const rec = [];
    if (noOw.length) rec.push('«Phân công cán bộ phụ trách» đối với thủ tục: ' + noOw.join(', ') + '.');
    if (noGu.length) rec.push('«Hướng dẫn quy trình» thực hiện tới chi bộ, đảng viên đối với thủ tục: ' + noGu.join(', ') + '.');
    cs.filter(q => q.r && num(q.r.u.need) > num(q.r.u.done)).forEach(q => rec.push('Thủ tục «“' + q.x.p.short + '”»: xử lý dứt điểm ' + fmt(num(q.r.u.need) - num(q.r.u.done)) + '/' + fmt(q.r.u.need) + ' hồ sơ phải xử lý còn tồn; lập danh sách, phân loại theo thời hạn, ưu tiên hồ sơ sắp và đã quá hạn, không để quá thời hạn quy định.'));
    if (rejHi.length) rec.push('Rà soát nguyên nhân hồ sơ bị từ chối ở thủ tục ' + nq(rejHi) + '; hướng dẫn đảng viên hoàn thiện thành phần hồ sơ trước khi nộp.');
    if (f.dr && f.dr.r < 0.95) rec.push('Thu nộp đảng phí: đôn đốc ' + fmt(num(f.dr.need) - num(f.dr.dn)) + lu + ' đảng viên chưa nộp (tỷ lệ đã nộp ' + rptPctD(f.dr.r) + '); giao các chi bộ rà soát, hướng dẫn kê khai, duyệt hồ sơ và nộp đảng phí trên môi trường điện tử' + (yd ? '' : ' ngay trong ' + (f.D.multi ? f.D.multi.last : f.D.month)) + '.');
    if (fee && fee.r && num(fee.r.u.dvccreated) < num(fee.r.u.dvctotal)) rec.push('Hoàn tất tạo tài khoản dịch vụ công cho ' + fmt(num(fee.r.u.dvctotal) - num(fee.r.u.dvccreated)) + ' đảng viên còn thiếu.');
    if (fee && fee.r && num(fee.r.u.bankcreated) < num(fee.r.u.banktotal)) rec.push('Hoàn tất tạo tài khoản ngân hàng cho ' + fmt(num(fee.r.u.banktotal) - num(fee.r.u.bankcreated)) + ' đảng viên còn thiếu.');
    if (rec.length) rec.push('Cán bộ phụ trách thường xuyên theo dõi, cập nhật số liệu trên hệ thống; báo cáo kịp thời những vướng mắc để được chỉ đạo, tháo gỡ.');
    else if (avg < 0.5) rec.push('Tuyên truyền, hướng dẫn đảng viên thực hiện các thủ tục trên môi trường điện tử khi có nhu cầu; theo dõi và cập nhật đầy đủ số liệu trên hệ thống theo dõi.');
    else rec.push('Tiếp tục duy trì kết quả đã đạt, theo dõi và cập nhật đầy đủ số liệu trên hệ thống theo dõi.');
    /* kỳ nhiều tháng: bảng kết quả của đơn vị theo từng tháng */
    let mon = null;
    if (P && P.monthly && P.monthly.length) {
      const L = D2 => (f.D && f.D.multi ? f.D.multi.list.find(q => q.m === D2) : null);
      mon = { cap: 'Bảng 2. Kết quả theo từng tháng ' + inP(P), head: ['Tháng', 'Hồ sơ tiếp nhận', 'Hồ sơ phải xử lý', 'Hồ sơ xử lý xong', 'Đảng viên phải nộp', 'Đảng viên đã nộp', 'Tỷ lệ đã nộp đảng phí', 'Tiền đã nộp (đ)'],
        rows: P.monthly.map(x => { const S = k => x.procs.reduce((a, p) => { const u = p.units.find(z => z.unit === name); return a + num(u && u[k]); }, 0), q = L(x.m), d = q && q.by.get(name); return ['Tháng ' + x.m + (q && q.live ? ' (đến nay)' : ''), fmt(S('received')), fmt(S('need')), fmt(S('done')), d ? fmt(d.need) : '—', d ? fmt(d.dn) : '—', d ? rptPctD(d.r) : '—', d ? fmt(d.nop) : '—']; }) };
    }
    const sum = P && P.yearly ? root.YearSum.unitSection(P.yearly, name) : null;
    if (sum) sum.cap = 'Bảng ' + (mon ? 3 : 2) + '. ' + sum.cap;
    return { sum, mon, name, when, paras, secs, good, weak, head, rows, rec, f };
  }
  const bdh = t => esc(t).replace(/«/g, '<b>').replace(/»/g, '</b>'), nb = t => String(t).replace(/[«»]/g, '');
  const htmlCache = new WeakMap();
  const baseHtml = m => { let h = htmlCache.get(m); if (h == null) { h = orig.html(m); htmlCache.set(m, h); } return h; };
  function unitSection(m, c, forDoc) {
    const P = m.period, base = baseHtml(m);
    const hd = base.slice(base.indexOf('<div class="hd">'), base.indexOf('<div class="gap">'));
    const widths = c.head.length > 8 ? [1700, 750, 800, 850, 850, 850, 850, 1400, 700, 1000] : [1900, 800, 1000, 1000, 1000, 1700, 800, 1100];
    const num = n => String(n);
    const html = '<section class="page">\n' + hd + '<div class="gap"></div>\n<p class="t1">BÁO CÁO</p><p class="t2">tình hình thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử</p>' + (forDoc ? '<p class="t2"><b>' + esc(c.name) + '</b></p>' : '<h1 class="t2" style="font-size:inherit;line-height:inherit">' + esc(c.name) + '</h1>') + '<p class="t2">' + esc(c.when) + '</p>' + (P && P.range ? '<p class="meta" style="margin:0 0 1pt;font-size:12pt;color:#000">(' + esc(P.range) + (P.scope ? ';<br>' + esc(P.scope) : '') + ')</p>' : '') + '<p class="t2">-----</p>' + '<p class="meta" style="text-align:center">Xuất báo cáo lúc <span id="rptStamp">' + nowStamp() + '</span></p>' +
      '<h2>I. TÌNH HÌNH CHUNG</h2>' + c.paras.map(t => '<p class="i">' + bdh(t) + '</p>').join('') +
      '<p class="cap">Bảng 1. Kết quả thực hiện 04 thủ tục hành chính của ' + esc(c.name.length > 30 ? 'đơn vị' : c.name) + '</p>' + htmlTable(c.head, c.rows, widths) + (c.mon ? '<p class="cap">' + esc(c.mon.cap) + '</p>' + htmlTable(c.mon.head, c.mon.rows.map(r => r), [1300, 900, 900, 900, 950, 950, 950, 1300]).replace(/<td>/g, '<td class="c">') : '') +
      '<h2>II. KẾT QUẢ THỰC HIỆN TỪNG THỦ TỤC</h2>' + c.secs.map((x, i) => '<h3>' + (i + 1) + '. ' + esc(x.title) + '</h3>' + x.paras.map(t => '<p class="i">' + bdh(t) + '</p>').join('')).join('') +
      (c.sum ? '<h2>III. ' + esc(c.sum.title) + '</h2>' + c.sum.paras.map(t => '<p class="i">- ' + bdh(t) + '</p>').join('') + '<p class="cap">' + esc(c.sum.cap) + '</p>' + htmlTable(c.sum.head, c.sum.rows, [1300, 1000, 1200, 1400, 1300, 1200]).replace(/<td>/g, '<td class="c">') : '') +
      '<h2>' + (c.sum ? 'IV' : 'III') + '. ĐÁNH GIÁ CHUNG</h2><h3>1. Ưu điểm</h3>' + c.good.map(t => '<p class="i">- ' + bdh(t) + '</p>').join('') + '<h3>2. Tồn tại, hạn chế</h3>' + c.weak.map(t => '<p class="i">- ' + bdh(t) + '</p>').join('') +
      '<h2>' + (c.sum ? 'V' : 'IV') + '. ĐỀ XUẤT, KIẾN NGHỊ</h2>' + c.rec.map(t => '<p class="i">- ' + bdh(t) + '</p>').join('') +
      '<div class="sign"><div class="l"><u>Nơi nhận:</u><br><span>- Thường trực Tỉnh ủy (b/c);<br>- Văn phòng Tỉnh ủy;<br>- ' + esc(c.name) + ';<br>- Lưu.</span></div><div class="r"><div class="stamp">' + rptStampSvg() + '</div></div></div>' + (forDoc ? '' : root.rptWebFoot()) + '</section>';
    return forDoc ? html : html.replace(/<h([23])>/g, '<h$1 role="presentation">');
  }
  const nowStamp = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return z(d.getHours()) + ':' + z(d.getMinutes()) + ' ' + z(d.getDate()) + '/' + z(d.getMonth() + 1) + '/' + d.getFullYear(); };
  function unitSlug(name) { return fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function unitPage(m, name) {
    const c = unitContent(m, name); if (!c) return null;
    const base = root.rptHTML(m), pre = base.slice(0, base.indexOf('<section class="page">'));
    return { c, page: pre + unitSection(m, c) + '\n</body></html>' };
  }
  /* Word từng đơn vị: Word không hiểu grid/nth-child/@media, nên dựng khung hai cột bằng bảng và ghi kiểu thẳng vào từng ô */
  const WORD_CSS = '@page{size:A4;margin:2cm 2cm 2cm 3cm}@page Section1{size:21cm 29.7cm;margin:2cm 2cm 2cm 3cm;mso-footer-margin:1cm;mso-footer:f1}div.Section1{page:Section1}' +
    'body{font-family:"Times New Roman",Times,serif;font-size:13pt;line-height:120%;color:#000}p{margin:0 0 3pt}h2{margin:8pt 0 4pt;font-size:13.5pt;font-weight:bold;color:#8f0b12;page-break-after:avoid}h3{margin:4pt 0 3pt;font-size:13pt;font-weight:bold;page-break-after:avoid}' +
    'p.t1{margin:12pt 0 1pt;text-align:center;font-weight:bold;font-size:15pt}p.t2{margin:0 0 1pt;text-align:center;font-weight:bold}p.meta{margin:0 0 8pt;text-align:center;font-style:italic;font-size:11pt;color:#4a5566}p.i{text-indent:1cm;text-align:justify}p.cap{margin:4pt 0 3pt;font-weight:bold;font-size:12pt;page-break-after:avoid}p.sp{margin:0 0 3pt;font-size:6pt}';
  function wordBody(html) {
    const d = new DOMParser().parseFromString(html, 'text/html'), two = (a, b, w) => '<table width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse"><tr><td width="' + w + '%" valign="top" style="width:' + w + '%">' + a + '</td><td width="' + (100 - w) + '%" valign="top" style="width:' + (100 - w) + '%">' + b + '</td></tr></table>';
    const hd = d.querySelector('.hd'), sg = d.querySelector('.sign');
    if (hd) {
      const dt = hd.querySelector('i'), P0 = (t, st) => '<p style="margin:0;text-align:center;' + (st || '') + '">' + t + '</p>';
      hd.outerHTML = two(P0('TỈNH ỦY LÀO CAI', 'font-weight:bold;font-size:14pt') + P0('HỆ THỐNG THEO DÕI TTHC') + P0('*'), P0('<u>ĐẢNG CỘNG SẢN VIỆT NAM</u>', 'font-weight:bold;font-size:15pt') + P0('<i>' + esc(dt ? dt.textContent : '') + '</i>', 'margin-top:4pt'), 42);
    }
    if (sg) sg.outerHTML = two(sg.children[0].innerHTML, '<div style="text-align:center">' + sg.children[1].innerHTML + '</div>', 50);
    d.querySelectorAll('table.tb').forEach(t => {
      const n = t.querySelectorAll('col'), keep = t.classList.contains('kt'), rs = t.querySelectorAll('tr');
      t.setAttribute('border', '1'); t.setAttribute('cellspacing', '0'); t.setAttribute('cellpadding', '3'); t.setAttribute('width', '100%');
      t.setAttribute('style', 'width:100%;border-collapse:collapse;border:.5pt solid #b8c0cc');
      rs.forEach((tr, ri) => {
        tr.setAttribute('style', 'page-break-inside:avoid');
        [...tr.children].forEach((c, i) => {
          const th = c.tagName === 'TH', w = n[i] && n[i].style.width; if (w) c.setAttribute('width', w);
          c.setAttribute('valign', 'middle'); if (th) c.setAttribute('bgcolor', '#8f0b12'); else if (ri % 2 === 0) c.setAttribute('bgcolor', '#f4f6fa');
          c.setAttribute('style', (w ? 'width:' + w + ';' : '') + 'border:.5pt solid #b8c0cc;padding:1pt 3pt;' + (th ? 'background:#8f0b12' : ri % 2 === 0 ? 'background:#f4f6fa' : ''));
          c.innerHTML = '<p style="margin:0;text-align:center;line-height:110%;font-size:' + (th ? '9.5pt;color:#ffffff;font-weight:bold' : '10pt') + (keep && ri < rs.length - 1 ? ';page-break-after:avoid' : '') + '">' + c.innerHTML + '</p>';
        });
      });
    });
    return d.body.innerHTML;
  }
  function wordHtml(m, c) {
    const sec = unitSection(m, c, true).replace(/<svg[\s\S]*?<\/svg>/g, () => "<p style=\"margin:0;font:bold 14pt Arial;color:#1e8e3e;text-align:center\">✔ Signature Valid</p><p style=\"margin:0;font-size:10pt;text-align:center\">Ký bởi: <b style=\"color:#c00000\">HỆ THỐNG TỰ ĐỘNG</b></p><p style=\"margin:0;font-size:10pt;text-align:center\">Ngày ký: " + rptStampTime() + "</p>");
    return '\uFEFF<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>Báo cáo ' + esc(c.name) + '</title><style>' + WORD_CSS + '</style></head><body><div class="Section1">' + wordBody(sec) + '</div>' + root.rptWordFoot() + '</body></html>';
  }
  function unitWord(m, c, win) {
    root.rptDownload(new Blob([wordHtml(m, c)], { type: 'application/msword' }), 'bao-cao-' + unitSlug(c.name) + '_' + m.fileStamp + '.doc', win);
  }
  /* Tải toàn bộ báo cáo đơn vị trong tỉnh: mỗi đơn vị một file Word (.doc), gộp trong một file .zip */
  async function allUnitsZip(m, win, btn) {
    const names = m.ranking.map(r => r.unit).filter(Boolean), files = {}, used = new Set(), label = btn.textContent;
    btn.disabled = true;
    try {
      for (let i = 0; i < names.length; i++) {
        if (win.closed) return;
        const c = unitContent(m, names[i]); if (!c) continue;
        let fn = 'bao-cao-' + (unitSlug(c.name) || 'don-vi-' + (i + 1)); while (used.has(fn)) fn += '-' + (i + 1); used.add(fn);
        files[fn + '.doc'] = wordHtml(m, c);
        btn.textContent = 'Đang tạo ' + (i + 1) + '/' + names.length + '…';
        if (i % 3 === 2) await new Promise(r => setTimeout(r, 0));
      }
      if (!Object.keys(files).length) throw new Error('Không có báo cáo đơn vị nào để tải.');
      root.rptDownload(root.rptZip(files, 'application/zip'), 'bao-cao-cac-don-vi_' + m.fileStamp + '.zip', win);
    } catch (e) { console.error(e); win.alert('Không tải được: ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  /* PDF toàn bộ đơn vị: gộp báo cáo của mọi đơn vị trong một tài liệu (mỗi đơn vị một trang mới), mở hộp thoại in để lưu thành một file PDF */
  function allUnitsPdf(m, win, btn) {
    const names = m.ranking.map(r => r.unit).filter(Boolean).sort((a, b) => a.localeCompare(b, 'vi')), label = btn.textContent;
    const w2 = win.open('', '_blank'); if (!w2) { win.alert('Trình duyệt đang chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return; }
    try {
      btn.disabled = true; btn.textContent = 'Đang gộp ' + names.length + ' đơn vị…';
      const base = root.rptHTML(m), pre = base.slice(0, base.indexOf('<section class="page">')), at = pre.indexOf('<div class="bar">');
      const name = 'bao-cao-cac-don-vi_' + m.fileStamp;
      const head = (at < 0 ? pre : pre.slice(0, at)).replace(/<title>[\s\S]*?<\/title>/, '<title>' + name + '</title>');
      const bar = '<div class="bar"><b>📄 Báo cáo ' + names.length + ' đơn vị – ' + esc(m.period && m.period.label || '') + '</b><span class="sp"></span><input id="uq" type="search" placeholder="🔍 Tìm đơn vị…" autocomplete="off" title="Gõ tên đơn vị (không cần dấu), Enter hoặc bấm Tìm để tới đơn vị, bấm tiếp để sang kết quả kế" style="padding:5px 8px;border:1px solid #bbb;border-radius:5px;font-size:13px;width:170px"><button class="b-pdf" id="uqb" type="button">Tìm</button><span id="uqn" style="font-size:12px;margin:0 6px"></span><button class="b-pdf" type="button" onclick="window.print()">🖨 In / Lưu PDF</button><div class="tip">Chọn “Lưu dưới dạng PDF”, khổ A4, tắt mục “Đầu trang và chân trang”. Mỗi đơn vị bắt đầu một trang mới. Muốn có bookmark theo đơn vị: lưu PDF xong, mở <a href="bookmark-pdf.html" target="_blank">công cụ gắn bookmark</a>.</div></div>';
      let body = '', n = 0; const toc = [];
      for (const nm of names) { const c = unitContent(m, nm); if (!c) continue; n++; toc.push('<li><a href="#u-' + n + '">' + esc(c.name) + '</a></li>'); body += unitSection(m, c).replace('<section class="page">', '<section class="page" id="u-' + n + '">'); }
      if (!n) throw new Error('Không có báo cáo đơn vị nào.');
      const tocHtml = '<section class="page" id="muc-luc"><h1 class="t1" style="line-height:inherit">MỤC LỤC</h1><p class="t2" style="white-space:nowrap"><b>Báo cáo ' + n + ' đơn vị – ' + esc(m.period && m.period.label || '') + '</b></p><p class="meta" style="text-align:center;white-space:nowrap;font-size:10pt;margin:0 0 4pt">(xếp theo tên; bấm vào tên đơn vị để tới báo cáo)</p><ol style="columns:2;column-gap:24px;font-size:11pt;line-height:1.5;margin-top:12px">' + toc.join('') + '</ol>' + root.rptWebFoot() + '</section>';
      w2.document.open(); w2.document.write(head + bar + tocHtml + body + '<style>.hit{background:#fff3a3}@media print{.hit{background:none!important}}</style><script>(function(){var f=function(t){return String(t||\'\').normalize(\'NFD\').replace(/[\\u0300-\\u036f]/g,\'\').replace(/đ/g,\'d\').replace(/Đ/g,\'D\').toLowerCase()},q=document.getElementById(\'uq\'),n=document.getElementById(\'uqn\'),L=[].slice.call(document.querySelectorAll(\'#muc-luc li\')),H=[],k=-1;function mark(){var v=f(q.value).trim();H=[];k=-1;L.forEach(function(li){var ok=v&&f(li.textContent).indexOf(v)>=0;li.className=ok?\'hit\':\'\';if(ok)H.push(li)});n.textContent=!v?\'\':H.length?H.length+\' kết quả\':\'Không thấy\'}function next(){if(!H.length)return;k=(k+1)%H.length;n.textContent=(k+1)+\'/\'+H.length;var a=H[k].querySelector(\'a\'),t=a&&document.querySelector(a.getAttribute(\'href\'));if(t)t.scrollIntoView({behavior:\'smooth\',block:\'start\'})}q.addEventListener(\'input\',mark);q.addEventListener(\'keydown\',function(e){if(e.key===\'Enter\'){e.preventDefault();next()}});document.getElementById(\'uqb\').onclick=next})();<\/script>\n</body></html>'); w2.document.close();
      setTimeout(() => { try { w2.focus(); w2.print(); } catch (e) { /* người dùng bấm In thủ công */ } }, 800);
    } catch (e) { console.error(e); try { w2.close(); } catch (_) { /* đã đóng */ } win.alert('Không gộp được PDF: ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  /* PDF từng đơn vị (pdfmake tự lưu trong vendor/pdfmake), gộp trong một file .zip */
  const ASSET = (document.currentScript && document.currentScript.src) ? new URL('.', document.currentScript.src).href : location.href;
  const loadJs = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = new URL(u, ASSET).href; e.onload = ok; e.onerror = () => no(new Error('Không tải được ' + u)); document.head.appendChild(e); });
  let pdfLib = null;
  const needPdfLib = () => pdfLib || (pdfLib = (async () => { if (!root.pdfMake) { await loadJs('vendor/pdfmake/pdfmake.min.js'); await loadJs('vendor/pdfmake/vfs_fonts.js'); } if (!root.rptUnitPdfDoc) await loadJs('report-pdf.js?v=20261224a'); })().catch(e => { pdfLib = null; throw e; }));
  const pdfBytes = def => new Promise((ok, no) => { try { root.pdfMake.createPdf(def).getBuffer(b => ok(b instanceof Uint8Array ? b : new Uint8Array(b))); } catch (e) { no(e); } });
  async function allUnitsPdfZip(m, win, btn) {
    const names = m.ranking.map(r => r.unit).filter(Boolean), entries = [], used = new Set(), label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Đang tải bộ tạo PDF…';
    try {
      await needPdfLib();
      const base = baseHtml(m), dl = (base.match(/<p><i>([^<]*)<\/i><\/p>/) || [])[1] || '', P = m.period;
      const o = { dateLine: dl.replace(/&amp;/g, '&'), range: P && P.range ? P.range + (P.scope ? ';\n' + P.scope : '') : '', stamp: nowStamp(), signTime: rptStampTime() };
      for (let i = 0; i < names.length; i++) {
        if (win.closed) return;
        const c = unitContent(m, names[i]); if (!c) continue;
        let fn = 'bao-cao-' + (unitSlug(c.name) || 'don-vi-' + (i + 1)); while (used.has(fn)) fn += '-' + (i + 1); used.add(fn);
        entries.push({ name: fn + '_' + m.fileStamp + '.pdf', data: await pdfBytes(root.rptUnitPdfDoc(c, o)) });
        btn.textContent = 'Đang tạo PDF ' + (i + 1) + '/' + names.length + '…';
      }
      if (!entries.length) throw new Error('Không có báo cáo đơn vị nào để tải.');
      root.rptDownload(root.rptZipBytes(entries), 'bao-cao-pdf-cac-don-vi_' + m.fileStamp + '.zip', win);
    } catch (e) { console.error(e); win.alert('Không tạo được PDF: ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  const HELP_HTML = '<h3>Hướng dẫn lập báo cáo</h3><ol>' +
    '<li><b>Chọn kỳ báo cáo:</b> “Lũy kế đến nay”, “Theo tháng”, “Theo quý” hoặc “Theo năm”, rồi chọn tháng/quý và năm. Báo cáo tự lập lại ngay khi đổi lựa chọn.</li>' +
    '<li><b>Báo cáo toàn tỉnh hoặc một đơn vị:</b> để “Toàn tỉnh (tất cả đơn vị)” cho báo cáo chung. Muốn báo cáo riêng một đơn vị, gõ tên vào ô “Tìm đơn vị…” (không cần gõ dấu) rồi nhấn Enter, hoặc chọn trong danh sách.</li>' +
    '<li><b>Bấm “Lập báo cáo”</b> để lập lại bằng số liệu mới nhất sau khi vừa đồng bộ dữ liệu.</li>' +
    '<li><b>Xuất báo cáo đang xem:</b> “In / Lưu PDF”, “Word” hoặc “Excel” ở hàng “Xuất báo cáo này”. Khi in PDF: chọn khổ A4 và tắt mục “Đầu trang và chân trang” để không in ngày giờ, đường dẫn trình duyệt.</li>' +
    '<li><b>Xuất cho tất cả đơn vị:</b> bấm nút vàng, chọn PDF gộp một file, PDF từng đơn vị (.zip) hoặc Word từng đơn vị (.zip). Việc này mất vài phút, đừng đóng cửa sổ khi đang tạo.</li>' +
    '<li><b>Tổng kết năm:</b> chọn “Theo năm” rồi chọn năm. Báo cáo có thêm thứ hạng cao nhất, tháng tiến bộ nhất và số tháng đạt 100% đảng phí. Nút “Ảnh tổng kết năm” luôn có trên thanh: bấm vào, chọn năm và đơn vị để tải hoặc chép ảnh gửi Zalo.</li></ol>' +
    '<p class="hn">Lưu ý: báo cáo theo tháng lấy số liệu hồ sơ của chính tháng đó; ghi chú “Xuất báo cáo lúc” là thời điểm bạn mở báo cáo.</p>';
  const HELP_CSS = '.hbk{display:none;position:fixed;inset:0;z-index:50;background:rgba(15,25,40,.55);align-items:center;justify-content:center;padding:16px}.hbk.open{display:flex}.hbx{max-width:620px;max-height:86vh;overflow:auto;background:#fff;color:#1f2f45;border-radius:14px;padding:20px 26px 22px;box-shadow:0 20px 50px rgba(0,0,0,.35);font:14px/1.55 "Segoe UI",Arial,sans-serif}.hbx h3{margin:0 0 8px;font-size:17px;color:#8f0b12}.hbx ol{margin:0;padding-left:20px}.hbx li{margin:0 0 8px}.hbx .hn{margin:10px 0 0;font-size:12.5px;color:#5b6b80}.hbx button{margin-top:14px;height:34px;padding:0 18px;border:0;border-radius:9px;background:#8f0b12;color:#fff;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}@media print{.hbk{display:none!important}}';
  function addHelp(win) {
    const d = win.document, row = d.querySelector('.bar .xr'); if (!row || d.getElementById('rptHelpBtn')) return;
    const st = d.createElement('style'); st.textContent = HELP_CSS; d.head.appendChild(st);
    const bk = d.createElement('div'); bk.className = 'hbk'; bk.innerHTML = '<div class="hbx">' + HELP_HTML + '<button type="button">Đã hiểu</button></div>';
    d.body.appendChild(bk);
    const b = d.createElement('button'); b.type = 'button'; b.id = 'rptHelpBtn'; b.textContent = '❓ Hướng dẫn'; b.style.cssText = 'background:rgba(255,255,255,.12);color:#fff;box-shadow:inset 0 0 0 1px rgba(255,255,255,.55);margin-left:auto';
    b.onclick = () => bk.classList.add('open'); bk.onclick = e => { if (e.target === bk || e.target.tagName === 'BUTTON') bk.classList.remove('open'); };
    row.appendChild(b);
  }
  function addZipBtn(win, m) {
    const d = win.document, row = d.querySelector('.bar .xr'); if (!row || d.getElementById('rptBulkBtn')) return;
    const n = m.ranking.length, mk = (id, txt, tip, fn) => { const x = d.createElement('button'); x.type = 'button'; x.id = id; x.textContent = txt; x.title = tip; x.onclick = () => { box.classList.remove('open'); fn(x); }; return x; };
    const sep = d.createElement('span'); sep.className = 'xs';
    const box = d.createElement('div'); box.className = 'xm';
    const main = d.createElement('button'); main.type = 'button'; main.id = 'rptBulkBtn'; main.textContent = '📦 Xuất cho tất cả ' + n + ' đơn vị ▾'; main.title = 'Xuất báo cáo riêng của từng đơn vị trong tỉnh';
    const menu = d.createElement('div'); menu.className = 'xmenu';
    const h = d.createElement('div'); h.className = 'xh'; h.textContent = 'Chọn định dạng';
    menu.appendChild(h);
    menu.appendChild(mk('rptPdfAll', '🖨 PDF gộp một file (mỗi đơn vị một trang)', 'Gộp báo cáo của toàn bộ ' + n + ' đơn vị thành một file PDF, mỗi đơn vị một trang mới', x => allUnitsPdf(m, win, x)));
    menu.appendChild(mk('rptPdfZip', '⬇ PDF từng đơn vị (.zip)', 'Mỗi đơn vị một file PDF riêng, gộp trong một file nén; tên file theo tên đơn vị', x => allUnitsPdfZip(m, win, x)));
    menu.appendChild(mk('rptZipAll', '⬇ Word từng đơn vị (.zip)', 'Mỗi đơn vị một file Word riêng, gộp trong một file nén', x => allUnitsZip(m, win, x)));
    if (m.period && m.period.yearly) menu.appendChild(mk('rptYearZip', '🖼 Ảnh tổng kết năm từng đơn vị (.zip)', 'Mỗi đơn vị một ảnh tổng kết để gửi Zalo, gộp trong một file nén', x => allYearCards(m, win, x)));
    main.onclick = e => { e.stopPropagation(); box.classList.toggle('open'); };
    d.addEventListener('click', e => { if (!box.contains(e.target)) box.classList.remove('open'); });
    box.appendChild(main); box.appendChild(menu); row.appendChild(sep); row.appendChild(box);
  }
  /* Ảnh tổng kết năm của đơn vị: xem trước, tải về hoặc chép để dán vào Zalo */
  async function yearCard(m, name, win) {
    const d = win.document;
    try {
      const b = await root.YearSum.blob(await root.YearSum.card(m.period.yearly, name)), u = win.URL.createObjectURL(b), bk = d.createElement('div');
      bk.className = 'ycard'; bk.style.cssText = 'position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:14px;background:rgba(15,25,40,.75)';
      bk.innerHTML = '<style>@media print{.ycard{display:none!important}}.ycard button{height:38px;padding:0 16px;border:0;border-radius:9px;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer;background:#fff;color:#243247}</style><img alt="Ảnh tổng kết năm" src="' + u + '" style="max-width:100%;max-height:calc(100vh - 90px);border-radius:10px;min-height:0"><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button data-a="save">⬇ Tải ảnh</button><button data-a="copy">📋 Chép ảnh</button><button data-a="x">Đóng</button></div>';
      bk.onclick = e => {
        const a = e.target === bk ? 'x' : e.target.dataset.a;
        if (a === 'x') { bk.remove(); win.URL.revokeObjectURL(u); }
        if (a === 'save') root.rptDownload(b, 'tong-ket-nam-' + m.period.y + '_' + unitSlug(name) + '.png', win);
        if (a === 'copy') { const no = () => { e.target.textContent = 'Không chép được, hãy tải ảnh'; }; try { win.navigator.clipboard.write([new win.ClipboardItem({ 'image/png': b })]).then(() => { e.target.textContent = '✔ Đã chép'; }, no); } catch (_) { no(); } }
      };
      d.body.appendChild(bk);
    } catch (e) { console.error(e); win.alert('Không tạo được ảnh: ' + ((e && e.message) || e)); }
  }
  /* Thứ hạng từng tháng của một năm, nhớ lại 5 phút để bấm nhiều đơn vị không phải tải lại */
  const yearMem = new Map();
  /* fresh: bỏ bản nhớ, đọc lại hồ sơ và đảng phí từ Google Sheets (bảng xếp hạng cả năm dùng) */
  function yearData(y, fresh) {
    const c = yearMem.get(y); if (!fresh && c && Date.now() - c.at < 300000) return c.p;
    if (fresh) [...duesMemo.keys()].forEach(k => { if (k.startsWith(y + '-')) duesMemo.delete(k); });
    const p = loadSum03(y, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).then(q => q.list.length ? yearRanks(q.list, ymd(new Date())) : null);
    yearMem.set(y, { at: Date.now(), p }); const drop = () => { if ((yearMem.get(y) || {}).p === p) yearMem.delete(y); }; p.then(v => { if (!v) drop(); }, drop);
    return p;
  }
  /* Nút luôn hiện ở mọi kỳ báo cáo: chọn năm, đơn vị rồi tạo ảnh; đang xem báo cáo năm của một đơn vị thì tạo luôn */
  function addYearBtn(win, m) {
    const d = win.document, at = d.getElementById('rptXlsx'); if (!root.YearSum || !at || d.getElementById('rptYearImg')) return;
    const b = d.createElement('button'); b.type = 'button'; b.id = 'rptYearImg'; b.textContent = '🖼 Ảnh tổng kết năm'; b.style.cssText = 'background:#ffd76a;color:#5a3a02'; at.after(b);
    b.onclick = () => {
      const old = d.querySelector('.yask'); if (old) old.remove();
      const P = m.period || {}, Y = new Date().getFullYear(), un = d.getElementById('rptUnit'), cur = un ? un.value : '', y0 = P.y || Y, names = unitNames(), bk = d.createElement('div');
      if (P.yearly) yearMem.set(P.y, { at: Date.now(), p: Promise.resolve(P.yearly) });
      bk.className = 'yask'; bk.style.cssText = 'position:fixed;inset:0;z-index:55;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(15,25,40,.6)';
      bk.innerHTML = '<style>@media print{.yask{display:none!important}}.yask form{width:min(440px,100%);box-sizing:border-box;padding:20px 22px;border-radius:14px;background:#fff;color:#1f2f45;font:14px/1.5 "Segoe UI",Arial,sans-serif}.yask h3{margin:0 0 12px;font-size:17px;color:#8f0b12}.yask label{display:block;margin:0 0 10px;font-weight:600}.yask select,.yask input{display:block;box-sizing:border-box;width:100%;height:38px;margin-top:4px;padding:0 10px;border:1px solid #c6d0de;border-radius:8px;font:14px "Segoe UI",Arial,sans-serif;background:#fff;color:#1f2f45}.yask .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.yask button{height:38px;padding:0 16px;border:0;border-radius:9px;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer;background:#e9edf3;color:#243247}.yask button.p{background:#8f0b12;color:#fff}.yask button:disabled{opacity:.55;cursor:default}.yask .n{min-height:21px;margin:10px 0 0;font-size:13px;color:#5b6b80}</style>' +
        '<form><h3>Ảnh tổng kết năm</h3><label>Năm<select data-f="y">' + Array.from({ length: Math.max(1, Y - 2025) }, (_, i) => Y - i).map(v => '<option' + (v === y0 ? ' selected' : '') + '>' + v + '</option>').join('') + '</select></label><label>Đơn vị<input data-f="q" type="search" placeholder="Gõ tên để tìm, không cần dấu" autocomplete="off"><select data-f="u"></select></label><div class="r"><button class="p" type="submit">Tạo ảnh</button><button type="button" data-a="all">Tải ảnh tất cả ' + names.length + ' đơn vị (.zip)</button><button type="button" data-a="x">Đóng</button></div><p class="n" role="status"></p></form>';
      const f = k => bk.querySelector('[data-f=' + k + ']'), note = bk.querySelector('.n'), go = bk.querySelector('.p'), all = bk.querySelector('[data-a=all]');
      const fill = () => { const k = fold(f('q').value).trim(); f('u').innerHTML = names.filter(v => !k || fold(v).includes(k)).map(v => '<option' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>').join(''); };
      fill(); f('q').oninput = fill;
      const run = async job => {
        go.disabled = all.disabled = true; note.textContent = 'Đang tải số liệu các tháng, có thể mất khoảng 20 giây…';
        try { const y = Number(f('y').value), yearly = await yearData(y); if (win.closed) return; if (!yearly) { note.textContent = 'Năm ' + y + ' chưa có tháng nào đủ số liệu.'; return; } await job({ period: { y, yearly }, ranking: names.map(unit => ({ unit })) }); note.textContent = ''; }
        catch (e) { console.error(e); note.textContent = 'Không tạo được ảnh: ' + ((e && e.message) || e); }
        finally { go.disabled = all.disabled = false; }
      };
      const one = () => { const u = f('u').value; if (!u) { note.textContent = 'Không tìm thấy đơn vị, hãy gõ lại tên.'; return; } run(q => yearCard(q, u, win)); };
      bk.querySelector('form').onsubmit = e => { e.preventDefault(); one(); };
      all.onclick = () => run(q => { note.textContent = 'Đang tạo ảnh, đừng đóng cửa sổ này.'; return allYearCards(q, win, all); });
      bk.onclick = e => { if (e.target === bk || e.target.dataset.a === 'x') bk.remove(); };
      d.body.appendChild(bk);
      if (P.yearly && cur) one();
    };
  }
  async function allYearCards(m, win, btn) {
    const names = m.ranking.map(r => r.unit), out = [], used = new Set(), label = btn.textContent; btn.disabled = true;
    try {
      if (!root.rptZipBytes) await loadJs('report-pdf.js?v=20261224a');
      for (let i = 0; i < names.length; i++) {
        if (win.closed) return;
        if (!root.YearSum.unit(m.period.yearly, names[i])) continue;
        let fn = unitSlug(names[i]) || 'don-vi-' + (i + 1); while (used.has(fn)) fn += '-' + (i + 1); used.add(fn);
        out.push({ name: 'tong-ket-nam-' + m.period.y + '_' + fn + '.jpg', data: new Uint8Array(await (await root.YearSum.blob(await root.YearSum.card(m.period.yearly, names[i]), 'image/jpeg')).arrayBuffer()) });
        btn.textContent = 'Đang tạo ảnh ' + (i + 1) + '/' + names.length + '…';
      }
      root.rptDownload(root.rptZipBytes(out), 'anh-tong-ket-nam-' + m.period.y + '.zip', win);
    } catch (e) { console.error(e); win.alert('Không tạo được ảnh: ' + ((e && e.message) || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  function unitXlsx(m, c, win) {
    const T = v => ({ v, s: 4 }), H = v => ({ v, s: 3 }), L = String.fromCharCode(64 + c.head.length);
    const rows = [[{ v: 'BÁO CÁO TÌNH HÌNH THỰC HIỆN 04 THỦ TỤC HÀNH CHÍNH — ' + c.name.toUpperCase(), s: 1 }], [{ v: c.when + (m.period && m.period.range ? ' (' + m.period.range + (m.period.scope ? '; ' + m.period.scope : '') + ')' : ''), s: 2 }], [{ v: 'Nguồn số liệu: ' + m.source + ' · Xuất báo cáo lúc ' + nowStamp(), s: 8 }], [], c.head.map(H), ...c.rows.map(r => r.map(T)), [], ...(c.mon ? [[{ v: c.mon.cap, s: 7 }], c.mon.head.map(H), ...c.mon.rows.map(r => r.map(T)), []] : []), ...(c.sum ? [[{ v: c.sum.title, s: 7 }], ...c.sum.paras.map(t => [{ v: '- ' + nb(t), s: 8 }]), c.sum.head.map(H), ...c.sum.rows.map(r => r.map(T)), []] : []), ...c.paras.map(t => [{ v: nb(t), s: 8 }]), [], [{ v: 'Kết quả từng thủ tục', s: 7 }], ...[].concat(...c.secs.map(x => [[{ v: x.title, s: 7 }], ...x.paras.map(t => [{ v: nb(t), s: 8 }])])), [], [{ v: 'Ưu điểm', s: 7 }], ...c.good.map(t => [{ v: '- ' + nb(t), s: 8 }]), [{ v: 'Tồn tại, hạn chế', s: 7 }], ...c.weak.map(t => [{ v: '- ' + nb(t), s: 8 }]), [], [{ v: 'Đề xuất, kiến nghị', s: 7 }], ...c.rec.map(t => [{ v: '- ' + nb(t), s: 8 }])];
    const sheet = { name: 'Báo cáo đơn vị', rows, cols: c.head.length > 8 ? [30, 12, 14, 14, 16, 16, 16, 26, 14, 18] : [30, 12, 16, 16, 16, 26, 14, 18], freeze: 5, filter: 'A5:' + L + (5 + c.rows.length), merges: ['A1:' + L + '1', 'A2:' + L + '2', 'A3:' + L + '3'], heights: { 0: 30, 4: 36 } };
    root.rptDownload(root.rptXlsxBlob([sheet]), 'bao-cao-' + unitSlug(c.name) + '_' + m.fileStamp + '.xlsx', win);
  }

  /* ---------- Cửa sổ báo cáo + bộ chọn kỳ ---------- */
  /* đồng hồ đếm giây trong lúc chờ; t0 = lúc bấm nút. Mã chạy ngay trong cửa sổ báo cáo nên không bị trình duyệt làm chậm như tab nền */
  const waitClock = t0 => '<p class="wait" style="display:flex;align-items:center;gap:10px;margin:14px 0 0"><i style="flex:none;width:18px;height:18px;box-sizing:border-box;border:3px solid #f0d3d5;border-top-color:#b3111b;border-radius:50%;animation:rptspin .9s linear infinite"></i><span>Đã chạy <b id="rptSec" style="font-variant-numeric:tabular-nums;color:#b3111b">0 giây</b></span></p>' +
    '<p id="rptSlow" hidden style="margin:8px 0 0;color:#6b5a1e">Lâu hơn bình thường do mạng hoặc Google Sheets phản hồi chậm, vui lòng chờ thêm.</p><style>@keyframes rptspin{to{transform:rotate(360deg)}}</style>' +
    '<script>(function(t0){var id=setInterval(f,250);function f(){var e=document.getElementById("rptSec");if(!e){clearInterval(id);return}var s=Math.max(0,Math.floor((Date.now()-t0)/1000));e.textContent=s<60?s+" giây":Math.floor(s/60)+" phút "+(s%60)+" giây";if(s>=30)document.getElementById("rptSlow").hidden=false}f()})(' + Number(t0) + ')<\/script>';
  function msgPage(title, msg, t0) {
    return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>body{margin:0;background:#e9edf3;font:14px "Segoe UI",Arial,sans-serif;color:#1f2f45}.bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 18px;background:linear-gradient(110deg,#7d0c13,#b3111b 55%,#d0412b);color:#fff}' + PICKER_CSS +
      '.box{max-width:640px;margin:60px auto;padding:28px 32px;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(20,30,50,.15);line-height:1.6}</style></head><body><div class="bar"><b>📄 Báo cáo tiến độ 04 thủ tục hành chính</b>' + PICKER + '</div><div class="box"><b>' + esc(title) + '</b><p>' + esc(msg) + '</p>' + (t0 ? waitClock(t0) : '') + '</div></body></html>';
  }
  function bindPicker(win, per, unit) {
    const d = win.document, t = d.getElementById('rptType'), n = d.getElementById('rptNum'), y = d.getElementById('rptYear'), go = d.getElementById('rptApply'), un = d.getElementById('rptUnit');
    if (!t) return;
    const now = new Date(), Y = now.getFullYear(), cur = ty => ty === 'quarter' ? Math.floor(now.getMonth() / 3) + 1 : now.getMonth() + 1;
    y.innerHTML = Array.from({ length: Math.max(1, Y - 2025) }, (_, i) => Y - i).map(v => '<option value="' + v + '">Năm ' + v + '</option>').join('');
    const fill = () => {
      const ty = t.value; y.style.display = ty === 'all' ? 'none' : ''; n.style.display = ty === 'all' || ty === 'year' ? 'none' : '';
      n.innerHTML = ty === 'quarter' ? [1, 2, 3, 4].map(q => '<option value="' + q + '">Quý ' + ROMAN[q - 1] + '</option>').join('') : Array.from({ length: 12 }, (_, i) => '<option value="' + (i + 1) + '">Tháng ' + (i + 1) + '</option>').join('');
    };
    t.value = per.type; fill(); y.value = String(per.y || Y); n.value = String(per.n || cur(t.value));
    if (un) {
      const names = unitNames(), uq = d.getElementById('rptUnitQ');
      const fill = (q, keep) => { const k = fold(q).trim(), list = k ? names.filter(v => fold(v).includes(k)) : names; un.innerHTML = '<option value="">Toàn tỉnh (tất cả đơn vị)</option>' + list.map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>').join(''); if (keep != null) un.value = keep; return list; };
      fill('', unit || ''); un.onchange = () => apply();
      if (uq) {
        uq.oninput = () => { const list = fill(uq.value, ''); if (uq.value && list.length) un.selectedIndex = 1; };
        uq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const list = fill(uq.value, ''); if (list.length) { un.value = list[0]; apply(); } } };
      }
    }
    const apply = () => render(win, period(t.value, y.value, n.value), un ? un.value : '');   // đổi lựa chọn là lập lại ngay
    t.onchange = () => { fill(); n.value = String(cur(t.value)); apply(); };
    n.onchange = y.onchange = go.onclick = apply;
  }
  async function render(win, per, unit, t0) {
    let ctx = null;
    const write = html => { win.document.open(); win.document.write(html); win.document.close(); };
    {
      write(msgPage('Đang lập báo cáo ' + per.label + '…', 'Đang đọc số liệu lưu trữ đầu kỳ, cuối kỳ và số liệu đảng phí từ Google Sheets.', t0 || Date.now())); bindPicker(win, per, unit);
      try { await loadFirstDone().catch(() => { root.__firstDone = null; }); ctx = await context(per); } catch (e) { console.error(e); if (win.closed) return; write(msgPage('Không lập được báo cáo ' + per.label, (e && e.message) || String(e))); bindPicker(win, per, unit); return; }
      if (win.closed) return;
    }
    const m = root.buildReportModel(ctx);
    if (unit) {
      const up = unitPage(m, unit);
      if (up) {
        write(up.page); const dd = win.document;
        dd.getElementById('rptPrint').onclick = () => { const e = dd.getElementById('rptStamp'); if (e) e.textContent = nowStamp(); win.print(); };
        dd.getElementById('rptXlsx').onclick = () => { try { unitXlsx(m, up.c, win); } catch (e) { console.error(e); win.alert('Không xuất được Excel: ' + ((e && e.message) || e)); } };
        dd.getElementById('rptDocx').onclick = () => { try { unitWord(m, up.c, win); } catch (e) { console.error(e); win.alert('Không xuất được Word: ' + ((e && e.message) || e)); } };
        addYearBtn(win, m); addZipBtn(win, m); addHelp(win); bindPicker(win, per, unit); return;
      }
    }
    write(root.rptHTML(m));
    const d = win.document;
    d.getElementById('rptPrint').onclick = () => win.print();
    d.getElementById('rptXlsx').onclick = () => { try { root.exportReportXlsx(m, win); } catch (e) { console.error(e); win.alert('Không xuất được Excel: ' + ((e && e.message) || e)); } };
    d.getElementById('rptDocx').onclick = () => { try { root.exportReportDocx(m, win); } catch (e) { console.error(e); win.alert('Không xuất được Word: ' + ((e && e.message) || e)); } };
    addYearBtn(win, m); addZipBtn(win, m); addHelp(win); bindPicker(win, per, unit);
  }
  async function buildReport() {
    const win = window.open('', '_blank'); if (!win) { alert('Trình duyệt đang chặn cửa sổ báo cáo. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return; }
    const tStart = Date.now();
    if (!sheetsLastSyncedAt) {
      try { win.document.write('<!doctype html><meta charset="utf-8"><title>Đang đồng bộ số liệu…</title><div style="font:15px Segoe UI,Arial,sans-serif;width:max-content;max-width:90%;margin:60px auto">Đang đồng bộ số liệu từ Google Sheets…' + waitClock(tStart) + '</div>'); } catch (e) { /* cửa sổ đã đóng */ }
      const t0 = Date.now(); while (sheetsSyncBusy && Date.now() - t0 < 25000) await new Promise(r => setTimeout(r, 300));
      if (!sheetsLastSyncedAt) { try { await syncSheetsFromCloud(false); } catch (e) { console.error(e); } }
    }
    if (win.closed) return;
    const now = new Date();
    await render(win, period('month', now.getFullYear(), now.getMonth() + 1), null, tStart);   // mặc định: báo cáo tháng hiện tại
    win.focus();
  }
  const btn = document.getElementById('buildReport');
  if (btn) btn.onclick = buildReport;
  root.ReportPeriod = { period, context, render, buildReport, yearData, monthEnd, frozen };
})(window);
