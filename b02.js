/*
 * Biểu B02/ĐP – Báo cáo thu, nộp đảng phí của Đảng bộ (theo quý).
 * Nguồn chính: tab "B02" của Sheet đảng phí (số báo cáo B03 theo quý trên gqtthc, đủ mã 01–18).
 * Quý chưa có trong tab đó thì dùng các tab tháng (qua DuesMonth). Ô chưa có số để trống, không ghi 0.
 * Số nhập tay lưu trên máy/trình duyệt đang dùng (localStorage), chưa đồng bộ giữa các máy.
 */
(function () {
  'use strict';
  const SHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const STORE = 'b02.manual.v1';
  const GROUPS = ['Đảng bộ xã, phường', 'Đảng bộ trong lực lượng vũ trang (quân đội, công an, dân quân tự vệ)', 'Đảng bộ khác'];
  const LV = ['Chi bộ, đảng bộ bộ phận', 'Đảng bộ trực thuộc cơ sở', 'Đảng bộ cơ sở', 'Đảng bộ trực thuộc Trung ương'];
  /* [TT, chỉ tiêu, đơn vị tính, mã số] ; mã 0 = dòng mục */
  const ROWS = [
    ['I', 'Tổng số đảng viên đến cuối kỳ báo cáo', 'Người', 1],
    ['II', 'Đảng phí đã thu được từ chi bộ của cấp báo cáo', '', 0],
    ['1', 'Kỳ báo cáo', 'đồng', 2], ['2', 'Từ đầu năm đến cuối kỳ báo cáo', 'đồng', 3],
    ['III', 'Đảng phí trích giữ lại ở các cấp', '', 0],
    ['1', 'Kỳ báo cáo (05+06+07+08)', 'đồng', 4],
    ...LV.map((t, i) => ['1.' + (i + 1), t, 'đồng', 5 + i]),
    ['2', 'Từ đầu năm đến cuối kỳ báo cáo (10+11+12+13)', 'đồng', 9],
    ...LV.map((t, i) => ['2.' + (i + 1), t, 'đồng', 10 + i]),
    ['IV', 'Đảng phí nộp cấp trên của cấp báo cáo', '', 0],
    ['1', 'Số phải nộp kỳ báo cáo (02-04)', 'đồng', 14],
    ['2', 'Từ đầu năm đến cuối kỳ báo cáo (03-09)', 'đồng', 15],
    ['3', 'Số còn nợ chưa nộp cấp trên đầu kỳ báo cáo', 'đồng', 16],
    ['4', 'Số đã nộp cấp trên kỳ báo cáo', 'đồng', 17],
    ['5', 'Số còn nợ chưa nộp cấp trên đến cuối kỳ báo cáo (14+16-17)', 'đồng', 18]
  ];
  const code = n => String(n).padStart(2, '0');

  /* ---------- Phần tính toán (thuần hàm) ---------- */
  const plain = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  function groupOf(name) {
    const n = plain(name);
    if (/cong an|quan su|quan doi|bien phong|dan quan/.test(n)) return 1;
    return /^dang bo (xa|phuong) /.test(n) ? 0 : 2;
  }
  const quarterMonths = (y, q) => [1, 2, 3].map(i => y + '-' + String((q - 1) * 3 + i).padStart(2, '0'));
  const total = (rows, k) => rows.reduce((s, r) => s + r[k], 0);

  /** data: { 'yyyy-MM': [{name,t,nop,dc,no}] }. Trả về { auto:{mã:[3 cột]}, info } ; null = chưa có số. */
  function compute(data, y, q) {
    const months = quarterMonths(y, q);
    const ytd = Object.keys(data).filter(k => k.slice(0, 4) === String(y) && k <= months[2]).sort();
    const has = (k, f) => !!data[k] && data[k].some(r => r[f] !== 0);
    const qPaid = months.filter(k => has(k, 'nop'));
    const yPaid = ytd.filter(k => has(k, 'nop'));
    const endKey = months.filter(k => has(k, 't')).pop() || null;
    const qS02 = months.filter(k => has(k, 'dc'));
    const prev = q === 1 ? (y - 1) + '-12' : y + '-' + String((q - 1) * 3).padStart(2, '0');
    const prevS02 = has(prev, 'no') || has(prev, 'dc');
    const byGroup = (keys, f) => GROUPS.map((_, g) => {
      let seen = false, s = 0;
      keys.forEach(k => { const l = data[k].filter(r => groupOf(r.name) === g && r.t > 0); if (l.length) { seen = true; s += total(l, f); } });
      return seen ? s : null;
    });
    const none = [null, null, null];
    return {
      auto: {
        1: endKey ? byGroup([endKey], 't') : none,
        2: qPaid.length ? byGroup(qPaid, 'nop') : none,
        3: yPaid.length ? byGroup(yPaid, 'nop') : none,
        16: prevS02 ? byGroup([prev], 'no') : none,
        17: qS02.length ? byGroup(qS02, 'dc') : none
      },
      info: { months, endKey, qPaid, yPaid, qS02, missing: months.filter(k => !qPaid.includes(k)) }
    };
  }

  /** Giá trị cuối cùng của từng ô: nhập tay đè lên số tự động; ô công thức tính theo mẫu. */
  function resolve(auto, manual) {
    const v = {}, src = {};
    const put = (c, g, val, s) => { (v[c] = v[c] || [null, null, null])[g] = val; (src[c] = src[c] || [])[g] = s; };
    const base = (c, g) => {
      const m = manual[c + ':' + g];
      if (m != null) put(c, g, m, 'tay');
      else { const a = auto[c] ? auto[c][g] : null; put(c, g, a, a == null ? '' : 'tu-dong'); }
    };
    const calc = (c, g, val) => put(c, g, val, 'cong-thuc');
    for (let g = 0; g < 3; g++) {
      [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 16, 17].forEach(c => base(c, g));
      [[4, [5, 6, 7, 8]], [9, [10, 11, 12, 13]]].forEach(([c, subs]) => {
        const l = subs.map(s => v[s][g]).filter(x => x != null);
        if (l.length) calc(c, g, l.reduce((a, b) => a + b, 0)); else base(c, g);
      });
      const all = (...a) => a.every(x => x != null);
      calc(14, g, all(v[2][g], v[4][g]) ? v[2][g] - v[4][g] : null);
      calc(15, g, all(v[3][g], v[9][g]) ? v[3][g] - v[9][g] : null);
      calc(18, g, all(v[14][g], v[16][g], v[17][g]) ? v[14][g] + v[16][g] - v[17][g] : null);
    }
    const sum = {};
    Object.keys(v).forEach(c => { const l = v[c].filter(x => x != null); sum[c] = l.length ? l.reduce((a, b) => a + b, 0) : null; });
    /* Dòng công thức: nhóm nào có số thu mà chưa tính được thì để trống ô Cộng (tránh cộng thiếu) */
    [14, 15, 18].forEach(c => { if ([0, 1, 2].some(i => v[2][i] != null && v[c][i] == null)) sum[c] = null; });
    return { v, src, sum };
  }

  /**
   * Số B03 cả quý trong tab "B02": b03 = { 'yyyy-Qn': { mã: [3 cột] } }. Các mã tính theo công thức (04, 09, 14, 15, 18) do resolve() tính lại.
   * Không ghép từ báo cáo từng tháng: số trích giữ lại của các tháng không cộng thành số cả quý.
   */
  function quarterB03(b03, y, q) {
    const key = y + '-Q' + q, rec = b03[key];
    if (!rec) return null;
    const auto = {};
    [1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13, 16, 17].forEach(c => { auto[c] = rec[c].slice(); });
    return { auto, key };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { ROWS, groupOf, compute, quarterB03, resolve, quarterMonths }; return; }

  /* ---------- Đọc Sheet ---------- */
  const num = c => {
    if (!c) return 0;
    if (typeof c.v === 'number') return c.v;
    const s = String(c.f != null ? c.f : (c.v != null ? c.v : '')).replace(/[^\d-]/g, '');
    return s ? parseInt(s, 10) : 0;
  };
  function fetchTab(tab) {
    return new Promise((ok, no) => {
      const cb = '__b02_' + Date.now() + '_' + Math.random().toString(36).slice(2), s = document.createElement('script');
      const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
      const timer = setTimeout(() => { done(); no(new Error('timeout')); }, 25000);
      window[cb] = p => {
        done();
        if (!p || !p.table) return no(new Error('no table'));
        ok((p.table.rows || []).map(r => r.c || [])
          .filter(c => /^\d+$/.test(String((c[0] && (c[0].f != null ? c[0].f : c[0].v)) || '').trim()) && c[1] && c[1].v)
          .map(c => ({ name: String(c[1].v).trim(), t: num(c[2]), nop: num(c[12]), dc: num(c[15]), no: num(c[16]) })));
      };
      s.onerror = () => { done(); no(new Error('network')); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb +
        '&sheet=' + encodeURIComponent(tab) + '&headers=2&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  /* Đọc tab "B02". Chưa có tab thì gviz trả về tab đầu tiên, nên phải kiểm tra đúng tiêu đề. */
  function fetchB03() {
    return new Promise((ok, no) => {
      const cb = '__b03_' + Date.now(), s = document.createElement('script');
      const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
      const timer = setTimeout(() => { done(); no(new Error('timeout')); }, 25000);
      window[cb] = p => {
        done();
        const t = p && p.table;
        const out = {}, stamp = {};
        if (!t || !t.cols || !t.cols[0] || String(t.cols[0].label).trim() !== 'Kỳ B02') return ok({ months: out, stamp });
        const text = c => c ? String(c.f != null ? c.f : (c.v != null ? c.v : '')).trim() : '';
        (t.rows || []).forEach(r => {
          const c = r.c || [], k = text(c[0]), m = Number(text(c[1]));
          if (!/^\d{4}-Q[1-4]$/.test(k) || !(m >= 1 && m <= 18)) return;
          (out[k] = out[k] || {})[m] = [num(c[2]), num(c[3]), num(c[4])];
          stamp[k] = text(c[5]);
        });
        Object.keys(out).forEach(k => { if (Object.keys(out[k]).length !== 18) delete out[k]; });
        ok({ months: out, stamp });
      };
      s.onerror = () => { done(); no(new Error('network')); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=B02&headers=1&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  const usableMonths = () => DuesMonth.available().filter(k => k <= DuesMonth.currentKey() && DuesMonth.hasData(k) && DuesMonth.sourceFor(k).spec.tab && !DuesMonth.sourceFor(k).staleKey);

  /* ---------- Giao diện ---------- */
  const g = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => n == null ? '' : Math.round(n).toLocaleString('vi-VN');
  let data = {}, cache = {}, year = 0, quarter = 0, result = null, info = null, seq = 0, b03 = { months: {}, stamp: {} }, used = null;

  const store = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (_) { return {}; } };
  const manualOf = () => store()[year + '-Q' + quarter] || {};
  function saveManual(key, val) {
    const all = store(), k = year + '-Q' + quarter, m = all[k] || {};
    if (val == null) delete m[key]; else m[key] = val;
    all[k] = m;
    try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (_) { msg('Trình duyệt không cho lưu: số nhập tay sẽ mất khi tải lại trang.', true); }
  }
  const msg = (t, err) => { const e = g('b02Msg'); e.textContent = t || ''; e.className = err ? 'err' : ''; };
  const mLabel = k => Number(k.slice(5));

  function css() {
    const st = document.createElement('style');
    st.textContent = '#b02Open{display:none!important}' +
      '#b02Ov{position:fixed;inset:0;z-index:99999;background:rgba(15,25,40,.55);display:none;align-items:center;justify-content:center;padding:8px}#b02Ov.on{display:flex}' +
      '#b02Box{background:#fff;color:#10203a;border-radius:14px;width:min(1180px,100%);max-height:96vh;display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 "Segoe UI",system-ui,sans-serif}' +
      '#b02Box .h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 16px;background:linear-gradient(100deg,#8f0b12,#c4161c);color:#fff}' +
      '#b02Box .h h3{margin:0;font-size:17px;color:#fff}#b02Box .h .a{display:flex;gap:8px;flex-wrap:wrap}' +
      '#b02Box button,#b02Box select{font:inherit;font-weight:700;border-radius:9px;padding:6px 12px;border:1px solid #cdd6e2;background:#fff;color:#182b44;cursor:pointer}' +
      '#b02Box .body{overflow:auto;padding:10px 16px 16px}' +
      '#b02Box .top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px}' +
      '#b02Box .top input{font:inherit;padding:6px 10px;border:1px solid #cdd6e2;border-radius:9px;min-width:210px}' +
      '#b02Msg{font-size:12.5px;color:#7a4b00;margin:0 0 8px}#b02Msg.err{color:#a3231b}' +
      '#b02Box .tw{overflow-x:auto}#b02Box table{border-collapse:collapse;width:100%;min-width:860px}' +
      '#b02Box th,#b02Box td{border:1px solid #b9c4d6;padding:4px 7px}#b02Box th{background:#fbeceb;color:#7f0a10;font-size:12.5px;text-align:center}' +
      '#b02Box th,#b02Box td{white-space:normal!important;font-size:12.5px!important;line-height:1.3;text-transform:none;letter-spacing:0;position:static}' +
      '#b02Tbl th:nth-child(5),#b02Tbl th:nth-child(7),#b02Tbl th:nth-child(8){width:13%}#b02Tbl th:nth-child(6){width:17%}' +
      '#b02Box td.n{white-space:nowrap!important}' +
      '#b02Box td.c{text-align:center}#b02Box tr.sec td{font-weight:800;background:#f5f7fb}' +
      '#b02Box td.n{text-align:right;white-space:nowrap;font-weight:700;font-variant-numeric:tabular-nums}' +
      '#b02Box td.n input{width:100%;box-sizing:border-box;border:0;background:transparent;text-align:right;font:inherit;color:inherit;min-width:90px}' +
      '#b02Box td.n input:focus{outline:2px solid #2f6df0;background:#fff}' +
      '#b02Box td.tay{background:#fff4c9}#b02Box td.cong-thuc{background:#eef3fb}' +
      '#b02Box .note{font-size:12.5px;color:#5d6b82;margin:8px 0 0}#b02Box details{margin-top:10px}#b02Box summary{cursor:pointer;font-weight:800}' +
      '@media(max-width:760px){#b02Tbl table{min-width:760px}#b02Tbl th:nth-child(2){width:180px}#b02Ov{padding:0}#b02Box{max-height:100vh;max-height:100dvh;height:100%;border-radius:0}}';
    document.head.appendChild(st);
  }

  function build() {
    css();
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'b02Open'; b.hidden = true; b.textContent = 'Biểu B02/ĐP';
    document.body.appendChild(b);
    const ov = document.createElement('div');
    ov.id = 'b02Ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'b02Ttl');
    ov.innerHTML = '<div id="b02Box"><div class="h"><h3 id="b02Ttl">Biểu B02/ĐP – Báo cáo thu, nộp đảng phí của Đảng bộ</h3>' +
      '<div class="a"><button type="button" id="b02Reload">⟳ Làm mới</button><button type="button" id="b02Xls">Xuất Excel</button><button type="button" id="b02Print">In / PDF</button><button type="button" id="b02Clear">Xóa số nhập tay</button><button type="button" id="b02Close" aria-label="Đóng">✕</button></div></div>' +
      '<div class="body"><div class="top"><select id="b02Q" aria-label="Chọn quý"></select>' +
      '<input id="b02From" aria-label="Đơn vị báo cáo" placeholder="Đơn vị báo cáo" value="Đảng bộ tỉnh Lào Cai">' +
      '<input id="b02To" aria-label="Đơn vị nhận báo cáo" placeholder="Đơn vị nhận báo cáo"></div>' +
      '<p id="b02Src" class="note" style="margin:0 0 2px;font-weight:700"></p><p id="b02Time" class="note" style="margin:0 0 4px"></p><p id="b02Msg"></p><div class="tw" id="b02Tbl"></div>' +
      '<p class="note">Ô trắng: số tự động hoặc nhập tay (bấm vào ô để nhập, xóa trống để trở về số tự động). Ô vàng: đã nhập tay. Ô xanh: tính theo công thức của mẫu. Số nhập tay chỉ lưu trên máy này.</p>' +
      '<details><summary>Chi tiết theo đơn vị (mã 01, 02, 03 theo tab tháng, có thể lệch số B03)</summary><div class="tw" id="b02Units"></div></details></div></div>';
    document.body.appendChild(ov);
    b.onclick = () => { if (window.AUTH && AUTH.isAdmin()) open(); };
    g('b02Close').onclick = () => ov.classList.remove('on');
    ov.addEventListener('click', e => { if (e.target === ov) ov.classList.remove('on'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') ov.classList.remove('on'); });
    g('b02Q').onchange = e => { const p = e.target.value.split('-'); year = Number(p[0]); quarter = Number(p[1]); result = null; load(); };
    g('b02Tbl').addEventListener('change', e => {
      const i = e.target.closest('input[data-k]'); if (!i) return;
      const s = i.value.replace(/[.\s]/g, '');
      if (s && !/^-?\d+$/.test(s)) { msg('Chỉ nhập số nguyên (ví dụ 12500000 hoặc 12.500.000).', true); render(); return; }
      saveManual(i.dataset.k, s ? Number(s) : null); msg(''); notes(); render();
    });
    g('b02Clear').onclick = () => {
      if (!result || !confirm('Xóa toàn bộ số nhập tay của quý ' + quarter + '/' + year + ' trên máy này?')) return;
      const all = store(); delete all[year + '-Q' + quarter];
      try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (_) {}
      render();
    };
    g('b02Reload').onclick = () => { cache = {}; load(true); };
    /* Tự đọc lại Sheet mỗi 2 phút khi cửa sổ đang mở; không làm gián đoạn lúc đang gõ số */
    setInterval(() => {
      const a = document.activeElement;
      if (!ov.classList.contains('on') || document.hidden || (a && a.matches && a.matches('#b02Tbl input'))) return;
      cache = {}; load(true);
    }, 120000);
    g('b02Xls').onclick = xlsx;
    g('b02Print').onclick = print;
  }

  function fillQuarters() {
    const seen = [];
    usableMonths().concat(DuesMonth.currentKey()).map(k => k.slice(0, 4) + '-' + Math.ceil(mLabel(k) / 3))
      .concat(Object.keys(b03.months).map(k => k.replace('-Q', '-'))).forEach(v => {
      if (!seen.includes(v)) seen.push(v);
    });
    seen.sort().reverse();
    if (!seen.includes(year + '-' + quarter)) { const p = seen[0].split('-'); year = Number(p[0]); quarter = Number(p[1]); }
    g('b02Q').innerHTML = seen.map(v => { const p = v.split('-'); return '<option value="' + v + '"' + (v === year + '-' + quarter ? ' selected' : '') + '>Quý ' + p[1] + '/' + p[0] + '</option>'; }).join('');
  }

  function open() {
    g('b02Ov').classList.add('on');
    cache = {};
    load();
  }

  /* keep = đọc lại cùng quý: giữ bảng đang hiển thị, lỗi thì không xóa */
  async function load(keep) {
    const my = ++seq;
    if (!keep) { result = null; g('b02Tbl').innerHTML = ''; g('b02Units').innerHTML = ''; g('b02Time').textContent = ''; g('b02Src').textContent = ''; }
    if (usableMonths().length < 1) { msg('Chưa đọc được danh mục tháng từ Google Sheet. Đóng rồi mở lại sau vài giây.', true); return; }
    if (!keep) msg('Đang tải số liệu…');
    try { const got = await fetchB03(); if (my !== seq) return; b03 = got; } catch (_) { /* giữ số B03 đã đọc trước đó */ }
    if (my !== seq) return;
    fillQuarters();
    const end = quarterMonths(year, quarter)[2];
    const keys = usableMonths().filter(k => (k.slice(0, 4) === String(year) && k <= end) || (quarter === 1 && k === (year - 1) + '-12'));
    try {
      await Promise.all(keys.map(async k => { if (!cache[k]) cache[k] = await fetchTab(DuesMonth.sourceFor(k).spec.tab); }));
    } catch (_) {
      if (my === seq) msg(keep && result ? 'Lần cập nhật vừa rồi không đọc được Google Sheet, bảng đang giữ số của lần trước.' : 'Không đọc được Google Sheet nên chưa lập biểu (tránh cộng thiếu tháng). Hãy thử lại.', true);
      return;
    }
    if (my !== seq) return;
    data = {}; keys.forEach(k => { data[k] = cache[k]; });
    const c = compute(data, year, quarter);
    info = c.info; used = quarterB03(b03.months, year, quarter); result = used ? used.auto : c.auto;
    notes();
    if (!document.activeElement || !document.activeElement.matches('#b02Tbl input')) render();
    units();
    g('b02Time').textContent = 'Đọc Sheet lúc ' + new Date().toLocaleTimeString('vi-VN', { hour12: false }) + ' · tự cập nhật 2 phút/lần khi đang mở';
  }

  function notes() {
    if (!info) return;
    const t = [], cur = DuesMonth.currentKey();
    if (info.months.includes(cur) || info.months[2] > cur) t.push('Quý chưa kết thúc, số liệu còn thay đổi.');
    g('b02Src').textContent = used
      ? 'Nguồn: báo cáo B03 theo quý trên gqtthc (cập nhật ' + b03.stamp[used.key] + ').'
      : 'Nguồn: các tab tháng của Sheet đảng phí. Chưa có số B03 theo quý này nên nhiều ô còn trống: chạy “ĐP Tỉnh Lào Cai” trên app để lấy.';
    if (used) { msg(t.join(' ')); return; }
    if (info.missing.length) t.push('Chưa có số tiền đã nộp của tháng ' + info.missing.map(mLabel).join(', ') + '.');
    const yearMissing = [];
    for (let m = 1; m < (quarter - 1) * 3 + 1; m++) if (!info.yPaid.includes(year + '-' + String(m).padStart(2, '0'))) yearMissing.push(m);
    if (yearMissing.length) t.push('Lũy kế (mã 03) thiếu tháng ' + yearMissing.join(', ') + '.');
    if (!info.qS02.length) t.push('Sheet chưa có số nộp cấp trên (S02) của quý này.');
    msg(t.join(' '));
  }

  function render() {
    if (!result) return;
    const r = resolve(result, manualOf());
    let h = '<table><thead><tr><th>TT</th><th>Chỉ tiêu</th><th>Đơn vị tính</th><th>Mã số</th>' + GROUPS.map(x => '<th>' + x + '</th>').join('') + '<th>Cộng</th></tr>' +
      '<tr><th>A</th><th>B</th><th>C</th><th>D</th><th>1</th><th>2</th><th>3</th><th>4=1+2+3</th></tr></thead><tbody>';
    ROWS.forEach(([tt, name, unit, c]) => {
      h += '<tr' + (/^[IVX]+$/.test(tt) ? ' class="sec"' : '') + '><td class="c">' + tt + '</td><td>' + name + '</td><td class="c">' + unit + '</td><td class="c">' + (c ? code(c) : '') + '</td>';
      for (let i = 0; i < 3; i++) {
        if (!c) { h += '<td></td>'; continue; }
        const val = r.v[c][i], s = r.src[c][i];
        h += s === 'cong-thuc' ? '<td class="n cong-thuc">' + fmt(val) + '</td>'
          : '<td class="n ' + s + '"><input inputmode="numeric" data-k="' + c + ':' + i + '" aria-label="Mã ' + code(c) + ', ' + esc(GROUPS[i]) + '" value="' + fmt(val) + '"></td>';
      }
      h += '<td class="n cong-thuc">' + (c ? fmt(r.sum[c]) : '') + '</td></tr>';
    });
    g('b02Tbl').innerHTML = h + '</tbody></table>';
  }

  function units() {
    const m = new Map();
    const row = n => m.get(n) || m.set(n, { t: null, q: null, y: null }).get(n);
    if (info.endKey) data[info.endKey].forEach(u => { if (u.t > 0) row(u.name).t = u.t; });
    info.qPaid.forEach(k => data[k].forEach(u => { if (u.t > 0) { const x = row(u.name); x.q = (x.q || 0) + u.nop; } }));
    info.yPaid.forEach(k => data[k].forEach(u => { if (u.t > 0) { const x = row(u.name); x.y = (x.y || 0) + u.nop; } }));
    const list = [...m.entries()].sort((a, b) => groupOf(a[0]) - groupOf(b[0]) || a[0].localeCompare(b[0], 'vi'));
    g('b02Units').innerHTML = '<table><thead><tr><th>STT</th><th>Tên đơn vị</th><th>Nhóm</th><th>Đảng viên (01)</th><th>Đã thu trong quý (02)</th><th>Từ đầu năm (03)</th></tr></thead><tbody>' +
      list.map(([n, x], i) => '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(n) + '</td><td>' + ['Xã, phường', 'Lực lượng vũ trang', 'Khác'][groupOf(n)] + '</td><td class="n">' + fmt(x.t) + '</td><td class="n">' + fmt(x.q) + '</td><td class="n">' + fmt(x.y) + '</td></tr>').join('') +
      '</tbody></table>';
  }

  /* ---------- Xuất ---------- */
  /* Xuất đúng khung file mẫu (mau.js) */
  function xlsx() {
    if (!result) return;
    if (!window.MauXlsx) { msg('Chưa tải được khung mẫu. Tải lại trang rồi thử lại.', true); return; }
    const r = resolve(result, manualOf()), from = g('b02From').value.trim(), to = g('b02To').value.trim(), set = { A6: 'Quý ' + quarter + ' Năm ' + year }, fill = {};
    if (from) set.A2 = 'Đơn vị báo cáo: ' + from;
    if (to) set.A3 = 'Đơn vị nhận báo cáo: ' + to;
    ROWS.forEach(([, , , c], i) => { if (c) fill[10 + i] = [...r.v[c], r.sum[c]]; });
    MauXlsx.download('B02', { set, fill }, 'B02-DP-quy' + quarter + '-' + year + '.xlsx');
  }

  function printHtml() {
    const r = resolve(result, manualOf());
    const rows = ROWS.map(([tt, name, unit, c]) => '<tr' + (/^[IVX]+$/.test(tt) ? ' class="sec"' : '') + '><td class="c">' + tt + '</td><td>' + name + '</td><td class="c">' + unit + '</td><td class="c">' + (c ? code(c) : '') + '</td>' +
      (c ? [...r.v[c], r.sum[c]].map(x => '<td class="n">' + fmt(x) + '</td>').join('') : '<td></td><td></td><td></td><td></td>') + '</tr>').join('');
    return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>B02-DP quý ' + quarter + '-' + year + '</title><style>' +
      '@page{size:A4 landscape;margin:8mm}body{font:11px/1.18 "Times New Roman",serif;color:#000;margin:0}' +
      '.hd{display:flex;justify-content:space-between;gap:20px}.hd .r{text-align:center;max-width:46%}h1{font-size:15px;text-align:center;margin:4px 0 0}p.q{text-align:center;margin:1px 0 5px}' +
      'table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:1px 5px}th{text-align:center}td.c{text-align:center}td.n{text-align:right;white-space:nowrap}tr.sec td{font-weight:700}' +
      '.sg{display:flex;justify-content:space-between;margin-top:5px;text-align:center;font-weight:700;break-inside:avoid}.sg div{width:40%}</style></head><body>' +
      '<div class="hd"><div><b>ĐẢNG CỘNG SẢN VIỆT NAM</b><br>Đơn vị báo cáo: ' + esc(g('b02From').value) + '<br>Đơn vị nhận báo cáo: ' + esc(g('b02To').value) + '</div>' +
      '<div class="r"><b>Mẫu B02/ĐP</b><br><i>(Ban hành kèm theo Hướng dẫn số &nbsp;&nbsp;&nbsp;&nbsp;-HD/VPTW, ngày &nbsp;&nbsp;/&nbsp;&nbsp;/2026 của Văn phòng Trung ương Đảng)</i></div></div>' +
      '<h1>BÁO CÁO THU, NỘP ĐẢNG PHÍ CỦA ĐẢNG BỘ</h1><p class="q">Quý ' + quarter + ' Năm ' + year + '</p>' +
      '<table><thead><tr><th>TT</th><th>Chỉ tiêu</th><th>Đơn vị tính</th><th>Mã số</th>' + GROUPS.map(x => '<th>' + x + '</th>').join('') + '<th>Cộng</th></tr>' +
      '<tr><th>A</th><th>B</th><th>C</th><th>D</th><th>1</th><th>2</th><th>3</th><th>4=1+2+3</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="sg"><div><br>Người lập</div><div><i style="font-weight:400">Ngày ….. tháng ….. năm …..</i><br>T/M CẤP ỦY</div></div></body></html>';
  }
  function print() {
    if (!result) return;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const d = f.contentDocument; d.open(); d.write(printHtml()); d.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 300);
  }

  build();
})();
