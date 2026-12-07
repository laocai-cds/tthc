/*
 * ĐƠN VỊ TIÊU BIỂU CÁC THÁNG – khung thu gọn đặt ngay trên "Bảng điện tử tiến độ – trực tuyến".
 * Mỗi tháng đã qua: 3 đơn vị có tiến độ tổng hợp (bình quân 04 thủ tục) cao nhất, tính bằng đúng công thức của trang:
 *  - Thu nộp đảng phí: tab tháng của bảng đảng phí (DuesRanking.rates);
 *  - 3 thủ tục còn lại: tab "03 THANG mm-yyyy" của bảng 03 thủ tục. Tháng chưa có tab thì chỉ xếp theo đảng phí (có ghi chú).
 * Chỉ tải số liệu khi người dùng mở khung (tránh tốn mạng lúc vào trang).
 */
(function (root) {
  'use strict';
  const doc = root.document;
  if (!doc || doc.getElementById('tmTop3')) return;
  const SH03 = '1zWKZy2rMCsahX-f96bk9tMJuLcDp13OfKNcQq3T5oXA';
  const NF = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = v => (v * 100).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  const MEDAL = ['🥇', '🥈', '🥉'];
  const cache = new Map();
  /* Đơn vị hoàn thành thu nộp đảng phí (100%) đầu tiên của từng tháng: tab HOAN THANH SOM (Apps Script ghi nhận theo thời điểm đồng bộ) */
  const SH_DP = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const cellTxt = c => c ? String(c.f != null ? c.f : c.v != null ? c.v : '').trim() : '';
  const tsOf = w => { const x = /(\d+)\/(\d+)\/(\d+)\s+(\d+):(\d+)/.exec(w || ''); return x ? new Date(+x[3], +x[2] - 1, +x[1], +x[4], +x[5]).getTime() : 0; };
  let firstP = null;
  function loadFirst() {
    if (firstP) return firstP;
    return firstP = new Promise(res => {
      const cb = '__tmfd' + Date.now() + Math.random().toString(36).slice(2), sc = doc.createElement('script');
      const to = setTimeout(() => { delete root[cb]; sc.remove(); res([]); }, 15000);
      root[cb] = j => {
        clearTimeout(to); delete root[cb]; sc.remove();
        try { res(j && j.table ? (j.table.rows || []).map(r => r.c || []).map(c => ({ month: cellTxt(c[0]), unit: cellTxt(c[1]), when: cellTxt(c[2]) })).filter(x => x.month && x.unit) : []); } catch (e) { res([]); }
      };
      sc.onerror = () => { clearTimeout(to); res([]); };
      sc.src = 'https://docs.google.com/spreadsheets/d/' + SH_DP + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent('HOAN THANH SOM') + '&headers=1&_=' + Date.now();
      doc.head.appendChild(sc);
    });
  }
  function firstLine(k, first) {
    const L = (first || []).filter(x => x.month === k).sort((a, b) => tsOf(a.when) - tsOf(b.when));
    if (!L.length) return '';
    const t = tsOf(L[0].when), d = t ? new Date(t) : null,
      at = d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ngày ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '';
    return '<div class="tm-first"><span aria-hidden="true">🥇</span><span><b>HT thu đảng phí đầu tiên:</b> <em>' + esc(L[0].unit) + '</em>' + (at ? '<small>' + at + '</small>' : '') + '</span></div>';
  }

  const css = doc.createElement('style');
  css.textContent = '.tm-top3{margin:0 0 14px;padding:0;overflow:hidden}' +
    '.tm-top3 .tm-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:8px 16px;border:0;background:linear-gradient(135deg,#7a0d14,#b3202a);color:#fff;font-family:inherit;font-weight:800!important;font-size:calc(var(--tm-fs,13px)*.95)!important;line-height:1.2;letter-spacing:.03em;cursor:pointer;text-align:left}' +
    '.tm-top3 .tm-toggle small{font-weight:600;opacity:.85;letter-spacing:0;margin-left:8px}' +
    '.tm-top3 .tm-chev{transition:transform .2s;font-size:18px}.tm-top3.open .tm-chev{transform:rotate(180deg)}' +
    '.tm-top3 .tm-body{display:none;padding:14px 16px 16px}.tm-top3.open .tm-body{display:block}' +
    '.tm-top3 .tm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}' +
    '.tm-top3 .tm-card{border:1px solid #ecd9a6;border-radius:12px;background:linear-gradient(180deg,#fffaf0,#fff);padding:10px 12px;min-width:0}' +
    '.tm-top3 .tm-card h3{margin:0 0 6px;font-size:var(--tm-fs,13px)!important;color:#8f0b12;letter-spacing:.03em}' +
    '.tm-top3 .tm-row{display:flex;align-items:flex-start;gap:8px;width:100%;padding:3px 4px;border:0;background:none;border-radius:8px;cursor:pointer;text-align:left;font:inherit;font-size:var(--tm-fs,13px)!important;color:#182b44;min-width:0}' +
    '.tm-top3 .tm-row:hover{background:#fdf0cf}.tm-top3 .tm-row span.n{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.3;font-weight:500!important;font-size:var(--tm-fs,13px)!important;color:#0f1f38}' +
    '.tm-top3 .tm-row b{font-variant-numeric:tabular-nums;color:#0c8f75;font-size:var(--tm-fs,13px)!important}' +
    '.tm-top3 .tm-first{display:flex;align-items:flex-start;gap:8px;margin:8px 0 0;padding:7px 8px;border-radius:10px;background:linear-gradient(135deg,#fff3d1,#ffe7a8);border:1px solid #efc98a;font-size:var(--tm-fs,13px)!important;line-height:1.3;color:#5b3a00}' +
    '.tm-top3 .tm-first b{color:#8f0b12;font-weight:800}.tm-top3 .tm-first em{font-style:normal;font-weight:800;color:#b4400e;overflow-wrap:anywhere}.tm-top3 .tm-first small{display:block;font-size:11px;color:#8a6a1c;margin-top:1px}' +
    '.tm-top3 .tm-note{margin:6px 0 0;font-size:11px;color:#8a6a1c}.tm-top3 .tm-msg{padding:10px 4px;color:#44566f;font-size:13px}';
  doc.head.appendChild(css);

  const box = doc.createElement('section');
  box.className = 'panel tm-top3'; box.id = 'tmTop3';
  box.setAttribute('aria-label', 'Đơn vị tiêu biểu các tháng');
  box.innerHTML = '<button type="button" class="tm-toggle" aria-expanded="false" aria-controls="tmBody"><span>🏆 ĐƠN VỊ TIÊU BIỂU CÁC THÁNG</span><span class="tm-chev" aria-hidden="true">⌄</span></button><div class="tm-body" id="tmBody"><div class="tm-msg">Bấm để xem.</div></div>';
  const board = doc.querySelector('.mkb'), hero = doc.querySelector('.content > .heading.hero');
  if (board) board.parentNode.insertBefore(box, board);
  else if (hero) hero.insertAdjacentElement('afterend', box);
  else return;
  const body = box.querySelector('.tm-body'), tog = box.querySelector('.tm-toggle');

  function load03(k) {
    return new Promise(res => {
      const cb = '__tm03' + Date.now() + Math.random().toString(36).slice(2), sc = doc.createElement('script'),
        tab = '03 THANG ' + k.slice(5) + '-' + k.slice(0, 4);
      const to = setTimeout(() => { delete root[cb]; sc.remove(); res(null); }, 15000);
      root[cb] = j => {
        clearTimeout(to); delete root[cb]; sc.remove();
        try {
          if (!j || j.status === 'error' || !j.table) return res(null);
          const c0 = (j.table.cols || [])[0];
          if (!c0 || String(c0.label || c0.id).trim() !== 'TEN DON VI') return res(null);
          const COL = [['chinh-thuc', 1], ['tam-thoi', 4], ['nhan-xet', 7]], o = {};
          (j.table.rows || []).forEach(rw => {
            const c = rw.c || []; if (!c[0] || !c[0].v) return;
            const nm = NF(c[0].v), g = i => Number(c[i] && c[i].v) || 0;
            COL.forEach(([pid, i]) => { if (!c[i] && !c[i + 1] && !c[i + 2]) return; (o[pid] || (o[pid] = new Map())).set(nm, [g(i), g(i + 1), g(i + 2)]); });
          });
          res(o);
        } catch (e) { res(null); }
      };
      sc.onerror = () => { clearTimeout(to); res(null); };
      sc.src = 'https://docs.google.com/spreadsheets/d/' + SH03 + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=1&tq=' + encodeURIComponent('select *') + '&_=' + Date.now();
      doc.head.appendChild(sc);
    });
  }

  async function compute(k) {
    if (cache.has(k)) return cache.get(k);
    const [rates, m03] = await Promise.all([
      root.DuesRanking && root.DuesRanking.rates ? root.DuesRanking.rates(k).catch(() => null) : Promise.resolve(null),
      load03(k)
    ]);
    let out = null;
    if (rates || m03) {
      const rows = new Map(), ov = {}, skip = {};
      data.procedures.forEach(p => {
        skip[p.id] = p.kind === 'fee' ? !rates : !m03;
        const um = p.kind === 'case' ? m03 && m03[p.id] : null;
        p.units.forEach(u => {
          const unit = String(u.unit || '').trim(); if (!unit) return;
          let v = null, f = null;
          if (p.kind === 'fee') { if (rates) { const rt = rates.get(NF(unit)); f = { collected: (rt == null ? 0 : rt) + '%' }; v = progress(p, Object.assign({}, u, f)); } }
          else if (m03) { const a = (um && um.get(NF(unit))) || [0, 0, 0], rc = a[0] + a[1] + a[2]; f = { received: rc, total: rc, processed: a[2], need: rc - a[1], done: a[2] }; v = progress(p, Object.assign({}, u, f)); }
          if (v == null) return;
          (ov[p.id] || (ov[p.id] = new Map())).set(unit, f);
          const r = rows.get(unit) || { unit, sum: 0, n: 0 }; r.sum += v; r.n++; rows.set(unit, r);
        });
      });
      const list = [...rows.values()].map(r => ({ unit: r.unit, avg: r.n ? r.sum / r.n : 0 })).filter(r => r.avg > 0)
        .sort((a, b) => b.avg - a.avg || a.unit.localeCompare(b.unit, 'vi'));
      out = { key: k, rows: list.map(r => ({ unit: r.unit, average: r.avg })), ov, skip, top: list.slice(0, 3), partial: !(rates && m03), note: !m03 ? 'Chỉ tính theo thu nộp đảng phí (chưa có số liệu 03 thủ tục của tháng này).' : !rates ? 'Chỉ tính theo 03 thủ tục (chưa có số liệu đảng phí của tháng này).' : '' };
    }
    cache.set(k, out); return out;
  }

  function cardHTML(k, r, first) {
    const t = '<h3>THÁNG ' + (+k.slice(5)) + '/' + k.slice(0, 4) + '</h3>';
    if (!r || !r.top.length) return '<div class="tm-card">' + t + '<div class="tm-msg">Chưa có số liệu.</div>' + firstLine(k, first) + '</div>';
    return '<div class="tm-card">' + t + r.top.map((x, i) => '<button type="button" class="tm-row" data-k="' + k + '" data-unit="' + esc(x.unit) + '" title="' + esc(x.unit) + '"><span aria-hidden="true">' + MEDAL[i] + '</span><span class="n">' + esc(x.unit) + '</span><b>' + pct(x.avg) + '</b></button>').join('') + (r.note ? '<p class="tm-note">' + esc(r.note) + '</p>' : '') + firstLine(k, first) + '</div>';
  }

  let started = false, tries = 0;
  async function run() {
    if (started) return;
    const dm = root.DuesMonth, cur = dm && dm.currentKey ? dm.currentKey() : '';
    const keys = ((dm && dm.available ? dm.available() : []).filter(k => /^\d{4}-\d{2}$/.test(k) && k >= '2026-10' && k < cur)).sort().reverse();
    if (!keys.length) {   // danh sách tháng nạp muộn (bất đồng bộ): chờ và thử lại
      if (++tries <= 20) { body.innerHTML = '<div class="tm-msg">Đang tải danh sách tháng…</div>'; setTimeout(run, 1500); }
      else body.innerHTML = '<div class="tm-msg">Chưa có tháng nào đã chốt số liệu.</div>';
      return;
    }
    started = true;
    body.innerHTML = '<div class="tm-grid" id="tmGrid"></div>';
    const grid = body.querySelector('#tmGrid');
    grid.innerHTML = keys.map(k => '<div class="tm-card" data-k="' + k + '"><h3>THÁNG ' + (+k.slice(5)) + '/' + k.slice(0, 4) + '</h3><div class="tm-msg">Đang tải…</div></div>').join('');
    let i = 0;
    const worker = async () => {
      while (i < keys.length) {
        const k = keys[i++];
        let r = null, first = []; try { [r, first] = await Promise.all([compute(k), loadFirst()]); } catch (e) { r = null; }
        const el = grid.querySelector('[data-k="' + k + '"]'); if (el) el.outerHTML = cardHTML(k, r, first);
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }

  /* Cỡ chữ lấy theo các mục khác của trang (tên đơn vị ở Top 03) để luôn đồng bộ */
  const syncFs = () => { const ref = doc.querySelector('.top3-dues-name') || doc.querySelector('#leaderboard .lb-name'); const fs = ref && parseFloat(root.getComputedStyle(ref).fontSize); if (fs) box.style.setProperty('--tm-fs', fs + 'px'); };
  syncFs(); root.addEventListener('resize', syncFs); [1500, 4000, 9000].forEach(t => setTimeout(syncFs, t));
  /* Mặc định mở; bấm vào thanh tiêu đề để thu gọn / mở lại */
  box.classList.add('open'); tog.setAttribute('aria-expanded', 'true');
  tog.addEventListener('click', () => {
    const o = box.classList.toggle('open'); tog.setAttribute('aria-expanded', String(o));
  });
  root.addEventListener('dues-month-change', () => { if (!started) { tries = 0; run(); } });
  const start = () => run();
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
  body.addEventListener('click', e => {
    const b = e.target.closest('.tm-row'); if (!b) return;
    if (typeof root.openUnitDetail === 'function') { const k = b.dataset.k; root.openUnitDetail(b.dataset.unit, k ? cache.get(k) : undefined); }
  });
  /* Cho cửa sổ chi tiết đơn vị chọn xem theo tháng */
  const monthKeys = () => { const dm = root.DuesMonth, cur = dm && dm.currentKey ? dm.currentKey() : ''; return ((dm && dm.available ? dm.available() : []).filter(k => /^\d{4}-\d{2}$/.test(k) && k >= '2026-10' && k < cur)).sort().reverse(); };
  root.TM = { keys: monthKeys, compute };
})(window);
