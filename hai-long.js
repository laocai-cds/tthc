/* Mức độ hài lòng của đảng viên đối với các đơn vị.
 * - Popup "Đánh giá mức độ hài lòng": đảng viên chọn đơn vị, chấm 1–5 sao, nhập họ tên, số điện thoại, email, góp ý, rồi gửi.
 * - Thẻ "Mức độ hài lòng" trên Tổng quan (điểm trung bình chung, số phiếu, nhóm cao nhất).
 * - Cung cấp cho các bảng khác: hlInfo / hlScore / hlText / hlCell / hlAvgText (cột "Hài lòng" trong bảng xếp hạng, Excel, báo cáo).
 * Phiếu gửi bằng POST tới Apps Script (type 'hl'); số liệu đọc bằng JSONP action hl_get (chỉ điểm trung bình + số phiếu,
 * KHÔNG trả họ tên, số điện thoại, email). Mở thẳng popup bằng ?hailong=1 hoặc ?hailong=<tên đơn vị>. */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec';
  var CK = 'hl.cache', DK = 'hl.dev';
  var LABELS = ['', 'Rất không hài lòng', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];
  var legendHtml = function (cls) { var h = '<div class="' + cls + '">'; for (var i = 1; i <= 5; i++) h += '<span><b>' + new Array(i + 1).join('★') + '</b>' + LABELS[i] + '</span>'; return h + '</div>'; };
  /* số gõ bừa: cả dãy một chữ số, dãy tăng/giảm liên tiếp, hoặc một khối ngắn lặp lại (123123123123) */
  var fakeId = function (d) {
    if (/^(\d)\1+$/.test(d)) return true;
    var up = true, dn = true; for (var i = 1; i < d.length; i++) { var df = (+d[i] - +d[i - 1] + 10) % 10; if (df !== 1) up = false; if (df !== 9) dn = false; }
    if (up || dn) return true;
    for (var L = 2; L <= 6; L++) if (d.length % L === 0 && new Array(d.length / L + 1).join(d.slice(0, L)) === d) return true;
    return false;
  };
  var lblOf = function (v) { return LABELS[Math.min(5, Math.max(1, Math.round(v)))] || ''; };
  var S = { month: '', by: {}, total: { n: 0, avg: 0 }, totalAll: { n: 0, avg: 0 }, loaded: false };

  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fold = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); };
  var f2 = function (v) { return Number(v).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var curMonth = function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); };
  var $ = function (id) { return document.getElementById(id); };
  function dev() {
    try { var k = localStorage.getItem(DK); if (!k) { k = 'd' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem(DK, k); } return k; }
    catch (e) { return 'd' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36); }
  }
  function units() {
    try { var seen = {}, out = []; data.procedures.forEach(function (p) { p.units.forEach(function (u) { var n = String(u.unit || '').trim(); if (n && !seen[n]) { seen[n] = 1; out.push(n); } }); }); return out; }
    catch (e) { return []; }
  }

  /* ---------- Số liệu ---------- */
  function dist(r) { return r.length >= 8 ? [+r[3] || 0, +r[4] || 0, +r[5] || 0, +r[6] || 0, +r[7] || 0] : null; }
  function ingest(j) {
    S.month = j.month; S.by = {};
    (j.rows || []).forEach(function (r) { S.by[fold(r[0])] = { unit: r[0], avg: +r[1], n: +r[2], d: dist(r) }; });
    (j.all || []).forEach(function (r) { var k = fold(r[0]), o = S.by[k] || (S.by[k] = { unit: r[0], avg: 0, n: 0 }); o.allAvg = +r[1]; o.allN = +r[2]; o.allD = dist(r); });
    S.total = j.total || { n: 0, avg: 0 }; S.totalAll = j.totalAll || { n: 0, avg: 0 }; S.loaded = true; S.at = j.at || '';
  }
  var loading = false, lastLoad = 0;
  function load(force) {
    if (loading || (!force && Date.now() - lastLoad < 60000)) return;
    var m = curMonth();
    try { var c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.j && c.j.month === m && Date.now() - c.t < 180000 && !force) { ingest(c.j); lastLoad = Date.now(); changed(); return; } } catch (e) { }
    loading = true; lastLoad = Date.now();
    var cb = '__hl' + Date.now(), sc = document.createElement('script'), to = setTimeout(done, 15000);
    function done() { clearTimeout(to); loading = false; try { delete window[cb]; } catch (e) { window[cb] = undefined; } sc.remove(); }
    window[cb] = function (j) { done(); if (j && j.ok) { ingest(j); try { localStorage.setItem(CK, JSON.stringify({ t: Date.now(), j: j })); } catch (e) { } changed(); } };
    sc.onerror = done; sc.src = API + '?action=hl_get&month=' + m + '&callback=' + cb + '&_=' + Date.now(); document.head.appendChild(sc);
  }
  function changed() { renderCard(); try { renderTop5(); } catch (e) { } try { window.dispatchEvent(new Event('hl:loaded')); } catch (e) { } }

  window.hlLoad = load;
  window.hlStat = function () { var u = 0; Object.keys(S.by).forEach(function (k) { if (S.by[k].n > 0) u++; }); return { loaded: S.loaded, month: S.month, n: +S.total.n || 0, avg: +S.total.avg || 0, units: u }; };
  window.hlInfo = function (u) { var o = S.by[fold(u)]; return o && o.n ? o : null; };
  window.hlScore = function (u) { var o = window.hlInfo(u); return o ? o.avg : -1; };
  window.hlText = function (u) { var o = window.hlInfo(u); return o ? f2(o.avg) + ' ★ (' + o.n + ' phiếu)' : '—'; };
  /* cho báo cáo: số liệu hài lòng đúng tháng (all=false) hoặc cộng dồn (all=true); null nếu không đọc được */
  window.hlFetch = function (month) {
    return new Promise(function (ok) {
      var cb = '__hlr' + Date.now() + Math.random().toString(36).slice(2), sc = document.createElement('script'), to = setTimeout(function () { fin(null); }, 12000);
      function fin(v) { clearTimeout(to); window[cb] = function () { }; sc.remove(); ok(v); }
      window[cb] = function (j) { fin(j && j.ok && j.month === month ? j : null); };
      sc.onerror = function () { fin(null); }; sc.src = API + '?action=hl_get&month=' + month + '&callback=' + cb + '&_=' + Date.now(); document.head.appendChild(sc);
    });
  };
  window.hlTextOf = function (j, all) { var by = {}; ((j && (all ? j.all : j.rows)) || []).forEach(function (r) { by[fold(r[0])] = r; }); return function (u) { var r = by[fold(u)]; return r && +r[2] > 0 ? f2(+r[1]) + ' ★ (' + r[2] + ' phiếu)' : '—'; }; };
  window.hlNum = function (u) { var o = window.hlInfo(u); return o ? o.n : 0; };
  window.hlAvgText = function (list) {
    var s = 0, n = 0; (list || []).forEach(function (u) { var o = window.hlInfo(u); if (o) { s += o.avg * o.n; n += o.n; } });
    return n ? f2(s / n) + ' ★ (' + n + ')' : '—';
  };
  window.hlCell = function (u) {
    var o = window.hlInfo(u);
    if (!o) return '<td class="hl-c"><span class="hl-none">—</span></td>';
    var lv = o.avg >= 4 ? 'g' : o.avg >= 3 ? 'y' : 'r';
    return '<td class="hl-c"><span class="hl-b ' + lv + '"><b>' + f2(o.avg) + '</b> ★</span><small>' + o.n + ' phiếu</small></td>';
  };

  /* ---------- Giao diện ---------- */
  var css = document.createElement('style');
  css.textContent =
    '.hl-c{text-align:center;white-space:nowrap}.hl-c small{display:block;color:#6b7a90;font-size:11px;margin-top:2px}.hl-none{color:#9aa7b8}' +
    '.hl-b{display:inline-block;padding:3px 9px;border-radius:999px;font-weight:700;font-size:13px}.hl-b b{font-weight:800}' +
    '.hl-b.g{background:#dff5ea;color:#0d6b4a}.hl-b.y{background:#fff1c9;color:#8a6200}.hl-b.r{background:#fde0e0;color:#a3231b}' +
    '.tp-t col.c-hl{width:104px}' +
    '#hlCard{margin:0 0 16px;border-radius:18px;background:linear-gradient(120deg,#fff8e6,#fff 55%,#fff3f0);border:1px solid #f0dfb8;box-shadow:0 8px 26px rgba(120,80,0,.08);padding:16px 20px;display:grid;grid-template-columns:auto 1fr auto;gap:8px 22px;align-items:center;font-family:inherit}' +
    '#hlCard[hidden]{display:none}#hlCard .hl-ey{font-size:12px;font-weight:800;letter-spacing:.06em;color:#9a4d00;text-transform:uppercase}' +
    '#hlCard .hl-big{display:flex;align-items:baseline;gap:6px}#hlCard .hl-big b{font-size:40px;line-height:1;color:#7a4a00;font-weight:800}#hlCard .hl-big span{color:#9a7a3a;font-weight:700}' +
    '#hlCard .hl-st{color:#e0a800;font-size:20px;letter-spacing:2px;line-height:1.1}#hlCard .hl-sub{color:#5d6b82;font-size:13px;margin-top:3px}' +
    '#hlCard .hl-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;min-width:0}#hlCard .hl-top>b{font-size:12px;color:#5d6b82;margin-right:2px}' +
    '#hlCard .hl-chip{background:#fff;border:1px solid #ecd9a8;border-radius:999px;padding:4px 10px;font-size:12.5px;color:#4a3410;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#hlCard .hl-chip i{font-style:normal;font-weight:800;color:#b36b00}#hlCard .hl-act{display:flex;flex-direction:column;gap:7px}' +
    '.hl-btn{border:0;border-radius:11px;padding:9px 16px;font:inherit;font-weight:800;font-size:13.5px;cursor:pointer;background:linear-gradient(110deg,#c4161c,#e5483f);color:#fff;box-shadow:0 6px 14px rgba(196,22,28,.25)}' +
    '.hl-btn:hover{filter:brightness(1.07)}.hl-btn.g{background:#fff;color:#7a4a00;border:1px solid #e3cf9b;box-shadow:none}.hl-btn[disabled]{opacity:.6;cursor:wait}' +
    '@media(max-width:900px){#hlCard{grid-template-columns:1fr}#hlCard .hl-act{flex-direction:row;flex-wrap:wrap}}' +
    '#hlOv{position:fixed;inset:0;z-index:10090;display:none;align-items:center;justify-content:center;padding:14px 14px calc(14px + env(safe-area-inset-bottom));background:rgba(10,22,42,.6);backdrop-filter:blur(3px);font-family:"Be Vietnam Pro","Segoe UI",Arial,sans-serif;color:#172c4a}#hlOv.on{display:flex}' +
    '#hlBox{background:#fff;border-radius:18px;width:min(1040px,100%);max-height:98vh;max-height:calc(100dvh - 28px);overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;box-shadow:0 30px 80px rgba(5,15,35,.5);padding:20px 28px 22px}#hlBox .hl-g{display:grid;grid-template-columns:1fr 1fr;gap:0 34px}#hlBox .hl-col{min-width:0}#hlBox .hl-lead{font-size:14px}#hlBox .hl-row{border-top:1px solid #e3e9f1;padding-top:12px;margin-top:4px}@media(max-width:820px){#hlBox .hl-g{grid-template-columns:1fr}#hlBox{padding:16px 16px 28px}#hlBox .hl-row{position:sticky;bottom:-28px;background:#fff;padding-bottom:10px;z-index:2}}' +
    '#hlBox h3{margin:0 0 2px;font-size:19px;color:#8f0b12}#hlBox .hl-lead{margin:0 0 12px;color:#5d6b82;font-size:13px}' +
    '#hlBox label.hl-f{display:block;margin:0 0 10px;font-size:13px;font-weight:700;color:#26354d}#hlBox label.hl-f i{color:#c4161c;font-style:normal}' +
    '#hlBox input,#hlBox textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:9px 11px;border:1px solid #c9d3e0;border-radius:10px;font:inherit;font-weight:400;font-size:14px}' +
    '#hlBox input:focus,#hlBox textarea:focus{outline:2px solid #e3a84a;border-color:#e3a84a}#hlBox .hl-2{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}' +
    '.hl-cr{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px dashed #e3e9f1}.hl-ct{flex:1 1 210px;min-width:0}.hl-ct b{display:block;font-size:13px}.hl-ct small{display:block;font-size:11.5px;color:#6b7a90;line-height:1.35}.hl-cs{display:flex;margin-left:auto}'+
    '#hlStars{margin:2px 0 6px}#hlStars button{border:0;background:none;font-size:27px;line-height:1;color:#d5dbe5;cursor:pointer;padding:0 3px;transition:transform .12s}#hlStars button.on{color:#f0b100}#hlStars button:hover{transform:scale(1.12)}' +
    '#hlLbl{min-height:20px;font-weight:800;color:#9a4d00;font-size:14px;margin-bottom:8px}#hlBox .hl-note{font-size:12px;color:#6b7a90;margin:2px 0 10px}' +
    '#hlBox .hl-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}#hlMsg{font-size:13px;color:#5d6b82;flex:1;min-width:140px}#hlMsg.bad{color:#a3231b;font-weight:700}#hlMsg.ok{color:#0d6b4a;font-weight:700}' +
    '#hlBox .hl-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0}' +
    '#hlFab{display:flex;align-items:center;justify-content:center;gap:8px;width:calc(100% - 52px);margin:8px 26px 0;box-sizing:border-box;border:0;border-radius:14px;padding:8px 14px;font:inherit;font-weight:800;font-size:13px;line-height:1.2;cursor:pointer;background:linear-gradient(110deg,#e0a800,#f4c430);color:#4a2f00;box-shadow:0 8px 20px rgba(120,80,0,.3)}#hlFab:hover{filter:brightness(1.06)}' +
    '#hlFab{background:linear-gradient(110deg,#0a2f5c,#0b4f8c 55%,#0a6580);border:1px solid rgba(255,213,74,.55);font-size:13px;letter-spacing:.3px;box-shadow:0 6px 16px rgba(11,58,110,.28)}#hlFab span{display:inline-block;font-weight:800;color:#fff}'+
        '#hlFab .hl-tk{display:inline-flex;align-items:center;gap:6px;margin-left:6px;padding:3px 10px;border-radius:8px;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);color:#fff;font-weight:700;font-size:12.5px;line-height:1.2;min-width:0;max-width:62%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#hlFab .hl-tk.fl{animation:hlfl 3.2s both}@keyframes hlfl{0%{opacity:0;transform:translateY(6px);background:#ffd34d;color:#0b3a6e}12%{opacity:1;transform:none;background:#ffd34d;color:#0b3a6e}28%{background:rgba(255,255,255,.16);color:#fff}88%{opacity:1}100%{opacity:.15}}#hlFab:hover{filter:brightness(1.07)}@media(max-width:760px){#hlFab .hl-tk{display:none}}@media(max-width:760px){#hlFab{width:calc(100% - 28px);margin:8px 14px 0;font-size:13px}}@media(prefers-reduced-motion:reduce){#hlFab .hl-tk{animation:none!important}}'+
    '#tmRow{container-type:inline-size;margin:0 0 14px}#tmRow>.tmr{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}#tmRow #tmTop3{margin:0!important}@container (min-width:1120px){#tmRow>.tmr{grid-template-columns:minmax(0,1fr) 380px;align-items:start}}' +
    '#hlTop5{margin:0;padding:0;overflow:hidden;border-radius:14px;display:flex;flex-direction:column;font-family:inherit}#hlTop5 .h5-head{display:flex;align-items:center;gap:10px;padding:9px 14px;background:linear-gradient(135deg,#7a4a00,#c47b00);color:#fff;font-weight:800;font-size:12.5px;letter-spacing:.06em;text-transform:uppercase}' +
    '#hlTop5 .h5-head>span:last-child{min-width:0;white-space:nowrap}@media(max-width:760px){#hlTop5 .h5-head{gap:8px;padding:9px 10px;font-size:clamp(9px,2.9vw,12.5px);letter-spacing:.02em}#hlTop5 .h5-head small{font-size:clamp(9px,2.6vw,11px)}}' +
    '#hlTop5 .h5-head small{display:block;margin-top:2px;font-weight:500;font-size:.8em;letter-spacing:.02em;text-transform:none;opacity:.85}#hlTop5 .h5-ico{width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.4);display:inline-flex;align-items:center;justify-content:center;flex:none}' +
    '#hlTop5 .h5-body{padding:8px 10px 10px;background:#fffaf0;display:flex;flex-direction:column;gap:6px}#hlTop5 .h5-row{display:grid;grid-template-columns:26px minmax(0,1fr) auto;gap:9px;align-items:center;padding:6px 9px;border-radius:10px;background:#fff;border:1px solid #f0e2bd}' +
    '#hlTop5 .h5-rk{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;background:#f1ece0;color:#6b5320}#hlTop5 .h5-row:nth-child(1) .h5-rk{background:#f4c542;color:#412402}#hlTop5 .h5-row:nth-child(2) .h5-rk{background:#c7cbd3;color:#2c2c2a}#hlTop5 .h5-row:nth-child(3) .h5-rk{background:#f0997b;color:#4a1b0c}' +
    '#hlTop5 .h5-n{min-width:0}#hlTop5 .h5-n b{display:block;font-size:13px;color:#182b44;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#hlTop5 .h5-bar{display:block;height:5px;border-radius:99px;background:#f1e6c8;margin-top:5px;overflow:hidden}#hlTop5 .h5-bar i{display:block;height:100%;background:linear-gradient(90deg,#f0b100,#e07a00)}' +
    '#hlTop5 .h5-v{text-align:right;white-space:nowrap}#hlTop5 .h5-v b{display:block;font-size:14px;color:#9a4d00;font-weight:800}#hlTop5 .h5-v small{color:#6b7a90;font-size:11px}#hlTop5 .h5-empty{padding:18px 8px;text-align:center;color:#6b7a90;font-size:13px}#hlTop5 .h5-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:2px;font-size:11px;color:#7a6a3c}' +
    '#hlTop5:hover{box-shadow:0 6px 22px rgba(154,77,0,.22)}#hlTop5 .h5-all{background:none;border:0;padding:2px 0;font:inherit;font-weight:700;color:#9a4d00;cursor:pointer;text-decoration:underline}' +
    '#hlAll{position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.55);display:none;align-items:center;justify-content:center;padding:14px}#hlAll.on{display:flex}' +
    '#hlAll .ha-box{width:min(1080px,100%);max-height:calc(100vh - 28px);background:#fffaf0;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:inherit}' +
    '#hlAll .ha-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:linear-gradient(135deg,#7a4a00,#c47b00);color:#fff;font-weight:800;font-size:15px}#hlAll .ha-head small{display:block;margin-top:2px;font-weight:500;font-size:12px;opacity:.9}' +
    '#hlAll .ha-x{background:rgba(255,255,255,.2);border:0;color:#fff;width:32px;height:32px;border-radius:50%;font-size:22px;line-height:1;cursor:pointer}' +
    '#hlAll .ha-tool{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 16px;border-bottom:1px solid #f0e2bd}#hlAll .ha-tool input[type=search]{flex:1 1 200px;min-width:0;padding:8px 10px;border:1px solid #e3d3a3;border-radius:9px;font:inherit;font-size:13px;background:#fff}#hlAll .ha-tool label{font-size:12.5px;color:#6b5320;display:flex;align-items:center;gap:5px}' +
    '#hlAll .ha-wrap{overflow:auto;flex:1;min-height:0}#hlAll table{width:100%;border-collapse:collapse;font-size:13px}#hlAll th{position:sticky;top:0;background:#f6e9c6;color:#6b4a00;text-align:left;padding:8px 10px;font-size:12px;z-index:1}#hlAll td{padding:7px 10px;border-top:1px solid #f0e2bd;color:#182b44}#hlAll td.c,#hlAll th:nth-child(1),#hlAll th:nth-child(3),#hlAll th:nth-child(4){text-align:center}#hlAll tr.no td{color:#8a93a3}#hlAll tr.no em{font-size:12px}#hlAll .st{color:#e0a100;letter-spacing:1px}' +
    '#hlAll .ha-foot{padding:8px 16px;font-size:11.5px;color:#7a6a3c;border-top:1px solid #f0e2bd;background:#fffaf0}' +
    '.hl-leg{display:flex;flex-wrap:wrap;gap:4px 12px;margin:6px 0 2px;font-size:11.5px;color:#5b6b82}.hl-leg span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}.hl-leg b{color:#e0a100;font-size:12px;letter-spacing:0}#hlAll .ha-leg{margin:0;padding:8px 16px;background:#fff7e0;border-bottom:1px solid #f0e2bd;color:#6b5320}#hlAll .lb{display:block;font-size:11px;color:#6b5320;font-weight:600}' +
    '#hlAll th.sc{font-size:12px;text-align:center;white-space:nowrap}#hlAll th.sc small{display:block;font-weight:500;font-size:9.5px;opacity:.8}#hlAll td.sc{color:#8a93a3;min-width:52px}#hlAll td.sc.has{color:#9a4d00;font-weight:800;background:rgba(240,177,0,.1)}' +
    /* phiếu chiếm hết khung hình */
    '#hlOv{padding:0 0 env(safe-area-inset-bottom)}#hlOv #hlBox{width:100%;height:100%;max-height:none;border-radius:0;box-sizing:border-box}' +
    '#hlBox .hl-hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:2px 10px;min-height:24px}#hlBox .hl-hd .hl-f{font-weight:700;font-size:13.5px}#hlBox .hl-hd .hl-f i{color:#c4161c;font-style:normal}#hlBox .hl-hd .hl-f span{font-weight:400;color:#6b7a90;font-size:12px}#hlBox .hl-hd #hlLbl{margin:0;min-height:0;font-size:12.5px}#hlBox .hl-lgs{margin:2px 0 6px}' +
    '@media(min-width:821px){#hlOv #hlBox{display:flex;flex-direction:column;padding:14px 32px 14px}#hlBox #hlClose{align-self:flex-end;margin:3px 6px -33px 0;flex:none}#hlBox .hl-lead{margin-bottom:10px}' +
    '#hlBox .hl-g{flex:1 0 auto;grid-template-columns:1.2fr 1fr;grid-template-rows:1fr auto;gap:0 40px}#hlBox .hl-g>.hl-col{grid-row:1;display:flex;flex-direction:column}#hlOv .hl-g>.hl-col+.hl-col{align-self:stretch}#hlBox .hl-row{grid-column:2;grid-row:2;border-top:0;margin:0;padding-top:8px}#hlBox #hlSend{flex:1}#hlMsg:empty{display:none}' +
    '#hlBox #hlStars{flex:1;display:flex;flex-direction:column;gap:6px;margin:0}#hlOv #hlStars .hl-cr{flex:1 0 auto;margin:0;padding-top:3px;padding-bottom:3px}#hlBox .hl-ct b{font-size:14.5px}#hlBox .hl-ct small{font-size:13px}#hlBox #hlStars button{font-size:27px}' +
    '#hlBox .hl-col+.hl-col>label:last-child{flex:1;display:flex;flex-direction:column;margin-bottom:0}#hlBox #hlCmt{flex:1;min-height:48px;resize:none}#hlBox .hl-note{margin-bottom:8px}#hlBox .hl-lgs{flex-wrap:nowrap;justify-content:space-between;gap:4px 8px}}' +
    '@media(min-width:821px) and (max-height:660px){#hlOv #hlBox{padding:8px 24px}#hlBox h3{font-size:16px}#hlBox .hl-lead{display:none}#hlBox label.hl-f{margin-bottom:6px}#hlBox input,#hlBox textarea{padding:6px 10px;margin-top:2px}#hlBox .hl-cr{padding:2px 0}#hlBox .hl-ct b{font-size:13.5px}#hlBox .hl-ct small{font-size:12px;line-height:1.2}#hlBox #hlStars button{font-size:23px}#hlBox #hlStars{gap:4px}#hlOv #hlStars .hl-cr{padding-top:2px;padding-bottom:2px}#hlBox .hl-note{font-size:11px;line-height:1.3}#hlBox .hl-btn{padding:6px 14px}}' +
    /* màu sắc cho phiếu */
    '#hlOv #hlBox{background:linear-gradient(180deg,#fffaf0,#fff 45%,#f5f9ff)}#hlOv #hlBox h3{background:linear-gradient(100deg,#8f0b12,#c4161c 60%,#e0692f);color:#fff;border-radius:10px;padding:7px 14px;margin-bottom:6px}#hlOv #hlClose{position:relative;z-index:2;background:#ffe9a8;border-color:#ffd34d;color:#7a1f1a}' +
    '#hlOv .hl-cr{border:1px solid color-mix(in srgb,var(--c) 30%,#fff);border-left:5px solid var(--c);border-radius:9px;background:color-mix(in srgb,var(--c) 8%,#fff);padding-left:8px;padding-right:6px;margin-bottom:4px}#hlOv .hl-cr:nth-child(1){--c:#d62f2f}#hlOv .hl-cr:nth-child(2){--c:#e07a00}#hlOv .hl-cr:nth-child(3){--c:#b58a00}#hlOv .hl-cr:nth-child(4){--c:#178a52}#hlOv .hl-cr:nth-child(5){--c:#1668c7}#hlOv .hl-cr:nth-child(6){--c:#7b3fc4}' +
    '#hlOv .hl-ct b{color:color-mix(in srgb,var(--c) 80%,#000)}#hlOv .hl-no{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;margin-right:6px;border-radius:50%;background:var(--c);color:#fff;font-style:normal;font-size:11px;vertical-align:1px}#hlOv #hlStars button{color:#c3ccda}#hlOv #hlStars button.on{color:#f5a800;text-shadow:0 1px 3px rgba(180,110,0,.4)}' +
    '#hlOv .hl-col+.hl-col{background:#eef5ff;border:1px solid #cfe0f7;border-radius:12px;padding:10px 14px;align-self:start}#hlOv .hl-col+.hl-col label.hl-f{color:#0b3a6e}#hlOv input,#hlOv textarea{background:#fff;border-color:#b9cdea}#hlOv #hlLbl:not(:empty){display:inline-block;background:#fff1c9;border:1px solid #f0d27a;border-radius:99px;padding:2px 12px}#hlOv .hl-lgs{background:#fff7e0;border-radius:14px;padding:4px 12px}' +
    '.hl-uw{position:relative}#hlSug{position:absolute;left:0;right:0;top:100%;z-index:5;max-height:260px;overflow:auto;background:#fff;border:1px solid #e3a84a;border-radius:10px;box-shadow:0 14px 34px rgba(20,35,60,.22)}#hlSug[hidden]{display:none}#hlSug div{padding:8px 12px;font-size:14px;cursor:pointer;border-bottom:1px solid #f0f2f6}#hlSug div:hover,#hlSug div.on{background:#fff1c9}#hlSug em{display:block;padding:9px 12px;color:#8a93a3;font-size:13px}' +
    '@media print{#hlFab,#hlOv,#hlAll{display:none!important}}';
  document.head.appendChild(css);

  /* ---------- Popup nhập phiếu ---------- */
  var ov = document.createElement('div');
  ov.id = 'hlOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'hlTtl');
  ov.innerHTML =
    '<div id="hlBox"><button type="button" class="hl-btn g" id="hlClose" style="float:right;padding:6px 12px">Đóng</button>' +
    '<h3 id="hlTtl">⭐ Mức độ hài lòng của đảng viên</h3>' +
    '<p class="hl-lead">Đồng chí vui lòng chọn đơn vị và cho biết mức độ hài lòng khi thực hiện thủ tục (chuyển sinh hoạt, nhận xét, thu nộp đảng phí…).</p>' +
    '<div class="hl-g"><div class="hl-col"><div class="hl-uw"><label class="hl-f">Đơn vị <i>*</i><input id="hlUnit" placeholder="Gõ có dấu hoặc không dấu, ví dụ: bao thang" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hlSug" aria-autocomplete="list"></label><div id="hlSug" role="listbox" hidden></div></div>' +
    '<div class="hl-hd"><div class="hl-f">Chấm theo tiêu chí <i>*</i> <span>(chưa thực hiện thì bỏ qua)</span></div><div id="hlLbl"></div></div>' + legendHtml('hl-leg hl-lgs') + '<div id="hlStars"></div>' +
    '</div><div class="hl-col">' +
    '<label class="hl-f">Họ và tên <i>*</i><input id="hlName" maxlength="80" autocomplete="name" placeholder="Nguyễn Văn A"></label>' +
    '<div class="hl-2"><label class="hl-f">Số điện thoại <i>*</i><input id="hlPhone" type="tel" maxlength="20" autocomplete="tel" placeholder="09xx xxx xxx"></label>' +
    '<label class="hl-f">Email<input id="hlMail" type="email" maxlength="80" autocomplete="email" placeholder="ten@email.com"></label></div>' +
    '<label class="hl-f">Số thẻ đảng viên <i>*</i><span id="hlIdCnt" style="font-weight:600;color:#6b7a90;font-size:12px"></span><input id="hlId" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="Nhập đủ 12 chữ số trên thẻ đảng viên"></label>' +
    '<input class="hl-hp" id="hlHp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<p class="hl-note">Thông tin cá nhân (họ tên, số điện thoại, email, số thẻ đảng viên) chỉ dùng để xác minh phiếu và liên hệ khi cần; không công khai trên cổng. Mỗi đảng viên chỉ đánh giá 1 lần/tháng, cho 1 đơn vị.</p>' +
    '<label class="hl-f">Ý kiến, góp ý (không bắt buộc)<textarea id="hlCmt" rows="3" maxlength="300" placeholder="Điều làm đồng chí chưa hài lòng hoặc đề xuất cải tiến"></textarea></label>' +
    '</div><div class="hl-row"><button type="button" class="hl-btn" id="hlSend">Gửi đánh giá</button><span id="hlMsg" role="status"></span></div></div></div>';
  document.body.appendChild(ov);
  /* 6 tiêu chí: mỗi tiêu chí chấm 1–5, chưa thực hiện thì bỏ qua; điểm phiếu = trung bình các tiêu chí đã chấm */
  var CRIT = [['Công khai, hướng dẫn', 'Hồ sơ, quy trình, thời hạn được phổ biến rõ ràng, dễ hiểu'],
    ['Thuận tiện khi nộp trực tuyến', 'Nộp hồ sơ, đảng phí trên môi trường điện tử dễ thao tác, ít lỗi'],
    ['Thành phần hồ sơ', 'Không bị yêu cầu thêm giấy tờ ngoài quy định hoặc nộp lại thông tin đã có'],
    ['Thời gian giải quyết', 'Được giải quyết đúng hoặc sớm hơn thời hạn'],
    ['Thái độ, trách nhiệm hỗ trợ', 'Cán bộ phụ trách nhiệt tình, trả lời và hỗ trợ kịp thời'],
    ['Kết quả giải quyết', 'Kết quả chính xác; nếu từ chối thì nêu rõ lý do và cách bổ sung']];
  var marks = [0, 0, 0, 0, 0, 0];
  function avgMark() { var l = marks.filter(Boolean); return l.length ? l.reduce(function (x, y) { return x + y; }, 0) / l.length : 0; }
  function paintStars() {
    $('hlStars').innerHTML = CRIT.map(function (c, k) {
      var h = '<div class="hl-cr"><div class="hl-ct"><b><i class="hl-no">' + (k + 1) + '</i>' + c[0] + '</b><small>' + c[1] + '</small></div><div class="hl-cs" role="radiogroup" aria-label="' + c[0] + '">';
      for (var i = 1; i <= 5; i++) h += '<button type="button" role="radio" aria-checked="' + (i === marks[k]) + '" data-c="' + k + '" data-s="' + i + '" class="' + (i <= marks[k] ? 'on' : '') + '" title="' + LABELS[i] + '" aria-label="' + i + ' sao, ' + LABELS[i] + '">★</button>';
      return h + '</div></div>';
    }).join('');
    var v = avgMark(), n = marks.filter(Boolean).length;
    $('hlLbl').textContent = n ? 'Điểm phiếu: ' + f2(v) + '/5 · ' + lblOf(v) + ' (' + n + '/6 tiêu chí)' : '';
  }
  /* gợi ý đơn vị: không phân biệt dấu, gõ các từ theo thứ tự nào cũng được */
  var sugI = -1;
  function matchUnits(q) {
    var w = fold(q).split(' ').filter(Boolean);
    return units().filter(function (u) { var f = fold(u); return w.every(function (x) { return f.indexOf(x) >= 0; }); });
  }
  function hideSug() { var b = $('hlSug'); if (!b) return; b.hidden = true; sugI = -1; $('hlUnit').setAttribute('aria-expanded', 'false'); }
  function showSug() {
    var b = $('hlSug'), l = matchUnits($('hlUnit').value);
    sugI = -1; b.innerHTML = l.length ? l.map(function (u) { return '<div role="option" data-u="' + esc(u) + '">' + esc(u) + '</div>'; }).join('') : '<em>Không tìm thấy đơn vị</em>';
    b.hidden = false; b.scrollTop = 0; $('hlUnit').setAttribute('aria-expanded', 'true');
  }
  function pickUnit(u) { $('hlUnit').value = u; hideSug(); setMsg(''); }
  $('hlUnit').addEventListener('input', showSug);
  $('hlUnit').addEventListener('click', showSug);
  $('hlUnit').addEventListener('blur', function () { hideSug(); });
  $('hlUnit').addEventListener('keydown', function (e) {
    var b = $('hlSug');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); if (b.hidden) showSug();
      var it = b.querySelectorAll('[data-u]'); if (!it.length) return;
      sugI = e.key === 'ArrowDown' ? (sugI + 1) % it.length : (sugI <= 0 ? it.length : sugI) - 1;
      [].forEach.call(it, function (x, i) { x.classList.toggle('on', i === sugI); }); it[sugI].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !b.hidden) {
      e.preventDefault(); var c = b.querySelector('[data-u].on') || b.querySelector('[data-u]'); if (c) pickUnit(c.dataset.u);
    } else if (e.key === 'Escape' && !b.hidden) { e.stopPropagation(); hideSug(); }
  });
  $('hlSug').addEventListener('mousedown', function (e) { e.preventDefault(); var x = e.target.closest('[data-u]'); if (x) pickUnit(x.dataset.u); });
  function setMsg(t, k) { var m = $('hlMsg'); m.textContent = t || ''; m.className = k || ''; }
  function openForm(unit) {
    hideSug();
    if (unit && typeof unit === 'string') $('hlUnit').value = unit;
    marks = [0, 0, 0, 0, 0, 0]; paintStars(); setMsg(''); $('hlSend').disabled = false;
    ov.classList.add('on'); document.documentElement.style.overflow = 'hidden'; setTimeout(function () { try { $(unit ? 'hlName' : 'hlUnit').focus(); } catch (e) { } }, 50);
  }
  function closeForm() { ov.classList.remove('on'); document.documentElement.style.overflow = ''; }
  window.hlOpen = openForm;
  $('hlClose').onclick = closeForm;
  ov.addEventListener('mousedown', function (e) { if (e.target === ov) closeForm(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) closeForm(); });
  $('hlStars').addEventListener('click', function (e) { var b = e.target.closest('button[data-s]'); if (!b) return; var k = +b.dataset.c, v = +b.dataset.s; marks[k] = marks[k] === v ? 0 : v; /* bấm lại sao đã chọn = bỏ qua */ paintStars(); var f = $('hlStars').querySelector('button[data-c="' + k + '"][data-s="' + v + '"]'); if (f) f.focus(); });
  $('hlId').addEventListener('input', function () { var d = this.value.replace(/\D/g, '').slice(0, 12); this.value = d; var c = $('hlIdCnt'); c.textContent = d ? '(' + d.length + '/12)' : ''; c.style.color = d.length === 12 ? '#16794c' : '#6b7a90'; });
  $('hlSend').onclick = function () {
    var list = units(), u = $('hlUnit').value.trim(), hit = list.filter(function (x) { return fold(x) === fold(u); })[0];
    if (!hit && u) { var near = matchUnits(u); if (near.length === 1) { hit = near[0]; $('hlUnit').value = hit; } } /* gõ tắt mà chỉ khớp 1 đơn vị */
    var name = $('hlName').value.trim(), ph = $('hlPhone').value.trim(), mail = $('hlMail').value.trim();
    if (!hit) return setMsg('Vui lòng chọn đúng đơn vị trong danh sách gợi ý.', 'bad');
    if (!avgMark()) return setMsg('Vui lòng chấm ít nhất 1 tiêu chí.', 'bad');
    if (name.length < 2) return setMsg('Vui lòng nhập họ và tên.', 'bad');
    if (ph.replace(/\D/g, '').length < 9) return setMsg(ph ? 'Số điện thoại chưa đúng.' : 'Vui lòng nhập số điện thoại.', 'bad');
    if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return setMsg('Email chưa đúng.', 'bad');
    var cccd = $('hlId').value.replace(/\D/g, '');
    if (cccd.length === 12 && fakeId(cccd)) return setMsg('Số thẻ đảng viên không hợp lệ, vui lòng nhập đúng số ghi trên thẻ.', 'bad');
    if (cccd.length !== 12) return setMsg(cccd ? 'Số thẻ đảng viên phải đủ 12 chữ số (đang có ' + cccd.length + ').' : 'Vui lòng nhập số thẻ đảng viên (12 chữ số).', 'bad');
    var btn = $('hlSend'); btn.disabled = true; setMsg('Đang gửi…');
    var payload = { type: 'hl', u: hit, s: Math.round(avgMark()), tc: marks.map(function (v) { return v || ''; }).join(','), k: dev(), c: $('hlCmt').value.trim(), n: name, p: ph, e: mail, i: cccd, h: $('hlHp').value };
    /* đọc trả lời của máy chủ để báo đúng khi số thẻ đã đánh giá đơn vị này */
    fetch(API, { method: 'POST', body: new URLSearchParams({ payload: JSON.stringify(payload) }) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) { btn.disabled = false; setMsg((j && j.error) || 'Chưa ghi nhận được, vui lòng thử lại.', 'bad'); return; }
        setMsg('Cảm ơn đồng chí! Đã ghi nhận đánh giá.', 'ok');
        try { localStorage.removeItem(CK); } catch (e) { }
        setTimeout(function () { lastLoad = 0; load(true); }, 2500);
        setTimeout(closeForm, 1800);
      })
      .catch(function () { btn.disabled = false; setMsg('Chưa xác nhận được phiếu, kiểm tra mạng rồi thử lại.', 'bad'); });
  };

  /* nút nổi + mở bằng đường dẫn */
  var fab = document.createElement('button');
  fab.id = 'hlFab'; fab.type = 'button'; fab.innerHTML = '<span>⭐ Đánh giá mức độ hài lòng</span><span class="hl-tk" id="hlTk" hidden></span>'; fab.onclick = function () { openForm(); };
  /* chạy chữ: lần lượt hiện điểm hài lòng của các đơn vị đã có đánh giá (chỉ điểm TB và số phiếu) */
  var tkI = 0, tkT = null;
  function tkList() {
    var useMonth = S.total.n > 0;
    return Object.keys(S.by).map(function (k) { var o = S.by[k]; return useMonth ? { unit: o.unit, avg: o.avg, n: o.n } : { unit: o.unit, avg: o.allAvg || 0, n: o.allN || 0 }; })
      .filter(function (o) { return o.n > 0; }).sort(function (a, b) { return b.avg - a.avg || b.n - a.n; });
  }
  function tkShow() {
    var el = $('hlTk'); if (!el) return; var l = tkList();
    if (!l.length) { el.hidden = !S.loaded; el.innerHTML = 'Hãy là người đánh giá đầu tiên'; return; }
    el.hidden = false; var o = l[tkI++ % l.length]; el.innerHTML = '⭐ <b>' + f2(o.avg) + '</b> · ' + esc(o.unit) + ' · ' + o.n + ' phiếu'; el.title = o.unit;
    el.classList.remove('fl'); void el.offsetWidth; el.classList.add('fl');
  }
  window.addEventListener('hl:loaded', function () { tkShow(); if (!tkT) tkT = setInterval(tkShow, 3200); });
  function mountFab() {
    if (fab.isConnected) return true;
    var host = $('alertTonChip') || $('adStrip'); if (!host || !host.parentNode) return false;
    host.parentNode.insertBefore(fab, host.nextSibling); return true;
  }
  var ft = 0, fi = setInterval(function () { ft++; if (mountFab()) { clearInterval(fi); } else if (ft > 120) { clearInterval(fi); document.body.appendChild(fab); fab.style.position = 'fixed'; fab.style.right = '12px'; fab.style.bottom = '12px'; fab.style.width = 'auto'; fab.style.margin = '0'; } }, 500);
  /* nếu thanh cảnh báo hồ sơ tồn gắn sau, đặt thanh này ngay dưới nó */
  setInterval(function () { var c = $('alertTonChip'); if (c && fab.isConnected && fab.previousSibling !== c && c.parentNode === fab.parentNode) c.parentNode.insertBefore(fab, c.nextSibling); }, 2000);

  /* ---------- Thẻ trên Tổng quan ---------- */
  var card = document.createElement('section'); card.id = 'hlCard'; card.hidden = true; card.setAttribute('aria-label', 'Mức độ hài lòng của đảng viên');
  function stars(v) { var r = Math.round(v), s = ''; for (var i = 1; i <= 5; i++) s += i <= r ? '★' : '☆'; return s; }
  function renderCard() {
    var T = S.total, A = S.totalAll, mm = S.month ? (+S.month.slice(5)) + '/' + S.month.slice(0, 4) : '';
    var have = Object.keys(S.by).filter(function (k) { return S.by[k].n > 0; }).map(function (k) { return S.by[k]; });
    var top = have.slice().sort(function (a, b) { return b.avg - a.avg || b.n - a.n; }).slice(0, 3);
    var n = T.n ? T : A, label = T.n ? 'tháng ' + mm : 'lũy kế';
    card.innerHTML =
      '<div><div class="hl-ey">⭐ Mức độ hài lòng của đảng viên</div>' +
      '<div class="hl-big"><b>' + (n.n ? f2(n.avg) : '—') + '</b><span>/ 5</span></div><div class="hl-st">' + (n.n ? stars(n.avg) : '☆☆☆☆☆') + '</div></div>' +
      '<div><div class="hl-sub">' + (S.loaded ? (T.n ? '<b>' + T.n + '</b> phiếu trong tháng ' + mm + ' · <b>' + have.length + '</b>/' + units().length + ' đơn vị có phiếu' + (A.n > T.n ? ' · lũy kế ' + A.n + ' phiếu, điểm ' + f2(A.avg) : '') : (A.n ? 'Tháng ' + mm + ' chưa có phiếu · lũy kế ' + A.n + ' phiếu, điểm ' + f2(A.avg) : 'Chưa có phiếu đánh giá nào. Mời đảng viên đánh giá để có số liệu.')) : 'Đang tải số liệu…') + '</div>' +
      (top.length ? '<div class="hl-top"><b>Cao nhất:</b>' + top.map(function (o) { return '<span class="hl-chip" title="' + esc(o.unit) + '">' + esc(o.unit) + ' <i>' + f2(o.avg) + '★</i> (' + o.n + ')</span>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="hl-act"><button type="button" class="hl-btn" data-hl-open>Đánh giá ngay</button><button type="button" class="hl-btn g" data-hl-copy>Sao chép link phiếu</button></div>';
    card.dataset.label = label;
  }
  card.addEventListener('click', function (e) {
    if (e.target.closest('[data-hl-open]')) openForm();
    var c = e.target.closest('[data-hl-copy]');
    if (c) { var link = location.origin + location.pathname + '?hailong=1', t = c.textContent; (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { c.textContent = 'Đã sao chép ✓'; }, function () { window.prompt('Sao chép link phiếu:', link); }); setTimeout(function () { c.textContent = t; }, 1800); }
  });

  /* ---------- Bảng đủ các đơn vị: điểm hài lòng, số phiếu (bấm vào bảng Top 05 để mở) ---------- */
  var allOv = document.createElement('div'); allOv.id = 'hlAll';
  allOv.innerHTML = '<div class="ha-box" role="dialog" aria-modal="true" aria-label="Mức độ hài lòng của các đơn vị"><div class="ha-head"><span>⭐ Mức độ hài lòng của đảng viên theo đơn vị<small id="haSub"></small></span><button type="button" class="ha-x" id="haX" aria-label="Đóng">×</button></div>' +
    '<div class="ha-tool"><input id="haQ" type="search" placeholder="Tìm đơn vị…" autocomplete="off"><label><input type="checkbox" id="haOnly"> Chỉ đơn vị đã có đánh giá</label><button type="button" class="hl-btn" data-hl-open style="padding:6px 12px;font-size:12px">Đánh giá ngay</button><button type="button" class="hl-btn" id="haImg" style="padding:6px 12px;font-size:12px;background:#7b2cbf" title="Xuất toàn bộ đơn vị thành một file ảnh PNG">🖼 Xuất ảnh</button></div>' +
    '' + legendHtml('hl-leg ha-leg') + '<div class="ha-wrap"><table><thead><tr><th>Hạng</th><th>Đơn vị xử lý thủ tục hành chính</th><th>Điểm TB</th><th>Số phiếu</th><th class="sc" title="Số phiếu chấm 5 sao">5★<small>Rất hài lòng</small></th><th class="sc" title="Số phiếu chấm 4 sao">4★<small>Hài lòng</small></th><th class="sc" title="Số phiếu chấm 3 sao">3★<small>Bình thường</small></th><th class="sc" title="Số phiếu chấm 2 sao">2★<small>Chưa hài lòng</small></th><th class="sc" title="Số phiếu chấm 1 sao">1★<small>Rất không hài lòng</small></th></tr></thead><tbody id="haBody"></tbody></table></div><div class="ha-foot" id="haFoot"></div></div>';
  function allRows() {
    var useMonth = S.total.n > 0, by = {};
    Object.keys(S.by).forEach(function (k) { var o = S.by[k]; by[k] = useMonth ? { avg: o.avg, n: o.n, d: o.d } : { avg: o.allAvg || 0, n: o.allN || 0, d: o.allD }; });
    var list = units().map(function (u) { var o = by[fold(u)]; return { unit: u, avg: o && o.n > 0 ? o.avg : 0, n: o && o.n > 0 ? o.n : 0, d: o && o.n > 0 ? o.d : null }; });
    list.sort(function (a, b) { return (b.n > 0) - (a.n > 0) || b.avg - a.avg || b.n - a.n || a.unit.localeCompare(b.unit, 'vi'); });
    var r = 0; list.forEach(function (o) { o.rank = o.n > 0 ? ++r : 0; });
    return { list: list, useMonth: useMonth };
  }
  function renderAll() {
    var d = allRows(), q = fold($('haQ').value), only = $('haOnly').checked, rated = d.list.filter(function (o) { return o.n > 0; }).length;
    var mm = S.month ? (+S.month.slice(5)) + '/' + S.month.slice(0, 4) : '';
    $('haSub').textContent = (d.useMonth ? 'Tháng ' + mm : 'Lũy kế') + ' · ' + rated + '/' + d.list.length + ' đơn vị đã có đánh giá';
    var rows = d.list.filter(function (o) { return (!q || fold(o.unit).indexOf(q) >= 0) && (!only || o.n > 0); });
    $('haBody').innerHTML = rows.length ? rows.map(function (o) {
      return '<tr class="' + (o.n ? '' : 'no') + '"><td class="c">' + (o.rank || '—') + '</td><td>' + esc(o.unit) + '</td><td class="c">' + (o.n ? '<b>' + f2(o.avg) + '</b> <span class="st">' + stars(o.avg) + '</span><small class="lb">' + lblOf(o.avg) + '</small>' : '<em>Chưa có đánh giá</em>') + '</td><td class="c">' + (o.n || '—') + '</td>' + [4, 3, 2, 1, 0].map(function (i) { var v = o.n && o.d ? o.d[i] : null; return '<td class="c sc' + (v ? ' has' : '') + '">' + (v == null ? '—' : (v || '·')) + '</td>'; }).join('') + '</tr>';
    }).join('') : '<tr><td colspan="9" class="c" style="padding:18px">Không tìm thấy đơn vị phù hợp.</td></tr>';
    $('haFoot').textContent = 'Hiển thị ' + rows.length + ' đơn vị · thang điểm 1–5 · chỉ công bố điểm trung bình và số phiếu, không công bố thông tin người chấm.';
  }
  /* ---------- Xuất ảnh toàn bộ đơn vị (2 cột, không phụ thuộc ô tìm / ô lọc) ---------- */
  var H2C = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
  function loadH2C() {
    if (window.html2canvas) return Promise.resolve();
    return new Promise(function (res, rej) { var sc = document.createElement('script'); sc.src = H2C; sc.onload = res; sc.onerror = function () { sc.remove(); rej(new Error('load')); }; document.head.appendChild(sc); });
  }
  function imgNode() {
    var d = allRows(), L = d.list, rated = L.filter(function (o) { return o.n > 0; }).length, t = d.useMonth ? S.total : S.totalAll;
    var mm = S.month ? (+S.month.slice(5)) + '/' + S.month.slice(0, 4) : '';
    var cell = 'border:1px solid #ecdcb4;height:37px;padding:0 6px;text-align:center;vertical-align:middle;';
    function table(list) {
      var h = '<table style="width:100%;table-layout:fixed;border-collapse:collapse;background:#fff;font-size:15px;color:#182b44"><colgroup><col style="width:56px"><col><col style="width:96px"><col style="width:62px">' + new Array(6).join('<col style="width:46px">') + '</colgroup><tr>';
      ['Hạng', 'Đơn vị xử lý thủ tục hành chính', 'Điểm TB', 'Phiếu', '5★', '4★', '3★', '2★', '1★'].forEach(function (x, i) { h += '<th style="' + cell + 'background:#f6e9c6;color:#6b4a00;' + (i === 1 ? 'text-align:left;padding-left:10px' : '') + '">' + x + '</th>'; });
      h += '</tr>';
      list.forEach(function (o) {
        h += '<tr style="color:' + (o.n ? '#182b44' : '#7d8798') + '"><td style="' + cell + '">' + (o.rank || '–') + '</td><td style="' + cell + 'text-align:left;padding-left:10px">' + esc(o.unit) + '</td>';
        if (!o.n) h += '<td colspan="7" style="' + cell + 'font-size:13.5px">Chưa có đánh giá</td>';
        else h += '<td style="' + cell + '"><b>' + f2(o.avg) + '</b> <span style="color:#e0a100">★</span></td><td style="' + cell + '">' + o.n + '</td>' +
          [4, 3, 2, 1, 0].map(function (i) { var v = o.d ? o.d[i] : null; return '<td style="' + cell + (v ? 'background:#fdf0cc;color:#9a4d00;font-weight:800' : '') + '">' + (v == null ? '—' : (v || '·')) + '</td>'; }).join('');
        h += '</tr>';
      });
      return h + '</table>';
    }
    var half = Math.ceil(L.length / 2), n = document.createElement('div');
    n.style.cssText = 'position:absolute;left:-20000px;top:0;width:1800px;background:#fffaf0;font-family:"Be Vietnam Pro","Segoe UI",Arial,sans-serif;line-height:1.3';
    n.innerHTML = '<div style="background:#96580a;color:#fff;text-align:center;padding:22px"><div style="font-size:32px;font-weight:800">⭐ MỨC ĐỘ HÀI LÒNG CỦA ĐẢNG VIÊN THEO ĐƠN VỊ</div><div style="font-size:20px;margin-top:6px">' +
      (d.useMonth ? 'Tháng ' + mm : 'Lũy kế') + ' · ' + rated + '/' + L.length + ' đơn vị đã có đánh giá · ' + t.n + ' phiếu' + (t.n ? ' · điểm trung bình chung ' + f2(t.avg) + '/5' : '') + '</div></div>' +
      '<div style="background:#fff3d6;color:#6b5320;text-align:center;padding:11px;font-size:17px">' + [1, 2, 3, 4, 5].map(function (i) { return '<span style="margin:0 12px"><b style="color:#d99500">' + new Array(i + 1).join('★') + '</b> ' + LABELS[i] + '</span>'; }).join('') + '</div>' +
      '<div style="display:flex;gap:16px;padding:14px;align-items:flex-start"><div style="flex:1;min-width:0">' + table(L.slice(0, half)) + '</div><div style="flex:1;min-width:0">' + table(L.slice(half)) + '</div></div>' +
      '<div style="text-align:center;color:#7a6a3c;font-size:15px;padding:4px 20px 20px">Số liệu lúc ' + esc(S.at || '—') + ' · thang điểm 1–5 · chỉ công bố điểm trung bình và số phiếu, không công bố thông tin người chấm.</div>';
    return n;
  }
  function exportImg() {
    var btn = $('haImg'); if (btn.disabled) return;
    var old = '🖼 Xuất ảnh', node = null, end = function (t) { if (node) node.remove(); btn.textContent = t; setTimeout(function () { btn.textContent = old; btn.disabled = false; }, 2200); };
    if (!S.loaded) { btn.disabled = true; return end('Chưa tải xong số liệu'); }
    btn.disabled = true; btn.textContent = 'Đang tạo ảnh…';
    loadH2C().then(function () {
      node = imgNode(); document.body.appendChild(node);
      return window.html2canvas(node, { scale: 1.6, backgroundColor: '#fffaf0', logging: false, windowWidth: 1800 });
    }).then(function (cv) {
      return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/png'); });
    }).then(function (b) {
      var a = document.createElement('a'), url = URL.createObjectURL(b);
      a.href = url; a.download = 'hai-long-don-vi-' + (S.total.n > 0 ? S.month : 'luy-ke') + '.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      end('Đã xuất ảnh ✓');
    }).catch(function () { end('Không tạo được ảnh'); });
  }
  function openAll() { document.body.appendChild(allOv); renderAll(); allOv.classList.add('on'); document.documentElement.style.overflow = 'hidden'; }
  function closeAll() { allOv.classList.remove('on'); document.documentElement.style.overflow = ''; }
  allOv.addEventListener('mousedown', function (e) { if (e.target === allOv) closeAll(); });
  allOv.addEventListener('click', function (e) { if (e.target.closest('#haX')) closeAll(); else if (e.target.closest('#haImg')) exportImg(); else if (e.target.closest('[data-hl-open]')) { closeAll(); openForm(); } });
  allOv.addEventListener('input', renderAll); allOv.addEventListener('change', renderAll);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && allOv.classList.contains('on')) closeAll(); });
  window.hlOpenAll = openAll;
  window.addEventListener('hl:loaded', function () { if (allOv.classList.contains('on')) renderAll(); });

  /* ---------- Bảng Top 03 đơn vị có mức độ hài lòng cao, cạnh bảng "Đơn vị tiêu biểu của tháng" ---------- */
  var top5 = document.createElement('section'); top5.id = 'hlTop5'; top5.className = 'panel'; top5.setAttribute('aria-label', 'Top 03 đơn vị có mức độ hài lòng cao');
  function renderTop5() {
    var mm = S.month ? (+S.month.slice(5)) + '/' + S.month.slice(0, 4) : '', useMonth = S.total.n > 0;
    var list = Object.keys(S.by).map(function (k) { var o = S.by[k]; return useMonth ? { unit: o.unit, avg: o.avg, n: o.n } : { unit: o.unit, avg: o.allAvg || 0, n: o.allN || 0 }; })
      .filter(function (o) { return o.n > 0; }).sort(function (a, b) { return b.avg - a.avg || b.n - a.n || a.unit.localeCompare(b.unit, 'vi'); }).slice(0, 3);
    top5.innerHTML = '<div class="h5-head"><span class="h5-ico" aria-hidden="true">⭐</span><span>Top 03 đơn vị có mức độ hài lòng cao<small>' + (S.loaded ? (useMonth ? 'Điểm trung bình đảng viên chấm · tháng ' + mm : 'Điểm trung bình đảng viên chấm · lũy kế') : 'Đang tải số liệu…') + '</small></span></div>' +
      '<div class="h5-body">' + (list.length ? list.map(function (o, i) {
        return '<div class="h5-row"><span class="h5-rk">' + (i + 1) + '</span><span class="h5-n"><b title="' + esc(o.unit) + '">' + esc(o.unit) + '</b><span class="h5-bar"><i style="width:' + Math.min(100, o.avg / 5 * 100).toFixed(1) + '%"></i></span></span><span class="h5-v"><b>' + f2(o.avg) + ' ★</b><small>' + o.n + ' phiếu</small></span></div>';
      }).join('') : '<div class="h5-empty">' + (S.loaded ? 'Chưa có đơn vị nào được đảng viên đánh giá.<br>Mời đảng viên bấm “Đánh giá mức độ hài lòng”.' : 'Đang tải…') + '</div>') +
      '<div class="h5-foot"><button type="button" class="h5-all" data-hl-all>Xem tất cả đơn vị ›</button><button type="button" class="hl-btn" data-hl-open style="padding:5px 11px;font-size:11.5px">Đánh giá ngay</button></div></div>';
  }
  top5.addEventListener('click', function (e) { if (e.target.closest('[data-hl-open]')) openForm(); else openAll(); });
  top5.style.cursor = 'pointer'; top5.title = 'Bấm để xem mức hài lòng của tất cả đơn vị';
  function placeTop5() {
    var tm = $('tmTop3'); if (!tm || !tm.parentNode) return false;
    var row = $('tmRow');
    if (!row) { row = document.createElement('div'); row.id = 'tmRow'; var inner = document.createElement('div'); inner.className = 'tmr'; row.appendChild(inner); tm.parentNode.insertBefore(row, tm); inner.appendChild(tm); }
    var inn = row.firstChild; if (top5.parentNode !== inn) inn.appendChild(top5);
    return true;
  }
  var t5 = 0, ti = setInterval(function () { t5++; if (placeTop5()) { clearInterval(ti); renderTop5(); } else if (t5 > 120) clearInterval(ti); }, 500);
  function place() {
    var cards = $('cards'); if (!cards || !cards.parentNode) return false;
    if (card.parentNode !== cards.parentNode) cards.parentNode.insertBefore(card, cards.nextSibling);
    var ovw = $('overallRanking'); card.hidden = !!(ovw && ovw.hidden); return true;
  }
  var tries = 0, t = setInterval(function () {
    tries++;
    if (place() && typeof data !== 'undefined' && data && data.procedures) { clearInterval(t); renderCard(); load(); setInterval(function () { if (!document.hidden) load(true); }, 180000); var ovw = $('overallRanking'); if (ovw) new MutationObserver(place).observe(ovw, { attributes: true, attributeFilter: ['hidden'] }); autoOpen(); }
    else if (tries > 120) clearInterval(t);
  }, 500);
  function autoOpen() {
    try { var q = new URLSearchParams(location.search).get('hailong'); if (q === null) return; var hit = units().filter(function (x) { return fold(x) === fold(q); })[0]; openForm(hit || ''); } catch (e) { }
  }
})();
