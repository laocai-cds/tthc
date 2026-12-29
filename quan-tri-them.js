/* Quản trị: (1) Đơn vị còn thiếu thông tin, (2) Tình trạng đồng bộ, (3) Chốt số liệu cuối tháng.
 * Chỉ đọc số liệu; không ghi lên Google Sheets. Bản chốt lưu trên máy này (localStorage) và tải ra Excel. */
(function () {
  'use strict';
  var SITES = [["Văn Bàn", "https://script.google.com/macros/s/AKfycbwA6gO_3VpRmqjs1qIPprnFzo-Ala4uBqsYK3620rzqv3bl_27N623RFnf9V9wXxV12/exec"], ["Xuân Hòa", "https://script.google.com/macros/s/AKfycbxNpIwIdSufuR51f3iLL1eKILxo9Km3BjvhGiyeXVZ7d1_3SBXWexRBaSBbTY9LEbYu/exec"], ["Púng Luông", "https://script.google.com/macros/s/AKfycbzb0GE2RWwHftri7SGaW8uh4l8bt58e01bzWW1xgZiwVHBVUNkoAnd1mOePbSny16nh7Q/exec"], ["Bảo Thắng", "https://script.google.com/macros/s/AKfycbxAaE46jDGIDki4cYGffdymtqMqJDfnutoP7QsVgLM8kyMu-3gpBxfdEZGn8HMsWrR1/exec"], ["Lương Thịnh", "https://script.google.com/macros/s/AKfycbw8NhU4T_iEjgoQebNAGVbjTs9rcaTIzkeDTtztpdFEkMwgNc1gRqk7jsmsBMgNxI6MKA/exec"], ["Nghĩa Đô", "https://script.google.com/macros/s/AKfycbyA58Z6sF1diN5q_xLTRW8Eb7z6RHBB6sODiluiw3dqWDDIORLV84BD4VMm07c2YHs6gg/exec"], ["Phình Hồ", "https://script.google.com/macros/s/AKfycbxVbYRtH1aYVo3gkA7lMPpfu7gCShvAvozkh71d7kJTkjXHltAvfVp8O2yW1CS31pc1UQ/exec"], ["Phúc Khánh", "https://script.google.com/macros/s/AKfycbzmZKP2MNQ8Hgeh4Qc1QjZp98ddQLyjqrIohVUrbaRaHO0sJg4_KMxJLF9Znhem876dmQ/exec"], ["Si Ma Cai", "https://script.google.com/macros/s/AKfycbyb0fvQHdmdDwKMOnF4qM-K5CniGORlNzRKjKaxKe6Whc19PLj8myU3yQ7aiYXPYlcylQ/exec"], ["Trạm Tấu", "https://script.google.com/macros/s/AKfycbyDJxQWv3T9ESqRZAPYhyP-HyKEIgJa3oxiYmG4qcs-RR-ha9gZb1374VxhAm3iWq_W/exec"], ["Võ Lao", "https://script.google.com/macros/s/AKfycbyZuNu5E1HxfD7kAL195eZ2JpTaElgViDjGDHTauIhXpC7lnqjPixHd49VpuhsIbXmh/exec"], ["Dền Sáng", "https://script.google.com/macros/s/AKfycbzABnJRJPBsEx0qQ5GtEK05nRHjsbUZQHKu23adXPwTAiVG_1CZ8pFnhZf1gS6gqDVpmw/exec"], ["Xuân Quang", "https://script.google.com/macros/s/AKfycbyfW_GQckCdByg0recIU4Hgjjrv6l_UGjijxs-272FZrAI3ZPmtl1Oj0NR_XWg-pj9J/exec"], ["Bảo Yên", "https://script.google.com/macros/s/AKfycbx7DepxIeL4cMMPNnH_aHMpSf8n3FWwzodoXaHG6yBjlVOYzmInEX2UstUbHIN7T_ep/exec"]];
  var API03 = 'https://script.google.com/macros/s/AKfycbym3FHqtE20kg8F3SCuc6LizXSwGhSFT-KBY90c58BuOuRigFbOdyruPkTx4uBscZ-ibw/exec';
  var APITON = 'https://script.google.com/macros/s/AKfycbwDSyjO2wZsqcNs40-VR_E5G6czcqmNkjVziKBRXqVay18wlHqaTaJUiK5Wsz2tFaHJ/exec';
  var APIDP = 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var pc = function (v) { return (Math.floor(v * 10000 + 1e-6) / 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var dt = function (t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ngày ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
  var mName = function (k) { return 'Tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4); };
  var curKey = function () { var d = window.DuesMonth && DuesMonth.currentKey && DuesMonth.currentKey(); if (d) return d; var n = new Date(); return n.getFullYear() + '-' + pad(n.getMonth() + 1); };
  var SHORT = { 'chinh-thuc': 'SH chính thức', 'tam-thoi': 'SH tạm thời', 'nhan-xet': 'Nhận xét cư trú' };
  var plabel = function (p) { return p.kind === 'fee' ? 'Đảng phí' : SHORT[p.id] || p.short; };

  var css = document.createElement('style');
  css.textContent = '#qtOv{position:fixed;inset:0;z-index:99999;background:rgba(15,25,40,.55);display:none;align-items:center;justify-content:center;padding:8px;font-family:"Segoe UI",system-ui,sans-serif}#qtOv.on{display:flex}' +
    '#qtOv .qt-box{background:#fff;color:#182b44;border-radius:14px;width:min(1280px,100%);height:94vh;height:94dvh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '#qtOv .qt-head{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px;background:linear-gradient(100deg,#142a4d,#244a80);color:#fff}#qtOv h3{margin:0;font-size:17px;color:#fff}#qtOv .qt-x{border:0;background:rgba(255,255,255,.18);color:#fff;border-radius:9px;padding:5px 12px;font:700 13px inherit;cursor:pointer}' +
    '#qtOv .qt-bar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 14px;border-bottom:1px solid #dbe2ee;background:#f6f8fb}' +
    '#qtOv input,#qtOv select{padding:6px 10px;border:1px solid #cdd6e2;border-radius:8px;font:inherit;font-size:13px;background:#fff;color:#182b44}#qtOv input{flex:1 1 200px;max-width:300px}' +
    '#qtOv .qt-b{border:1px solid #cdd6e2;background:#fff;color:#182b44;border-radius:8px;padding:5px 11px;font-family:inherit;font-weight:700;font-size:12.5px;cursor:pointer}#qtOv .qt-b.on{background:#162f53;border-color:#162f53;color:#fff}#qtOv .qt-b.go{background:#0068ff;border-color:#0068ff;color:#fff}#qtOv .qt-b.g{background:#12875f;border-color:#12875f;color:#fff}#qtOv .qt-b:disabled{opacity:.5;cursor:default}' +
    '#qtOv .qt-body{flex:1;overflow:auto}#qtOv table{width:100%;border-collapse:collapse;font-size:12.5px}#qtOv th{position:sticky;top:0;background:#eaf0f8;text-align:left;padding:7px 8px;font-size:11.5px;color:#31486b;z-index:1}#qtOv td{padding:6px 8px;border-bottom:1px solid #e8edf4;vertical-align:top}#qtOv td.n,#qtOv th.n{text-align:right;white-space:nowrap}' +
    '#qtOv .qt-note{padding:8px 14px;font-size:12px;color:#5d6b82;border-top:1px solid #e8edf4}#qtOv .qt-msg{padding:26px;text-align:center;color:#5d6b82}' +
    '#qtOv tr.bad td{background:#fdeceb}#qtOv tr.warn td{background:#fff6df}#qtOv .st{display:inline-block;border-radius:999px;padding:1px 9px;font-weight:800;font-size:11.5px;white-space:nowrap}#qtOv .st.ok{background:#e3f4e9;color:#1b7a3d}#qtOv .st.warn{background:#ffe9b8;color:#7a4f00}#qtOv .st.bad{background:#d6281f;color:#fff}#qtOv .st.wait{background:#eef1f6;color:#5d6b82}' +
    '#qtOv .no-t td{font-size:13.5px!important;color:#1f2f45;vertical-align:middle!important}#qtOv .no-t .no-u{font-size:14.5px;font-weight:700;color:#0f2342}' +
    '@media(max-width:700px){#qtOv .no-t th:nth-child(2),#qtOv .no-t td:nth-child(2){min-width:150px}#qtOv{padding:0}#qtOv .qt-box{height:100%;border-radius:0}#qtOv table{min-width:620px}#qtOv input{max-width:none}}';
  document.head.appendChild(css);

  var ov, title, bar, body, note, seq = 0;
  function show(t) {
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'qtOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
      ov.innerHTML = '<section class="qt-box"><header class="qt-head"><h3></h3><button type="button" class="qt-x">Đóng</button></header><div class="qt-bar"></div><div class="qt-body"></div><div class="qt-note"></div></section>';
      document.body.appendChild(ov);
      title = $('h3', ov); bar = $('.qt-bar', ov); body = $('.qt-body', ov); note = $('.qt-note', ov);
      ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('.qt-x')) ov.classList.remove('on'); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') ov.classList.remove('on'); });
    }
    seq++; title.textContent = t; bar.innerHTML = ''; body.innerHTML = '<div class="qt-msg">Đang tải…</div>'; note.textContent = ''; bar.onclick = bar.oninput = bar.onchange = null;
    ov.classList.add('on'); return seq;
  }
  function copy(text, btn) {
    var old = btn.textContent, ok = function () { btn.textContent = 'Đã chép ✓'; setTimeout(function () { btn.textContent = old; }, 1600); };
    var fb = function () { var a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) {} a.remove(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fb); else fb();
  }

  /* ---------- 1. Đơn vị còn thiếu thông tin ---------- */
  function missing() {
    var map = new Map();
    data.procedures.forEach(function (p) {
      p.units.forEach(function (u) {
        var name = String(u.unit || '').trim(); if (!name) return;
        var r = map.get(name) || { unit: name, owner: [], guide: [], dvc: '', bank: '', gain: 0 }; map.set(name, r);
        var w = (p.kind === 'fee' ? 0.025 : 0.05) / data.procedures.length;
        if (!String(u.owner || '').trim()) { r.owner.push(plabel(p)); r.gain += w; }
        if (u.guided !== 'Có') { r.guide.push(plabel(p)); r.gain += w; }
        if (p.kind === 'fee') [['dvc', u.dvccreated, u.dvctotal], ['bank', u.bankcreated, u.banktotal]].forEach(function (x) {
          var c = Number(x[1] || 0), t = Number(x[2] || 0), q = t > 0 ? Math.min(1, c / t) : 0;
          if (q < 1) { r[x[0]] = t > 0 ? c + '/' + t : 'chưa có số liệu'; r.gain += w * (1 - q); }
        });
      });
    });
    return Array.from(map.values()).filter(function (r) { return r.owner.length || r.guide.length || r.dvc || r.bank; })
      .sort(function (a, b) { return b.gain - a.gain || a.unit.localeCompare(b.unit, 'vi'); });
  }
  var KINDS = [['all', 'Tất cả'], ['owner', 'Chưa có cán bộ phụ trách'], ['guide', 'Chưa hướng dẫn'], ['dvc', 'Thiếu TK DVC'], ['bank', 'Thiếu TK ngân hàng']];
  var has = function (r, k) { return k === 'all' || (Array.isArray(r[k]) ? r[k].length > 0 : !!r[k]); };
  function openThieu() {
    show('📋 Đơn vị còn thiếu thông tin');
    var rows = missing(), kind = 'all', q = '';
    bar.innerHTML = '<input type="search" placeholder="Tìm đơn vị…" aria-label="Tìm đơn vị">' + KINDS.map(function (k) { return '<button type="button" class="qt-b' + (k[0] === 'all' ? ' on' : '') + '" data-k="' + k[0] + '">' + k[1] + ' (' + rows.filter(function (r) { return has(r, k[0]); }).length + ')</button>'; }).join('') + '<button type="button" class="qt-b go" data-copy>Chép Zalo</button>';
    var list = function () { var n = norm(q); return rows.filter(function (r) { return has(r, kind) && (!n || norm(r.unit).indexOf(n) >= 0); }); };
    var draw = function () {
      var l = list();
      body.innerHTML = l.length ? '<table><thead><tr><th>STT</th><th>Đơn vị</th><th>Chưa có cán bộ phụ trách</th><th>Chưa hướng dẫn quy trình</th><th>TK DVC</th><th>TK ngân hàng</th><th class="n">Tiến độ tổng có thể tăng</th></tr></thead><tbody>' +
        l.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(r.unit) + '</b></td><td>' + esc(r.owner.join(', ') || '✓') + '</td><td>' + esc(r.guide.join(', ') || '✓') + '</td><td>' + esc(r.dvc || '✓') + '</td><td>' + esc(r.bank || '✓') + '</td><td class="n">+' + pc(r.gain) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="qt-msg">Không có đơn vị nào.</div>';
    };
    bar.oninput = function (e) { q = e.target.value; draw(); };
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.k) { kind = b.dataset.k; bar.querySelectorAll('[data-k]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); return; }
      var t = '📋 ĐỀ NGHỊ BỔ SUNG THÔNG TIN – ' + mName(curKey()).toUpperCase() + '\n' + list().map(function (r, i) {
        var m = [];
        if (has(r, 'owner') && (kind === 'all' || kind === 'owner')) m.push('chưa có cán bộ phụ trách (' + r.owner.join(', ') + ')');
        if (has(r, 'guide') && (kind === 'all' || kind === 'guide')) m.push('chưa hướng dẫn quy trình (' + r.guide.join(', ') + ')');
        if (r.dvc && (kind === 'all' || kind === 'dvc')) m.push('TK DVC ' + r.dvc);
        if (r.bank && (kind === 'all' || kind === 'bank')) m.push('TK ngân hàng ' + r.bank);
        return (i + 1) + '. ' + r.unit + ': ' + m.join('; ');
      }).join('\n') + '\nĐề nghị các đơn vị rà soát, cập nhật sớm.';
      copy(t, b);
    };
    note.textContent = '“Tiến độ tổng có thể tăng” là phần điểm đơn vị được cộng khi bổ sung đủ các mục còn thiếu, không phụ thuộc số hồ sơ phát sinh.';
    draw();
  }

  /* ---------- 1b. Đơn vị còn tiền đảng phí chưa nộp: tiền theo hồ sơ đã khai − tiền đã nộp, từng tháng ---------- */
  var NO_FROM = '2026-10';   // tháng đầu tiên triển khai thu trên hệ thống
  function openNo() {
    var my = show('💰 Đơn vị còn nợ tiền đảng phí'), money = function (v) { return Math.round(v).toLocaleString('vi-VN'); }, ks = [], cur = curKey(), y = +cur.slice(0, 4), m = +cur.slice(5);
    while (ks.length < 12) { var k0 = y + '-' + pad(m); if (k0 < NO_FROM) break; ks.unshift(k0); if (--m < 1) { m = 12; y--; } }
    var mon = ks.indexOf(cur) >= 0 ? cur : ks[ks.length - 1], type = 'all', q = '', D = new Map(), bad = [];
    var TY = [['all', 'Tất cả'], ['xa', 'Xã'], ['phuong', 'Phường'], ['tinh', 'Cơ quan tỉnh']];
    var one = function (r) { return r ? { no: Math.max(0, r.kb - r.nop), kb: r.kb, nop: r.nop, cho: r.dcn, duyet: r.cd, chua: Math.max(0, r.need - r.dn - r.dcn - r.cd) } : null; };
    var AT = new Map();
    Promise.all([DuesRanking.syncTimes().then(function (m) { AT = m; }).catch(function () {})].concat(ks.map(function (k) { return DuesRanking.load(k, true).then(function (d) { d.rows.forEach(function (r) { var o = D.get(r.key) || { unit: r.name, type: r.type, m: {} }; o.unit = r.name; o.m[k] = one(r); D.set(r.key, o); }); }).catch(function () { bad.push(k); }); }))).then(function () {
      if (my !== seq) return; var good = ks.filter(function (k) { return bad.indexOf(k) < 0; });
      if (!good.length) { body.innerHTML = '<div class="qt-msg">Chưa đọc được số liệu đảng phí. Kiểm tra mạng rồi mở lại.</div>'; return; }
      if (good.indexOf(mon) < 0) mon = good[good.length - 1];
      bar.innerHTML = '<select aria-label="Chọn tháng">' + good.slice().reverse().map(function (k) { return '<option value="' + k + '"' + (k === mon ? ' selected' : '') + '>' + mName(k) + '</option>'; }).join('') + (good.length > 1 ? '<option value="all">Cộng tất cả các tháng</option>' : '') + '</select><input type="search" placeholder="Tìm đơn vị…" aria-label="Tìm đơn vị">' + TY.map(function (t) { return '<button type="button" class="qt-b' + (t[0] === 'all' ? ' on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '<button type="button" class="qt-b go" data-copy>Chép Zalo</button><button type="button" class="qt-b g" data-xls>⬇ Xuất Excel</button>';
      var list = function () {
        var n = norm(q), use = mon === 'all' ? good : [mon];
        return Array.from(D.values()).map(function (o) {
          var r = { unit: o.unit, type: o.type, by: {}, no: 0, kb: 0, nop: 0, cho: 0, duyet: 0, chua: 0 };
          use.forEach(function (k) { var x = o.m[k]; if (!x) return; r.by[k] = x.no; ['no', 'kb', 'nop', 'cho', 'duyet', 'chua'].forEach(function (f) { r[f] += x[f]; }); }); return r;
        }).filter(function (r) { return r.no > 0 && (type === 'all' || r.type === type) && (!n || norm(r.unit).indexOf(n) >= 0); }).sort(function (a, b) { return b.no - a.no || a.unit.localeCompare(b.unit, 'vi'); });
      };
      var sum = function (l, f) { return l.reduce(function (a, r) { return a + r[f]; }, 0); }, lab = function () { return mon === 'all' ? 'CÁC THÁNG ' + good.map(function (k) { return +k.slice(5) + '/' + k.slice(0, 4); }).join(', ') : mName(mon).toUpperCase(); };
      /* tháng đã qua: nêu mốc đồng bộ cuối, người nộp bù sau mốc đó chưa được trừ */
      var asOf = function () { return (mon === 'all' ? good : [mon]).filter(function (k) { return AT.get(k); }).map(function (k) { return mName(k).toLowerCase() + ' lúc ' + dt(AT.get(k)); }).join('; '); };
      var draw = function () {
        var l = list(), all = mon === 'all', w = all ? ' (lượt)' : '', no = sum(l, 'no');
        body.innerHTML = l.length ? '<div style="padding:10px 14px;font-size:14px;background:#fff3ec;border-bottom:1px solid #f1c9b4"><b style="color:#b3131c;font-size:16px">' + l.length + ' đơn vị còn ' + money(no) + ' đồng chưa nộp</b>' + (l.length > 5 ? ' · 5 đơn vị đầu chiếm ' + pc(sum(l.slice(0, 5), 'no') / no) : '') + (asOf() ? '<div style="margin-top:3px;font-size:12.5px;color:#5a4336">Số liệu đồng bộ ' + esc(asOf()) + '.' + (mon !== cur ? ' <b>Đảng viên nộp bù sau mốc này chưa được trừ; muốn có số mới, bấm nút 💰 Đồng bộ nợ trong app ĐP.</b>' : '') + '</div>' : '') + '</div><table class="no-t"><thead><tr><th>STT</th><th>Đơn vị</th><th class="n">Còn nợ (đ)</th>' + (all ? good.map(function (k) { return '<th class="n">' + mName(k) + '</th>'; }).join('') : '<th class="n">Phải nộp theo hồ sơ (đ)</th><th class="n">Đã nộp (đ)</th>') + '<th class="n">Đã duyệt, chưa nộp' + w + '</th><th class="n">Chờ duyệt' + w + '</th><th class="n">Chưa khai' + w + '</th></tr></thead><tbody>' +
          l.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td><td><b class="no-u">' + esc(r.unit) + '</b></td><td class="n"><b style="color:#b3131c;font-size:14.5px">' + money(r.no) + '</b></td>' + (all ? good.map(function (k) { return '<td class="n">' + (r.by[k] ? money(r.by[k]) : '–') + '</td>'; }).join('') : '<td class="n">' + money(r.kb) + '</td><td class="n">' + money(r.nop) + '</td>') + '<td class="n">' + (r.cho ? money(r.cho) : '–') + '</td><td class="n">' + (r.duyet ? money(r.duyet) : '–') + '</td><td class="n">' + (r.chua ? money(r.chua) : '–') + '</td></tr>'; }).join('') +
          '<tr style="font-weight:800;background:#f6f8fb"><td></td><td>Tổng cộng</td><td class="n">' + money(no) + '</td>' + (all ? good.map(function (k) { return '<td class="n">' + money(l.reduce(function (a, r) { return a + (r.by[k] || 0); }, 0)) + '</td>'; }).join('') : '<td class="n">' + money(sum(l, 'kb')) + '</td><td class="n">' + money(sum(l, 'nop')) + '</td>') + '<td class="n">' + money(sum(l, 'cho')) + '</td><td class="n">' + money(sum(l, 'duyet')) + '</td><td class="n">' + money(sum(l, 'chua')) + '</td></tr></tbody></table>' : '<div class="qt-msg">Không có đơn vị nào còn nợ.</div>';
      };
      bar.oninput = function (e) { if (e.target.tagName === 'INPUT') { q = e.target.value; draw(); } };
      bar.onchange = function (e) { if (e.target.tagName === 'SELECT') { mon = e.target.value; draw(); } };
      bar.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.dataset.t) { type = b.dataset.t; bar.querySelectorAll('[data-t]').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(); return; }
        var l = list(); if (!l.length) { alert('Không có đơn vị nào còn nợ.'); return; }
        if (b.hasAttribute('data-copy')) { copy('💰 ĐẢNG PHÍ CHƯA NỘP – ' + lab() + '\n' + l.length + ' đơn vị còn ' + money(sum(l, 'no')) + ' đồng theo hồ sơ đã khai' + (asOf() ? ' (số liệu ' + asOf() + ')' : '') + ':\n' + l.map(function (r, i) { return (i + 1) + '. ' + r.unit + ': ' + money(r.no) + ' đồng' + (r.cho && mon !== 'all' ? ' (' + money(r.cho) + ' đảng viên đã duyệt, chưa nộp)' : ''); }).join('\n') + '\nĐề nghị các đơn vị đôn đốc đảng viên hoàn thành việc nộp đảng phí.', b); return; }
        var all = mon === 'all', w = all ? ' (lượt)' : '', T = function (v) { return { v: v, s: 4 }; }, N = function (v) { return { v: v, s: 5 }; }, B = function (v) { return { v: v, s: 7 }; };
        var head = ['STT', 'Đơn vị'].concat(all ? good.map(mName) : ['Phải nộp theo hồ sơ (đồng)', 'Đã nộp (đồng)'], ['Còn nợ (đồng)', 'Đảng viên đã duyệt, chưa nộp' + w, 'Chờ duyệt' + w, 'Chưa khai hồ sơ' + w]), L = String.fromCharCode(64 + head.length);
        var line = function (a, r, by) { return a.concat(all ? good.map(function (k) { return N(by(k)); }) : [N(r.kb), N(r.nop)], [N(r.no), N(r.cho), N(r.duyet), N(r.chua)]); };
        var rows = l.map(function (r, i) { return line([N(i + 1), B(r.unit)], r, function (k) { return r.by[k] || 0; }); }), S = {}; ['kb', 'nop', 'no', 'cho', 'duyet', 'chua'].forEach(function (f) { S[f] = sum(l, f); });
        rows.push(line([T(''), B('Tổng cộng ' + l.length + ' đơn vị')], S, function (k) { return l.reduce(function (a, r) { return a + (r.by[k] || 0); }, 0); }));
        rptDownload(rptXlsxBlob([{ name: 'Còn nợ đảng phí', cols: [6, 46].concat(head.slice(2).map(function () { return 17; })), freeze: 5, filter: 'A5:' + L + (5 + l.length), merges: ['A1:' + L + '1', 'A2:' + L + '2', 'A3:' + L + '3'], heights: { 0: 28, 2: 32, 4: 48 },
          rows: [[{ v: 'ĐƠN VỊ CÒN NỢ TIỀN ĐẢNG PHÍ – ' + lab(), s: 1 }], [{ v: asOf() ? 'Số liệu đồng bộ ' + asOf() : 'Xuất lúc ' + dt(Date.now()), s: 2 }], [{ v: NOTE + (mon !== cur ? ' Đảng viên nộp bù sau thời điểm đồng bộ chưa được trừ.' : ''), s: 8 }], [], head.map(function (h) { return { v: h, s: 3 }; })].concat(rows) }]), 'Con-no-dang-phi-' + (all ? 'cac-thang' : mon) + '.xlsx');
      };
      var NOTE = 'Số đảng viên: đã duyệt hồ sơ nhưng chưa nộp; chờ duyệt; chưa khai hồ sơ. Còn nợ = tổng tiền theo hồ sơ đã khai − tổng tiền đã nộp. Đảng viên chưa khai hồ sơ thì chưa biết số tiền nên chưa tính vào cột này.';
      note.textContent = NOTE + (bad.length ? ' Chưa đọc được: ' + bad.map(mName).join(', ') + '.' : '');
      draw();
    });
  }

  /* ---------- 2. Tình trạng đồng bộ ---------- */
  function jsonp(url) {
    return new Promise(function (res) {
      var cb = '__qt' + Date.now() + Math.floor(Math.random() * 1e6), s = document.createElement('script'), done = function (v) { clearTimeout(t); delete window[cb]; s.remove(); res(v); };
      var t = setTimeout(function () { done(null); }, 25000);
      window[cb] = done; s.onerror = function () { done(null); };
      s.src = url + (url.indexOf('?') < 0 ? '?' : '&') + 'callback=' + cb + '&_=' + Date.now(); document.head.appendChild(s);
    });
  }
  var parseVN = function (t) { var m = /(\d{1,2})\/(\d{1,2})\/(\d{4})\D+(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]).getTime() : 0; };
  function openDongBo() {
    var my = show('🔄 Tình trạng đồng bộ');
    bar.innerHTML = '<button type="button" class="qt-b g" data-re>⟳ Kiểm tra lại</button><span id="qtSum" style="font-weight:800;font-size:13px"></span>';
    bar.onclick = function (e) { if (e.target.closest('[data-re]')) openDongBo(); };
    var tab = (function (k) { var y = +k.slice(0, 4); return 'Thang' + (+k.slice(5)) + (y === 2026 ? '' : '-' + y); })(curKey());
    var src = [
      { n: '03 thủ tục (103 đơn vị)', how: 'Quản trị → Dữ liệu → Đồng bộ 03, hoặc ứng dụng đồng bộ', get: function () { return jsonp(API03 + '?action=tthc03_status').then(function (v) { var l = v && v.last03; if (!l) return null; return { at: parseVN(l.monthsAt || l.at), err: l.ok === false ? (l.error || 'thất bại') : (l.failed || []).length ? 'lỗi: ' + l.failed.join(', ') : '' }; }); } },
      { n: 'Đảng phí cấp tỉnh', how: 'Nút “ĐP Tỉnh Lào Cai” hoặc ứng dụng đồng bộ', get: function () { return jsonp(APIDP + '?action=status').then(function (v) { var l = v && v.last; if (!l) return null; var at = parseVN(l.updatedAtText), e = v.lastError; return { at: at, err: e && parseVN(e.at) > at ? (e.error || 'thất bại') : '' }; }); } },
      { n: 'Hồ sơ chờ xử lý (hồ sơ tồn)', how: 'Ứng dụng đồng bộ → Hồ sơ chờ xử lý', get: function () { return jsonp(APITON + '?action=hoso_ton&days=7').then(function (v) { return v && v.ok ? { at: parseVN(v.updatedAtText), err: '' } : null; }); } }
    ].concat(SITES.map(function (s) {
      return { n: 'Site xã ' + s[0], how: 'Nút “ĐP ' + s[0] + '” hoặc ứng dụng đồng bộ', get: function () {
        var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 30000);
        return fetch(s[1] + '?action=read&tab=' + encodeURIComponent(tab), { signal: c.signal }).then(function (r) { return r.json(); }).then(function (v) { clearTimeout(t); if (!v || !v.ok) return null; return { at: Date.parse(v.lastSync) || 0, err: (v.rows || []).length ? '' : 'tab tháng này trống' }; });
      } };
    }));
    var rank = { bad: 0, warn: 1, wait: 2, ok: 3 };
    var state = function (s) {
      var r = s.res; if (r === undefined) return ['wait', 'Đang kiểm tra…'];
      if (!r) return ['bad', 'Không đọc được'];
      if (r.err) return ['bad', 'Lỗi'];
      if (!r.at) return ['warn', 'Chưa rõ giờ'];
      var h = (Date.now() - r.at) / 36e5;
      return h > 24 ? ['bad', 'Quá 24 giờ'] : h > 6 ? ['warn', 'Quá 6 giờ'] : ['ok', 'Mới'];
    };
    var ago = function (t) { var m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + ' phút trước' : m < 1440 ? Math.floor(m / 60) + ' giờ trước' : Math.floor(m / 1440) + ' ngày trước'; };
    var draw = function () {
      if (my !== seq) return;
      var l = src.slice().sort(function (a, b) { return rank[state(a)[0]] - rank[state(b)[0]]; });
      body.innerHTML = '<table><thead><tr><th>Nguồn số liệu</th><th>Trạng thái</th><th>Đồng bộ lần cuối</th><th>Cách đồng bộ lại</th></tr></thead><tbody>' + l.map(function (s) {
        var st = state(s), r = s.res;
        return '<tr class="' + st[0] + '"><td><b>' + esc(s.n) + '</b></td><td><span class="st ' + st[0] + '">' + st[1] + '</span></td><td>' + (r && r.at ? dt(r.at) + ' · ' + ago(r.at) : '—') + (r && r.err ? '<br>' + esc(r.err) : '') + '</td><td>' + esc(s.how) + '</td></tr>';
      }).join('') + '</tbody></table>';
      var c = { bad: 0, warn: 0, wait: 0, ok: 0 }; src.forEach(function (s) { c[state(s)[0]]++; });
      $('#qtSum', bar).textContent = c.ok + ' mới · ' + c.warn + ' cần xem · ' + c.bad + ' đỏ' + (c.wait ? ' · đang kiểm tra ' + c.wait : '');
    };
    note.textContent = 'Xanh: đồng bộ trong 6 giờ. Vàng: quá 6 giờ. Đỏ: quá 24 giờ, lỗi hoặc không đọc được.';
    draw();
    /* Apps Script thỉnh thoảng trả lỗi thoáng qua: đọc hỏng thì thử lại một lần trước khi báo đỏ */
    var once = function (s) { return s.get().catch(function () { return null; }); };
    src.forEach(function (s) { once(s).then(function (r) { return r || once(s); }).then(function (r) { s.res = r; draw(); }); });
  }

  /* ---------- 3. Chốt số liệu cuối tháng ---------- */
  var KEY = 'tthc.chot.';
  var saved = function (k) { try { return JSON.parse(localStorage.getItem(KEY + k) || 'null'); } catch (e) { return null; } };
  function snapshot(k) {
    return Promise.all([TM.compute(k), DuesRanking.load(k)]).then(function (a) {
      var c = a[0], d = a[1]; if (!c) throw new Error('Chưa có số liệu của ' + mName(k).toLowerCase() + '.');
      var procs = data.procedures, byUnit = procs.map(function (p) { return new Map(p.units.map(function (u) { return [String(u.unit || '').trim(), u]; })); });
      var names = c.rows.map(function (r) { return r.unit; }), seen = new Set(names);
      byUnit[0].forEach(function (u, n) { if (n && !seen.has(n)) names.push(n); });
      var avg = new Map(c.rows.map(function (r) { return [r.unit, r.average]; }));
      var overall = names.map(function (n, i) {
        return [i + 1, n, avg.get(n) || 0].concat(procs.map(function (p, pi) { var u = byUnit[pi].get(n), f = c.ov[p.id] && c.ov[p.id].get(n); return u && f ? progress(p, Object.assign({}, u, f)) : null; }));
      });
      var dues = d.rows.map(function (r) { return [r.rank, r.name, r.dn, r.need, r.rate / 100, r.nop, r.t100 > 0 ? dt(r.t100) : '']; });
      return { key: k, at: Date.now(), heads: procs.map(plabel), overall: overall, dues: dues, note: c.partial ? c.note : '' };
    });
  }
  function excel(s) {
    var go = function () {
      var wb = XLSX.utils.book_new(), stamp = s.frozen ? 'Chốt lúc ' + dt(s.at) : 'Xuất lúc ' + dt(s.at);
      var sheet = function (name, head, rows, pctCols) {
        /* làm tròn 2 số thập phân như trên web; chưa đủ 100% thì không thành 100% */
        rows = rows.map(function (r) { return r.map(function (v, i) { return pctCols.indexOf(i) >= 0 && typeof v === 'number' ? (v < 1 ? Math.min(9999, Math.round(v * 10000 + 1e-7)) / 10000 : v) : v; }); });
        var ws = XLSX.utils.aoa_to_sheet([[name + ' – ' + mName(s.key)], [stamp], head].concat(rows));
        rows.forEach(function (r, i) { pctCols.forEach(function (c) { var x = ws[XLSX.utils.encode_cell({ r: i + 3, c: c })]; if (x && typeof x.v === 'number') x.z = '0.00%'; }); });
        ws['!cols'] = head.map(function (h, i) { return { wch: i === 1 ? 46 : i === 0 ? 7 : 18 }; });
        return ws;
      };
      XLSX.utils.book_append_sheet(wb, sheet('Xếp hạng tiến độ tổng', ['Hạng', 'Đơn vị', 'Tiến độ tổng'].concat(s.heads), s.overall, [2, 3, 4, 5, 6]), 'Tien do tong');
      XLSX.utils.book_append_sheet(wb, sheet('Xếp hạng thu đảng phí', ['Hạng', 'Đơn vị', 'ĐV đã nộp', 'ĐV phải nộp', 'Tỷ lệ nộp', 'Số tiền đã nộp', 'Đạt 100% lúc'], s.dues, [4]), 'Dang phi');
      XLSX.writeFile(wb, (s.frozen ? 'chot-so-lieu-' : 'so-lieu-') + s.key + '.xlsx');
    };
    if (window.XLSX) return go();
    var el = document.createElement('script'); el.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; el.onload = go; el.onerror = function () { alert('Không tải được thư viện Excel.'); }; document.head.appendChild(el);
  }
  function openChot(month) {
    var my = show('🔒 Chốt số liệu cuối tháng');
    var cur = curKey(), past = (window.TM && TM.keys ? TM.keys() : []), keys = past.concat([cur]), k = month || past[0] || cur, view = 'overall', snap = null;
    bar.innerHTML = '<select aria-label="Chọn tháng">' + keys.map(function (x) { return '<option value="' + x + '"' + (x === k ? ' selected' : '') + '>' + mName(x) + (x === cur ? ' (đang chạy)' : saved(x) ? ' 🔒' : '') + '</option>'; }).join('') + '</select><button type="button" class="qt-b on" data-v="overall">Tiến độ tổng</button><button type="button" class="qt-b" data-v="dues">Thu đảng phí</button><button type="button" class="qt-b go" data-lock disabled></button><button type="button" class="qt-b g" data-xls disabled>⬇ Excel</button>';
    var lock = $('[data-lock]', bar), xls = $('[data-xls]', bar);
    var draw = function () {
      var head = view === 'overall' ? ['Hạng', 'Đơn vị', 'Tiến độ tổng'].concat(snap.heads) : ['Hạng', 'Đơn vị', 'ĐV đã nộp', 'ĐV phải nộp', 'Tỷ lệ nộp', 'Số tiền đã nộp', 'Đạt 100% lúc'];
      var pcols = view === 'overall' ? [2, 3, 4, 5, 6] : [4];
      body.innerHTML = '<table><thead><tr>' + head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + snap[view].map(function (r) {
        return '<tr>' + r.map(function (v, i) { return '<td' + (i > 1 ? ' class="n"' : '') + '>' + (v == null || v === '' ? '—' : pcols.indexOf(i) >= 0 ? pc(v) : typeof v === 'number' && i > 1 ? v.toLocaleString('vi-VN') : esc(v)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
      lock.textContent = snap.frozen ? '↻ Chốt lại' : '🔒 Chốt tháng này'; lock.disabled = k === cur; xls.disabled = false;
      note.textContent = (snap.frozen ? '🔒 Đã chốt lúc ' + dt(snap.at) + '. Số liệu này giữ nguyên dù đồng bộ lại. ' : k === cur ? 'Tháng đang chạy: số liệu tạm tính, hết tháng mới chốt được. ' : 'Chưa chốt: đang tính theo số liệu hiện tại. ') + 'Bản chốt lưu trên máy này; hãy tải Excel để lưu hồ sơ. ' + (snap.note || '');
    };
    var load = function (fresh) {
      snap = null; lock.disabled = xls.disabled = true; lock.textContent = '🔒 Chốt tháng này'; note.textContent = '';
      var s = !fresh && saved(k); if (s) { snap = s; draw(); return Promise.resolve(); }
      body.innerHTML = '<div class="qt-msg">Đang tính số liệu ' + mName(k).toLowerCase() + '…</div>';
      var want = k;
      return snapshot(want).then(function (x) { if (my !== seq || want !== k) return; snap = x; draw(); }).catch(function (e) { if (my === seq && want === k) body.innerHTML = '<div class="qt-msg">' + esc(e.message || 'Không tải được số liệu.') + '</div>'; });
    };
    bar.onchange = function (e) { if (e.target.tagName === 'SELECT') { k = e.target.value; load(); } };
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || !snap && !b.dataset.v) return;
      if (b.dataset.v) { view = b.dataset.v; bar.querySelectorAll('[data-v]').forEach(function (x) { x.classList.toggle('on', x === b); }); if (snap) draw(); return; }
      if (b.hasAttribute('data-xls')) return excel(snap);
      if (snap.frozen) { if (!confirm('Chốt lại sẽ thay bản đã chốt của ' + mName(k).toLowerCase() + ' bằng số liệu hiện tại. Tiếp tục?')) return; }
      var save = function () { if (!snap) return; snap.frozen = true; snap.at = Date.now(); try { localStorage.setItem(KEY + k, JSON.stringify(snap)); } catch (err) { snap.frozen = false; alert('Trình duyệt không lưu được bản chốt. Hãy tải Excel.'); return; } draw(); excel(snap); };
      if (snap.frozen) load(true).then(save); else save();
    };
    load();
  }

  var OPEN = { qtNoOpen: openNo, qtThieuOpen: openThieu, qtDongBoOpen: openDongBo, qtChotOpen: function () { openChot(); } };
  Object.keys(OPEN).forEach(function (id) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.hidden = true; b.style.display = 'none'; b.onclick = OPEN[id]; document.body.appendChild(b); });

})();
