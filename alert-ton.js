/* CẢNH BÁO HỒ SƠ TỒN trên Tổng quan: nút đỏ + popup danh sách đơn vị + nút "Chép Zalo".
 * Nguồn 1 (có sẵn): số liệu 03 thủ tục (tiếp nhận, từ chối, phải xử lý, hoàn thành) -> tỷ lệ từ chối cao, hồ sơ chưa xong.
 * Nguồn 2 (cần Apps Script HoSoChoXuLy.gs bản có action=hoso_ton): số hồ sơ chờ xử lý quá N ngày / quá hạn, chỉ là số đếm
 *   theo đơn vị, không có họ tên hay số định danh. Chưa có nguồn này thì popup chỉ hiện nguồn 1.
 * Nguồn 3: hồ sơ còn "đang xử lý" ở 3 tháng liền trước (tab "03 THANG mm-yyyy"), để hồ sơ tháng cũ chưa xong không bị bỏ sót.
 * Danh sách chia hai nhóm: còn hồ sơ tồn (nhiều nhất trước) và chỉ có hồ sơ bị từ chối.
 * KHÔNG có ngưỡng (28/12/2026): đơn vị còn từ 1 hồ sơ chưa xong là báo; mọi hồ sơ từ chối đều ghi ở cuối thẻ. days chỉ dùng cho nhãn "tồn quá N ngày". */
