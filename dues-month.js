/*
 * DuesMonth – chọn tháng + lũy kế cho phần Thu nộp đảng phí.
 *
 * Nguồn dữ liệu (Google Sheet 1N8o54EO…): MỖI THÁNG MỘT TAB, tên "Thang{M}" (Thang10, Thang11, …;
 * năm khác 2026 thì "Thang{M}_{YYYY}"), cùng một bố cục 14 cột, 2 dòng tiêu đề.
 *  - Tab "DANH MUC THANG" liệt kê 12 tab tháng (THANG yyyy-MM | TEN TAB | CAP NHAT | SO DON VI); chỉ tháng có dữ liệu (SO DON VI > 0) mới hiện trong bộ chọn.
 *  - Excel luôn đồng bộ vào tab của THÁNG HIỆN TẠI (giờ Việt Nam); các tab tháng trước chỉ xem.
 *  - Danh mục thiếu dòng của tháng nào thì tra 'Nhật ký đồng bộ' (tên file "… kỳ T1/2027 …"): đã đồng bộ → đọc thẳng tab của tháng đó.
 *  - Tháng hiện tại chưa đồng bộ lần nào → danh sách đơn vị lấy theo tab gần nhất, mọi số thu để 0 (không hiện số tháng trước).
 *  - Không đọc được danh mục → báo lỗi và thử lại sau 1 phút, không hiện số của tháng khác.
 *
 * Quy tắc:
 *  - Chỉ tháng hiện tại được tự làm mới mỗi phút; tháng đã chốt chỉ tải một lần.
 *  - Lũy kế đến tháng K = cộng dồn các cột tiền (khai báo, đã nộp, phải nộp cấp trên, đã nộp cấp trên) của các tháng từ đầu năm đến K;
 *    các cột còn lại (số đảng viên, hồ sơ, tỷ lệ, còn nợ cấp trên cuối kỳ) lấy theo tháng K.
 */
