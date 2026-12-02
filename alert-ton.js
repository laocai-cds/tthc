/* CẢNH BÁO HỒ SƠ TỒN trên Tổng quan: nút đỏ + popup danh sách đơn vị + nút "Chép Zalo".
 * Nguồn 1 (có sẵn): số liệu 03 thủ tục (tiếp nhận, từ chối, phải xử lý, hoàn thành) -> tỷ lệ từ chối cao, hồ sơ chưa xong.
 * Nguồn 2 (cần Apps Script HoSoChoXuLy.gs bản có action=hoso_ton): số hồ sơ chờ xử lý quá N ngày / quá hạn, chỉ là số đếm
 *   theo đơn vị, không có họ tên hay số định danh. Chưa có nguồn này thì popup chỉ hiện nguồn 1.
 * Ngưỡng lưu ở localStorage, mặc định: từ chối >= 30% với ít nhất 5 hồ sơ tiếp nhận; tồn quá 7 ngày. */
(function () {
  'use strict';
  var LSK = 'tthc.alertTon.cfg';
  var cfg = { rate: 30, min: 5, days: 7 };
  try { var s = JSON.parse(localStorage.getItem(LSK) || 'null'); if (s) { cfg.rate = +s.rate || cfg.rate; cfg.min = +s.min || cfg.min; cfg.days = +s.days || cfg.days; } } catch (e) {}
  var aged = null, agedAt = '', agedFor = 0, ov = null, chip = null;

  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); };
  var fmt = function (n) { return Number(n || 0).toLocaleString('vi-VN'); };
  var pc2 = function (v) { return (Math.floor(v * 10000 + 1e-9) / 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; };
  var short = function (u) { return String(u || '').replace(/^Đảng bộ (xã|phường)?\s*/i, '').trim() || u; };

  /* ---------- tính toán ---------- */
  function compute() {
    var map = {};
    var get = function (u) { return map[u] || (map[u] = { unit: u, rej: [], pend: [], fin: [], old: [], late: [] }); };
    try {
      data.procedures.forEach(function (p) {
        if (p.kind !== 'case') return;
        p.units.forEach(function (u0) {
          var u = effU(p, u0), name = String(u.unit || '').trim(), rc = Number(u.received || 0), need = Number(u.need || 0), done = Number(u.done || 0);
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
      });
    }
    return Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) { return x.rej.length || x.old.length || x.late.length; })
      .map(function (x) {
        var worst = x.rej.reduce(function (m, r) { return Math.max(m, r.rate); }, 0), oldN = x.old.reduce(function (s, r) { return s + r.n; }, 0), lateN = x.late.reduce(function (s, r) { return s + r.n; }, 0);
        x.score = lateN * 3 + oldN * 2 + worst * 100; return x;
      }).sort(function (a, b) { return b.score - a.score || a.unit.localeCompare(b.unit, 'vi'); });
  }

  /* ---------- nút trên Tổng quan ---------- */
  var css = document.createElement('style'); css.id = 'alert-ton-css';
  css.textContent =
    '.at-chip{display:inline-flex;align-items:center;gap:7px;margin:6px 0 0 8px;padding:5px 13px;border:0;border-radius:999px;cursor:pointer;font-weight:800;font-size:11px;line-height:1.2;font-family:inherit;letter-spacing:.3px;color:#fff;background:linear-gradient(135deg,#d6281f,#9d0b12);box-shadow:0 2px 10px rgba(180,20,20,.35);vertical-align:middle}' +
    '.at-chip i{width:8px;height:8px;border-radius:50%;background:#ffd34d;animation:atp 1.4s infinite}.at-chip.ok{background:linear-gradient(135deg,#1f9d63,#0d6e44);box-shadow:0 2px 10px rgba(20,120,70,.3)}.at-chip.ok i{animation:none;background:#c9ffdf}' +
    '@keyframes atp{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.35;transform:scale(1.5)}}' +
    '#alertTonOv .at-cfg{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:8px 14px;background:#fff4f2;border-bottom:1px solid #f1d3cf;font-size:12px;color:#7a1f1a}' +
    '#alertTonOv .at-cfg input{width:54px;padding:3px 5px;border:1px solid #e0b4af;border-radius:6px;font-weight:700;font-size:12px;font-family:inherit;text-align:center}' +
    '#alertTonOv .at-cfg button,#alertTonOv .at-zalo{padding:5px 12px;border:0;border-radius:8px;font-weight:800;font-size:12px;font-family:inherit;cursor:pointer;color:#fff;background:#0068ff}' +
    '#alertTonOv #atReload{background:#169a4a}#alertTonOv #atReload:disabled{opacity:.7;cursor:default}' +
    '#alertTonOv .at-list{overflow:auto;padding:10px 14px;display:grid;gap:8px}' +
    '#alertTonOv .at-row{border:1px solid #f0c9c4;border-left:4px solid #d6281f;border-radius:10px;padding:8px 11px;background:#fff}' +
    '#alertTonOv .at-row b{display:block;font-size:13.5px;color:#8f0b12;margin-bottom:3px}' +
    '#alertTonOv .at-tag{display:inline-block;margin:2px 5px 2px 0;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}' +
    '#alertTonOv .t-fin{background:#dff5e8;color:#0d6e44}#alertTonOv .t-rej{background:#fde3e0;color:#a3231b}#alertTonOv .t-old{background:#fff0d6;color:#9a5a00}#alertTonOv .t-late{background:#d6281f;color:#fff}#alertTonOv .t-pend{background:#eef1f6;color:#4a5a73}' +
    '#alertTonOv .at-note{padding:6px 14px 10px;font-size:11.5px;color:#6b7a90}' +
    '.hm-alert{display:inline-flex;align-items:center;gap:5px;border:0;border-radius:999px;padding:3px 9px;cursor:pointer;font-weight:800;font-size:10.5px;line-height:1.2;font-family:inherit;color:#fff;background:linear-gradient(135deg,#d6281f,#9d0b12);box-shadow:0 1px 6px rgba(180,20,20,.35);white-space:nowrap}.hm-alert i{width:7px;height:7px;border-radius:50%;background:#ffd34d;animation:atp 1.4s infinite}.hm-alert.ok{background:linear-gradient(135deg,#1f9d63,#0d6e44)}.hm-alert.ok i{animation:none;background:#c9ffdf}' +
    '@media(max-width:560px){.at-chip{margin-left:0}#alertTonOv .at-cfg{gap:6px 10px}}';
  document.head.appendChild(css);

  function mountChip() {
    if (chip) return true;
    var host = document.getElementById('heroPeriod');
    if (!host || !host.parentNode) return false;
    chip = document.createElement('button'); chip.type = 'button'; chip.className = 'at-chip'; chip.id = 'alertTonChip';
    chip.title = 'Đơn vị có tỷ lệ từ chối cao hoặc hồ sơ tồn quá hạn';
    chip.innerHTML = '<i></i><span>Cảnh báo hồ sơ tồn</span>';
    chip.onclick = open;
    host.parentNode.insertBefore(chip, host.nextSibling);
    return true;
  }
  var lastN = 0;
  function mountMapBtn() {
    var hosts = document.querySelectorAll('.hm-head [data-hm-zoom], .hmz-head .hmz-x');
    Array.prototype.forEach.call(hosts, function (z) {
      var par = z.parentNode; if (!par || par.querySelector('.hm-alert')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'hm-alert' + (lastN ? '' : ' ok'); b.setAttribute('data-at-open', '');
      b.title = 'Đơn vị có tỷ lệ từ chối cao hoặc hồ sơ tồn quá hạn';
      b.innerHTML = '<i></i><span>' + (lastN ? 'Cảnh báo ' + fmt(lastN) : 'Hồ sơ ổn') + '</span>';
      par.insertBefore(b, z);
    });
  }
  function paintMapBtn() {
    mountMapBtn();
    Array.prototype.forEach.call(document.querySelectorAll('.hm-alert'), function (b) {
      b.classList.toggle('ok', !lastN); b.querySelector('span').textContent = lastN ? 'Cảnh báo ' + fmt(lastN) : 'Hồ sơ ổn';
    });
  }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('[data-at-open]'); if (t) { e.preventDefault(); e.stopPropagation(); open(); } }, true);
  function refreshChip() {
    if (!mountChip()) return;
    var n = compute().length; lastN = n; paintMapBtn();
    chip.classList.toggle('ok', n === 0);
    chip.querySelector('span').textContent = n ? 'Cảnh báo hồ sơ tồn · ' + fmt(n) + ' đơn vị' : 'Không có đơn vị cảnh báo';
  }

  /* ---------- popup ---------- */
  function monthLabel() { var d = new Date(); return 'tháng ' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
  function build() {
    if (ov) return;
    ov = document.createElement('div'); ov.className = 'pu-ov'; ov.id = 'alertTonOv';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'atTitle');
    ov.innerHTML = '<section class="pu-dlg"><button type="button" class="pu-x" aria-label="Đóng" data-at-close>×</button>' +
      '<header class="pu-head"><div class="pu-ttl"><small>Cần đôn đốc</small><h2 id="atTitle">Cảnh báo hồ sơ tồn</h2></div><div class="pu-avg"><b id="atNum">0</b><span>đơn vị</span></div></header>' +
      '<div class="at-cfg"><label>Từ chối từ <input id="atRate" type="number" min="1" max="100"> %</label><label>tối thiểu <input id="atMin" type="number" min="1"> hồ sơ</label>' +
      '<label>Tồn quá <input id="atDays" type="number" min="1"> ngày</label><button type="button" id="atApply">Áp dụng</button><button type="button" id="atReload" title="Tải lại số 03 thủ tục và số hồ sơ tồn mới nhất">⟳ Làm mới</button><button type="button" class="at-zalo" id="atZalo">Chép Zalo</button></div>' +
      '<div class="at-list" id="atList"></div><div class="at-note" id="atNote"></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.closest('[data-at-close]')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('open')) close(); });
    ov.querySelector('#atApply').onclick = function () {
      cfg.rate = +ov.querySelector('#atRate').value || 30; cfg.min = +ov.querySelector('#atMin').value || 5; var d = +ov.querySelector('#atDays').value || 7;
      var changed = d !== cfg.days; cfg.days = d;
      try { localStorage.setItem(LSK, JSON.stringify(cfg)); } catch (e) {}
      if (changed) loadAged().then(function () { render(); refreshChip(); }); else { render(); refreshChip(); }
    };
    ov.querySelector('#atZalo').onclick = copyZalo;
    ov.querySelector('#atReload').onclick = reloadAll;
  }
  /* Làm mới: tải lại số 03 (tháng hiện tại) + số hồ sơ tồn theo ngày nộp rồi vẽ lại */
  var reloading = false;
  /* Tự làm mới mỗi 2 phút (chỉ khi tab đang hiện): tải lại số 03 + hồ sơ tồn, vẽ lại popup nếu đang mở */
  function autoRefresh() {
    if (reloading || document.hidden) return; reloading = true;
    var p03 = typeof window.__reload03 === 'function' ? window.__reload03().catch(function () { return false; }) : Promise.resolve(false);
    Promise.all([p03, loadAged()]).then(function () {
      refreshChip(); if (ov && ov.classList.contains('open')) render();
    }).catch(function () {}).then(function () { reloading = false; });
  }
  function reloadAll() {
    if (reloading) return; reloading = true;
    var b = ov.querySelector('#atReload'), old = '⟳ Làm mới'; b.disabled = true; b.textContent = 'Đang tải…';
    var p03 = typeof window.__reload03 === 'function' ? window.__reload03().catch(function () { return false; }) : Promise.resolve(false);
    Promise.all([p03, loadAged()]).then(function (r) {
      render(); refreshChip();
      b.textContent = r[0] ? 'Đã làm mới ✓' : 'Đã làm mới (03 chưa đổi)';
    }).catch(function () { b.textContent = 'Không tải được'; }).then(function () {
      setTimeout(function () { b.textContent = old; b.disabled = false; reloading = false; }, 1800);
    });
  }
  function render() {
    var rows = compute();
    ov.querySelector('#atRate').value = cfg.rate; ov.querySelector('#atMin').value = cfg.min; ov.querySelector('#atDays').value = cfg.days;
    ov.querySelector('#atNum').textContent = fmt(rows.length);
    ov.querySelector('#atList').innerHTML = rows.length ? rows.map(function (x) {
      var tags = '';
      x.late.forEach(function (r) { tags += '<span class="at-tag t-late">Quá hạn ' + fmt(r.n) + ' · ' + esc(r.p) + '</span>'; });
      x.old.forEach(function (r) { tags += '<span class="at-tag t-old">Tồn quá ' + cfg.days + ' ngày: ' + fmt(r.n) + ' · ' + esc(r.p) + '</span>'; });
      x.rej.forEach(function (r) { tags += '<span class="at-tag t-rej">Từ chối ' + pc2(r.rate) + ' (' + fmt(r.rej) + '/' + fmt(r.rc) + ') · ' + esc(r.p) + '</span>'; });
      x.pend.forEach(function (r) { tags += '<span class="at-tag t-pend">Chưa xong ' + fmt(r.n) + ' · ' + esc(r.p) + '</span>'; });
      x.fin.forEach(function (r) { tags += '<span class="at-tag t-fin">' + (r.need > 0 ? 'Đã xử lý xong ' + fmt(r.done) + '/' + fmt(r.need) : 'Không còn hồ sơ phải xử lý') + ' · ' + esc(r.p) + '</span>'; });
      return '<div class="at-row"><b>' + esc(x.unit) + '</b>' + tags + '</div>';
    }).join('') : '<div class="at-row" style="border-left-color:#1f9d63"><b style="color:#0d6e44">Không có đơn vị nào vượt ngưỡng.</b></div>';
    ov.querySelector('#atNote').textContent = aged ? ('Hồ sơ tồn tính theo ngày nộp, cập nhật ' + (agedAt || 'chưa rõ') + '.') :
      'Chưa có dữ liệu ngày nộp hồ sơ nên mới cảnh báo theo tỷ lệ từ chối. Cần cập nhật Apps Script Hồ sơ chờ xử lý (action=hoso_ton) để cảnh báo tồn quá ' + cfg.days + ' ngày.';
  }
  function open() { build(); render(); ov.classList.add('open'); }
  function close() { if (ov) ov.classList.remove('open'); }

  /* ---------- chép Zalo ---------- */
  function zaloText() {
    var rows = compute(), d = new Date(), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var t = '⚠️ CẢNH BÁO HỒ SƠ TỒN – ' + monthLabel().toUpperCase() + '\nCập nhật ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ' ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + '\n';
    var late = rows.filter(function (x) { return x.late.length; }), old = rows.filter(function (x) { return x.old.length; }), rej = rows.filter(function (x) { return x.rej.length; });
    var list = function (arr, fn) { return arr.map(function (x, i) { return (i + 1) + '. ' + short(x.unit) + ' – ' + fn(x); }).join('\n'); };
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
  var tries = 0, iv = setInterval(function () { tries++; if (typeof data !== 'undefined' && typeof effU === 'function' && mountChip()) { clearInterval(iv); loadAged().then(refreshChip); refreshChip(); setInterval(autoRefresh, 120000); setInterval(function () { try { refreshChip(); } catch (e) {} }, 60000); setInterval(function () { try { paintMapBtn(); } catch (e) {} }, 1500); } else if (tries > 80) clearInterval(iv); }, 500);
  window.AlertTon = { compute: compute, text: zaloText, open: open, refresh: refreshChip };
})();
