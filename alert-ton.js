/* CẢNH BÁO HỒ SƠ TỒN trên Tổng quan: nút đỏ + popup danh sách đơn vị + nút "Chép Zalo".
 * Nguồn 1 (có sẵn): số liệu 03 thủ tục (tiếp nhận, từ chối, phải xử lý, hoàn thành) -> tỷ lệ từ chối cao, hồ sơ chưa xong.
 * Nguồn 2 (cần Apps Script HoSoChoXuLy.gs bản có action=hoso_ton): số hồ sơ chờ xử lý quá N ngày / quá hạn, chỉ là số đếm
 *   theo đơn vị, không có họ tên hay số định danh. Chưa có nguồn này thì popup chỉ hiện nguồn 1.
 * Nguồn 3: hồ sơ còn "đang xử lý" ở 3 tháng liền trước (tab "03 THANG mm-yyyy"), để hồ sơ tháng cũ chưa xong không bị bỏ sót.
 * Danh sách chia hai nhóm: còn hồ sơ tồn (nhiều nhất trước) và chỉ có hồ sơ bị từ chối.
 * Ngưỡng chung cho mọi người: từ chối >= 1% với ít nhất 1 hồ sơ tiếp nhận; tồn quá 3 ngày; hoặc còn từ 1 hồ sơ chưa xong (cộng 3 thủ tục, mọi tháng).
 * Đổi ở ô nhập rồi "Áp dụng" chỉ có tác dụng đến khi tải lại trang; đổi cho mọi người: Quản trị → Cấu hình trang → Cảnh báo tồn (cau-hinh.js gọi setCfg). */