(function () {
  'use strict';
  var LSK = 'tthc.alertTon.cfg';
  var cfg = { days: 3 };
  try { localStorage.removeItem(LSK); } catch (e) {} /* bỏ ngưỡng riêng đã lưu trên máy từ bản cũ */
  var aged = null, prevM = [], prevErr = [], agedAt = '', agedFor = 0, sapD = 3, view = '', legOpen = false, ov = null, chip = null, query = '';

  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var fmt = function (n) { return Number(n || 0).toLocaleString('vi-VN'); };
  var pc2 = function (v) { return (v < 1 && Math.round(v * 10000) >= 10000 ? 99.99 : Math.round(v * 10000) / 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; };
  var short = function (u) { return String(u || '').replace(/^Đảng bộ (xã|phường)?\s*/i, '').trim() || u; };

  var total = function (x) { return x.pend.concat(x.prev).reduce(function (s, r) { return s + r.n; }, 0); };

  /* ---------- hồ sơ còn tồn ở các tháng trước ---------- */
  var SH03 = '1zWKZy2rMCsahX-f96bk9tMJuLcDp13OfKNcQq3T5oXA', PCOL = [['chinh-thuc', 1], ['tam-thoi', 4], ['nhan-xet', 7]];
  function prevKeys() { var d = new Date(), a = []; for (var i = 1; i <= 3; i++) { var q = new Date(d.getFullYear(), d.getMonth() - i, 1); if (q >= new Date(2026, 9, 1)) a.push({ m: q.getMonth() + 1, y: q.getFullYear() }); } return a; }
  function readPrev(k) {
    var tab = '03 THANG ' + ('0' + k.m).slice(-2) + '-' + k.y;
    return new Promise(function (res) {
      var cb = '__atPv' + k.y + k.m + '_' + Date.now(), s = document.createElement('script'), end = function (v) { clearTimeout(t); window[cb] = function () {}; s.remove(); res(v); };
      var t = setTimeout(function () { end(null); }, 20000);
      window[cb] = function (p) {
        var c0 = p && p.table && (p.table.cols || [])[0]; if (!c0 || String(c0.label || c0.id).trim() !== 'TEN DON VI') return end(null);
        var o = { m: k.m, y: k.y, at: '', by: {} };
        (p.table.rows || []).forEach(function (w) {
          var c = w.c || []; if (!c[0] || !c[0].v) return; var g = function (i) { return Number(c[i] && c[i].v) || 0; };
          o.by[norm(c[0].v)] = PCOL.map(function (q) { return { id: q[0], n: g(q[1]) }; }).filter(function (q) { return q.n > 0; });
          if (!o.at && c[10]) o.at = String(c[10].f || c[10].v || '');
        });
        end(o);
      };
      s.onerror = function () { end(null); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + SH03 + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=1&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  function loadPrev() {
    var K = prevKeys();
    return Promise.all(K.map(function (k) { return readPrev(k); })).then(function (L) {
      prevErr = [];
      prevM = L.map(function (o, i) { if (o) return o; var old = prevM.filter(function (q) { return q.m === K[i].m && q.y === K[i].y; })[0]; if (!old) prevErr.push(K[i].m); return old; }).filter(Boolean);   // tải lỗi thì giữ số lần đọc trước
    });
  }

  /* ---------- tính toán ---------- */
  function compute(all) {
    var map = {};
    var get = function (u) { return map[u] || (map[u] = { unit: u, rej: [], pend: [], prev: [], fin: [], old: [], late: [], age: [] }); };
    try {
      data.procedures.forEach(function (p) {
        if (p.kind !== 'case') return;
        p.units.forEach(function (u0) {
          var u = effU(p, u0), name = String(u.unit || '').trim(), rc = Number(u.received || 0), need = Number(u.need || 0), done = Number(u.done || 0);
          if (name) prevM.forEach(function (q) { (q.by[norm(name)] || []).forEach(function (z) { if (z.id === p.id) get(name).prev.push({ p: p.short || p.name, n: z.n, m: q.m, y: q.y }); }); });
          if (!name || rc <= 0) return;
          var rej = Math.max(0, rc - need), rate = rej / rc;
          if (rej > 0) get(name).rej.push({ p: p.short || p.name, rc: rc, rej: rej, rate: rate });
          var pend = Math.max(0, need - done);
          if (pend > 0) get(name).pend.push({ p: p.short || p.name, n: pend });
          else get(name).fin.push({ p: p.short || p.name, need: need, done: done });
        });
      });
    } catch (e) { console.error('alert-ton', e); }
    if (aged) {
      var keys = Object.keys(map);
      aged.forEach(function (r) {
        var k = norm(r.coQuan), hit = keys.find(function (x) { return norm(x) === k; }) || keys.find(function (x) { var a = norm(x); return a && (k.indexOf(a) >= 0 || a.indexOf(k) >= 0); });
        var name = hit;
        if (!name) {
          try { var all = []; data.procedures.forEach(function (p) { p.units.forEach(function (u) { all.push(String(u.unit || '')); }); }); name = all.find(function (x) { var a = norm(x); return a && (k === a || k.indexOf(a) >= 0 || a.indexOf(k) >= 0); }); } catch (e) {}
        }
        if (!name) return;
        if (r.quaN > 0) get(name).old.push({ p: r.tthc, n: r.quaN });
        if (r.quaHan > 0) get(name).late.push({ p: r.tthc, n: r.quaHan });
        if (r.tong > 0 && r.maxDays != null) get(name).age.push({ p: r.tthc, tong: r.tong, max: r.maxDays, con: r.conHan || 0, qua: r.quaHan || 0, sap: r.sapHan || 0 });
      });
    }
    return Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) { return all || x.rej.length || x.old.length || x.late.length || total(x) > 0; })
      .map(function (x) {
        var worst = x.rej.reduce(function (m, r) { return Math.max(m, r.rate); }, 0), oldN = x.old.reduce(function (s, r) { return s + r.n; }, 0), lateN = x.late.reduce(function (s, r) { return s + r.n; }, 0);
        x.sum = total(x); x.ton = x.sum > 0 || oldN > 0 || lateN > 0; x.score = x.ton ? 1e6 + x.sum * 100 + lateN * 3 + oldN * 2 : worst * 100; return x;
      }).sort(function (a, b) { return b.score - a.score || a.unit.localeCompare(b.unit, 'vi'); });
  }

  /* danh sách hiển thị: đơn vị cảnh báo + đơn vị đã xử lý xong hết (thẻ xanh, xếp theo tên) */
  function listAll() {
    var A = compute(), T = A.filter(function (x) { return x.ton; });
    var byName = function (a, b) { return a.unit.localeCompare(b.unit, 'vi'); };
    var L = T.concat(compute(true).filter(function (x) { return !x.ton && x.fin.length; }).sort(byName)), seen = {}, none = [];
    /* đủ 103 đơn vị: đơn vị không có hồ sơ nào trong tháng và không còn tồn tháng trước xếp cuối */
    L.forEach(function (x) { seen[norm(x.unit)] = 1; });
    try { data.procedures.forEach(function (p) { if (p.kind === 'case') p.units.forEach(function (u) { var n = String(u.unit || '').trim(), k = norm(n); if (n && !seen[k]) { seen[k] = 1; none.push({ unit: n, none: true, ton: false, sum: 0, rej: [], pend: [], prev: [], fin: [], old: [], late: [], age: [] }); } }); }); } catch (e) {}
    return L.concat(none.sort(byName));
  }

  /* đơn vị đang tồn (chưa xử lý xong) nhiều hồ sơ nhất, xét mọi đơn vị, không phụ thuộc ngưỡng cảnh báo */
  function topPending() {
    var sum = total, max = 0, list = [];
    compute(true).forEach(function (x) { var n = sum(x); if (n > max) { max = n; list = [x]; } else if (n && n === max) list.push(x); });
    list.sort(function (a, b) { return a.unit.localeCompare(b.unit, 'vi'); });
    return { n: max, list: list };
  }

  /* ---------- nút trên Tổng quan ---------- */
  var css = document.createElement('style'); css.id = 'alert-ton-css';
  css.textContent =
    '.at-bar{display:flex;align-items:center;justify-content:center;gap:9px;width:calc(100% - 52px);margin:8px 26px 0;padding:8px 14px;border:0;border-radius:14px;cursor:pointer;font-weight:800;font-size:13px;line-height:1.2;font-family:inherit;letter-spacing:.3px;color:#fff;background:linear-gradient(100deg,#b4161f,#d6281f 55%,#e8452c);box-shadow:0 6px 16px rgba(180,22,31,.28)}' +
    '.at-tk{font-weight:800;padding:3px 10px;border-radius:8px;background:rgba(255,255,255,.18);max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.at-tk:empty{display:none}.at-tk.fl{animation:atfl 3.2s both}@keyframes atfl{0%{opacity:0;transform:translateY(6px);background:#ffd34d;color:#8a1018}12%{opacity:1;transform:none;background:#ffd34d;color:#8a1018}28%{background:rgba(255,255,255,.18);color:#fff}88%{opacity:1}100%{opacity:.15}}.at-bar:hover{filter:brightness(1.07)}.at-bar i{width:9px;height:9px;border-radius:50%;background:#ffd34d;animation:atp 1.4s infinite}.at-bar.ok{background:linear-gradient(100deg,#1f9d63,#0d6e44);box-shadow:0 6px 16px rgba(20,120,70,.28)}.at-bar.ok i{animation:none;background:#c9ffdf}' +
    '@keyframes atp{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(1.5)}}' +
    '#alertTonOv .at-cfg{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:6px 14px;background:#fff4f2;border-bottom:1px solid #f1d3cf;font-size:12px;color:#7a1f1a}' +
    '#alertTonOv .at-cfg input{padding:3px 5px;border:1px solid #e0b4af;border-radius:6px;font-weight:700;font-size:12px;font-family:inherit}' +
    '#alertTonOv .at-cfg button,#alertTonOv .at-zalo{padding:5px 12px;border:0;border-radius:8px;font-weight:800;font-size:12px;font-family:inherit;cursor:pointer;color:#fff;background:#0068ff}' +
    '#alertTonOv #atReload{background:#169a4a}#alertTonOv #atReload:disabled{opacity:.7;cursor:default}' +
    '#alertTonOv .pu-dlg{width:min(1500px,97vw)}' +
    '#alertTonOv .at-list{overflow:auto;padding:10px 14px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-content:start;gap:10px;background:#f4f6fa}' +
    '@media(max-width:1199px){#alertTonOv .at-list{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:899px){#alertTonOv .at-list{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){#alertTonOv .at-list{grid-template-columns:1fr}}' +
    '#alertTonOv .at-g{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px;padding:8px 14px;border-radius:10px;background:#fff;border:1px solid #e6c3bf;font-size:12.5px;color:#41526b;line-height:1.4}#alertTonOv .at-g>b{font-size:14.5px;color:#a3141c}#alertTonOv .at-g strong{color:#172c4a;font-size:14px}#alertTonOv .at-g small{font-size:11.5px;color:#9a5a00}#alertTonOv .at-g.ok{margin-top:8px;background:#e6f7ee;border-color:#a9dcc0}#alertTonOv .at-g.ok>b{color:#0b6b41}' +
    '#alertTonOv .at-row{border:1px solid #dfe5ee;border-left:5px solid #e0a526;border-radius:10px;padding:8px 12px 9px;background:#fff;font-size:12.5px;line-height:1.35;color:#33445c;display:flex;flex-direction:column}#alertTonOv .at-row.md{border-left-color:#e8742c}#alertTonOv .at-row.hi{border-left-color:#c4161c}#alertTonOv .at-row.rj{border-left-color:#a9b5c6}#alertTonOv .at-row.ok{border-color:#bfe5d0;border-left-color:#169a5b;background:#f6fcf9}' +
    '#alertTonOv .at-h{display:flex;align-items:center;gap:8px;min-height:35px;margin-bottom:4px}@media(max-width:700px){#alertTonOv .at-h{min-height:0}}#alertTonOv .at-h b{flex:1;min-width:0;font-size:13.5px;line-height:1.25;color:#172c4a}#alertTonOv .at-h em{flex:none;min-width:34px;box-sizing:border-box;padding:2px 9px;border-radius:9px;text-align:center;font-style:normal;font-weight:800;font-size:17px;line-height:1.25;font-variant-numeric:tabular-nums;background:#fff1cf;color:#7a4b00}#alertTonOv .md .at-h em{background:#ffe0cc;color:#a33a00}#alertTonOv .hi .at-h em{background:#c4161c;color:#fff}#alertTonOv .ok .at-h em{background:#169a5b;color:#fff}' +
    '#alertTonOv .at-l{display:flex;align-items:baseline;gap:8px;padding:3px 0;border-top:1px solid #eef1f6}#alertTonOv .at-l span{flex:1;min-width:0}#alertTonOv .at-l small{display:block;font-size:11.5px;font-weight:700;color:#9a5a00;white-space:nowrap}#alertTonOv .at-l strong{font-size:14px;color:#172c4a;font-variant-numeric:tabular-nums}#alertTonOv .at-l.ok,#alertTonOv .at-l.ok strong{color:#0b7a49;font-weight:700}#alertTonOv .at-l.ok strong{font-size:12.5px}' +
    '#alertTonOv .at-r{margin-top:auto;padding-top:4px;border-top:1px dashed #d9dfe8;font-size:11.5px;color:#5b6b80}#alertTonOv .at-r i{font-style:normal;font-weight:700;margin-right:5px}#alertTonOv .at-r span:not(:last-child):after{content:"; "}#alertTonOv .at-r b{font-weight:700;color:#41526b}' +
    '#alertTonOv .at-top{grid-column:1/-1;display:flex;align-items:center;gap:8px 16px;padding:8px 14px;border-radius:10px;background:#fff0ee;border:1.5px solid #c4161c;border-left-width:7px;color:#33445c;font-size:13px;line-height:1.35}#alertTonOv .at-top .n{flex:none;padding:5px 14px 6px;border-radius:9px;background:#c4161c;color:#fff;text-align:center;font-size:11.5px;font-weight:700}#alertTonOv .at-top .n b{display:block;font-size:25px;line-height:1.05;font-weight:800;color:#fff}#alertTonOv .at-top em{display:block;font-style:normal;font-size:12px;font-weight:800;color:#b3131c}#alertTonOv .at-top p{margin:0}#alertTonOv .at-top .t{flex:1 1 0;min-width:0}#alertTonOv .at-top .t strong{font-size:16.5px;font-weight:800;color:#8d0f16}#alertTonOv .at-top .t span{white-space:nowrap}#alertTonOv .at-top .k{flex:1.35 1 0;min-width:0;padding-left:16px;border-left:1px solid #edb9b5}#alertTonOv .at-top .k em{color:#5a4336}#alertTonOv .at-top .k p{display:flex;flex-wrap:wrap;gap:1px 16px}#alertTonOv .at-top .k b{color:#b3131c;font-size:14.5px;font-weight:800}#alertTonOv .at-top small{font-size:12px;color:#5b6b80}@media(max-width:899px){#alertTonOv .at-top{flex-wrap:wrap}#alertTonOv .at-top .t{flex:1 1 200px}#alertTonOv .at-top .k{flex:1 1 100%;padding:6px 0 0;border-left:0;border-top:1px solid #edb9b5}}' +
    '#alertTonOv .at-lg{grid-column:1/-1;border:1px solid #c9d8ec;border-radius:10px;background:#f3f8ff;color:#33445c;font-size:13px;line-height:1.45}#alertTonOv .at-lg summary,#alertTonOv .at-lg>strong{display:block;padding:7px 14px;font-weight:800;color:#1b4b8f;cursor:pointer;list-style:none}#alertTonOv .at-lg summary::-webkit-details-marker{display:none}#alertTonOv .at-lg summary:after{content:"▾ bấm để xem";margin-left:8px;font-weight:600;font-size:12px;color:#5b6b80}#alertTonOv .at-lg[open] summary:after{content:"▴ thu gọn"}' +
    '#alertTonOv .at-lg ul{margin:0;padding:2px 14px 10px;list-style:none;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 24px}@media(max-width:899px){#alertTonOv .at-lg ul{grid-template-columns:1fr}}#alertTonOv .at-lg li{display:block}#alertTonOv .at-lg li>b{color:#172c4a;font-weight:800}#alertTonOv .at-lg li>b:after{content:": "}#alertTonOv .at-lg li>b.q{color:#c1121f}#alertTonOv .at-lg li>b.s{color:#c2410c}#alertTonOv .at-lg li>b.d{color:#0b7a49}#alertTonOv .at-lg em{font-style:normal;font-weight:800;padding:0 7px;border-radius:6px;background:#fff1cf;color:#7a4b00}#alertTonOv .at-lg em.md{background:#ffe0cc;color:#a33a00}#alertTonOv .at-lg em.hi{background:#c4161c;color:#fff}' +
    '#alertTonOv .pu-dlg{position:relative}#alertTonOv .at-ix{position:absolute;inset:0;z-index:6;display:flex;flex-direction:column;background:#eef2f7;color:#26374f;border-radius:inherit;overflow:hidden}#alertTonOv .ix-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:12px 16px;background:#24405f;color:#fff}#alertTonOv .ix-h b{font-size:17px}#alertTonOv .ix-h span{flex:1;font-size:12.5px;color:#d5e0ee}#alertTonOv .at-ix button{height:36px;padding:0 14px;border:1px solid #c5cfdd;border-radius:9px;background:#fff;color:#243247;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#alertTonOv .at-ix .g{background:#169a4a;border-color:#169a4a;color:#fff}#alertTonOv .at-ix .z{background:#0068ff;border-color:#0068ff;color:#fff}#alertTonOv .at-ix button[hidden],#alertTonOv .ix-t[hidden]{display:none}#alertTonOv .ix-t{padding:10px 16px;background:#e5f0ff;border-bottom:1px solid #b9d4fb;color:#123c7a;font-size:14px;line-height:1.45}#alertTonOv .ix-t a{margin-left:6px;color:#0057d6;font-weight:700}#alertTonOv .at-ix button:disabled{opacity:.6;cursor:default}' +
    '#alertTonOv .ix-c{display:flex;flex-wrap:wrap;gap:8px;padding:10px 16px;background:#fff;border-bottom:1px solid #d9e0ea}#alertTonOv .ix-c button[aria-pressed=true]{background:#a3141c;border-color:#a3141c;color:#fff}#alertTonOv .ix-l{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,400px),1fr));align-content:start;gap:16px;padding:16px}#alertTonOv .ix-l figure{margin:0;padding:10px;border-radius:12px;background:#fff;border:1px solid #d9e0ea}#alertTonOv .ix-l img{display:block;width:100%;height:auto;border-radius:6px}#alertTonOv .ix-l figcaption{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
    '#alertTonOv .at-g.no{margin-top:8px;background:#eef1f5;border-color:#cfd6e0}#alertTonOv .at-g.no>b{color:#46556a}#alertTonOv .at-t .sep.no td{background:#e6eaf0!important;color:#46556a}' +
    '#alertTonOv .at-tw{grid-column:1/-1;min-width:0;background:#fff;border:1px solid #d5dde8;border-radius:10px}#alertTonOv .at-t{width:100%;border-collapse:separate;border-spacing:0;font-size:13px;line-height:1.3;color:#26374f}#alertTonOv .at-t th{position:sticky;top:-10px;z-index:2;padding:6px 8px 4px;white-space:nowrap!important;background:#24405f;border-bottom:4px solid #24405f!important;color:#fff;font-size:12px;line-height:1.25;font-weight:800;text-align:center;vertical-align:middle}#alertTonOv .at-t th:first-child{border-radius:9px 0 0 0}#alertTonOv .at-t th:last-child{border-radius:0 9px 0 0}#alertTonOv .at-t th.p0{border-bottom-color:#5aa2ff!important}#alertTonOv .at-t th.p1{border-bottom-color:#2fd0c4!important}#alertTonOv .at-t th.p2{border-bottom-color:#b98cf5!important}' +
    '#alertTonOv .at-t td{white-space:normal!important;padding:3px 8px;height:34px;box-sizing:border-box;border-top:1px solid #e3e8f0;text-align:center;vertical-align:middle;font-variant-numeric:tabular-nums}#alertTonOv .at-t tbody tr:nth-child(even) td{background:#f6f8fb}#alertTonOv .at-t tbody tr:hover td{background:#fff6dc}#alertTonOv .at-t .u{text-align:left;font-weight:700;font-size:13.5px;color:#172c4a}#alertTonOv .at-t th.u{color:#fff;font-size:12px}#alertTonOv .at-t .n{color:#6b7a90;width:34px}#alertTonOv .at-t .z{font-style:normal;color:#b3bdca}' +
    '#alertTonOv .at-t em{display:inline-block;min-width:34px;box-sizing:border-box;padding:1px 8px;border-radius:8px;font-style:normal;font-weight:800;font-size:15px;background:#fff1cf;color:#7a4b00}#alertTonOv .at-t .md em{background:#ffe0cc;color:#a33a00}#alertTonOv .at-t .hi em{background:#c4161c;color:#fff}#alertTonOv .at-t .ok em{background:#169a5b;color:#fff}#alertTonOv .at-t .q{color:#c1121f;font-size:15px;font-weight:800}#alertTonOv .at-t .s{color:#c2410c;font-size:15px;font-weight:800}#alertTonOv .at-t .w{font-size:14px;font-weight:800}' +
    '#alertTonOv .at-t .c b{font-size:15px;font-weight:800;color:#172c4a}#alertTonOv .at-t .c small{display:block;font-size:11.5px;color:#5b6b80;white-space:nowrap}#alertTonOv .at-t .d{color:#0b7a49;font-weight:700;font-size:12.5px;white-space:nowrap}#alertTonOv .at-t .c{width:132px}#alertTonOv .at-t td.w0{white-space:nowrap!important}#alertTonOv .at-t td.lt{background:#fde3e3!important}#alertTonOv .at-t .r{width:215px;text-align:left;font-size:12px;color:#4d5d73}#alertTonOv .at-t th.r{color:#fff}#alertTonOv .at-t .r span{display:block;white-space:nowrap}#alertTonOv .at-t .sep td{background:#dff4e8!important;color:#0b6b41;font-weight:800;text-align:left;padding:8px 12px}' +
    '@media(max-width:899px){#alertTonOv .at-tw{overflow-x:auto}#alertTonOv .at-t{min-width:900px}#alertTonOv .at-t th{position:static}}#alertTonOv #atView{background:#24405f}' +
    '#alertTonOv .at-g .qh{color:#c1121f!important;font-weight:800}#alertTonOv .at-g .sh{color:#c2410c!important;font-weight:800!important}' +
    /* mỗi thủ tục một ô màu riêng: chính thức xanh dương, tạm thời xanh ngọc, nhận xét tím */
    '#alertTonOv .p0{--p:#1f63c6;--pb:#edf4fe}#alertTonOv .p1{--p:#0b7f79;--pb:#e8f7f5}#alertTonOv .p2{--p:#7440bd;--pb:#f5effd}' +
    '#alertTonOv .at-p{margin-top:6px;padding:6px 9px 7px;border-radius:8px;border-left:4px solid var(--p,#5b6b80);background:var(--pb,#f3f5f9)}#alertTonOv .at-pt{display:flex;align-items:baseline;gap:8px}#alertTonOv .at-pt b{flex:1;min-width:0;font-size:13.5px;font-weight:800;color:var(--p,#33445c)}#alertTonOv .at-pt strong{font-size:17px;line-height:1.2;font-weight:800;color:#172c4a;font-variant-numeric:tabular-nums}' +
    '#alertTonOv .at-p small{display:block;margin-top:4px;font-size:12px;font-weight:600;color:#41526b}' +
    '#alertTonOv .at-c{display:flex;flex-wrap:wrap;gap:4px 5px;margin-top:4px}#alertTonOv .at-c span{padding:1px 7px;border-radius:7px;font-size:12px;line-height:1.35;font-weight:600;white-space:nowrap;background:#fff;color:#33445c;border:1px solid #cfd8e4}#alertTonOv .at-c b{font-size:13px;font-weight:800}#alertTonOv .at-c .q{background:#d11a22;color:#fff;border-color:#d11a22}#alertTonOv .at-c .s{background:#ffe3c7;color:#9a3a00;border-color:#f3b885}' +
    '#alertTonOv .at-d:before{content:"";display:inline-block;width:9px;height:9px;margin-right:6px;border-radius:3px;background:var(--p,#5b6b80)}#alertTonOv .at-p+.at-l,#alertTonOv .at-l+.at-p{margin-top:6px}#alertTonOv .at-p+.at-r,#alertTonOv .at-l+.at-r{margin-top:auto}#alertTonOv .at-r{padding-top:7px;border-top:0}' +
    '#alertTonOv .at-sync{margin-left:auto;padding:5px 12px;border-radius:16px;font-size:12px;font-weight:800;background:#eef2f7;color:#41526b;white-space:nowrap}#alertTonOv .at-sync.ok{background:#e3f6ec;color:#0d6e44}#alertTonOv .at-sync.warn{background:#fff3d6;color:#8a5a00}#alertTonOv .at-sync.bad{background:#fde4e4;color:#a11a1a}' +
    '#alertTonOv .at-find{position:relative;display:inline-flex;align-items:center;flex:0 1 250px;min-width:190px}#alertTonOv .at-find input{width:100%;padding:5px 28px 5px 10px;text-align:left;border-radius:8px;background:#fff}#alertTonOv .at-find button{position:absolute;right:3px;width:22px;height:22px;padding:0;border-radius:50%;background:#d9a29c;line-height:1}#alertTonOv .at-find button[hidden]{display:none}@media(max-width:700px){#alertTonOv .at-find{flex:1 1 100%}#alertTonOv .at-find input{font-size:16px}}' +
    '#alertTonOv .at-note{padding:6px 14px 10px;font-size:11.5px;color:#6b7a90}' +
    '@media(max-width:760px){.at-bar{width:calc(100% - 28px);margin:8px 14px 0;font-size:12px}}#alertTonOv .at-cfg{gap:6px 10px}@media(min-width:1100px){#alertTonOv .at-cfg{flex-wrap:wrap;gap:7px 9px;white-space:nowrap}#alertTonOv .at-cfg label{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}#alertTonOv .at-find{flex:1 1 200px;min-width:120px}#alertTonOv .at-cfg button{flex:0 0 auto;padding:5px 10px}#alertTonOv .at-sync{flex:0 0 auto;padding:5px 10px;font-size:11.5px}}';
  document.head.appendChild(css);

  function mountChip() {
    if (chip && chip.isConnected) return true;
    var host = document.getElementById('adStrip');
    if (!host || !host.parentNode) return false;
    chip = document.createElement('button'); chip.type = 'button'; chip.className = 'at-bar'; chip.id = 'alertTonChip';
    chip.title = 'Đơn vị có tỷ lệ từ chối cao, hồ sơ tồn quá hạn hoặc nhiều hồ sơ chưa xong';
    chip.innerHTML = '<i></i><span>Cảnh báo hồ sơ tồn - Trực tuyến</span><b class="at-tk"></b>';
    chip.onclick = open;
    host.parentNode.insertBefore(chip, host.nextSibling);
    return true;
  }
  function refreshChip() {
    if (!mountChip()) return;
    var all = compute(), nT = all.filter(function (x) { return x.ton; }).length, n = all.length;
    chip.classList.toggle('ok', nT === 0);
    chip.querySelector('span').textContent = nT ? 'Cảnh báo hồ sơ tồn - Trực tuyến · ' + fmt(nT) + ' đơn vị còn tồn' : '✓ Đã xử lý xong, không còn hồ sơ tồn';
    tkItems = n ? compute().filter(function (x) { return x.ton; }).map(tkText) : []; var tp = topPending(); if (n && tp.n) tkItems.unshift('Tồn nhiều nhất: ' + short(tp.list[0].unit) + (tp.list.length > 1 ? ' và ' + (tp.list.length - 1) + ' đơn vị khác' : '') + ' – ' + fmt(tp.n) + ' hồ sơ'); if (!tkItems.length) { var t0 = chip.querySelector('.at-tk'); if (t0) t0.textContent = ''; }
    if (tkItems.length && !tkTimer) { tkIdx = 0; tkShow(); tkTimer = setInterval(tkShow, 3200); }
  }
  var tkItems = [], tkIdx = 0, tkTimer = null;
  function tkText(x) {
    var nm = (typeof short === 'function' ? short(x.unit) : x.unit), t;
    var sum = function (arr) { return arr.reduce(function (s, r) { return s + r.n; }, 0); };
    if (x.late.length) t = 'quá hạn ' + sum(x.late) + ' hồ sơ';
    else if (x.old.length) t = 'tồn quá ' + cfg.days + ' ngày: ' + sum(x.old) + ' hồ sơ';
    else { var ps = x.pend.concat(x.prev).sort(function (a, b) { return b.n - a.n; }); t = 'chưa xong ' + sum(ps) + ' hồ sơ · ' + ps.map(function (r) { return r.p + (r.m ? ' tháng ' + r.m : '') + ': ' + r.n; }).join(', '); }
    return nm + ' – ' + t;
  }
  function tkShow() {
    if (!chip || !chip.isConnected || !tkItems.length) return;
    var el = chip.querySelector('.at-tk'); if (!el) return;
    el.textContent = tkItems[tkIdx % tkItems.length]; tkIdx++;
    el.classList.remove('fl'); void el.offsetWidth; el.classList.add('fl');
  }

  /* ---------- popup ---------- */
  function monthLabel() { var d = new Date(); return 'tháng ' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
  function build() {
    if (ov) return;
    ov = document.createElement('div'); ov.className = 'pu-ov'; ov.id = 'alertTonOv';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'atTitle');
    ov.innerHTML = '<section class="pu-dlg"><button type="button" class="pu-x" aria-label="Đóng" data-at-close>×</button>' +
      '<header class="pu-head"><div class="pu-ttl"><small>Cần đôn đốc</small><h2 id="atTitle">Cảnh báo hồ sơ tồn - Trực tuyến</h2></div><div class="pu-avg"><b id="atNum">0</b><span>đơn vị còn tồn</span></div></header>' +
      '<div class="at-cfg"><span class="at-find"><input id="atFind" type="text" placeholder="🔍 Tìm đơn vị…" aria-label="Tìm đơn vị" autocomplete="off"><button type="button" id="atFindX" title="Xóa tìm kiếm" aria-label="Xóa tìm kiếm" hidden>×</button></span><button type="button" id="atReload" title="Tải lại số 03 thủ tục và số hồ sơ tồn mới nhất">⟳ Làm mới</button><button type="button" id="atView" title="Đổi cách hiển thị: bảng hoặc thẻ">Xem dạng thẻ</button><button type="button" class="at-zalo" id="atImg" style="background:#7b2cbf" title="Xuất toàn bộ danh sách thành một file ảnh PNG">🖼 Xuất ảnh</button><span class="at-sync" id="atSync">Đang đọc giờ đồng bộ…</span></div>' +
      '<div class="at-list" id="atList"></div><div class="at-note" id="atNote"></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-at-close]')) close(); });
    var find = ov.querySelector('#atFind'), findX = ov.querySelector('#atFindX');
    function setQuery(v) { query = v; findX.hidden = !v; render(); ov.querySelector('#atList').scrollTop = 0; }
    find.oninput = function () { setQuery(find.value); };
    findX.onclick = function () { find.value = ''; setQuery(''); find.focus(); };
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !ov.classList.contains('open')) return; if (query) { find.value = ''; setQuery(''); } else close(); });
    ov.querySelector('#atImg').onclick = openImg;
    ov.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('at-lg')) legOpen = e.target.open; }, true);
    ov.querySelector('#atView').onclick = function () { view = isTab() ? 'the' : 'bang'; render(); ov.querySelector('#atList').scrollTop = 0; };
    ov.querySelector('#atReload').onclick = reloadAll;
  }
  /* Làm mới: tải lại số 03 (tháng hiện tại) + số hồ sơ tồn theo ngày nộp rồi vẽ lại */
  var reloading = false;
  /* Tự làm mới mỗi 2 phút (chỉ khi tab đang hiện): tải lại số 03 + hồ sơ tồn, vẽ lại popup nếu đang mở */
  function autoRefresh() {
    if (reloading || document.hidden) return; reloading = true;
    var p03 = typeof window.__reload03 === 'function' ? window.__reload03().catch(function () { return false; }) : Promise.resolve(false);
    Promise.all([p03, loadAged(), loadSync(), loadPrev()]).then(function () {
      refreshChip(); if (ov && ov.classList.contains('open')) render();
    }).catch(function () {}).then(function () { reloading = false; });
  }
  function reloadAll() {
    if (reloading) return; reloading = true;
    var b = ov.querySelector('#atReload'), old = '⟳ Làm mới'; b.disabled = true; b.textContent = 'Đang tải…';
    var p03 = typeof window.__reload03 === 'function' ? window.__reload03().catch(function () { return false; }) : Promise.resolve(false);
    Promise.all([p03, loadAged(), loadSync(), loadPrev()]).then(function (r) {
      render(); refreshChip();
      b.textContent = r[0] ? 'Đã làm mới ✓' : 'Đã làm mới (03 chưa đổi)';
    }).catch(function () { b.textContent = 'Không tải được'; }).then(function () {
      setTimeout(function () { b.textContent = old; b.disabled = false; reloading = false; }, 1800);
    });
  }
  /* cộng số tồn theo thủ tục: [{p, n, m: {tháng cũ: số}}] */
  function byProc(list) {
    var o = {}, get = function (p) { return o[p] || (o[p] = { p: p, n: 0, m: {} }); };
    list.forEach(function (x) { x.pend.forEach(function (r) { get(r.p).n += r.n; }); x.prev.forEach(function (r) { var q = get(r.p); q.n += r.n; q.m[r.m] = (q.m[r.m] || 0) + r.n; }); });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(byOrder);
  }
  /* thứ tự thủ tục cố định ở mọi thẻ: chính thức, tạm thời, nhận xét nơi cư trú */
  function pIdx(p) { var L = []; try { L = data.procedures.map(function (q) { return q.short || q.name; }); } catch (e) {} return L.indexOf(p); }
  function byOrder(a, b) { return pIdx(a.p) - pIdx(b.p); }
  /* tách số tồn theo tháng: "Tháng 11: 3 hồ sơ · Tháng 12: 2 hồ sơ"; chỉ ghi khi có hồ sơ của tháng trước */
  var oldM = function (q, w) { var K = Object.keys(q.m), o = K.reduce(function (a, k) { return a + q.m[k]; }, 0); if (!K.length) return ''; return prevM.slice().reverse().filter(function (p) { return q.m[p.m]; }).map(function (p) { return 'Tháng ' + p.m + ': ' + fmt(q.m[p.m]) + w; }).concat(q.n > o ? ['Tháng ' + (new Date().getMonth() + 1) + ': ' + fmt(q.n - o) + w] : []).join(' · '); };
  /* dải cảnh báo đơn vị tồn nhiều nhất và 4 đơn vị kế tiếp; đang tìm đơn vị thì ẩn */
  function topBar(A, S) {
    if (norm(query) || A.length < 2) return '';
    var qh = function (x) { return x.late.reduce(function (a, r) { return a + r.n; }, 0); }, L = A.slice().sort(function (a, b) { return b.sum - a.sum || qh(b) - qh(a) || a.unit.localeCompare(b.unit, 'vi'); });
    var F = L.filter(function (x) { return x.sum === L[0].sum; }), n = L[0].sum, show = F.slice(0, 3), T = L.slice(show.length, 5), five = L.slice(0, 5).reduce(function (a, x) { return a + x.sum; }, 0);
    var one = function (x) { var m = x.age.reduce(function (a, r) { return Math.max(a, r.max); }, 0), q = qh(x), w = []; if (q) w.push(fmt(q) + ' quá hạn'); if (m) w.push('chờ lâu nhất ' + fmt(m) + ' ngày'); return '<strong>' + esc(x.unit) + '</strong>' + (w.length ? ' <span>(' + w.join(', ') + ')</span>' : ''); };
    return '<div class="at-top" role="status"><div class="n"><b>' + fmt(n) + '</b>hồ sơ</div><div class="t"><em>⚠ Tồn nhiều nhất' + (F.length > 1 ? ' (' + F.length + ' đơn vị bằng nhau)' : '') + '</em><p>' + show.map(one).join('; ') + (F.length > 3 ? ' và ' + (F.length - 3) + ' đơn vị khác' : '') + '</p></div>' +
      (T.length ? '<div class="k"><em>Tiếp theo</em><p>' + T.map(function (x) { return '<span>' + esc(x.unit.replace(/^Đảng bộ /, '').replace(/^./, function (c) { return c.toUpperCase(); })) + ' <b>' + fmt(x.sum) + '</b></span>'; }).join('') + '</p>' + (L.length > 5 ? '<small>5 đơn vị này còn ' + fmt(five) + '/' + fmt(S) + ' hồ sơ, chiếm ' + pc2(five / S) + ' toàn tỉnh</small>' : '') + '</div>' : '') + '</div>';
  }
  function rowsHtml(list) {
    var A = list.filter(function (x) { return x.ton; }), B = list.filter(function (x) { return !x.ton && !x.none; }), N = list.filter(function (x) { return x.none; }), P = byProc(A), S = A.reduce(function (s, x) { return s + x.sum; }, 0), Q = A.reduce(function (s, x) { return s + x.late.reduce(function (a, r) { return a + r.n; }, 0); }, 0), G = A.reduce(function (s, x) { return s + x.age.reduce(function (a, r) { return a + r.sap; }, 0); }, 0);
    var top = topBar(A, S) + (A.length ? '<div class="at-g"><b>' + fmt(S) + ' hồ sơ chưa xong ở ' + fmt(A.length) + ' đơn vị</b>' + (Q ? '<span class="qh">trong đó ' + fmt(Q) + ' hồ sơ quá hạn</span>' : '') + (G ? '<span class="sh">' + fmt(G) + ' hồ sơ sắp hết hạn trong ' + sapD + ' ngày</span>' : '') + P.map(function (q) { var t = oldM(q, ''); return '<span class="at-d p' + pIdx(q.p) + '">' + esc(q.p) + ' <strong>' + fmt(q.n) + '</strong>' + (t ? ' <small>(' + t + ')</small>' : '') + '</span>'; }).join('') + '</div>' : '');
    top += '<details class="at-lg"' + (legOpen ? ' open' : '') + '><summary>ⓘ Chú thích: cách đọc bảng này</summary>' + legend() + '</details>';
    if (isTab()) return top + tableHtml(A, B, N);
    return top + A.map(card).join('') +
(B.length ? '<div class="at-g ok"><b>✓ Đã xử lý xong, không còn hồ sơ tồn: ' + fmt(B.length) + ' đơn vị</b></div>' + B.map(card).join('') : '') +
(N.length ? '<div class="at-g no"><b>' + noneT() + ': ' + fmt(N.length) + ' đơn vị</b></div>' + N.map(card).join('') : '');
  }
  /* chú thích cách đọc: trên trang bấm để mở, trong ảnh xuất in sẵn ở cuối */
  function legend() {
    var m = new Date().getMonth() + 1, li = function (k, t) { return '<li>' + k + '<span>' + t + '</span></li>'; };
    return '<ul>' +
      li('<b>Chưa xong</b>', 'Hồ sơ đang xử lý, chờ bổ sung giấy tờ hoặc chờ xác nhận rút, gồm cả hồ sơ tháng trước chưa xong. Màu ô: <em class="hi">đỏ</em> từ 20 hồ sơ, <em class="md">cam</em> từ 10 đến 19, <em>vàng</em> dưới 10.') +
      li('<b class="q">Quá hạn</b>', 'Hồ sơ chưa xong và đã qua hạn xử lý ghi trên hệ thống gqtthc. Cần xử lý trước.') +
      li('<b class="s">Sắp hết hạn</b>', 'Hồ sơ chưa xong, còn không quá ' + sapD + ' ngày là hết hạn.') +
      li('<b>Chờ lâu nhất</b>', 'Số ngày đã chờ, tính từ ngày nộp, của hồ sơ cũ nhất chưa xong.') +
      li('<b>Tháng 11: 3 · Tháng 12: 2</b>', 'Ví dụ: còn 3 hồ sơ của tháng 11 và 2 hồ sơ của tháng 12 chưa xong.') +
      li('<b class="d">✓ 6/6</b>', 'Ví dụ: phải xử lý 6 hồ sơ, đã xong cả 6.') +
      li('<b>Từ chối 3/13</b>', 'Ví dụ: tiếp nhận 13 hồ sơ trong tháng ' + m + ', từ chối 3. Hồ sơ từ chối không tính là chưa xong.') +
      li('<b>Dấu –</b>', 'Không có hồ sơ. Số của mỗi đơn vị gồm cả các tổ chức đảng trực thuộc.') + '</ul>';
  }
  function noneT() { return 'Không phát sinh hồ sơ trong tháng ' + (new Date().getMonth() + 1); }
  /* dạng bảng (mặc định trên máy tính) hoặc dạng thẻ (mặc định trên điện thoại); nút chuyển chỉ có tác dụng trong lần mở trang */
  function isTab() { return view ? view === 'bang' : window.innerWidth >= 900; }
  function tableHtml(A, B, N) {
    var P = []; try { P = data.procedures.filter(function (p) { return p.kind === 'case'; }).map(function (p) { return p.short || p.name; }); } catch (e) {}
    var add = function (L, k) { return L.reduce(function (a, r) { return a + (r[k] || 0); }, 0); }, no = '<i class="z">–</i>';
    var row = function (x, i) {
      var q = byProc([x]), late = add(x.late, 'n'), sap = add(x.age, 'sap'), max = x.age.reduce(function (a, r) { return Math.max(a, r.max); }, 0);
      return '<tr class="' + (x.none ? 'no' : x.ton ? x.sum >= 20 ? 'hi' : x.sum >= 10 ? 'md' : 'lo' : 'ok') + '"><td class="n">' + (i + 1) + '</td><td class="u">' + esc(x.unit) + '</td><td>' + (x.sum ? '<em>' + fmt(x.sum) + '</em>' : x.none ? no : '<em>✓</em>') + '</td><td' + (late ? ' class="lt"' : '') + '>' + (late ? '<b class="q">' + fmt(late) + '</b>' : no) + '</td><td>' + (sap ? '<b class="s">' + fmt(sap) + '</b>' : no) + '</td><td class="w0">' + (x.ton && x.age.length ? '<b class="w">' + fmt(max) + '</b> ngày' : no) + '</td>' +
        P.map(function (p) {
          var a = q.filter(function (r) { return r.p === p; })[0], f = x.fin.filter(function (r) { return r.p === p && r.need > 0; })[0];
          if (!a) return '<td class="c">' + (f ? '<span class="d">✓ ' + fmt(f.done) + '/' + fmt(f.need) + '</span>' : no) + '</td>';
          var t = oldM(a, ''); return '<td class="c"><b>' + fmt(a.n) + '</b>' + (t ? '<small>' + t + '</small>' : '') + '</td>';
        }).join('') + '<td class="r">' + (x.rej.length ? x.rej.map(function (r) { return '<span>' + esc(r.p.replace(/^Chuyển sinh hoạt /, '').replace(/^./, function (c) { return c.toUpperCase(); })) + ' <b>' + fmt(r.rej) + '/' + fmt(r.rc) + '</b> (' + pc2(r.rate) + ')</span>'; }).join('') : no) + '</td></tr>';
    };
    return '<div class="at-tw"><table class="at-t"><thead><tr><th>TT</th><th class="u">Đơn vị</th><th>Tổng<br>chưa xong</th><th>Quá hạn</th><th>Sắp hết hạn<br>(' + sapD + ' ngày)</th><th>Chờ<br>lâu nhất</th>' + P.map(function (p) { return '<th class="c p' + pIdx(p) + '">' + esc(p).replace('sinh hoạt ', 'sinh hoạt<br>') + '</th>'; }).join('') + '<th class="r">Từ chối</th></tr></thead><tbody>' + A.map(row).join('') +
      (B.length ? '<tr class="sep"><td colspan="' + (7 + P.length) + '">✓ Đã xử lý xong, không còn hồ sơ tồn: ' + fmt(B.length) + ' đơn vị</td></tr>' + B.map(row).join('') : '') +
      (N.length ? '<tr class="sep no"><td colspan="' + (7 + P.length) + '">' + noneT() + ': ' + fmt(N.length) + ' đơn vị</td></tr>' + N.map(row).join('') : '') + '</tbody></table></div>';
  }
  /* nhãn dưới mỗi thủ tục: chờ lâu nhất (xám), quá hạn (đỏ), sắp hết hạn (cam), tính theo ngày nộp và hạn xử lý trên gqtthc */
  function ageTxt(x, p) {
    var a = x.age.filter(function (r) { return r.p === p; })[0]; if (!a) return '';
    return '<div class="at-c"><span>Chờ lâu nhất <b>' + fmt(a.max) + '</b> ngày</span>' + (a.qua ? '<span class="q">Quá hạn <b>' + fmt(a.qua) + '</b></span>' : '') + (a.sap ? '<span class="s">Sắp hết hạn (' + sapD + ' ngày) <b>' + fmt(a.sap) + '</b></span>' : '') + '</div>';
  }
  function card(x) {
    if (x.none) return '<div class="at-row rj"><div class="at-h"><b>' + esc(x.unit) + '</b></div><div class="at-l"><span>Không phát sinh hồ sơ</span></div></div>';
    var h = '<div class="at-row' + (x.ton ? x.sum >= 20 ? ' hi' : x.sum >= 10 ? ' md' : '' : ' ok') + '"><div class="at-h"><b>' + esc(x.unit) + '</b>' + (x.sum ? '<em>' + fmt(x.sum) + '</em>' : x.ton ? '' : '<em>✓</em>') + '</div>';
    /* mỗi thủ tục một dòng: còn tồn thì ghi số, xong thì dòng xanh; còn tồn từ tháng trước thì chưa tính là xong */
    var fin = x.fin.filter(function (r) { return r.need > 0 && !x.prev.some(function (q) { return q.p === r.p; }); });
    byProc([x]).concat(fin).sort(byOrder).forEach(function (q) {
      if (q.need) { h += '<div class="at-l ok"><span>✓ ' + esc(q.p) + '</span><strong>xong ' + fmt(q.done) + '/' + fmt(q.need) + '</strong></div>'; return; }
      var t = oldM(q, ' hồ sơ'); h += '<div class="at-p p' + pIdx(q.p) + '"><div class="at-pt"><b>' + esc(q.p) + '</b><strong>' + fmt(q.n) + '</strong></div>' + ageTxt(x, q.p) + (t ? '<small>' + t + '</small>' : '') + '</div>';
    });
    if (!x.ton && !fin.length) h += '<div class="at-l ok"><span>Không có hồ sơ phải xử lý</span></div>';
    if (x.rej.length) h += '<div class="at-r"><i>Từ chối</i>' + x.rej.map(function (r) { return '<span>' + esc(r.p) + ' <b>' + fmt(r.rej) + '/' + fmt(r.rc) + '</b> (' + pc2(r.rate) + ')</span>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function render() {
    var rows = listAll(); renderSync(); ov.querySelector('#atView').textContent = isTab() ? '▦ Xem dạng thẻ' : '☰ Xem dạng bảng';
    /* ô tìm: không phân biệt dấu, chỉ lọc danh sách đang hiện (Chép Zalo vẫn lấy đủ) */
    var q = norm(query), shown = q ? rows.filter(function (x) { return norm(x.unit).indexOf(q) >= 0; }) : rows;
    ov.querySelector('#atNum').textContent = fmt(rows.filter(function (x) { return x.ton; }).length);
    ov.querySelector('#atList').innerHTML = shown.length ? rowsHtml(shown) : q ? '<div class="at-row rj"><b>Không tìm thấy “' + esc(query.trim()) + '” trong danh sách.</b></div>' : '<div class="at-row" style="border-left-color:#1f9d63"><b style="color:#0d6e44">Không có đơn vị nào vượt ngưỡng.</b></div>';
    ov.querySelector('#atNote').textContent = noteText() + (aged && aged.length ? ' Quá hạn và số ngày chờ theo gqtthc, cập nhật ' + (agedAt || 'chưa rõ') + '.' : ' Chưa có ngày nộp nên gồm cả hồ sơ còn trong hạn.');
  }
  function noteText() {
var hm = function (t) { var x = /(\d{1,2})\/(\d{1,2})\/\d{4}\s+(\d{1,2}:\d{2})/.exec(t || ''); return x ? x[3] + ' ngày ' + (+x[1]) + '/' + (+x[2]) : 'chưa rõ lúc nào'; };
    return (prevM.length ? 'Tính cả hồ sơ tháng trước: ' + prevM.map(function (q) { return 'số tháng ' + q.m + ' cập nhật ' + hm(q.at); }).join(', ') + '.' : '') + (prevErr.length ? ' Chưa tải được số tháng ' + prevErr.join(', ') + ', bấm Làm mới để tải lại.' : '');
  }
  /* ---------- xuất ảnh toàn bộ danh sách (để đôn đốc, gửi Zalo) ---------- */
  var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js', h2cP = null;
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve(window.html2canvas);
    return h2cP || (h2cP = new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = H2C; sc.onload = function () { res(window.html2canvas); }; sc.onerror = function () { h2cP = null; rej(new Error('load')); }; document.head.appendChild(sc); }));
  }
  function buildImgNode() {
    var rows = listAll(), c = ov.cloneNode(true), d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    c.querySelectorAll('[id]').forEach(function (e) { e.removeAttribute('id'); }); c.id = 'alertTonOv';
    c.className = 'pu-ov open'; c.style.cssText = 'position:absolute;left:-20000px;top:0;inset:auto;width:1500px;height:auto;display:block;padding:0;background:none;opacity:1;pointer-events:none;backdrop-filter:none';
    var dlg = c.querySelector('.pu-dlg'); dlg.style.cssText = 'width:1500px;max-width:none;max-height:none;height:auto;overflow:visible;transform:none;animation:none;display:block';
    var x = c.querySelector('.pu-x'); if (x) x.remove();
    var cfg0 = c.querySelector('.at-cfg'); if (cfg0) cfg0.innerHTML = '<span style="font-weight:800">Đơn vị còn từ 1 hồ sơ chưa xử lý xong</span><span style="margin-left:auto;font-weight:700">Xuất lúc ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + '</span>';
    var list = c.querySelector('.at-list'); list.style.cssText = 'overflow:visible;max-height:none;height:auto;flex:none';
    list.innerHTML = rows.length ? rowsHtml(rows) : '<div class="at-row" style="border-left-color:#1f9d63"><b style="color:#0d6e44">Không có đơn vị nào vượt ngưỡng.</b></div>';
    var lg = list.querySelector('.at-lg'); if (lg) { var dv = document.createElement('div'); dv.className = 'at-lg'; dv.innerHTML = '<strong>Chú thích</strong>' + legend(); lg.remove(); list.appendChild(dv); }
    c.querySelector('.pu-avg b').textContent = fmt(rows.filter(function (x) { return x.ton; }).length);
    var note = c.querySelector('.at-note'); if (note) note.textContent = 'Đề nghị các đồng chí rà soát, xử lý dứt điểm. ' + noteText() + (aged && aged.length ? ' Quá hạn và số ngày chờ theo gqtthc, cập nhật ' + (agedAt || 'chưa rõ') + '.' : '');
    document.body.appendChild(c); return { c: c, dlg: dlg, n: rows.length, d: d };
  }
  function exportImg() {
    var btn = ov.querySelector('#atImg'), old = btn.textContent, pad = function (n) { return (n < 10 ? '0' : '') + n; };
    btn.disabled = true; btn.textContent = 'Đang tạo ảnh…';
    var node = null;
    loadH2C().then(function (h2c) {
      node = buildImgNode();
      return new Promise(function (r) { setTimeout(r, 150); }).then(function () { return h2c(node.dlg, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false }); });
    }).then(function (cv) {
      var a = document.createElement('a'), dd = node.d;
      a.href = cv.toDataURL('image/png'); a.download = 'canh-bao-ho-so-ton-' + pad(dd.getDate()) + '-' + pad(dd.getMonth() + 1) + '-' + dd.getFullYear() + '.png';
      document.body.appendChild(a); a.click(); a.remove(); btn.textContent = 'Đã xuất ảnh ✓';
    }).catch(function () { btn.textContent = 'Không tạo được ảnh'; }).then(function () {
      if (node && node.c) node.c.remove(); setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 2200);
    });
  }
  /* ---------- Ảnh gửi Zalo: chữ to, mỗi ảnh tối đa 15 đơn vị, vẽ thẳng bằng canvas ---------- */
  var PER = 15;
  function imgSets() {
    var A = listAll().filter(function (x) { return x.ton; }), q = function (x) { return x.late.reduce(function (a, r) { return a + r.n; }, 0); };
    var L = A.filter(q).sort(function (a, b) { return q(b) - q(a) || b.sum - a.sum; });
    return [{ k: 'chua-xong', b: 'Còn hồ sơ chưa xong', t: 'Đơn vị còn hồ sơ chưa xử lý xong', rows: A }, { k: 'qua-han', b: 'Có hồ sơ quá hạn', t: 'Đơn vị có hồ sơ quá hạn', rows: L }, { k: 'ton-nhieu-nhat', b: PER + ' đơn vị tồn nhiều nhất', t: PER + ' đơn vị còn nhiều hồ sơ nhất', rows: A.slice(0, PER) }].filter(function (g) { return g.rows.length; });
  }
  function drawPage(g, p) {
    var pages = Math.ceil(g.rows.length / PER), R = g.rows.slice(p * PER, (p + 1) * PER), last = p === pages - 1, W = 1080, HD = 158, TH = 84, RH = 66, FT = 104, H = HD + TH + RH * R.length + FT, K = 2;
    var cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = W * K; cv.height = H * K; c.scale(K, K); c.textBaseline = 'middle';
    var F = function (z, w) { c.font = w + ' ' + z + 'px "Segoe UI",Roboto,Arial,sans-serif'; }, T = function (t, x, y, col, al) { c.fillStyle = col; c.textAlign = al || 'center'; c.fillText(t, x, y); }, B = function (x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); };
    var pill = function (x, y, w, h, col) { c.fillStyle = col; c.beginPath(); var q = 10; c.moveTo(x + q, y); c.arcTo(x + w, y, x + w, y + h, q); c.arcTo(x + w, y + h, x, y + h, q); c.arcTo(x, y + h, x, y, q); c.arcTo(x, y, x + w, y, q); c.fill(); };
    var d = new Date(), z2 = function (n) { return (n < 10 ? '0' : '') + n; }, stamp = z2(d.getHours()) + ':' + z2(d.getMinutes()) + ' ngày ' + z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear();
    B(0, 0, W, H, '#fff'); B(0, 0, W, HD, '#a3141c');
    F(40, 800); T('CẢNH BÁO HỒ SƠ TỒN', 30, 44, '#fff', 'left');
    if (pages > 1) { pill(W - 170, 22, 140, 44, '#ffd76a'); F(24, 800); T('Ảnh ' + (p + 1) + '/' + pages, W - 100, 45, '#5a1a00'); }
    F(27, 700); T(g.t + ': ' + g.rows.length + ' đơn vị', 30, 92, '#ffe9b8', 'left');
    F(21, 500); T('Xuất lúc ' + stamp + (pages > 1 ? ' · Thứ tự ' + (p * PER + 1) + '–' + (p * PER + R.length) : ''), 30, 130, '#ffdcd8', 'left');
    var C = [['TT', '', 50], ['Đơn vị', '', 360], ['Chưa', 'xong', 105], ['Quá', 'hạn', 100], ['Sắp hết', 'hạn', 100], ['Chờ lâu', 'nhất', 105], ['Chính', 'thức', 86], ['Tạm', 'thời', 86], ['Nhận', 'xét', 88]], X = [], x = 0;
    C.forEach(function (q) { X.push(x); x += q[2]; });
    B(0, HD, W, TH, '#24405f'); F(21, 800);
    C.forEach(function (q, i) { var m = X[i] + q[2] / 2; if (i === 1) T(q[0], X[1] + 12, HD + TH / 2, '#fff', 'left'); else if (!q[1]) T(q[0], m, HD + TH / 2, '#fff'); else { T(q[0], m, HD + 29, '#fff'); T(q[1], m, HD + 56, '#fff'); } });
    ['#5aa2ff', '#2fd0c4', '#b98cf5'].forEach(function (q, i) { B(X[6 + i], HD + TH - 6, C[6 + i][2], 6, q); });
    var names = []; try { names = data.procedures.filter(function (q) { return q.kind === 'case'; }).map(function (q) { return q.short || q.name; }); } catch (e) {}
    R.forEach(function (u, i) {
      var y = HD + TH + i * RH, m = y + RH / 2, by = byProc([u]), late = u.late.reduce(function (a, q) { return a + q.n; }, 0), sap = u.age.reduce(function (a, q) { return a + (q.sap || 0); }, 0), max = u.age.reduce(function (a, q) { return Math.max(a, q.max); }, 0);
      if (i % 2) B(0, y, W, RH, '#f4f7fb'); if (late) B(X[3], y, C[3][2], RH, '#fde3e3');
      var mid = function (k) { return X[k] + C[k][2] / 2; }, no = function (k) { F(24, 500); T('–', mid(k), m, '#aab5c4'); }, N = function (k, v, col, z) { if (!v) return no(k); F(z || 28, 800); T(fmt(v), mid(k), m, col); };
      F(21, 500); T(String(p * PER + i + 1), mid(0), m, '#5b6b80');
      var name = u.unit.replace(/^Đảng bộ\s+/, ''); name = name.charAt(0).toUpperCase() + name.slice(1); var ln = [''], z = 25; F(z, 700); if (c.measureText(name).width > C[1][2] - 20) { z = 22; F(z, 700); }
      name.split(' ').forEach(function (w) { var t = ln[ln.length - 1] ? ln[ln.length - 1] + ' ' + w : w; if (c.measureText(t).width > C[1][2] - 20 && ln[ln.length - 1]) ln.push(w); else ln[ln.length - 1] = t; });
      ln.slice(0, 2).forEach(function (t, k) { T(t, X[1] + 12, ln.length > 1 ? m - 13 + k * 26 : m, '#14294a', 'left'); });
      var col = u.sum >= 20 ? ['#c4161c', '#fff'] : u.sum >= 10 ? ['#ffe0cc', '#a33a00'] : ['#fff1cf', '#7a4b00']; pill(mid(2) - 34, m - 21, 68, 42, col[0]); F(28, 800); T(fmt(u.sum), mid(2), m + 1, col[1]);
      N(3, late, '#c1121f'); N(4, sap, '#c2410c');
      if (u.age.length) { F(26, 800); T(fmt(max), mid(5) - 20, m, '#26374f'); F(18, 500); T('ngày', mid(5) + 20, m + 2, '#5b6b80'); } else no(5);
      names.forEach(function (n, k) { var q = by.filter(function (o) { return o.p === n; })[0]; N(6 + k, q && q.n, '#14294a', 26); });
      B(0, y + RH - 1, W, 1, '#dbe2ec');
    });
    c.fillStyle = '#d5dde8'; X.slice(1).forEach(function (q) { c.fillRect(q, HD + TH, 1, RH * R.length); });
    var fy = H - FT; B(0, fy, W, FT, '#f7f9fc'); F(20, 600);
    T(last ? 'Đề nghị các đồng chí rà soát, xử lý dứt điểm, ưu tiên hồ sơ quá hạn.' : 'Còn tiếp ở ảnh ' + (p + 2) + '/' + pages + '.', 30, fy + 32, '#8a1018', 'left');
    F(18, 500); T('Số hồ sơ, gồm cả tháng trước chưa xong. Sắp hết hạn: còn không quá ' + sapD + ' ngày. Nguồn: laocai-tthc.pages.dev', 30, fy + 70, '#5b6b80', 'left');
    return cv;
  }
  /* điện thoại, máy tính bảng có bảng chia sẻ của hệ điều hành thì gửi thẳng ảnh sang Zalo; máy tính thì chép ảnh để dán (Ctrl+V) vào Zalo */
  function canShareImg() { try { return matchMedia('(pointer:coarse)').matches && !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'x.png', { type: 'image/png' })] }); } catch (e) { return false; } }
  function shareMsg() {
    var A = listAll().filter(function (x) { return x.ton; }), sum = function (k, f) { return A.reduce(function (a, x) { return a + x[k].reduce(function (b, r) { return b + (r[f] || 0); }, 0); }, 0); }, d = new Date(), z2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var S = A.reduce(function (a, x) { return a + x.sum; }, 0), Q = sum('late', 'n'), G = sum('age', 'sap'), QU = A.filter(function (x) { return x.late.length; }).length;
    return 'Kính gửi các đồng chí,\n\nĐến ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ' ngày ' + z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear() + ', toàn tỉnh còn ' + fmt(S) + ' hồ sơ chưa xử lý xong ở ' + fmt(A.length) + ' đơn vị' + (Q ? ', trong đó ' + fmt(Q) + ' hồ sơ đã quá hạn ở ' + fmt(QU) + ' đơn vị' : '') + (G ? '; ' + fmt(G) + ' hồ sơ sẽ hết hạn trong ' + sapD + ' ngày tới' : '') + '.\n\nĐề nghị các đơn vị có tên trong ảnh rà soát, xử lý dứt điểm, ưu tiên hồ sơ quá hạn.\n\nXem trực tiếp: https://laocai-tthc.pages.dev';
  }
  function openImg() {
    var S = imgSets(), old = ov.querySelector('.at-ix'); if (old) old.remove();
    if (!S.length) { exportImg(); return; }
    var bx = document.createElement('div'); bx.className = 'at-ix'; ov.querySelector('.pu-dlg').appendChild(bx);
    var d = new Date(), z2 = function (n) { return (n < 10 ? '0' : '') + n; }, day = z2(d.getDate()) + '-' + z2(d.getMonth() + 1) + '-' + d.getFullYear(), urls = [], B = [], seq = 0;
    bx.innerHTML = '<div class="ix-h"><b>Xuất ảnh gửi Zalo</b><span>Chữ to, mỗi ảnh tối đa ' + PER + ' đơn vị</span><button type="button" data-x="share" class="z" hidden>Chia sẻ Zalo</button><button type="button" data-x="msg">📝 Chép lời nhắn</button><button type="button" data-x="all" class="g">⬇ Tải tất cả</button><button type="button" data-x="close" aria-label="Đóng phần xuất ảnh">✕ Đóng</button></div><div class="ix-c">' + S.map(function (g, i) { return '<button type="button" data-g="' + i + '">' + g.b + (g.k === 'ton-nhieu-nhat' ? '' : ' (' + g.rows.length + ')') + '</button>'; }).join('') + '<button type="button" data-x="long">Tất cả 103 đơn vị, một ảnh dài</button></div><div class="ix-t" role="status" hidden></div><div class="ix-l"></div>';
    var phone = canShareImg(), tip = bx.querySelector('.ix-t'), say = function (h) { tip.innerHTML = h; tip.hidden = false; };
    var share = function (I) {
      var F = I.map(function (i) { return new File([B[i]], name(S[cur], i, B.length), { type: 'image/png' }); });
      navigator.share({ files: F }).then(function () { tip.hidden = true; }, function (e) { if (!e || e.name !== 'AbortError') say('Máy không mở được bảng chia sẻ. Hãy bấm <b>Tải ảnh</b> rồi gửi trong Zalo.'); });
    };
    var copy = function (i) {
      var bad = function () { say('Trình duyệt không cho chép ảnh. Hãy bấm <b>Tải ảnh</b> rồi kéo tệp vào khung chat Zalo.'); };
      try { navigator.clipboard.write([new ClipboardItem({ 'image/png': B[i] })]).then(function () { say('✔ Đã chép ảnh' + (B.length > 1 ? ' ' + (i + 1) + '/' + B.length : '') + '. Mở khung chat Zalo rồi bấm <b>Ctrl + V</b> để dán.' + (i + 1 < B.length ? ' Dán xong, quay lại đây chép ảnh ' + (i + 2) + '.' : '') + ' <a href="https://chat.zalo.me/" target="_blank" rel="noopener">Mở Zalo Web</a>'); }, bad); } catch (_) { bad(); }
    };
    /* máy tính: ghép các ảnh thành một ảnh lớn (2 hoặc 3 cột) để chép và dán một lần */
    var joined = function () {
      return Promise.all(urls.map(function (u) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = u; }); })).then(function (M) {
        var n = M.length, col = n <= 4 ? 2 : 3, W = 1300, q = W / M[0].naturalWidth, gap = 24, rowH = [];
        M.forEach(function (im, i) { var k = Math.floor(i / col); rowH[k] = Math.max(rowH[k] || 0, Math.round(im.naturalHeight * q)); });
        var cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = col * W + (col + 1) * gap; cv.height = rowH.reduce(function (a, b) { return a + b; }, 0) + (rowH.length + 1) * gap;
        c.fillStyle = '#d9e0ea'; c.fillRect(0, 0, cv.width, cv.height); c.imageSmoothingQuality = 'high'; var y = gap;
        rowH.forEach(function (h, k) { for (var i = k * col; i < Math.min(n, (k + 1) * col); i++) c.drawImage(M[i], gap + (i % col) * (W + gap), y, W, Math.round(M[i].naturalHeight * q)); y += h + gap; });
        return new Promise(function (ok, no) { cv.toBlob(function (b) { b ? ok(b) : no(new Error('blob')); }, 'image/png'); });
      });
    };
    var copyAll = function () {
      if (B.length < 2) { copy(0); return; }
      var n = B.length, sh = bx.querySelector('[data-x=share]'), t = sh.textContent; sh.disabled = true; sh.textContent = 'Đang ghép ảnh…';
      var end = function () { sh.disabled = false; sh.textContent = t; };
      try { navigator.clipboard.write([new ClipboardItem({ 'image/png': joined() })]).then(function () { end(); say('✔ Đã ghép và chép cả ' + n + ' ảnh. Mở khung chat Zalo rồi bấm <b>Ctrl + V</b> một lần. <a href="https://chat.zalo.me/" target="_blank" rel="noopener">Mở Zalo Web</a><br>Muốn gửi thành ' + n + ' ảnh rời: bấm <b>Tải cả ' + n + ' ảnh</b>, vào thư mục tải về, chọn cả ' + n + ' tệp rồi kéo vào khung chat.'); }, function (e) { console.error(e); end(); say('Trình duyệt không cho chép ảnh. Hãy bấm <b>Tải cả ' + n + ' ảnh</b>, chọn cả ' + n + ' tệp rồi kéo vào khung chat Zalo.'); }); } catch (e) { console.error(e); end(); say('Trình duyệt không cho chép ảnh. Hãy bấm <b>Tải cả ' + n + ' ảnh</b>, chọn cả ' + n + ' tệp rồi kéo vào khung chat Zalo.'); }
    };
    var name = function (g, i, n) { return 'ho-so-ton-' + g.k + '-' + day + (n > 1 ? '-anh-' + (i + 1) : '') + '.png'; }, cur = 0;
    var save = function (i) { var a = document.createElement('a'); a.href = urls[i]; a.download = name(S[cur], i, urls.length); document.body.appendChild(a); a.click(); a.remove(); };
    var free = function () { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; B = []; };
    var show = function (g) {
      cur = g; var id = ++seq, n = Math.ceil(S[g].rows.length / PER), L = bx.querySelector('.ix-l'), all = bx.querySelector('[data-x=all]'); free(); L.innerHTML = ''; L.scrollTop = 0; all.disabled = true; all.textContent = n > 1 ? '⬇ Tải cả ' + n + ' ảnh' : '⬇ Tải ảnh'; tip.hidden = true;
      var sh = bx.querySelector('[data-x=share]'); sh.hidden = false; sh.disabled = true; L.innerHTML = '<p>Đang tạo ' + n + ' ảnh, chờ vài giây…</p>'; sh.textContent = n > 1 ? 'Chia sẻ Zalo cả ' + n + ' ảnh' : 'Chia sẻ Zalo';
      bx.querySelectorAll('[data-g]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.g === g)); });
      Promise.all(Array.from({ length: n }, function (_, i) { return new Promise(function (ok, no) { drawPage(S[g], i).toBlob(function (b) { b ? ok(b) : no(new Error('blob')); }, 'image/png'); }); })).then(function (R) {
        if (id !== seq) return; B = R; urls = R.map(function (b) { return URL.createObjectURL(b); }); all.disabled = false; sh.disabled = false;
        L.innerHTML = urls.map(function (u, i) { return '<figure><img src="' + u + '" alt="' + esc(S[g].t) + ', ảnh ' + (i + 1) + '/' + n + '"><figcaption><button type="button" class="z" data-c="' + i + '">Chia sẻ Zalo' + (n > 1 ? ' ảnh ' + (i + 1) : '') + '</button><button type="button" data-s="' + i + '">⬇ Tải ảnh ' + (n > 1 ? i + 1 : '') + '</button></figcaption></figure>'; }).join('');
      }).catch(function (e) { console.error(e); L.innerHTML = '<p>Trình duyệt không tạo được ảnh, hãy thử lại.</p>'; });
    };
    bx.onclick = function (e) {
      e.stopPropagation(); var b = e.target.closest('button'); if (!b) return; var q = b.dataset;
      if (q.x === 'close') { seq++; free(); bx.remove(); }
      else if (q.x === 'long') { seq++; free(); bx.remove(); exportImg(); }
      else if (q.x === 'all') urls.forEach(function (_, i) { setTimeout(function () { if (urls[i]) save(i); }, i * 500); });
      else if (q.g) show(+q.g);
      else if (q.s) save(+q.s);
      else if (q.x === 'share') { if (phone) share(B.map(function (_, i) { return i; })); else copyAll(); }
      else if (q.x === 'msg') { var no = function () { say('Trình duyệt không cho chép lời nhắn.'); }; try { navigator.clipboard.writeText(shareMsg()).then(function () { say('✔ Đã chép lời nhắn. Dán vào khung chat Zalo rồi gửi kèm ảnh.'); }, no); } catch (_) { no(); } }
      else if (q.c) { if (phone) share([+q.c]); else copy(+q.c); }
    };
    show(0);
  }
  function open() { build(); render(); ov.classList.add('open'); loadSync().then(renderSync); }
  function close() { if (ov) ov.classList.remove('open'); }

  /* ---------- chép Zalo ---------- */
  function zaloText() {
    var rows = compute(), d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var t = '⚠️ CẢNH BÁO HỒ SƠ TỒN – ' + monthLabel().toUpperCase() + '\nCập nhật ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + '\n';
    var ton = rows.filter(function (x) { return x.sum > 0; }), late = rows.filter(function (x) { return x.late.length; }), old = rows.filter(function (x) { return x.old.length; }), rej = rows.filter(function (x) { return x.rej.length; });
    var list = function (arr, fn) { return arr.map(function (x, i) { return (i + 1) + '. ' + short(x.unit) + ' – ' + fn(x); }).join('\n'); };
    if (ton.length) t += '\n🔴 Còn hồ sơ tồn:\n' + list(ton, function (x) { return x.sum + ' hồ sơ (' + x.pend.map(function (r) { return r.p + ' ' + r.n; }).concat(x.prev.map(function (r) { return r.p + ' tháng ' + r.m + ' ' + r.n; })).join('; ') + ')'; }) + '\n';
    if (late.length) t += '\n🔴 Hồ sơ quá hạn xử lý:\n' + list(late, function (x) { return x.late.map(function (r) { return r.n + ' hồ sơ ' + r.p; }).join('; '); }) + '\n';
    if (old.length) t += '\n🟠 Hồ sơ tồn quá ' + cfg.days + ' ngày:\n' + list(old, function (x) { return x.old.map(function (r) { return r.n + ' hồ sơ ' + r.p; }).join('; '); }) + '\n';
    if (rej.length) t += '\n🟡 Có hồ sơ bị từ chối:\n' + list(rej, function (x) { return x.rej.map(function (r) { return r.p + ' ' + r.rej + '/' + r.rc + ' (' + pc2(r.rate) + ')'; }).join('; '); }) + '\n';
    if (!rows.length) t += '\n✅ Không có đơn vị vượt ngưỡng.\n';
    else t += '\nĐề nghị các đồng chí rà soát, xử lý dứt điểm.';
    return t;
  }
  function copyZalo() {
    var t = zaloText(), btn = ov.querySelector('#atZalo'), done = function () { btn.textContent = 'Đã chép ✓'; setTimeout(function () { btn.textContent = 'Chép Zalo'; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
    function fallback() { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) {} ta.remove(); }
  }

  /* thời điểm "Đồng bộ 03" lần cuối (Apps Script 03 thủ tục, action=tthc03_status) */
  var sync03 = null;
  function loadSync() {
    var api = 'https://script.google.com/macros/s/AKfycbym3FHqtE20kg8F3SCuc6LizXSwGhSFT-KBY90c58BuOuRigFbOdyruPkTx4uBscZ-ibw/exec';
    return new Promise(function (res) {
      var cb = '__atSy' + Date.now(), s = document.createElement('script');
      var t = setTimeout(function () { delete window[cb]; s.remove(); sync03 = { err: 1 }; res(); }, 12000);
      window[cb] = function (v) { clearTimeout(t); delete window[cb]; s.remove(); sync03 = v && v.last03 ? v.last03 : { none: 1 }; res(); };
      s.onerror = function () { clearTimeout(t); sync03 = { err: 1 }; res(); };
      s.src = api + '?action=tthc03_status&callback=' + cb + '&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  function renderSync() {
    var e = ov && ov.querySelector('#atSync'); if (!e) return; var l = sync03 || {};
    if (l.err) { e.className = 'at-sync bad'; e.textContent = '🔄 Không đọc được giờ đồng bộ'; return; }
    if (l.none) { e.className = 'at-sync'; e.textContent = '🔄 Đồng bộ 03: chưa có lần nào'; return; }
    if (!sync03) { e.className = 'at-sync'; e.textContent = 'Đang đọc giờ đồng bộ…'; return; }
    var at = l.monthsAt || l.at || '—';
    if (l.ok === false) { e.className = 'at-sync bad'; e.textContent = '🔄 Đồng bộ lần cuối THẤT BẠI lúc ' + at; }
    else if ((l.failed || []).length) { e.className = 'at-sync warn'; e.textContent = '🔄 Đồng bộ lần cuối lúc ' + at + ' · có thủ tục lỗi'; }
    else { e.className = 'at-sync ok'; e.textContent = '🔄 Đồng bộ lần cuối lúc ' + at; }
  }

  /* ---------- nguồn 2: hồ sơ tồn theo ngày nộp ---------- */
  function loadAged() {
    var api = window.HOSO_TON_API || 'https://script.google.com/macros/s/AKfycbwDSyjO2wZsqcNs40-VR_E5G6czcqmNkjVziKBRXqVay18wlHqaTaJUiK5Wsz2tFaHJ/exec'; try { api = api || localStorage.getItem('hscx.api') || ''; } catch (e) {}
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(api)) return Promise.resolve();
    return new Promise(function (res) {
      var cb = '__atTon' + Date.now(), s = document.createElement('script');
      var t = setTimeout(function () { delete window[cb]; s.remove(); res(); }, 12000);
      window[cb] = function (v) {
        clearTimeout(t); delete window[cb]; s.remove();
        if (v && v.ok && Array.isArray(v.rows)) { aged = v.rows; agedAt = v.updatedAtText || ''; sapD = v.sapHan || 3; agedFor = cfg.days; }
        res();
      };
      s.onerror = function () { clearTimeout(t); res(); };
      s.src = api + '?action=hoso_ton&days=' + cfg.days + '&callback=' + cb + '&_=' + Date.now();
      document.head.appendChild(s);
    });
  }

  function boot() { mountChip(); try { refreshChip(); } catch (e) {} }
  var tries = 0, iv = setInterval(function () { tries++; if (typeof data !== 'undefined' && typeof effU === 'function' && mountChip()) { clearInterval(iv); loadAged().then(refreshChip); loadPrev().then(function () { refreshChip(); if (ov && ov.classList.contains('open')) render(); }); refreshChip(); setInterval(autoRefresh, 120000); setInterval(function () { try { refreshChip(); } catch (e) {} }, 60000);  } else if (tries > 80) clearInterval(iv); }, 500);
  /* Mở thẳng popup khi vào bằng ?alert=1 (nút "Cảnh báo tồn" trong app Android) */
  try { if (/[?&]alert=1/.test(location.search)) setTimeout(function () { try { open(); } catch (e) {} }, 3000); } catch (e) {}
  window.AlertTon = { compute: compute, text: zaloText, open: open, refresh: refreshChip };
})();
