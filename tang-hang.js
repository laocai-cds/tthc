/* "Làm gì để tăng hạng?" + mã QR riêng cho từng đơn vị.
   Nút được chèn vào popup chỉ số đơn vị; liên kết ?dv=<mã đơn vị> mở thẳng popup đó. */
(function () {
  'use strict';
  const BASE = 'https://laocai-tthc.pages.dev/';
  const nf = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const slug = name => nf(name).replace(/ /g, '-');
  const link = name => BASE + '?dv=' + slug(name) + '&popup=0';
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* cùng cách làm tròn với phần còn lại của trang (hàm pct nhận tỷ lệ 0..1) */
  const p2 = v => pct(v / 100).replace('%', '');
  const num = v => Math.max(0, Number(v) || 0);
  const units = () => getOverallRankingRows().map(r => r.unit);
  const monthText = () => {
    const k = (window.DuesMonth && DuesMonth.currentKey && DuesMonth.currentKey()) || '';
    const d = new Date();
    return /^\d{4}-\d{2}$/.test(k) ? 'tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4) : 'tháng ' + (d.getMonth() + 1) + '/' + d.getFullYear();
  };

  /* ---------- Tính việc còn thiếu ---------- */
  function analyse(name) {
    const rows = getOverallRankingRows();
    const me = rows.find(r => r.unit === name);
    if (!me) return null;
    const n = data.procedures.length;
    const rankWith = avg => rows.map(r => r.unit === name ? Object.assign({}, r, { average: avg }) : r)
      .sort((a, b) => rankCmp(a, b)).findIndex(r => r.unit === name) + 1;
    const todo = [], locked = [];
    data.procedures.forEach(p => {
      const raw = p.units.find(u => String(u.unit || '').trim() === name);
      if (!raw) return;
      const u = effU(p, raw);
      const add = (share, text) => { if (share > 0.00005) todo.push({ proc: p.short, text, gain: share / n }); };
      const w = p.kind === 'fee' ? 0.025 : 0.05;
      if (!u.owner) add(w, 'Phân công cán bộ phụ trách');
      if (u.guided !== 'Có') add(w, 'Hướng dẫn quy trình cho đảng viên, đánh dấu "đã hướng dẫn"');
      if (p.kind === 'fee') {
        [['dvccreated', 'dvctotal', 'tài khoản dịch vụ công'], ['bankcreated', 'banktotal', 'tài khoản ngân hàng']].forEach(([a, b, label]) => {
          const tot = num(u[b]), miss = Math.max(0, tot - num(u[a]));
          add(w * (1 - ratio(u[a], u[b])), tot ? 'Hoàn thiện ' + label + ': còn ' + fmt(miss) : 'Cập nhật số liệu ' + label);
        });
        const d = (window.__duesDetailData || []).find(x => nf(x.name) === nf(name));
        const left = d ? Math.max(0, num(d.need) - num(d.dn)) : 0;
        add(0.90 * (1 - collectedRatio(u.collected)), 'Thu đảng phí trong kỳ' + (left ? ': còn ' + fmt(left) + ' đảng viên chưa nộp' : ' cho đủ 100%'));
      } else {
        const need = num(u.need), done = num(u.done);
        if (need > 0) add(0.90 * (1 - Math.min(1, done / need)), 'Xử lý xong hồ sơ: còn ' + fmt(Math.max(0, need - done)) + ' hồ sơ');
        else locked.push(p.short);
      }
    });
    let avg = me.average;
    todo.sort((a, b) => b.gain - a.gain);
    todo.forEach(t => { t.rank = rankWith(Math.min(1, me.average + t.gain)); avg += t.gain; });
    avg = Math.min(1, avg);
    return { name, total: rows.length, avg: me.average, rank: rows.indexOf(me) + 1, todo, locked, best: avg, bestRank: todo.length ? rankWith(avg) : rows.indexOf(me) + 1 };
  }

  function zaloText(a) {
    const L = ['📌 ' + a.name + ' – tiến độ 04 thủ tục ' + monthText(), 'Hiện đạt ' + p2(a.avg * 100) + '%, hạng ' + a.rank + '/' + a.total + '.'];
    if (a.todo.length) {
      L.push('Việc cần làm (xếp theo số điểm được cộng):');
      a.todo.forEach((t, i) => L.push((i + 1) + '. ' + t.proc + ' – ' + t.text + ' (+' + p2(t.gain * 100) + '%)'));
      L.push('Làm xong tất cả: ' + p2(a.best * 100) + '%, dự kiến hạng ' + a.bestRank + '.');
    } else L.push('Đơn vị không còn việc tồn ở các mục đang chấm điểm.');
    L.push('Xem chi tiết: ' + link(a.name));
    return L.join('\n');
  }

  /* ---------- Khung hiển thị ---------- */
  const CSS = `
.th-bar{display:flex;gap:8px;flex-wrap:wrap;margin:8px 16px 0}
.ud-months .th-bar{margin:0 0 0 auto}
.ud-months .th-bar .th-btn{min-height:32px;padding:0 12px;font-size:12.5px}
html body #unitDetailOverlay .ud-dialog .ud-months{padding-left:18px!important;padding-right:18px!important}
/* chữ % luôn nằm gọn trong vòng khi khung tự thu nhỏ */
@media(min-width:761px){
html body #unitDetailOverlay .ud-dialog.dense1 .ud-big-in strong{font-size:9.8px!important}
html body #unitDetailOverlay .ud-dialog.dense1 .ud-total-ring .ud-tr-in strong{font-size:9.5px!important}
html body #unitDetailOverlay .ud-dialog.dense2 .ud-big,html body #unitDetailOverlay .ud-dialog.dense2 .ud-big .ud-ring{width:52px!important;height:52px!important}
html body #unitDetailOverlay .ud-dialog.dense2 .ud-big-in strong{font-size:9.5px!important}}
@media(max-width:760px){.ud-months .th-bar{margin:0;width:100%}.ud-months .th-bar .th-btn{flex:1 1 auto}}
.th-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border:1px solid #d9e0ea;border-radius:10px;background:#fff;color:#172c4a;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}
.th-btn.th-pri{border-color:transparent;background:linear-gradient(110deg,#c51620,#e0432f);color:#fff}
.th-btn:hover{filter:brightness(1.06)}
.th-ov{position:fixed;inset:0;z-index:10090;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(10,22,42,.62)}
.th-dlg{display:flex;flex-direction:column;width:min(620px,100%);max-height:92vh;max-height:92dvh;overflow:hidden;border-radius:16px;background:#fff;color:#172c4a;font-family:"Segoe UI",Arial,sans-serif;box-shadow:0 30px 90px rgba(5,15,35,.5)}
.th-head{display:flex;align-items:flex-start;gap:10px;padding:14px 16px;background:linear-gradient(120deg,#14294a,#1d4380);color:#fff}
.th-head div{flex:1;min-width:0}.th-head h3{margin:0;font-size:16px;color:#fff}.th-head p{margin:3px 0 0;font-size:12px;color:#c9d5e8}
.th-x{width:32px;height:32px;flex:none;border:0;border-radius:50%;background:#ffffff26;color:#fff;font-size:20px;cursor:pointer}
.th-body{overflow:auto;padding:12px 16px}
.th-foot{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #e7ebf2}
.th-foot .th-btn{flex:1 1 140px}
.th-item{display:flex;gap:10px;align-items:flex-start;padding:9px 0;border-bottom:1px solid #eef1f6}
.th-item i{flex:none;width:24px;height:24px;display:grid;place-items:center;border-radius:50%;background:#eef2fa;font:800 12px "Segoe UI",Arial,sans-serif;font-style:normal}
.th-item div{flex:1;min-width:0;font-size:13.5px}.th-item small{display:block;margin-top:2px;color:#6b7a90;font-size:11.5px}
.th-gain{flex:none;text-align:right;font-weight:800;font-size:13px;color:#0b7a55;white-space:nowrap}.th-gain small{color:#6b7a90;font-weight:600}
.th-sum{margin:12px 0 0;padding:10px 12px;border-radius:10px;background:#fdf3e1;font-size:13.5px}
.th-note{margin:10px 0 0;color:#6b7a90;font-size:12px}
.th-qr{text-align:center}.th-qr img{width:min(260px,100%);height:auto;image-rendering:pixelated}
.th-qr a{display:block;margin-top:6px;font-size:12px;word-break:break-all;color:#1d4380}`;
  function modal(title, sub, body, buttons) {
    close();
    const ov = document.createElement('div');
    ov.className = 'th-ov'; ov.id = 'thOverlay';
    ov.innerHTML = '<section class="th-dlg" role="dialog" aria-modal="true"><header class="th-head"><div><h3>' + e(title) + '</h3><p>' + e(sub) + '</p></div><button type="button" class="th-x" aria-label="Đóng">×</button></header><div class="th-body">' + body + '</div><footer class="th-foot"></footer></section>';
    buttons.forEach(([label, fn, main]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'th-btn' + (main ? ' th-pri' : ''); b.textContent = label;
      b.addEventListener('click', fn);
      ov.querySelector('.th-foot').appendChild(b);
    });
    ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('.th-x')) close(); });
    document.body.appendChild(ov);
  }
  function close() { const o = document.getElementById('thOverlay'); if (o) o.remove(); }
  /* Esc chỉ đóng khung này, không đóng luôn popup đơn vị phía dưới */
  window.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.getElementById('thOverlay')) { ev.stopImmediatePropagation(); close(); } }, true);
  const say = m => { if (typeof toast === 'function') toast(m); };
  function copy(text) {
    const fallback = () => { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); say(ok ? 'Đã chép' : 'Không chép được'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => say('Đã chép'), fallback); else fallback();
  }

  function showPlan(name) {
    const a = analyse(name);
    if (!a) return say('Chưa có dữ liệu của đơn vị này');
    let h = a.todo.map((t, i) => '<div class="th-item"><i>' + (i + 1) + '</i><div>' + e(t.text) + '<small>' + e(t.proc) + '</small></div><span class="th-gain">+' + p2(t.gain * 100) + '%<small>' + (t.rank < a.rank ? 'lên hạng ' + t.rank : 'giữ hạng ' + t.rank) + '</small></span></div>').join('');
    h += a.todo.length ? '<p class="th-sum">Làm xong tất cả: <b>' + p2(a.best * 100) + '%</b>, dự kiến <b>hạng ' + a.bestRank + '/' + a.total + '</b>.</p>' : '<p class="th-sum">Đơn vị không còn việc tồn ở các mục đang chấm điểm.</p>';
    if (a.locked.length) h += '<p class="th-note">Chưa phát sinh hồ sơ phải xử lý nên chưa thể lấy 90% điểm ở: ' + e(a.locked.join(', ')) + '.</p>';
    h += '<p class="th-note">Thứ hạng là dự kiến, tính khi các đơn vị khác giữ nguyên số liệu.</p>';
    modal('Làm gì để tăng hạng?', name + ' · ' + p2(a.avg * 100) + '% · hạng ' + a.rank + '/' + a.total + ' · ' + monthText(), h,
      [['Chép gửi Zalo', () => copy(zaloText(a)), true], ['Mã QR đơn vị', () => showQR(name)]]);
  }

  /* ---------- Mã QR ---------- */
  let qrP;
  const loadQR = () => window.qrcode ? Promise.resolve() : qrP || (qrP = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = () => ok(); s.onerror = () => { qrP = null; no(); }; document.head.appendChild(s);
  }));
  function qrCanvas(text, cell) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 4, c = document.createElement('canvas');
    c.width = c.height = (n + m * 2) * cell;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect((k + m) * cell, (r + m) * cell, cell, cell);
    return c;
  }
  function printQR(names) {
    const w = window.open('', '_blank');
    if (!w) return say('Trình duyệt đang chặn cửa sổ in, hãy cho phép cửa sổ bật lên');
    loadQR().then(() => {
      const card = n => '<figure><h2>' + e(n) + '</h2><img src="' + qrCanvas(link(n), 8).toDataURL() + '" alt=""><figcaption>Quét mã để xem tiến độ 04 thủ tục của đơn vị</figcaption></figure>';
      w.document.write('<!doctype html><meta charset="utf-8"><title>Mã QR đơn vị</title><style>@page{size:A4;margin:10mm}body{margin:0;font-family:"Times New Roman",serif;display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}figure{margin:0;height:66mm;box-sizing:border-box;padding:3mm;border:1px dashed #999;text-align:center;break-inside:avoid;display:flex;flex-direction:column;align-items:center;justify-content:space-between}h2{margin:0;font-size:11pt}img{width:40mm;height:40mm;image-rendering:pixelated}figcaption{font-size:8.5pt}</style>' + names.map(card).join(''));
      w.document.close();
      setTimeout(() => { w.focus(); w.print(); }, 500);
    }, () => { w.close(); say('Không tải được bộ tạo mã QR'); });
  }
  function showQR(name) {
    loadQR().then(() => {
      const url = link(name), png = qrCanvas(url, 12).toDataURL('image/png'), all = units().sort((a, b) => a.localeCompare(b, 'vi'));
      modal('Mã QR đơn vị', name, '<div class="th-qr"><img src="' + png + '" alt="Mã QR mở trang tiến độ của đơn vị"><a href="' + e(url) + '" target="_blank" rel="noopener">' + e(url) + '</a></div>', [
        ['Tải ảnh', () => { const l = document.createElement('a'); l.href = png; l.download = 'QR ' + slug(name) + '.png'; document.body.appendChild(l); l.click(); l.remove(); }, true],
        ['In mã này', () => printQR([name])],
        ['In tất cả ' + all.length + ' đơn vị', () => printQR(all)]
      ]);
    }, () => say('Không tải được bộ tạo mã QR'));
  }

  /* ---------- Chèn nút vào popup đơn vị ---------- */
  function addButtons() {
    const ov = document.getElementById('unitDetailOverlay') || document.querySelector('.ud-overlay');
    if (!ov) return;
    const hero = ov.querySelector('.ud-body .ud-hero'), title = ov.querySelector('#udTitle');
    if (!hero || !title || ov.querySelector('.th-bar')) return;
    const name = title.textContent.trim(), sub = (ov.querySelector('.ud-title small') || {}).textContent || '';
    /* Gợi ý chỉ tính cho tháng hiện tại; xem tháng cũ hoặc so sánh thì chỉ có mã QR */
    const current = sub.endsWith(monthText().replace('tháng', 'Tháng'));
    const bar = document.createElement('div'); bar.className = 'th-bar';
    bar.innerHTML = (current ? '<button type="button" class="th-btn th-pri" data-th="plan">🎯 Làm gì để tăng hạng?</button>' : '') + '<button type="button" class="th-btn" data-th="qr">▦ Mã QR đơn vị</button>';
    bar.addEventListener('click', ev => { const b = ev.target.closest('[data-th]'); if (!b) return; (b.dataset.th === 'plan' ? showPlan : showQR)(name); });
    const months = ov.querySelector('.ud-body .ud-months');
    if (months) months.appendChild(bar); else hero.after(bar);
    window.dispatchEvent(new Event('resize')); /* để popup tự co lại cho vừa màn hình */
  }

  /* ---------- Mở thẳng đơn vị từ liên kết ?dv= ---------- */
  function openFromLink() {
    const want = new URLSearchParams(location.search).get('dv');
    if (!want) return;
    const start = Date.now();
    (function wait() {
      const has = typeof data !== 'undefined' && data && data.procedures && window.openUnitDetail;
      const fresh = has && window.__m03cur && (window.__duesDetailData || []).length && typeof sheetsLastSyncedAt !== 'undefined' && sheetsLastSyncedAt;
      if (!fresh && Date.now() - start < 15000) return setTimeout(wait, 400);
      if (!has) return;
      const name = units().find(n => slug(n) === want);
      if (name) window.openUnitDetail(name); else say('Không tìm thấy đơn vị trong liên kết');
    })();
  }

  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  new MutationObserver(addButtons).observe(document.body, { childList: true, subtree: true });
  openFromLink();
})();