(function (root) {
  'use strict';

  const SHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const LIVE_GID = '193289320';
  const REGISTRY_TAB = 'DANH MUC THANG', LOG_TAB = 'Nhật ký đồng bộ';
  const SS_KEY = 'dues.month.v1';
  const MONEY_COLS = [11, 12, 14, 15];   // Tổng tiền khai báo, tiền đã nộp, phải nộp cấp trên (O), đã nộp cấp trên (P); cột Q (còn nợ cuối kỳ) lấy theo tháng K
  const REGISTRY_REFRESH_MS = 5 * 60 * 1000;

  /* ---------- Thời gian (giờ Việt Nam, UTC+7) ---------- */
  const vnNow = () => new Date(Date.now() + 7 * 3600 * 1000);
  const keyOf = (y, m) => y + '-' + String(m).padStart(2, '0');
  const currentKey = () => { const d = vnNow(); return keyOf(d.getUTCFullYear(), d.getUTCMonth() + 1); };
  const validKey = k => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(k || ''));
  const monthNo = k => Number(k.slice(5));
  const labelOf = k => 'Tháng ' + monthNo(k) + '/' + k.slice(0, 4);

  /* ---------- Chuẩn hóa / đọc ô gviz ---------- */
  const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const cellNum = c => {
    if (!c) return 0;
    if (typeof c.v === 'number') return c.v;
    const s = String(c.f != null ? c.f : (c.v != null ? c.v : '')).replace(/[^\d-]/g, '');
    return s ? parseInt(s, 10) : 0;
  };
  const rowKey = r => {
    const c = (r && r.c) || [];
    const name = norm(c[1] && (c[1].v != null ? c[1].v : c[1].f));
    return name || null;
  };
  const isDataRow = r => {
    const c = (r && r.c) || [], first = c[0];
    const raw = first ? (first.f != null ? first.f : first.v) : '';
    return /^\d+$/.test(String(raw == null ? '' : raw).trim()) && !!rowKey(r);
  };

  /**
   * Cộng dồn hai cột tiền của các payload `others` vào bản sao của `base` (ghép theo tên đơn vị).
   * Thuần hàm – có thể kiểm thử bằng Node.
   */
  function mergeCumulative(base, others) {
    const out = JSON.parse(JSON.stringify(base));
    const add = new Map();
    (others || []).forEach(p => {
      ((p && p.table && p.table.rows) || []).forEach(r => {
        if (!isDataRow(r)) return;
        const k = rowKey(r), a = add.get(k) || MONEY_COLS.map(() => 0);
        MONEY_COLS.forEach((ci, j) => { a[j] += cellNum((r.c || [])[ci]); });
        add.set(k, a);
      });
    });
    ((out.table && out.table.rows) || []).forEach(r => {
      if (!isDataRow(r)) return;
      const a = add.get(rowKey(r));
      if (!a) return;
      r.c = r.c || [];
      MONEY_COLS.forEach((ci, j) => {
        const total = cellNum(r.c[ci]) + a[j];
        r.c[ci] = { v: total, f: total.toLocaleString('vi-VN') };
      });
    });
    return out;
  }

  /* ---------- Trạng thái ---------- */
  let months = [];                        // [{key, tab}] các tab tháng trong danh mục, mới nhất trước
  let registryOk = false;                 // đã đọc được danh mục hợp lệ
  const state = { month: currentKey(), mode: 'month', stale: null };
  try {
    const saved = JSON.parse(sessionStorage.getItem(SS_KEY) || 'null');
    if (saved && validKey(saved.month) && saved.month <= currentKey()) {
      state.month = saved.month; state.mode = saved.mode === 'cum' ? 'cum' : 'month';
    }
  } catch (_) { /* sessionStorage có thể bị chặn */ }

  const isCurrent = (k) => (k || state.month) === currentKey();
  const live = () => isCurrent();         // chỉ tháng hiện tại (hoặc lũy kế gồm tháng hiện tại) được tự làm mới
  const tabOf = k => { const a = months.find(x => x.key === k); return a ? a.tab : null; };
  const hasData = k => { const m = months.find(x => x.key === k); return !!m && m.count !== 0; };   // count null = chưa rõ → coi là có
  // Tất cả các tháng trong danh mục (kể cả tháng trống / chưa đến) + tháng hiện tại, cũ → mới
  const available = () => [currentKey()].concat(months.map(a => a.key).filter(k => k !== currentKey()))
    .sort((a, b) => (a < b ? -1 : 1));
  /** Nguồn thực sự đọc cho tháng k: {spec, staleKey}. staleKey != null khi chưa có tab của tháng hiện tại. */
  function sourceFor(k) {
    const t = tabOf(k);
    if (t && hasData(k)) return { spec: { tab: t }, staleKey: null };
    if (k !== currentKey()) return t ? { spec: { tab: t }, staleKey: null } : { spec: { tab: null }, staleKey: null };
    if (!registryOk) return { spec: {}, staleKey: null };                  // chưa đọc được danh mục
    const prev = months.filter(x => x.key < k && hasData(x.key)).sort((a, b) => (a.key < b.key ? 1 : -1))[0];   // mới nhất trước tháng hiện tại có số liệu
    if (prev) return { spec: { tab: prev.tab, zero: true }, staleKey: prev.key };   // zero: chỉ mượn danh sách đơn vị, số thu để 0
    return t ? { spec: { tab: t }, staleKey: null } : { spec: {}, staleKey: null };
  }
  const staleNow = () => (state.month === currentKey() ? sourceFor(state.month).staleKey : null);

  function normalizeState() {
    const cur = currentKey();
    if (!validKey(state.month) || state.month > cur || (state.month !== cur && !tabOf(state.month))) state.month = cur;
    state.stale = staleNow();
  }
  function emit() {
    try { sessionStorage.setItem(SS_KEY, JSON.stringify(state)); } catch (_) {}
    renderBars();
    refreshLabels();
    try { root.dispatchEvent(new CustomEvent('dues-month-change', { detail: Object.assign({}, state) })); } catch (_) {}
  }
  function set(patch) {
    const before = state.month + '|' + state.mode;
    Object.assign(state, patch);
    normalizeState();
    if (before !== state.month + '|' + state.mode) emit();
  }

  const periodLabel = () => state.mode === 'cum'
    ? 'Lũy kế đến tháng ' + monthNo(state.month) + (isCurrent() ? '' : '/' + state.month.slice(0, 4))
    : 'Tháng ' + monthNo(state.month) + (isCurrent() ? '' : '/' + state.month.slice(0, 4));
  const fullLabel = () => state.mode === 'cum' ? 'Lũy kế đến ' + labelOf(state.month).toLowerCase() : labelOf(state.month);

  function refreshLabels() {
    const t = periodLabel();
    const tm = 'Tháng ' + monthNo(currentKey());
    document.querySelectorAll('[data-dues-period]').forEach(el => { const w = el.closest('.dd-ov,.dr-ov,.dues-month-bar') ? t : tm; if (el.textContent !== w) el.textContent = w; });
    const cur = labelOf(currentKey());
    document.querySelectorAll('[data-dp-cur-month]').forEach(el => { if (el.textContent !== cur) el.textContent = cur; });
  }

  /* ---------- Tải dữ liệu gviz ---------- */
  function gvizUrl(spec, cb) {
    const target = spec.tab ? 'sheet=' + encodeURIComponent(spec.tab) : 'gid=' + LIVE_GID;
    return 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb +
      '&' + target + '&headers=' + (spec.headers || 2) + (spec.tq ? '&tq=' + encodeURIComponent(spec.tq) : '') + '&_=' + Date.now();
  }
  function fetchTab(spec, timeout) {
    return new Promise((resolve, reject) => {
      const cb = '__duesMonth_' + Date.now() + '_' + Math.random().toString(36).slice(2), sc = document.createElement('script');
      let ended = false;
      const finish = (err, payload) => {
        if (ended) return; ended = true; clearTimeout(timer); delete root[cb]; sc.remove();
        err ? reject(err) : resolve(payload);
      };
      root[cb] = p => (p && p.table ? finish(null, p) : finish(new Error('no table')));
      const timer = setTimeout(() => finish(new Error('timeout')), timeout || 20000);
      sc.onerror = () => finish(new Error('network'));
      sc.src = gvizUrl(spec, cb); sc.async = true; document.head.appendChild(sc);
    });
  }
  const specFor = k => sourceFor(k).spec;
  const specId = sp => ((sp && sp.tab) || 'gid') + (sp && sp.zero ? '|0' : '');
  /* Tháng chưa đồng bộ: giữ tên đơn vị và số đảng viên (cột A–G), đưa các cột hồ sơ, số tiền (H–Q) về 0 */
  function zeroed(p) {
    const out = JSON.parse(JSON.stringify(p));
    ((out.table && out.table.rows) || []).forEach(r => { const c = r.c || []; for (let i = 7; i < c.length; i++) c[i] = { v: 0, f: i === 13 ? '0,00%' : '0' }; });
    return out;
  }
  const fetchSpec = sp => (sp.tab ? fetchTab(sp).then(p => (sp.zero ? zeroed(p) : p)) : Promise.reject(new Error('no registry')));
  let readyDone; const ready = new Promise(res => { readyDone = res; });   // xong lần đọc danh mục đầu tiên (kể cả khi lỗi)
  const fetchMonth = k => ready.then(() => fetchSpec(specFor(k)));

  async function cumulativePayload(snap) {
    const year = snap.month.slice(0, 4);
    const sel = sourceFor(snap.month);
    const selEmpty = !hasData(snap.month) && !sel.staleKey;           // tháng đang chọn trống: lấy tháng gần nhất có số liệu làm nền
    let keys = available().filter(k => k.slice(0, 4) === year && k <= snap.month && (hasData(k) || k === snap.month));
    if (selEmpty && keys.length > 1) keys = keys.filter(k => k !== snap.month);
    if (!keys.length) keys = [snap.month];
    const baseKey = keys.includes(snap.month) ? snap.month : keys[keys.length - 1];
    const uniq = new Map();                                   // tránh cộng trùng khi tháng hiện tại đang dùng tab tháng trước
    keys.forEach(k => { const sp = specFor(k), id = specId(sp); if (!uniq.has(id) || k === baseKey) uniq.set(id, { k, sp }); });
    const baseId = specId(specFor(baseKey));
    const entries = [...uniq.entries()];
    const results = await Promise.all(entries.map(([id, e]) => fetchSpec(e.sp).then(p => ({ id, p }))));
    const base = results.find(r => r.id === baseId).p;
    return mergeCumulative(base, results.filter(r => r.id !== baseId).map(r => r.p));
  }

  /**
   * Các trình đọc cũ gọi hàm này thay cho `script.src = …gviz…`.
   * Chế độ tháng: trả về đúng URL gviz của tab tương ứng. Chế độ lũy kế: gộp nhiều tab rồi gọi window[cb].
   */
  function attach(script, cb, scope) {
    /* scope 'main': trang chính luôn đọc tháng hiện tại, không đổi theo lựa chọn tháng/lũy kế trong popup */
    const snap = scope === 'main' ? { month: currentKey(), mode: 'month' } : { month: state.month, mode: state.mode };
    const sp = specFor(snap.month);
    if (snap.mode === 'month' && sp.tab && !sp.zero) { script.src = gvizUrl(sp, cb); return; }
    script.src = 'data:text/javascript;charset=utf-8,0';      // script rỗng để phần còn lại của trình đọc chạy bình thường
    (snap.mode === 'month' ? fetchMonth(snap.month) : ready.then(() => cumulativePayload(snap))).then(p => {
      if (typeof root[cb] === 'function') root[cb](p); else if (script.onerror) script.onerror();
    }, () => { if (script.onerror) script.onerror(); });
  }

  /* ---------- Danh mục tháng ---------- */
  /* Tháng đã đồng bộ nhưng danh mục chưa có dòng (Apps Script không ghi được danh mục): tìm trong nhật ký. Trả về số đơn vị, 0 = chưa đồng bộ */
  const logSeen = new Map();
  async function syncedUnits(k) {
    if (logSeen.has(k)) return logSeen.get(k);
    const p = await fetchTab({ tab: LOG_TAB, headers: 1, tq: "select A,B,C where B contains 'kỳ T" + monthNo(k) + '/' + k.slice(0, 4) + "' limit 1" }, 15000);
    const c = ((p.table.rows || [])[0] || {}).c, n = c && c[2] ? cellNum(c[2]) : 0;
    if (n > 0) logSeen.set(k, n);
    return n;
  }
  const defaultTab = k => 'Thang' + monthNo(k) + (k.slice(0, 4) === '2026' ? '' : '_' + k.slice(0, 4));
  async function addMissing(rows) {
    const cur = currentKey(), need = [];
    for (let y = 2026, m = 10; keyOf(y, m) <= cur; m === 12 ? (y++, m = 1) : m++) { const k = keyOf(y, m), r = rows.find(x => x.key === k); if (!r || r.count === 0) need.push(k); }
    await Promise.all(need.map(k => syncedUnits(k).then(n => {
      if (!n) return;
      const i = rows.findIndex(x => x.key === k), v = { key: k, tab: defaultTab(k), count: n };
      if (i < 0) rows.push(v); else rows[i] = v;
    }, () => { const old = months.find(x => x.key === k); if (old && hasData(k)) { const i = rows.findIndex(x => x.key === k); if (i < 0) rows.push(old); else rows[i] = old; } else if (k === cur) throw new Error('log'); })));   // không đọc được nhật ký thì không kết luận là chưa đồng bộ
  }
  async function loadRegistry() {
    try {
      const p = await fetchTab({ tab: REGISTRY_TAB, headers: 1 }, 15000);
      const first = norm((p.table.cols && p.table.cols[0] && (p.table.cols[0].label || p.table.cols[0].id)) || '');
      // Nếu chưa có tab danh mục, gviz trả về tab đầu tiên → nhãn cột khác "thang".
      const valid = first === 'thang';
      const rows = valid
        ? (p.table.rows || []).map(r => r.c || []).map(c => ({
            key: String(c[0] && (c[0].v != null ? c[0].v : c[0].f) || '').trim(),
            tab: String(c[1] && (c[1].v != null ? c[1].v : c[1].f) || '').trim(),
            // Cột D "SO DON VI" = số đơn vị đang có trong tab (công thức COUNT); thiếu cột D → coi là có dữ liệu
            count: c[3] && typeof c[3].v === 'number' ? c[3].v : null
          })).filter(x => validKey(x.key) && x.tab)
            .map(x => ({ key: x.key, tab: x.tab, count: x.count }))
        : [];
      if (rows.length) await addMissing(rows);
      rows.sort((a, b) => (a.key < b.key ? 1 : -1));
      const ok = valid && rows.length > 0;
      const same = ok === registryOk && JSON.stringify(rows) === JSON.stringify(months);
      months = rows; registryOk = ok;
      const before = state.month + '|' + state.stale;
      normalizeState();
      if (!same || before !== state.month + '|' + state.stale) emit();
    } catch (_) { /* giữ danh mục cũ */ }
    readyDone();
  }

  /* ---------- Giao diện ---------- */
  const bars = new Set();
  function injectStyle() {
    if (document.getElementById('dues-month-style')) return;
    const st = document.createElement('style'); st.id = 'dues-month-style';
    st.textContent = '.dues-month-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 10px;font-size:12.5px;color:#41536b}' +
      '.dues-month-bar label{font-weight:700;color:#263b56}' +
      '.dues-month-bar select{padding:5px 8px;border:1px solid #cdd7e4;border-radius:8px;background:#fff;color:#1f2f45;font:inherit;font-weight:600;max-width:100%}' +
      '.dues-month-bar .dm-seg{display:inline-flex;border:1px solid #cdd7e4;border-radius:8px;overflow:hidden}' +
      '.dues-month-bar .dm-seg button{padding:5px 10px;border:0;background:#fff;color:#41536b;font:inherit;font-weight:600;cursor:pointer}' +
      '.dues-month-bar .dm-seg button+button{border-left:1px solid #cdd7e4}' +
      '.dues-month-bar .dm-seg button.on{background:#c8102e;color:#fff}' +
      '.dues-month-bar .dm-badge{padding:3px 9px;border-radius:999px;font-weight:700;font-size:11.5px}' +
      '.dues-month-bar .dm-badge.live{background:#d1fae5;color:#065f46}' +
      '.dues-month-bar .dm-badge.frozen{background:#eef1f5;color:#5b6678}' +
      '.dues-month-bar .dm-badge.stale{background:#fff4d6;color:#a35a00}' +
      '.dd-head .dues-month-bar{margin:8px 0 0;color:#e8eefc}.dd-head .dues-month-bar label{color:#fff}';
    document.head.appendChild(st);
  }
  function barHtml() {
    const cur = currentKey();
    const opts = available().map(k => {
      const future = k > cur, empty = !future && k !== cur && !hasData(k);
      return '<option value="' + k + '"' + (k === state.month ? ' selected' : '') + (future ? ' disabled' : '') + '>' +
        labelOf(k) + (k === cur ? ' (hiện tại)' : future ? ' (chưa đến)' : empty ? ' (chưa có dữ liệu)' : '') + '</option>';
    }).join('');
    const badge = live() && state.stale
      ? '<span class="dm-badge stale" title="Tháng hiện tại chưa được đồng bộ lần nào">Chưa có số liệu ' + labelOf(cur) + ' – tạm để 0%</span>'
      : live()
      ? '<span class="dm-badge live" title="Số liệu tự đồng bộ mỗi phút">● Thời gian thực</span>'
      : '<span class="dm-badge frozen" title="Tháng đã chốt, không đồng bộ lại">Đã chốt số liệu</span>';
    return '<label>Kỳ</label><select aria-label="Chọn tháng">' + opts + '</select>' +
      '<span class="dm-seg" role="group" aria-label="Chế độ xem">' +
      '<button type="button" data-mode="month" class="' + (state.mode === 'month' ? 'on' : '') + '">Theo tháng</button>' +
      '<button type="button" data-mode="cum" class="' + (state.mode === 'cum' ? 'on' : '') + '">Lũy kế</button></span>' + badge;
  }
  function renderBar(el) {
    el.innerHTML = barHtml();
    el.querySelector('select').addEventListener('change', e => set({ month: e.target.value }));
    el.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => set({ mode: b.dataset.mode })));
  }
  function renderBars() { bars.forEach(el => { if (el.isConnected) renderBar(el); else bars.delete(el); }); }
  function mount(container, where) {
    if (!container) return null;
    injectStyle();
    const el = document.createElement('div'); el.className = 'dues-month-bar';
    if (where === 'prepend') container.prepend(el); else container.appendChild(el);
    bars.add(el); renderBar(el);
    return el;
  }

  function init() {
    injectStyle();
    // Thanh chọn tháng chỉ nằm trong cửa sổ "Xem chi tiết" (bảng tổng hợp); thẻ Top 03 không có thanh này.
    refreshLabels();
    loadRegistry();
    (function tick() { setTimeout(() => { if (!document.hidden) loadRegistry(); tick(); }, state.stale || !registryOk ? 60 * 1000 : REGISTRY_REFRESH_MS); })();
    setInterval(refreshLabels, 30 * 1000);
    // Sang tháng mới khi trang vẫn mở: quay về tháng hiện tại mới.
    let lastCur = currentKey();
    setInterval(() => {
      const c = currentKey();
      if (c !== lastCur) { const follow = state.month === lastCur; lastCur = c; if (follow) state.month = c; loadRegistry(); emit(); }
    }, 60 * 1000);
  }

  root.DuesMonth = {
    state, mainLabel: () => 'Tháng ' + monthNo(currentKey()), live, isCurrent, currentKey, labelOf, periodLabel, fullLabel, attach, mount, set,
    mergeCumulative, available, hasData, ready, fetchMonth, _setMonths: (a, ok) => { months = a; registryOk = ok !== false; normalizeState(); }, sourceFor
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
