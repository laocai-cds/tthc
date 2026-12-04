/*
 * Sổ đảng phí: S02/ĐP (của chi bộ), S03/ĐP, S04a/ĐP, S04b/ĐP, S05/ĐP (của đảng bộ) ở Quản trị hệ thống → Thu đảng phí.
 * S02 nhập tay theo từng tên chi bộ và từng năm.
 * Tự điền S05: từ tab S02 (sổ S02 gqtthc, app Windows đọc mỗi ngày) cột 1, 2, 3, 4, 8, 13, 14, 15, 16, 17; quý chưa có tab S02 thì chỉ cột 1–3 từ các tab tháng.
 * Các cột còn lại nhập tay, cột công thức tự tính; riêng cột 14 lấy đúng số gqtthc khi có.
 * Số nhập tay lưu trên máy/trình duyệt đang dùng (localStorage), chưa đồng bộ giữa các máy.
 */
(function () {
  'use strict';
  const SHEET_ID = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g';
  const STORE = 'so.dangphi.v1';
  const LV = ['Chi bộ, Đảng bộ bộ phận', 'Đảng bộ trực thuộc cơ sở', 'Đảng bộ cơ sở', 'Tổng số'];

  /* Cột: id, t = loại ('text' chữ, 'num' số nhập/tự động, f = công thức, cum = cộng dồn trong quý của cột khác).
   * Ô tiêu đề: [chữ, số cột, số dòng]. */
  const text = (id, w) => ({ id, t: 'text', w });
  const n = id => ({ id, t: 'num' });
  const add = (id, of) => ({ id, t: 'add', of });
  const sub = (id, plus, minus) => ({ id, t: 'sub', plus, minus });
  const cum = (id, of) => ({ id, t: 'cum', of });
  const FORMS = {
    s02: {
      code: 'S02/ĐP', mode: 'year', rows: 'months', menu: 'Sổ S02: tổng hợp thu, nộp của chi bộ',
      title: 'SỔ TỔNG HỢP THU, NỘP ĐẢNG PHÍ',
      cols: [text('ngay', 12), { id: 'ky', t: 'label' }, n('1'), n('2'), n('3'), n('4'), n('5'), n('6'), n('7'), sub('8', ['5'], ['6']), n('9'), sub('10', ['7', '8'], ['9']), text('note', 12)],
      head: [[['Ngày, tháng, năm nộp', 1, 2], ['Thu đảng phí tháng', 1, 2], ['Tình hình đảng viên', 3, 1], ['Tình hình đảng phí', 3, 1], ['Tình hình nộp đảng phí cấp trên', 4, 1], ['Ghi chú', 1, 2]],
        ['Tổng số đảng viên đến cuối tháng (người)', 'Tổng số đảng viên được miễn (người)', 'Tổng số đảng viên được giảm (người)', 'Số tiền đảng phí chưa thu được', 'Số tiền đảng phí đã thu', 'Đảng phí được trích giữ lại', 'Đảng phí còn nợ chưa nộp cấp trên đầu tháng', 'Đảng phí phải nộp cấp trên', 'Đảng phí đã nộp cấp trên', 'Đảng phí còn nợ chưa nộp cấp trên cuối tháng'].map(x => [x, 1, 1])],
      letters: ['A', 'B', '1', '2', '3', '4', '5', '6', '7', '8=5-6', '9', '10=7+8-9', 'C']
    },
    s03: {
      code: 'S03/ĐP', mode: 'month', rows: 'free', menu: 'Sổ S03: chứng từ thu (đơn vị chưa nộp điện tử)',
      title: 'SỔ THEO DÕI CHI TIẾT THU ĐẢNG PHÍ CÁC TỔ CHỨC ĐẢNG CẤP DƯỚI CHƯA THỰC HIỆN THU, NỘP ĐẢNG PHÍ TRÊN MÔI TRƯỜNG ĐIỆN TỬ',
      cols: [text('tm', 9), text('ck', 9), text('ngay', 11), text('ten', 32), n('1'), text('note', 18)],
      head: [[['STT', 1, 3], ['Số hiệu chứng từ thu tiền', 2, 1], ['Ngày, tháng chứng từ', 1, 3], ['Tên tổ chức đảng cấp dưới', 1, 3], ['Số tiền (đồng)', 1, 3], ['Ghi chú', 1, 3]],
        [['TM', 1, 2], ['CK', 1, 2]], []],
      letters: ['A', 'B', 'C', 'D', 'E', '1', 'G'], totalLabel: 'Cộng'
    },
    s04a: {
      code: 'S04a/ĐP', mode: 'quarter', rows: 'free', menu: 'Sổ S04a: tổng hợp thu theo quý (đơn vị chưa nộp điện tử)',
      title: 'SỔ TỔNG HỢP THU ĐẢNG PHÍ CÁC TỔ CHỨC ĐẢNG CẤP DƯỚI CHƯA THỰC HIỆN THU, NỘP ĐẢNG PHÍ TRÊN MÔI TRƯỜNG ĐIỆN TỬ',
      cols: [text('ten', 32), n('1'), n('2'), n('3'), n('4'), n('5'), add('6', ['3', '4', '5']), sub('7', ['1', '2'], ['6']), text('note', 16)],
      head: m => [[['STT', 1, 2], ['Tên tổ chức đảng', 1, 2], ['Đảng phí còn phải nộp đầu quý', 1, 2], ['Đảng phí phải nộp trong quý', 1, 2], ['Đảng phí đã nộp', 4, 1], ['Đảng phí còn phải nộp cuối quý', 1, 2], ['Ghi chú', 1, 2]],
        [['Tháng ' + m[0], 1, 1], ['Tháng ' + m[1], 1, 1], ['Tháng ' + m[2], 1, 1], ['Tổng cộng', 1, 1]]],
      letters: ['A', 'B', '1', '2', '3', '4', '5', '6=3+4+5', '7=1+2-6', 'C'], totalLabel: 'Cộng', luyKe: ['2', '6']
    },
    s04b: {
      code: 'S04b/ĐP', mode: 'month', rows: 'units', menu: 'Sổ S04b: giữ lại, nộp cấp trên theo tổ chức đảng',
      title: 'SỔ TỔNG HỢP THU ĐẢNG PHÍ CÁC TỔ CHỨC ĐẢNG CẤP DƯỚI THỰC HIỆN THU, NỘP ĐẢNG PHÍ TRÊN MÔI TRƯỜNG ĐIỆN TỬ',
      cols: [n('1'), cum('2', '1'), n('3'), cum('4', '3'), n('5'), cum('6', '5'), sub('7', ['3'], ['5']), sub('8', ['4'], ['6']), text('note', 14)],
      head: [[['STT', 1, 2], ['Tên tổ chức đảng', 1, 2], ['Đảng phí được giữ lại ở tổ chức đảng cấp dưới', 2, 1], ['Đảng phí tổ chức đảng cấp dưới nộp lên các tổ chức đảng cấp trên', 2, 1], ['Đảng phí cấp báo cáo được giữ lại', 2, 1], ['Đảng phí nộp lên cấp trên của cấp báo cáo', 2, 1], ['Ghi chú', 1, 2]],
        [1, 2, 3, 4].reduce((a) => a.concat([['Kỳ báo cáo', 1, 1], ['Lũy kế quý', 1, 1]]), [])],
      letters: ['A', 'B', '1', '2', '3', '4', '5', '6', '7=3-5', '8=4-6', 'C'], totalLabel: 'Cộng'
    },
    s05: {
      code: 'S05/ĐP', mode: 'quarter', rows: 'units', menu: 'Sổ S05: tổng hợp thu, nộp theo tổ chức đảng',
      title: 'SỔ TỔNG HỢP THU, NỘP ĐẢNG PHÍ',
      cols: [n('1'), n('2'), n('3'), n('4'), n('5'), n('6'), add('7', ['4', '5', '6']), n('8'), n('9'), n('10'), add('11', ['8', '9', '10']),
        sub('12', ['2'], ['7']), n('13'), sub('14', ['12'], ['13']), n('15'), n('16'), n('17'), sub('18', ['14', '16'], ['17']), text('note', 12)],
      head: [[['STT', 1, 3], ['Tên tổ chức Đảng', 1, 3], ['Tổng số đảng viên đến cuối kỳ báo cáo', 1, 3], ['Đảng phí đã thu được từ chi bộ cấp báo cáo', 2, 1], ['Đảng phí trích giữ lại các cấp dưới', 8, 1], ['Đảng phí cấp dưới phải nộp', 1, 3], ['Đảng phí được trích giữ lại', 1, 3], ['Đảng phí phải nộp cấp trên', 2, 1], ['Đảng phí còn nợ chưa nộp cấp trên đầu kỳ', 1, 3], ['Đảng phí đã nộp cấp trên', 1, 3], ['Đảng phí còn nợ chưa nộp cấp trên', 1, 3], ['Ghi chú', 1, 3]],
        [['Kỳ báo cáo', 1, 2], ['Từ đầu năm đến cuối kỳ báo cáo', 1, 2], ['Kỳ báo cáo', 4, 1], ['Từ đầu năm đến cuối kỳ báo cáo', 4, 1], ['Kỳ báo cáo', 1, 2], ['Từ đầu năm đến cuối kỳ báo cáo', 1, 2]],
        LV.concat(LV).map(x => [x, 1, 1])],
      letters: ['A', 'B', '1', '2', '3', '4', '5', '6', '7=4+5+6', '8', '9', '10', '11=8+9+10', '12=2-7', '13=12×tỷ lệ', '14=12-13', '15', '16', '17', '18=14+16-17', 'C'], totalLabel: 'Tổng cộng'
    }
  };

  /* ---------- Phần tính toán (thuần hàm) ---------- */
  /** Giá trị một dòng. base(id) = số nhập hoặc tự động (null nếu chưa có), cumOf(id) = cộng dồn quý. */
  function calcRow(form, base, cumOf, given) {
    const v = {};
    form.cols.forEach(c => {
      if (c.t === 'num') v[c.id] = base(c.id);
      else if (c.t === 'cum') v[c.id] = cumOf(c.of);
    });
    form.cols.forEach(c => {
      /* số nguồn đã cho sẵn ở cột công thức (S05 cột 14) thì giữ nguyên, không tự tính */
      const g = given && (c.t === 'add' || c.t === 'sub') ? given(c.id) : null;
      if (g != null) { v[c.id] = g; return; }
      if (c.t === 'add') { const l = c.of.map(i => v[i]).filter(x => x != null); v[c.id] = l.length ? l.reduce((a, b) => a + b, 0) : null; }
      if (c.t === 'sub') {
        const all = c.plus.concat(c.minus).every(i => v[i] != null);
        v[c.id] = all ? c.plus.reduce((a, i) => a + v[i], 0) - c.minus.reduce((a, i) => a + v[i], 0) : null;
      }
    });
    return v;
  }
  /** Dòng cộng. Cột công thức để trống nếu còn dòng có số liệu mà chưa tính được (tránh cộng thiếu). */
  function totals(form, rows) {
    const out = {}, used = rows.filter(v => Object.keys(v).some(k => v[k] != null));
    form.cols.forEach(c => {
      if (c.t === 'text') return;
      const l = used.map(v => v[c.id]).filter(x => x != null);
      out[c.id] = !l.length || ((c.t === 'add' || c.t === 'sub') && l.length < used.length) ? null : l.reduce((a, b) => a + b, 0);
    });
    return out;
  }
  /** Hai dòng cuối S04a: lũy kế các quý trước trong năm, và lũy kế năm (chỉ cột phát sinh; số dư không cộng dồn). */
  function luyKe(form, previous, current) {
    const sum = (list, c) => { const l = list.map(t => t[c]).filter(x => x != null); return l.length ? l.reduce((a, b) => a + b, 0) : null; };
    const before = {}, year = {};
    form.luyKe.forEach(c => { before[c] = sum(previous, c); year[c] = sum(previous.concat(current), c); });
    return [['Lũy kế các kỳ trước', before], ['Lũy kế năm', year]];
  }
  const ROMAN = ['I', 'II', 'III', 'IV'];
  /** S02: 12 tháng (m = số tháng) xen dòng cộng quý và cả năm. base(m, cột) = số đã nhập hoặc null.
   *  Dòng cộng: cột đảng viên (1–3) lấy tháng cuối có số; nợ đầu (7) lấy của tháng đầu có số liệu; nợ cuối (10) = 7 + 8 − 9; còn lại cộng dồn. */
  function s02Table(form, base) {
    const months = Array.from({ length: 12 }, (_, i) => calcRow(form, c => base(i + 1, c), () => null));
    const sum = list => {
      const out = totals(form, list), used = list.filter(v => Object.keys(v).some(k => v[k] != null));
      ['1', '2', '3'].forEach(c => { const l = used.map(v => v[c]).filter(x => x != null); out[c] = l.length ? l[l.length - 1] : null; });
      out['7'] = used.length ? used[0]['7'] : null;
      out['10'] = [out['7'], out['8'], out['9']].every(x => x != null) ? out['7'] + out['8'] - out['9'] : null;
      return out;
    };
    const rows = [];
    for (let q = 0; q < 4; q++) {
      for (let m = q * 3 + 1; m <= q * 3 + 3; m++) rows.push({ label: 'Tháng ' + m, m, v: months[m - 1] });
      rows.push({ label: 'Cộng quý ' + ROMAN[q], v: sum(months.slice(q * 3, q * 3 + 3)) });
    }
    rows.push({ label: 'Cộng cả năm', v: sum(months) });
    return rows;
  }
  const quarterMonths = (y, q) => [1, 2, 3].map(i => y + '-' + String((q - 1) * 3 + i).padStart(2, '0'));
  /** S05 cột 1–3 theo đơn vị, từ các tab tháng { 'yyyy-MM': [{name,t,nop}] }. */
  function autoS05(data, y, q) {
    const months = quarterMonths(y, q), out = {};
    const has = k => !!data[k] && data[k].some(r => r.nop !== 0);
    const endKey = months.filter(k => data[k] && data[k].some(r => r.t > 0)).pop();
    const row = name => out[name] || (out[name] = {});
    if (endKey) data[endKey].forEach(r => { if (r.t > 0) row(r.name)['1'] = r.t; });
    Object.keys(data).filter(k => k.slice(0, 4) === String(y) && k <= months[2] && has(k)).forEach(k => data[k].forEach(r => {
      if (!(r.t > 0)) return;
      const x = row(r.name);
      x['3'] = (x['3'] || 0) + r.nop;
      if (months.includes(k)) x['2'] = (x['2'] || 0) + r.nop;
    }));
    return out;
  }

  const nameKey = s => String(s || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
  /** S05 từ các dòng tab S02 [{ky,name,dv,thu,giuCB,giuLai,phaiNop,noDau,daNop,thuNam,giuNam,nopNam}] của một quý. */
  function fromS02(rows) {
    const out = {};
    rows.forEach(r => {
      out[nameKey(r.name)] = { 1: r.dv, 2: r.thu, 3: r.thuNam, 4: r.giuCB, 8: r.giuNam, 13: r.giuLai, 14: r.phaiNop, 15: r.nopNam, 16: r.noDau, 17: r.daNop };
    });
    return out;
  }
  /** Đơn vị có "được trích giữ lại" + "phải nộp cấp trên" khác "cấp dưới phải nộp" (số do gqtthc trả về). */
  const mismatch = rows => rows.filter(r => r.giuLai + r.phaiNop !== r.capDuoi).length;

  if (typeof module !== 'undefined' && module.exports) { module.exports = { FORMS, s02Table, calcRow, totals, luyKe, autoS05, fromS02, mismatch, quarterMonths }; return; }

  /* ---------- Dữ liệu ---------- */
  const g = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = x => x == null ? '' : Math.round(x).toLocaleString('vi-VN');
  const num = c => {
    if (!c) return 0;
    if (typeof c.v === 'number') return c.v;
    const s = String(c.f != null ? c.f : (c.v != null ? c.v : '')).replace(/[^\d-]/g, '');
    return s ? parseInt(s, 10) : 0;
  };
  function fetchTab(tab) {
    return new Promise((ok, no) => {
      const cb = '__so_' + Date.now() + '_' + Math.random().toString(36).slice(2), s = document.createElement('script');
      const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
      const timer = setTimeout(() => { done(); no(new Error('timeout')); }, 25000);
      window[cb] = p => {
        done();
        if (!p || !p.table) return no(new Error('no table'));
        ok((p.table.rows || []).map(r => r.c || [])
          .filter(c => /^\d+$/.test(String((c[0] && (c[0].f != null ? c[0].f : c[0].v)) || '').trim()) && c[1] && c[1].v)
          .map(c => ({ name: String(c[1].v).trim(), t: num(c[2]), nop: num(c[12]) })));
      };
      s.onerror = () => { done(); no(new Error('network')); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + encodeURIComponent(tab) + '&headers=2&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  /* Tab S02: Kỳ, Tên, Số chi bộ, 9 số của kỳ, 3 lũy kế năm, Cập nhật. Chưa có tab thì gviz trả tab khác → lọc theo mẫu kỳ nên ra rỗng. */
  function fetchS02() {
    return new Promise((ok, no) => {
      const cb = '__s02_' + Date.now(), s = document.createElement('script');
      const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
      const timer = setTimeout(() => { done(); no(new Error('timeout')); }, 25000);
      window[cb] = p => {
        done();
        if (!p || !p.table) return ok([]);
        const txt = c => String((c && (c.f != null ? c.f : c.v)) || '').trim();
        ok((p.table.rows || []).map(r => r.c || []).filter(c => /^\d{4}-Q[1-4]$/.test(txt(c[0]))).map(c => ({
          ky: txt(c[0]), name: txt(c[1]), dv: num(c[3]), thu: num(c[4]), giuCB: num(c[5]), capDuoi: num(c[6]), giuLai: num(c[7]), phaiNop: num(c[8]),
          noDau: num(c[9]), daNop: num(c[10]), thuNam: num(c[12]), giuNam: num(c[13]), nopNam: num(c[14]), at: txt(c[15])
        })));
      };
      s.onerror = () => { done(); no(new Error('network')); };
      s.src = 'https://docs.google.com/spreadsheets/d/' + SHEET_ID + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=S02&headers=1&_=' + Date.now();
      document.head.appendChild(s);
    });
  }
  const usableMonths = () => DuesMonth.available().filter(k => k <= DuesMonth.currentKey() && DuesMonth.hasData(k) && DuesMonth.sourceFor(k).spec.tab && !DuesMonth.sourceFor(k).staleKey);

  let lastChiBo = '', id = 's05', period = '', units = [], auto = {}, given = {}, seq = 0;
  const form = () => FORMS[id];
  const readAll = () => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (_) { return {}; } };
  /* S02 lưu riêng theo từng chi bộ trong năm */
  const unitName = () => g('soUnit').value.replace(/\s+/g, ' ').trim();
  const storeKey = () => id === 's02' ? period + '|' + nameKey(unitName()) : period;
  const saved = (p, f) => { const a = readAll(); return (a[f || id] && a[f || id][p || storeKey()]) || { cells: {}, free: [] }; };
  function write(fn) {
    const a = readAll(), f = a[id] || (a[id] = {}), k = storeKey(), p = f[k] || (f[k] = { cells: {}, free: [] });
    if (id === 's02') p.name = unitName();
    fn(p);
    try { localStorage.setItem(STORE, JSON.stringify(a)); } catch (_) { msg('Trình duyệt không cho lưu: số nhập tay sẽ mất khi tải lại trang.', true); }
  }
  const msg = (t, err) => { const e = g('soMsg'); e.textContent = t || ''; e.className = err ? 'err' : ''; };

  const yearOf = () => Number(period.slice(0, 4));
  const quarterOf = () => period.includes('Q') ? Number(period.slice(-1)) : Math.ceil(Number(period.slice(5)) / 3);
  const monthNums = () => quarterMonths(yearOf(), quarterOf()).map(k => Number(k.slice(5)));
  const periodLabel = () => form().mode === 'year' ? 'Năm ' + period : period.includes('Q') ? 'Quý ' + period.slice(-1) + ' Năm ' + yearOf() : 'Tháng ' + Number(period.slice(5)) + ' Năm ' + yearOf();
  const headRows = () => typeof form().head === 'function' ? form().head(monthNums()) : form().head;

  /* Danh sách dòng: { key, name, cells (số đã nhập) } */
  function rowList() {
    const s = saved();
    if (form().rows === 'months') return s02Table(form(), () => null).map(r => ({ key: r.m ? 'm' + r.m : null, m: r.m, name: r.label, cells: (r.m && s.cells['m' + r.m]) || {} }));
    if (form().rows === 'free') return s.free.map((r, i) => ({ key: i, name: r.ten || '', cells: r }));
    return units.map(name => ({ key: name, name, cells: s.cells[name] || {} }));
  }
  function values(row) {
    const a = (id === 's05' && auto[row.name]) || {};
    const base = c => typeof row.cells[c] === 'number' ? row.cells[c] : (a[c] != null ? a[c] : null);
    const cumOf = c => {
      const keys = quarterMonths(yearOf(), quarterOf()).filter(k => k <= period);
      const l = keys.map(k => ((saved(k).cells[row.name] || {})[c])).filter(x => typeof x === 'number');
      return l.length ? l.reduce((x, y) => x + y, 0) : null;
    };
    /* cột công thức có số gqtthc: chỉ dùng khi người dùng chưa nhập tay các cột đầu vào của nó */
    const g = c => id === 's05' && c === '14' && typeof row.cells['13'] !== 'number' && a['14'] != null ? a['14'] : null;
    return calcRow(form(), base, cumOf, g);
  }

  /* Các dòng tổng cuối bảng: [nhãn, giá trị theo cột] */
  function sumRows(all) {
    const f = form(), t = totals(f, all), out = [[f.totalLabel, t]];
    if (!f.luyKe) return out;
    const before = [];
    for (let q = 1; q < quarterOf(); q++) {
      const free = saved(yearOf() + '-Q' + q).free;
      before.push(totals(f, free.map(r => calcRow(f, c => typeof r[c] === 'number' ? r[c] : null, () => null))));
    }
    return out.concat(luyKe(f, before, t));
  }

  /* ---------- Giao diện ---------- */
  const thead = () => {
    const f = form();
    return '<thead>' + headRows().map(r => '<tr>' + r.map(([t, cs, rs]) => '<th colspan="' + cs + '" rowspan="' + rs + '">' + esc(t) + '</th>').join('') + '</tr>').join('') +
      '<tr>' + f.letters.map(x => '<th>' + x + '</th>').join('') + '</tr></thead>';
  };
  /* s03: cột A là STT; s03 không có cột tên riêng ở vị trí thứ hai */
  const nameCol = () => id !== 's03';

  /* Bảng S02: dòng tháng nhập được, dòng cộng quý/năm tự tính; chưa có tên chi bộ thì khóa ô */
  function renderMonths() {
    const f = form(), list = rowList(), off = unitName() ? '' : ' disabled';
    let h = '<table class="so-' + id + '">' + thead() + '<tbody>';
    list.forEach((r, i) => {
      h += '<tr data-r="' + i + '"' + (r.m ? '' : ' class="sum"') + '>' + f.cols.map(c => {
        if (c.t === 'label') return '<td class="c">' + r.name + '</td>';
        if (!r.m) return c.t === 'text' ? '<td></td>' : '<td class="n" data-v="' + c.id + '"></td>';
        const label = esc(r.name + (c.id === 'ngay' ? ', ngày nộp' : c.id === 'note' ? ', ghi chú' : ', cột ' + c.id));
        if (c.t === 'text') return '<td class="tx"><input data-c="' + c.id + '" aria-label="' + label + '" value="' + esc(r.cells[c.id] || '') + '"' + off + '></td>';
        if (c.t === 'num') return '<td class="n"><input inputmode="numeric" data-c="' + c.id + '" aria-label="' + label + '"' + off + '></td>';
        return '<td class="n calc" data-v="' + c.id + '"></td>';
      }).join('') + '</tr>';
    });
    g('soTbl').innerHTML = h + '</tbody></table>';
    g('soAdd').style.display = 'none';
    paint();
  }
  function monthValues() {
    const s = saved();
    return s02Table(form(), (m, c) => { const x = (s.cells['m' + m] || {})[c]; return typeof x === 'number' ? x : null; });
  }
  function paintMonths() {
    const trs = g('soTbl').querySelectorAll('tr[data-r]');
    monthValues().forEach((r, i) => {
      const tr = trs[i]; if (!tr) return;
      form().cols.forEach(c => {
        if (c.t === 'text' || c.t === 'label') return;
        const inp = tr.querySelector('input[data-c="' + c.id + '"]');
        if (inp) { if (inp !== document.activeElement) inp.value = fmt(r.v[c.id]); }
        else { const td = tr.querySelector('[data-v="' + c.id + '"]'); if (td) td.textContent = fmt(r.v[c.id]); }
      });
    });
    g('soEmpty').textContent = unitName() ? '' : 'Gõ tên chi bộ vào ô phía trên rồi nhấn Enter để bắt đầu nhập.';
  }
  function render() {
    if (form().rows === 'months') return renderMonths();
    const f = form(), list = rowList(), free = f.rows === 'free';
    let h = '<table class="so-' + id + '">' + thead() + '<tbody>';
    list.forEach((r, i) => {
      h += '<tr data-r="' + i + '"><td class="c">' + (i + 1) + (free ? ' <button type="button" class="del" data-del="' + i + '" aria-label="Xóa dòng ' + (i + 1) + '">✕</button>' : '') + '</td>';
      if (nameCol() && !free) h += '<td class="nm">' + esc(r.name) + '</td>';
      f.cols.forEach(c => {
        const label = esc('Dòng ' + (i + 1) + ', cột ' + c.id);
        if (c.t === 'text') h += '<td class="tx' + (c.id === 'ten' ? ' nm' : '') + '"><input data-c="' + c.id + '" aria-label="' + label + '" value="' + esc(r.cells[c.id] || '') + '"></td>';
        else if (c.t === 'num') h += '<td class="n"><input inputmode="numeric" data-c="' + c.id + '" aria-label="' + label + '"></td>';
        else h += '<td class="n calc" data-v="' + c.id + '"></td>';
      });
      h += '</tr>';
    });
    const lead = f.cols.findIndex(c => c.t !== 'text');
    sumRows([]).forEach(([label], s) => {
      h += '<tr class="sum"><td></td><td colspan="' + (lead + (nameCol() && !free ? 1 : 0)) + '">' + label + '</td>' +
        f.cols.slice(lead).map(c => c.t === 'text' ? '<td></td>' : '<td class="n" data-s="' + s + '" data-t="' + c.id + '"></td>').join('') + '</tr>';
    });
    h += '</tbody></table>';
    g('soTbl').innerHTML = h;
    g('soAdd').style.display = free ? '' : 'none';
    paint();
  }

  /* Cập nhật số vào bảng đang hiển thị (không dựng lại, giữ con trỏ) */
  function paint() {
    if (form().rows === 'months') return paintMonths();
    const f = form(), list = rowList(), all = [];
    const trs = g('soTbl').querySelectorAll('tr[data-r]');
    list.forEach((r, i) => {
      const v = values(r), tr = trs[i];
      all.push(v);
      if (!tr) return;
      f.cols.forEach(c => {
        if (c.t === 'num') {
          const inp = tr.querySelector('input[data-c="' + c.id + '"]');
          if (inp !== document.activeElement) inp.value = fmt(v[c.id]);
          inp.parentNode.classList.toggle('tay', typeof r.cells[c.id] === 'number' && f.rows === 'units');
        } else if (c.t !== 'text') tr.querySelector('[data-v="' + c.id + '"]').textContent = fmt(v[c.id]);
      });
    });
    const sums = sumRows(all);
    g('soTbl').querySelectorAll('[data-t]').forEach(td => { td.textContent = fmt(sums[td.dataset.s][1][td.dataset.t]); });
    g('soEmpty').textContent = !list.length ? (f.rows === 'free' ? 'Chưa có dòng nào. Bấm “+ Thêm dòng” để nhập.' : 'Chưa đọc được danh sách đơn vị.') : '';
  }

  function periods() {
    const months = usableMonths().concat(DuesMonth.currentKey());
    const set = new Set(months.map(k => form().mode === 'year' ? k.slice(0, 4) : form().mode === 'month' ? k : k.slice(0, 4) + '-Q' + Math.ceil(Number(k.slice(5)) / 3)));
    return [...set].sort().reverse();
  }
  function fillPeriods() {
    const l = periods();
    if (!l.includes(period)) period = l[0];
    g('soP').innerHTML = l.map(v => '<option value="' + v + '"' + (v === period ? ' selected' : '') + '>' + (v.length === 4 ? 'Năm ' : v.includes('Q') ? 'Quý ' + v.slice(-1) + '/' : 'Tháng ' + Number(v.slice(5)) + '/') + v.slice(0, 4) + '</option>').join('');
  }

  /* quiet = đọc lại để cập nhật số tự động, không dựng lại bảng */
  async function load(quiet) {
    const my = ++seq, f = form();
    if (!quiet) { g('soTbl').innerHTML = ''; msg(''); g('soSrc').textContent = ''; }
    if (f.rows === 'months') {
      seq++; msg(''); fillPeriods();
      g('soNames').innerHTML = Object.entries(readAll().s02 || {}).filter(([k, v]) => k.startsWith(period + '|') && v.name).map(([, v]) => '<option value="' + esc(v.name) + '"></option>').join('');
      g('soSrc').textContent = 'Sổ của chi bộ, nhập tay theo từng chi bộ và từng năm. Cột (8), (10) và các dòng cộng tự tính. Số lưu trên máy/trình duyệt đang dùng.';
      render(); return;
    }
    if (!usableMonths().length) { msg('Chưa đọc được danh mục tháng từ Google Sheet. Đóng rồi mở lại sau vài giây.', true); return; }
    fillPeriods();
    g('soAdd').style.display = f.rows === 'free' ? '' : 'none';
    if (f.rows === 'units') {
      const end = quarterMonths(yearOf(), quarterOf())[2];
      const keys = usableMonths().filter(k => k.slice(0, 4) === String(yearOf()) && k <= end);
      if (!quiet) msg('Đang tải danh sách đơn vị…');
      let data = {};
      try { await Promise.all(keys.map(async k => { data[k] = await fetchTab(DuesMonth.sourceFor(k).spec.tab); })); }
      catch (_) { if (my === seq) msg('Không đọc được Google Sheet. Bấm “Làm mới” để thử lại.', true); return; }
      if (my !== seq) return;
      const names = new Set();
      Object.values(data).forEach(l => l.forEach(r => { if (r.t > 0) names.add(r.name); }));
      let s02 = [], s02Err = false;
      if (id === 's05') {
        try { s02 = (await fetchS02()).filter(r => r.ky === yearOf() + '-Q' + quarterOf()); } catch (_) { s02Err = true; }
        if (my !== seq) return;
      }
      s02.forEach(r => names.add(r.name));
      units = [...names].sort((a, b) => a.localeCompare(b, 'vi'));
      auto = id === 's05' ? autoS05(data, yearOf(), quarterOf()) : {};
      given = { n: s02.length, at: s02.length ? s02[0].at : '', lech: mismatch(s02), err: s02Err };
      if (s02.length) {
        const m = fromS02(s02);
        units.forEach(u => { if (m[nameKey(u)]) auto[u] = m[nameKey(u)]; });
      }
      msg(s02Err ? 'Chưa đọc được tab S02, đang hiện số từ các tab tháng. Bấm “Làm mới” để thử lại.' : '', s02Err);
    } else { units = []; auto = {}; given = {}; }
    g('soSrc').textContent = id !== 's05'
      ? 'Sổ này chưa tự điền, đang nhập tay.' + (id === 's04b' ? ' Cột lũy kế quý tự cộng từ các tháng đã nhập.' : '')
      : given.n
        ? 'Cột (1)–(4), (8), (13)–(17) lấy từ sổ S02 gqtthc, cộng cả đảng bộ cấp dưới (cập nhật ' + given.at + '). Cột (14) giữ đúng số gqtthc; ' + (given.lech ? given.lech + ' đơn vị có (13) + (14) khác (12), cần rà soát. ' : '') + 'Cột còn lại nhập tay; số nhập tay (ô vàng) thay số tự động.'
        : 'Quý này chưa có số S02: mới tự điền cột (1), (2), (3) từ các tab tháng của Sheet đảng phí (đọc lúc ' + new Date().toLocaleTimeString('vi-VN', { hour12: false }) + '). Các cột còn lại nhập tay.';
    if (quiet && g('soTbl').querySelectorAll('tr[data-r]').length === rowList().length) paint(); else render();
  }

  function open(which) {
    id = which; period = '';
    g('soTtl').textContent = 'Sổ ' + form().code;
    g('soName').textContent = form().title + (id === 's02' ? ' (áp dụng cho chi bộ)' : '');
    g('soUnit').value = id === 's02' ? lastChiBo : 'Đảng bộ tỉnh Lào Cai';
    g('soUnit').placeholder = id === 's02' ? 'Tên chi bộ' : 'Đơn vị';
    g('soUnit').setAttribute('aria-label', g('soUnit').placeholder);
    g('soOv').classList.add('on');
    load();
  }

  function css() {
    const st = document.createElement('style');
    st.textContent = '#s02Open,#s03Open,#s04aOpen,#s04bOpen,#s05Open{display:none!important}' +
      '#soOv{position:fixed;inset:0;z-index:99999;background:rgba(15,25,40,.55);display:none;align-items:center;justify-content:center;padding:8px}#soOv.on{display:flex}' +
      '#soBox{background:#fff;color:#10203a;border-radius:14px;width:min(1500px,100%);height:96vh;display:flex;flex-direction:column;overflow:hidden;font:13px/1.4 "Segoe UI",system-ui,sans-serif}' +
      '#soBox .h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:10px 16px;background:linear-gradient(100deg,#8f0b12,#c4161c);color:#fff}' +
      '#soBox .h h3{margin:0;font-size:17px;color:#fff}#soBox .h .a{display:flex;gap:8px;flex-wrap:wrap}' +
      '#soBox button,#soBox select,#soUnit{font:inherit;font-weight:700;border-radius:9px;padding:6px 12px;border:1px solid #cdd6e2;background:#fff;color:#182b44;cursor:pointer}' +
      '#soUnit{cursor:text;min-width:220px;font-weight:400}' +
      '#soBox .top{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 16px 0}#soName{font-weight:800;padding:6px 16px 0}' +
      '#soSrc,#soMsg,#soEmpty{font-size:12.5px;color:#5d6b82;margin:4px 16px 0}#soMsg{color:#7a4b00}#soMsg.err{color:#a3231b}' +
      '#soTbl{overflow:auto;margin:8px 16px 12px;flex:1;min-height:0}#soTbl table{border-collapse:separate;border-spacing:0;min-width:100%}' +
      '#soBox th,#soBox td{border:solid #b9c4d6;border-width:0 1px 1px 0;padding:3px 5px;white-space:normal!important;font-size:12px!important;text-transform:none;letter-spacing:0;position:static}' +
      '#soBox th{background:#fbeceb;color:#7f0a10;text-align:center}#soBox thead{position:sticky;top:0;z-index:2}#soBox tr>:first-child{border-left-width:1px}#soBox thead tr:first-child th{border-top-width:1px}' +
      '#soBox td.c{text-align:center;white-space:nowrap!important}#soBox td.nm{min-width:210px}#soBox td.n{text-align:right;white-space:nowrap!important;font-variant-numeric:tabular-nums;min-width:96px}' +
      '#soBox td input{width:100%;box-sizing:border-box;border:0;background:transparent;font:inherit;color:inherit}#soBox td.n input{text-align:right;min-width:90px}' +
      '#soBox td input:focus{outline:2px solid #2f6df0;background:#fff}#soBox td.tay{background:#fff4c9}#soBox td.calc{background:#eef3fb}#soBox tr.sum td{font-weight:800;background:#f5f7fb}' +
      '#soBox button.del{padding:0 5px;font-size:11px}' +
      '#soBox .so-s02 td.tx:first-child{min-width:104px}#soBox .so-s02 td.tx:first-child input{min-width:96px}' +
      /* bảng theo đơn vị rất rộng: giữ cột STT và tên khi cuộn ngang */
      ['s04b', 's05'].map(k => {
        const t = '#soBox .so-' + k + ' ', head = [t + 'thead tr:first-child th:nth-child(-n+2)', t + 'thead tr:last-child th:nth-child(-n+2)'];
        const all = head.concat(t + 'tbody td:nth-child(-n+2)');
        return all.join(',') + '{position:sticky;left:0;z-index:1;box-sizing:border-box;min-width:40px;width:40px}' +
          all.map(x => x.replace('-n+2', '2')).join(',') + '{left:40px;width:auto;min-width:170px}' + t + 'tbody td:nth-child(-n+2){background:#fff}';
      }).join('') +
      '@media(max-width:760px){#soOv{padding:0}#soBox{height:100vh;height:100dvh;border-radius:0}#soBox thead{position:static}#soBox td.nm{min-width:150px}}';
    document.head.appendChild(st);
  }

  function build() {
    css();
    Object.keys(FORMS).forEach(k => {
      const b = document.createElement('button');
      b.type = 'button'; b.id = k + 'Open'; b.hidden = true; b.textContent = 'Sổ ' + FORMS[k].code;
      b.onclick = () => { if (window.AUTH && AUTH.isAdmin()) open(k); };
      document.body.appendChild(b);
    });
    const ov = document.createElement('div');
    ov.id = 'soOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'soTtl');
    ov.innerHTML = '<div id="soBox"><div class="h"><h3 id="soTtl"></h3><div class="a"><button type="button" id="soReload">⟳ Làm mới</button><button type="button" id="soAdd">+ Thêm dòng</button>' +
      '<button type="button" id="soXls">Xuất Excel</button><button type="button" id="soPrint">In / PDF</button><button type="button" id="soClear">Xóa số nhập tay</button><button type="button" id="soClose" aria-label="Đóng">✕</button></div></div>' +
      '<div id="soName"></div><div class="top"><select id="soP" aria-label="Chọn kỳ"></select><input id="soUnit" aria-label="Đơn vị" list="soNames" autocomplete="off"><datalist id="soNames"></datalist></div>' +
      '<p id="soSrc"></p><p id="soMsg"></p><p id="soEmpty"></p><div id="soTbl"></div></div>';
    document.body.appendChild(ov);
    g('soClose').onclick = () => ov.classList.remove('on');
    ov.addEventListener('click', e => { if (e.target === ov) ov.classList.remove('on'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') ov.classList.remove('on'); });
    g('soP').onchange = e => { period = e.target.value; load(); };
    g('soUnit').addEventListener('change', () => { if (id === 's02') { lastChiBo = unitName(); load(); } });
    g('soReload').onclick = () => load(true);
    g('soAdd').onclick = () => { write(p => p.free.push({})); render(); const l = g('soTbl').querySelectorAll('tr[data-r]'); if (l.length) l[l.length - 1].querySelector('input').focus(); };
    g('soTbl').addEventListener('click', e => {
      const b = e.target.closest('[data-del]'); if (!b || !confirm('Xóa dòng ' + (Number(b.dataset.del) + 1) + '?')) return;
      write(p => p.free.splice(Number(b.dataset.del), 1)); render();
    });
    g('soTbl').addEventListener('change', e => {
      const i = e.target.closest('input[data-c]'); if (!i) return;
      const c = i.dataset.c, r = rowList()[Number(i.closest('tr').dataset.r)], col = form().cols.find(x => x.id === c);
      let val = i.value.trim();
      if (col.t === 'num' && val) {
        val = val.replace(/[.\s]/g, '');
        if (!/^-?\d+$/.test(val)) { msg('Chỉ nhập số nguyên (ví dụ 12500000 hoặc 12.500.000).', true); i.value = ''; paint(); return; }
        val = Number(val);
      }
      msg('');
      write(p => {
        const cells = form().rows === 'free' ? p.free[r.key] : (p.cells[r.key] || (p.cells[r.key] = {}));
        if (val === '') delete cells[c]; else cells[c] = val;
      });
      if (col.t === 'num') i.value = fmt(val === '' ? null : val);
      paint();
    });
    g('soClear').onclick = () => {
      if (!confirm('Xóa toàn bộ số nhập tay của ' + form().code + (id === 's02' ? ' (' + (unitName() || 'chưa có tên chi bộ') + ')' : '') + ', ' + periodLabel() + ' trên máy này?')) return;
      write(p => { p.cells = {}; p.free = []; }); render();
    };
    /* S05 có số tự động: đọc lại 2 phút/lần khi đang mở, không làm gián đoạn lúc đang gõ */
    setInterval(() => {
      const a = document.activeElement;
      if (id === 's05' && ov.classList.contains('on') && !document.hidden && !(a && a.matches && a.matches('#soTbl input'))) load(true);
    }, 120000);
    g('soXls').onclick = xlsx;
    g('soPrint').onclick = print;
  }

  /* ---------- Xuất ---------- */
  /* Bảng dạng mảng: mỗi dòng gồm STT, (tên), các cột; số giữ nguyên kiểu số */
  function bodyRows() {
    if (form().rows === 'months') {
      const s = saved();
      return monthValues().map(r => form().cols.map(c => c.t === 'label' ? r.label : c.t === 'text' ? ((r.m && (s.cells['m' + r.m] || {})[c.id]) || '') : r.v[c.id]));
    }
    const f = form(), named = nameCol() && f.rows === 'units', list = rowList(), all = [];
    const out = list.map((r, i) => {
      const v = values(r); all.push(v);
      return [i + 1, ...(named ? [r.name] : []), ...f.cols.map(c => c.t === 'text' ? (r.cells[c.id] || '') : v[c.id])];
    });
    const lead = f.cols.findIndex(c => c.t !== 'text');
    sumRows(all).forEach(([label, t]) => out.push(['', label, ...Array(lead + (named ? 1 : 0) - 1).fill(''), ...f.cols.slice(lead).map(c => c.t === 'text' ? '' : (t[c.id] == null ? null : t[c.id]))]));
    return out;
  }
  function xlsx() {
    if (typeof XLSX === 'undefined') { msg('Chưa tải được thư viện Excel. Kiểm tra mạng rồi thử lại.', true); return; }
    const f = form(), width = f.letters.length;
    const aoa = [['ĐẢNG CỘNG SẢN VIỆT NAM'], [id === 's02' ? 'Chi bộ: ' + unitName().replace(/^Chi bộ\s+/i, '') : 'Đảng bộ: ' + g('soUnit').value.replace(/^Đảng bộ\s+/i, '')], ['Mẫu sổ ' + f.code], [f.title], [periodLabel()], ['(ĐVT: đồng)']];
    const merges = [0, 1, 2, 3, 4, 5].map(r => ({ s: { r, c: 0 }, e: { r, c: width - 1 } }));
    const start = aoa.length, hr = headRows(), taken = {};
    hr.forEach((row, ri) => {
      let c = 0;
      const line = Array(width).fill('');
      row.forEach(([t, cs, rs]) => {
        while (taken[ri + ':' + c]) c++;
        line[c] = t;
        for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) taken[(ri + a) + ':' + (c + b)] = 1;
        if (cs > 1 || rs > 1) merges.push({ s: { r: start + ri, c }, e: { r: start + ri + rs - 1, c: c + cs - 1 } });
        c += cs;
      });
      aoa.push(line);
    });
    aoa.push(f.letters.slice());
    const first = aoa.length;
    bodyRows().forEach(r => aoa.push(r));
    const end = aoa.length;
    aoa.push([], Array(width - 3).fill('').concat('Ngày ….. tháng ….. năm …..'), ['', 'Người lập', ...Array(width - 5).fill(''), 'T/M CẤP ỦY']);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws['!merges'] = merges;
    ws['!cols'] = f.letters.map((_, i) => ({ wch: i === 0 ? (id === 's02' ? 16 : 5) : (i === 1 && id !== 's03' && id !== 's02') || (id === 's03' && i === 4) ? 38 : 15 }));
    for (let r = first; r < end; r++) for (let c = 1; c < width; c++) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; if (cell && cell.t === 'n') cell.z = '#,##0'; }
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, f.code.replace('/ĐP', ''));
    XLSX.writeFile(wb, f.code.replace('/ĐP', '-DP') + '-' + period + '.xlsx');
  }
  /* Độ rộng cột khi in, theo tỷ lệ */
  function colgroup() {
    const f = form(), named = nameCol() && f.rows === 'units';
    if (f.rows === 'months') return '<colgroup>' + f.cols.map(c => '<col style="width:' + (c.t === 'num' || c.t === 'sub' ? 7.6 : 8) + '%">').join('') + '</colgroup>';
    const w = [3, ...(named ? [13] : []), ...f.cols.map(c => c.id === 'ten' ? 18 : c.t === 'text' ? (c.id === 'note' ? 5 : 6) : 6)];
    const sum = w.reduce((a, b) => a + b, 0);
    return '<colgroup>' + w.map(x => '<col style="width:' + (x * 100 / sum).toFixed(2) + '%">').join('') + '</colgroup>';
  }
  function printHtml() {
    const f = form();
    const isSum = r => f.rows === 'months' ? String(r[1]).startsWith('Cộng') : r[0] === '';
    const rows = bodyRows().map(r => '<tr' + (isSum(r) ? ' class="sum"' : '') + '>' + r.map(x => typeof x === 'number' ? '<td class="n">' + fmt(x) + '</td>' : '<td>' + esc(x) + '</td>').join('') + '</tr>').join('');
    return '<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"><title>' + f.code.replace('/', '-') + ' ' + period + '</title><style>' +
      '@page{size:A4 landscape;margin:7mm}body{font:' + (f.letters.length > 14 ? '7.5px' : '11px') + '/1.2 "Times New Roman",serif;color:#000;margin:0}' +
      '.hd{display:flex;justify-content:space-between;font-size:11px}.hd .r{text-align:center}h1{font-size:13px;text-align:center;margin:6px 0 0}p.q{text-align:center;font-size:11px;margin:2px 0 6px}' +
      'table{border-collapse:collapse;table-layout:fixed;width:calc(100% - 1px)}th,td{border:1px solid #000;padding:1px 2px;overflow-wrap:break-word}' +
      'th{text-align:center}td.n{text-align:right;white-space:nowrap}tr.sum td{font-weight:700}' +
      '.sg{display:flex;justify-content:space-between;margin-top:8px;text-align:center;font-size:11px;font-weight:700;break-inside:avoid}.sg div{width:40%}</style></head><body>' +
      '<div class="hd"><div><b>ĐẢNG CỘNG SẢN VIỆT NAM</b><br>' + (id === 's02' ? 'Chi bộ: ' + esc(unitName().replace(/^Chi bộ\s+/i, '')) : 'Đơn vị: ' + esc(g('soUnit').value)) + '</div><div class="r"><b>Mẫu sổ ' + f.code + '</b><br><i>(Ban hành kèm theo Hướng dẫn số &nbsp;&nbsp;&nbsp;&nbsp;-HD/VPTW,<br>ngày &nbsp;&nbsp;/&nbsp;&nbsp;/2026 của Văn phòng Trung ương Đảng)</i></div></div>' +
      '<h1>' + f.title + '</h1>' + (id === 's02' ? '<p class="q">(áp dụng cho chi bộ)</p>' : '') + '<p class="q">' + periodLabel() + ' (ĐVT: đồng)</p><table>' + colgroup() + thead() + '<tbody>' + rows + '</tbody></table>' +
      '<div class="sg"><div><br>Người lập</div><div><i style="font-weight:400">Ngày ….. tháng ….. năm …..</i><br>T/M CẤP ỦY</div></div></body></html>';
  }
  function print() {
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const d = f.contentDocument; d.open(); d.write(printHtml()); d.close();
    setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 300);
  }

  build();
})();
