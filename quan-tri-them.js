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
    '@media(max-width:700px){#qtOv{padding:0}#qtOv .qt-box{height:100%;border-radius:0}#qtOv table{min-width:620px}#qtOv input{max-width:none}}';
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
        /* cắt 2 số thập phân như trên web, không làm tròn lên */
        rows = rows.map(function (r) { return r.map(function (v, i) { return pctCols.indexOf(i) >= 0 && typeof v === 'number' ? Math.floor(v * 10000 + 1e-6) / 10000 : v; }); });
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

  var OPEN = { qtThieuOpen: openThieu, qtDongBoOpen: openDongBo, qtChotOpen: function () { openChot(); } };
  Object.keys(OPEN).forEach(function (id) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.hidden = true; b.style.display = 'none'; b.onclick = OPEN[id]; document.body.appendChild(b); });

  /* Chỉ trên địa chỉ xem trước (preview-*) và khi có ?xemthu=1: nút mở nhanh để duyệt mà không cần đăng nhập */
  if (/^preview-/.test(location.hostname) && /[?&]xemthu=1/.test(location.search)) {
    var p = document.createElement('div');
    p.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:10px;z-index:99990;display:flex;gap:6px;padding:8px;border-radius:14px;background:#162f53;box-shadow:0 8px 24px rgba(0,0,0,.35);flex-wrap:wrap;justify-content:center;width:max-content;max-width:96vw';
    p.innerHTML = [['qtThieuOpen', '📋 Thiếu thông tin'], ['qtDongBoOpen', '🔄 Tình trạng đồng bộ'], ['qtChotOpen', '🔒 Chốt số liệu']].map(function (x) { return '<button type="button" data-o="' + x[0] + '" style="border:0;border-radius:9px;padding:8px 12px;font:700 13px system-ui;cursor:pointer;background:#fff;color:#162f53">' + x[1] + '</button>'; }).join('');
    p.onclick = function (e) { var b = e.target.closest('[data-o]'); if (b) OPEN[b.dataset.o](); };
    document.body.appendChild(p);
  }
})();