(function () {
  'use strict';
  var LSK = 'tthc.alertTon.cfg';
  var cfg = Object.assign({ rate: 1, min: 1, days: 3, pend: 1 }, window.ALERT_CFG || {});
  try { localStorage.removeItem(LSK); } catch (e) {} /* bỏ ngưỡng riêng đã lưu trên máy từ bản cũ */
  var aged = null, prevM = [], prevErr = [], agedAt = '', agedFor = 0, ov = null, chip = null, query = '';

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
          if (rc >= cfg.min && rate * 100 >= cfg.rate) get(name).rej.push({ p: p.short || p.name, rc: rc, rej: rej, rate: rate });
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
        if (r.tong > 0 && r.maxDays != null) get(name).age.push({ p: r.tthc, tong: r.tong, max: r.maxDays, con: r.conHan || 0, qua: r.quaHan || 0 });
      });
    }
    return Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) { return all || x.rej.length || x.old.length || x.late.length || total(x) >= cfg.pend; })
      .map(function (x) {
        var worst = x.rej.reduce(function (m, r) { return Math.max(m, r.rate); }, 0), oldN = x.old.reduce(function (s, r) { return s + r.n; }, 0), lateN = x.late.reduce(function (s, r) { return s + r.n; }, 0);
        x.sum = total(x); x.ton = x.sum > 0 || oldN > 0 || lateN > 0; x.score = x.ton ? 1e6 + x.sum * 100 + lateN * 3 + oldN * 2 : worst * 100; return x;
      }).sort(function (a, b) { return b.score - a.score || a.unit.localeCompare(b.unit, 'vi'); });
  }

  /* danh sách hiển thị: đơn vị cảnh báo + đơn vị đã xử lý xong hết (thẻ xanh, xếp theo tên) */
  function listAll() {
    var A = compute(), T = A.filter(function (x) { return x.ton; });
    return T.concat(compute(true).filter(function (x) { return !x.ton && x.fin.length; }).sort(function (a, b) { return a.unit.localeCompare(b.unit, 'vi'); }));
  }

  /* đơn vị đang tồn (chưa xử lý xong) nhiều hồ sơ nhất, xét mọi đơn vị, không phụ thuộc ngưỡng cảnh báo */
  function topPending() {
    var sum = total, max = 0, list = [];
    compute(true).forEach(function (x) { var n = sum(x); if (n > max) { max = n; list = [x]; } else if (n && n === max) list.push(x); });
    list.sort(function (a, b) { return a.unit.localeCompare(b.unit, 'vi'); });
    return { n: max, list: list };
  }
  function topHtml() {
    var t = topPending();
    if (!t.n) return '📢 <span>Hiện không còn đơn vị nào tồn hồ sơ.</span>';
    var names = t.list.slice(0, 4).map(function (x) { return '<b>' + esc(x.unit) + '</b>'; }).join('; ');
    if (t.list.length > 4) names += ' và ' + fmt(t.list.length - 4) + ' đơn vị khác';
    return '📢 <span>Tồn nhiều nhất: ' + names + '</span><em>' + fmt(t.n) + ' hồ sơ chưa xong</em>';
  }

  /* ---------- nút trên Tổng quan ---------- */
  var css = document.createElement('style'); css.id = 'alert-ton-css';
  css.textContent =
    '.at-bar{display:flex;align-items:center;justify-content:center;gap:9px;width:calc(100% - 52px);margin:8px 26px 0;padding:8px 14px;border:0;border-radius:14px;cursor:pointer;font-weight:800;font-size:13px;line-height:1.2;font-family:inherit;letter-spacing:.3px;color:#fff;background:linear-gradient(100deg,#b4161f,#d6281f 55%,#e8452c);box-shadow:0 6px 16px rgba(180,22,31,.28)}' +
    '.at-tk{font-weight:800;padding:3px 10px;border-radius:8px;background:rgba(255,255,255,.18);max-width:62%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.at-tk:empty{display:none}.at-tk.fl{animation:atfl 3.2s both}@keyframes atfl{0%{opacity:0;transform:translateY(6px);background:#ffd34d;color:#8a1018}12%{opacity:1;transform:none;background:#ffd34d;color:#8a1018}28%{background:rgba(255,255,255,.18);color:#fff}88%{opacity:1}100%{opacity:.15}}.at-bar:hover{filter:brightness(1.07)}.at-bar i{width:9px;height:9px;border-radius:50%;background:#ffd34d;animation:atp 1.4s infinite}.at-bar.ok{background:linear-gradient(100deg,#1f9d63,#0d6e44);box-shadow:0 6px 16px rgba(20,120,70,.28)}.at-bar.ok i{animation:none;background:#c9ffdf}' +
    '@keyframes atp{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(1.5)}}' +
    '#alertTonOv .at-cfg{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:6px 14px;background:#fff4f2;border-bottom:1px solid #f1d3cf;font-size:12px;color:#7a1f1a}' +
    '#alertTonOv .at-cfg input{width:54px;padding:3px 5px;border:1px solid #e0b4af;border-radius:6px;font-weight:700;font-size:12px;font-family:inherit;text-align:center}' +
    '#alertTonOv .at-cfg button,#alertTonOv .at-zalo{padding:5px 12px;border:0;border-radius:8px;font-weight:800;font-size:12px;font-family:inherit;cursor:pointer;color:#fff;background:#0068ff}' +
    '#alertTonOv #atReload{background:#169a4a}#alertTonOv #atReload:disabled{opacity:.7;cursor:default}' +
    '#alertTonOv .pu-dlg{width:min(1500px,97vw)}' +
    '#alertTonOv .at-top{flex:none;display:flex;align-items:center;gap:8px;padding:7px 14px;background:#ffe9a8;border-bottom:1px solid #f0cf62;font-size:12.5px;line-height:1.35;color:#5c1a10}#alertTonOv .at-top span{flex:1;min-width:0}#alertTonOv .at-top b{color:#8f0b12;font-size:13.5px}#alertTonOv .at-top em{flex:none;font-style:normal;font-weight:800;color:#fff;background:#c4161c;border-radius:99px;padding:3px 12px;white-space:nowrap}' +
    '#alertTonOv .at-list{overflow:auto;padding:10px 14px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-content:start;gap:10px;background:#f4f6fa}' +
    '@media(max-width:1199px){#alertTonOv .at-list{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:899px){#alertTonOv .at-list{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){#alertTonOv .at-list{grid-template-columns:1fr}}' +
    '#alertTonOv .at-g{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 18px;padding:8px 14px;border-radius:10px;background:#fff;border:1px solid #e6c3bf;font-size:12.5px;color:#41526b;line-height:1.4}#alertTonOv .at-g>b{font-size:14.5px;color:#a3141c}#alertTonOv .at-g strong{color:#172c4a;font-size:14px}#alertTonOv .at-g small{font-size:11.5px;color:#9a5a00}#alertTonOv .at-g.ok{margin-top:8px;background:#e6f7ee;border-color:#a9dcc0}#alertTonOv .at-g.ok>b{color:#0b6b41}' +
    '#alertTonOv .at-row{border:1px solid #dfe5ee;border-left:5px solid #e0a526;border-radius:10px;padding:8px 12px 9px;background:#fff;font-size:12.5px;line-height:1.35;color:#33445c;display:flex;flex-direction:column}#alertTonOv .at-row.md{border-left-color:#e8742c}#alertTonOv .at-row.hi{border-left-color:#c4161c}#alertTonOv .at-row.rj{border-left-color:#a9b5c6}#alertTonOv .at-row.ok{border-color:#bfe5d0;border-left-color:#169a5b;background:#f6fcf9}' +
    '#alertTonOv .at-h{display:flex;align-items:center;gap:8px;min-height:35px;margin-bottom:4px}@media(max-width:700px){#alertTonOv .at-h{min-height:0}}#alertTonOv .at-h b{flex:1;min-width:0;font-size:13.5px;line-height:1.25;color:#172c4a}#alertTonOv .at-h em{flex:none;min-width:34px;box-sizing:border-box;padding:2px 9px;border-radius:9px;text-align:center;font-style:normal;font-weight:800;font-size:17px;line-height:1.25;font-variant-numeric:tabular-nums;background:#fff1cf;color:#7a4b00}#alertTonOv .md .at-h em{background:#ffe0cc;color:#a33a00}#alertTonOv .hi .at-h em{background:#c4161c;color:#fff}#alertTonOv .ok .at-h em{background:#169a5b;color:#fff}' +
    '#alertTonOv .at-l{display:flex;align-items:baseline;gap:8px;padding:3px 0;border-top:1px solid #eef1f6}#alertTonOv .at-l span{flex:1;min-width:0}#alertTonOv .at-l small{margin-left:6px;font-size:11.5px;font-weight:700;color:#9a5a00;white-space:nowrap}#alertTonOv .at-l strong{font-size:14px;color:#172c4a;font-variant-numeric:tabular-nums}#alertTonOv .at-l.ok,#alertTonOv .at-l.ok strong{color:#0b7a49;font-weight:700}#alertTonOv .at-l.ok strong{font-size:12.5px}' +
    '#alertTonOv .at-r{margin-top:auto;padding-top:4px;border-top:1px dashed #d9dfe8;font-size:11.5px;color:#5b6b80}#alertTonOv .at-r i{font-style:normal;font-weight:700;margin-right:5px}#alertTonOv .at-r span:not(:last-child):after{content:"; "}#alertTonOv .at-r b{font-weight:700;color:#41526b}' +
    '#alertTonOv .at-tag{display:inline-block;align-self:flex-start;margin:3px 4px 0 0;padding:1px 8px;border-radius:999px;font-size:11.5px;font-weight:700}#alertTonOv .t-age{background:#e8eefc;color:#1d3f91}#alertTonOv .t-old{background:#fff0d6;color:#9a5a00}#alertTonOv .t-late{background:#d6281f;color:#fff}' +
    '#alertTonOv .at-th{order:9;flex:0 0 100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding-top:7px;border-top:1px solid #f1d3cf}#alertTonOv .at-th label{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}#alertTonOv .at-th[hidden]{display:none}#alertTonOv #atGear{background:#fff;color:#7a1f1a;box-shadow:inset 0 0 0 1px #e0b4af}' +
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
      '<div class="at-cfg"><span class="at-find"><input id="atFind" type="text" placeholder="🔍 Tìm đơn vị…" aria-label="Tìm đơn vị" autocomplete="off"><button type="button" id="atFindX" title="Xóa tìm kiếm" aria-label="Xóa tìm kiếm" hidden>×</button></span><button type="button" id="atGear" aria-expanded="false" title="Đổi ngưỡng cảnh báo">⚙ Ngưỡng</button><span class="at-th" hidden><label>Từ chối từ <input id="atRate" type="number" min="1" max="100"> %</label><label>tối thiểu <input id="atMin" type="number" min="1"> hồ sơ</label>' +
      '<label>Tồn quá <input id="atDays" type="number" min="1"> ngày</label><button type="button" id="atApply">Áp dụng</button></span><button type="button" id="atReload" title="Tải lại số 03 thủ tục và số hồ sơ tồn mới nhất">⟳ Làm mới</button><button type="button" class="at-zalo" id="atImg" style="background:#7b2cbf" title="Xuất toàn bộ danh sách thành một file ảnh PNG">🖼 Xuất ảnh</button><span class="at-sync" id="atSync">Đang đọc giờ đồng bộ…</span></div>' +
      '<div class="at-top" id="atTop"></div><div class="at-list" id="atList"></div><div class="at-note" id="atNote"></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-at-close]')) close(); });
    var find = ov.querySelector('#atFind'), findX = ov.querySelector('#atFindX');
    function setQuery(v) { query = v; findX.hidden = !v; render(); ov.querySelector('#atList').scrollTop = 0; }
    find.oninput = function () { setQuery(find.value); };
    findX.onclick = function () { find.value = ''; setQuery(''); find.focus(); };
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape' || !ov.classList.contains('open')) return; if (query) { find.value = ''; setQuery(''); } else close(); });
    var PH = 'cfb789f892fdf2a45ab1bc1f046932df431a7708165393e0f13fab2c9267c0eb', unlocked = false;
    function sha(t) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
    function askPass() {
      if (unlocked) return Promise.resolve(true);
      try { if (sessionStorage.getItem('tthc.alertTon.ok') === '1') return Promise.resolve(true); } catch (e) {}
      var v = prompt('Nhập mật khẩu để áp dụng ngưỡng cảnh báo:');
      if (v == null) return Promise.resolve(false);
      return sha(v.trim()).then(function (h) {
        if (h !== PH) { alert('Mật khẩu không đúng.'); return false; }
        unlocked = true; try { sessionStorage.setItem('tthc.alertTon.ok', '1'); } catch (e) {} return true;
      }).catch(function () { return false; });
    }
    ov.querySelector('#atApply').onclick = function () { askPass().then(function (ok) { if (ok) applyCfg(); }); };
    function applyCfg() {
      cfg.rate = +ov.querySelector('#atRate').value || 1; cfg.min = +ov.querySelector('#atMin').value || 1; var d = +ov.querySelector('#atDays').value || 3;
      var changed = d !== cfg.days; cfg.days = d;
      if (changed) loadAged().then(function () { render(); refreshChip(); }); else { render(); refreshChip(); }
    }
    ov.querySelector('#atGear').onclick = function () { var th = ov.querySelector('.at-th'); th.hidden = !th.hidden; this.setAttribute('aria-expanded', String(!th.hidden)); };
    ov.querySelector('#atImg').onclick = exportImg;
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
  /* cộng số tồn theo thủ tục: [{p, n, m: {tháng cũ: số}}], nhiều trước */
  function byProc(list) {
    var o = {}, get = function (p) { return o[p] || (o[p] = { p: p, n: 0, m: {} }); };
    list.forEach(function (x) { x.pend.forEach(function (r) { get(r.p).n += r.n; }); x.prev.forEach(function (r) { var q = get(r.p); q.n += r.n; q.m[r.m] = (q.m[r.m] || 0) + r.n; }); });
    return Object.keys(o).map(function (k) { return o[k]; }).sort(function (a, b) { return b.n - a.n; });
  }
  var oldM = function (m) { return Object.keys(m).map(function (k) { return fmt(m[k]) + ' từ tháng ' + k; }).join(', '); };
  function rowsHtml(list) {
    var A = list.filter(function (x) { return x.ton; }), B = list.filter(function (x) { return !x.ton; }), P = byProc(A), S = A.reduce(function (s, x) { return s + x.sum; }, 0);
    return (A.length ? '<div class="at-g"><b>' + fmt(S) + ' hồ sơ chưa xong ở ' + fmt(A.length) + ' đơn vị</b>' + P.map(function (q) { var t = oldM(q.m); return '<span>' + esc(q.p) + ' <strong>' + fmt(q.n) + '</strong>' + (t ? ' <small>(có ' + t + ')</small>' : '') + '</span>'; }).join('') + '</div>' + A.map(card).join('') : '') +
(B.length ? '<div class="at-g ok"><b>✓ Đã xử lý xong, không còn hồ sơ tồn: ' + fmt(B.length) + ' đơn vị</b></div>' + B.map(card).join('') : '');
  }
  function card(x) {
    var h = '<div class="at-row' + (x.ton ? x.sum >= 20 ? ' hi' : x.sum >= 10 ? ' md' : '' : ' ok') + '"><div class="at-h"><b>' + esc(x.unit) + '</b>' + (x.sum ? '<em>' + fmt(x.sum) + '</em>' : x.ton ? '' : '<em>✓</em>') + '</div>';
    byProc([x]).forEach(function (q) { var t = oldM(q.m); h += '<div class="at-l"><span>' + esc(q.p) + (t ? '<small>có ' + t + '</small>' : '') + '</span><strong>' + fmt(q.n) + '</strong></div>'; });
    /* thủ tục đã xong: dòng xanh; thủ tục còn tồn từ tháng trước thì chưa tính là xong */
    var fin = x.fin.filter(function (r) { return r.need > 0 && !x.prev.some(function (q) { return q.p === r.p; }); });
    fin.forEach(function (r) { h += '<div class="at-l ok"><span>✓ ' + esc(r.p) + '</span><strong>xong ' + fmt(r.done) + '/' + fmt(r.need) + '</strong></div>'; });
    if (!x.ton && !fin.length) h += '<div class="at-l ok"><span>Không có hồ sơ phải xử lý</span></div>';
    x.late.forEach(function (r) { h += '<span class="at-tag t-late">Quá hạn ' + fmt(r.n) + ' · ' + esc(r.p) + '</span>'; });
    x.old.forEach(function (r) { h += '<span class="at-tag t-old">Tồn quá ' + cfg.days + ' ngày: ' + fmt(r.n) + ' · ' + esc(r.p) + '</span>'; });
    x.age.forEach(function (r) { h += '<span class="at-tag t-age">Cũ nhất ' + fmt(r.max) + ' ngày · ' + esc(r.p) + '</span>'; });
    if (x.rej.length) h += '<div class="at-r"><i>Từ chối</i>' + x.rej.map(function (r) { return '<span>' + esc(r.p) + ' <b>' + fmt(r.rej) + '/' + fmt(r.rc) + '</b> (' + pc2(r.rate) + ')</span>'; }).join('') + '</div>';
    return h + '</div>';
  }
  function render() {
    var rows = listAll(); renderSync();
    ov.querySelector('#atRate').value = cfg.rate; ov.querySelector('#atMin').value = cfg.min; ov.querySelector('#atDays').value = cfg.days;
    /* ô tìm: không phân biệt dấu, chỉ lọc danh sách đang hiện (Chép Zalo vẫn lấy đủ) */
    var q = norm(query), shown = q ? rows.filter(function (x) { return norm(x.unit).indexOf(q) >= 0; }) : rows;
    ov.querySelector('#atNum').textContent = fmt(rows.filter(function (x) { return x.ton; }).length);
    ov.querySelector('#atTop').innerHTML = topHtml();
    ov.querySelector('#atList').innerHTML = shown.length ? rowsHtml(shown) : q ? '<div class="at-row rj"><b>Không tìm thấy “' + esc(query.trim()) + '” trong danh sách.</b></div>' : '<div class="at-row" style="border-left-color:#1f9d63"><b style="color:#0d6e44">Không có đơn vị nào vượt ngưỡng.</b></div>';
    ov.querySelector('#atNote').textContent = noteText() + (aged ? (aged.length ? ' Số ngày chờ tính theo ngày nộp, cập nhật ' + (agedAt || 'chưa rõ') + '.' : ' Chưa có dữ liệu ngày nộp của từng hồ sơ nên chưa cảnh báo được tồn quá ' + cfg.days + ' ngày và quá hạn.') :
      ' Chưa có dữ liệu ngày nộp hồ sơ nên mới cảnh báo theo tỷ lệ từ chối và số hồ sơ chưa xong. Chưa cảnh báo được tồn quá ' + cfg.days + ' ngày.');
  }
  function noteText() {
    return 'Hồ sơ tồn là hồ sơ chưa xử lý xong của ' + monthLabel() + (prevM.length ? ' và các tháng trước (' + prevM.map(function (q) { return 'tháng ' + q.m + ' theo lần đồng bộ ' + (q.at || 'chưa rõ'); }).join('; ') + ')' : '') + '.' + (prevErr.length ? ' Chưa tải được số liệu tháng ' + prevErr.join(', ') + ', bấm Làm mới để tải lại.' : '');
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
    var cfg0 = c.querySelector('.at-cfg'); if (cfg0) cfg0.innerHTML = '<span style="font-weight:800">Ngưỡng cảnh báo: từ chối từ ' + cfg.rate + '% (tối thiểu ' + cfg.min + ' hồ sơ) · tồn quá ' + cfg.days + ' ngày · chưa xong từ ' + cfg.pend + ' hồ sơ</span><span style="margin-left:auto;font-weight:700">Xuất lúc ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + '</span>';
    var top = c.querySelector('.at-top'); if (top) top.innerHTML = topHtml();
    var list = c.querySelector('.at-list'); list.style.cssText = 'overflow:visible;max-height:none;height:auto;flex:none';
    list.innerHTML = rows.length ? rowsHtml(rows) : '<div class="at-row" style="border-left-color:#1f9d63"><b style="color:#0d6e44">Không có đơn vị nào vượt ngưỡng.</b></div>';
    c.querySelector('.pu-avg b').textContent = fmt(rows.filter(function (x) { return x.ton; }).length);
    var note = c.querySelector('.at-note'); if (note) note.textContent = 'Đề nghị các đồng chí rà soát, xử lý dứt điểm. ' + noteText() + (aged && aged.length ? ' · Hồ sơ tồn tính theo ngày nộp, cập nhật ' + (agedAt || 'chưa rõ') + '.' : '');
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
    if (rej.length) t += '\n🟡 Tỷ lệ từ chối từ ' + cfg.rate + '%:\n' + list(rej, function (x) { return x.rej.map(function (r) { return r.p + ' ' + r.rej + '/' + r.rc + ' (' + pc2(r.rate) + ')'; }).join('; '); }) + '\n';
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
        if (v && v.ok && Array.isArray(v.rows)) { aged = v.rows; agedAt = v.updatedAtText || ''; agedFor = cfg.days; }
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
  window.AlertTon = { compute: compute, text: zaloText, open: open, refresh: refreshChip,
    setCfg: function (c) { var d = cfg.days; cfg.rate = c.rate; cfg.min = c.min; cfg.days = c.days; cfg.pend = c.pend; var up = function () { try { refreshChip(); if (ov && ov.classList.contains('open')) render(); } catch (e) {} }; up(); if (d !== cfg.days) loadAged().then(up); } };
})();
