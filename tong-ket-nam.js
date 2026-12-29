/*
 * Tổng kết năm – phần tính và vẽ dùng cho báo cáo kỳ "Theo năm" (report-period.js gọi).
 * list = [{ m, y, live, total, by: Map(đơn vị → { rank, avg, rate, full }) }], mỗi phần tử một tháng CÓ số liệu.
 * Không gắn cứng năm hay tháng: năm nào có bao nhiêu tháng số liệu thì tổng kết bấy nhiêu tháng.
 */
(function (root) {
  'use strict';
  const ROMAN = ['I', 'II', 'III', 'IV'];
  const pc = v => rptPct(v), pt = d => (d > 0.00005 ? '+' : d < -0.00005 ? '−' : '') + pc(Math.abs(d)).replace('%', '');
  const mon = x => 'tháng ' + x.m, run = x => x.live ? ' (đến nay)' : '';

  /* Tên gọi phần thời gian có số liệu: "Năm 2027", "Quý IV/2026", "Tháng 10–11/2026"… */
  function cover(list) {
    const ms = list.map(x => x.m), a = ms[0], b = ms[ms.length - 1], y = list[0].y;
    if (ms.length === 12) return 'Năm ' + y;
    if (b - a + 1 !== ms.length) return 'Tháng ' + ms.join(', ') + '/' + y;
    if (ms.length === 3 && a % 3 === 1) return 'Quý ' + ROMAN[(a - 1) / 3] + '/' + y;
    return 'Tháng ' + (a === b ? a : a + '–' + b) + '/' + y;
  }

  function unit(list, name) {
    const rows = list.map(x => Object.assign({ x }, x.by.get(name))).filter(r => r.rank);
    if (!rows.length) return null;
    const best = Math.min(...rows.map(r => r.rank));
    /* mức tăng chỉ tính giữa hai tháng liền nhau */
    rows.forEach((r, i) => { const p = rows[i - 1]; r.d = p && r.x.m - p.x.m === 1 ? r.avg - p.avg : null; });
    const up = rows.filter(r => r.d != null && r.d > 0.00005).sort((a, b) => b.d - a.d)[0] || null;
    return { name, rows, last: rows[rows.length - 1], best, bestIn: rows.filter(r => r.rank === best), up, hasCmp: rows.some(r => r.d != null), full: rows.filter(r => r.full) };
  }

  const months = rs => 'tháng ' + rs.map(r => r.x.m).join(', ');
  function unitSection(list, name) {
    const s = unit(list, name); if (!s) return null;
    const live = list.some(x => x.live), paras = [];
    { const T = table(list), r = T.find(x => x.unit === name); if (r) paras.push('Xếp hạng cả năm' + (live ? ' (tạm tính)' : '') + ': «hạng ' + r.rank + '/' + T.length + '», tiến độ cả năm đạt «' + pc(r.avg) + '» (trung bình cộng của ' + r.n + ' tháng có số liệu).'); }
    paras.push('Thứ hạng cao nhất trong tháng: «hạng ' + s.best + '/' + s.bestIn[0].x.total + '» (' + months(s.bestIn) + ').');
    if (s.hasCmp) paras.push(s.up ? 'Tháng tiến bộ nhất: «' + mon(s.up.x) + '», tiến độ bình quân tăng «' + pt(s.up.d).replace('+', '') + ' điểm phần trăm» so với tháng trước, đạt ' + pc(s.up.avg) + '.' : 'Chưa có tháng nào tiến độ bình quân tăng so với tháng trước.');
    paras.push('Hoàn thành 100% thu đảng phí: «' + s.full.length + '/' + s.rows.length + ' tháng»' + (s.full.length ? ' (' + months(s.full) + ')' : '') + '.');
    if (live) paras.push('Tháng đang chạy là số tạm tính, thứ hạng có thể thay đổi đến hết tháng.');
    return {
      s, title: 'TỔNG KẾT NĂM ' + list[0].y + (list.length < 12 ? ' (số liệu ' + cover(list) + ')' : ''), paras,
      cap: 'Thứ hạng và tiến độ của đơn vị theo từng tháng',
      head: ['Tháng', 'Thứ hạng', 'Tiến độ bình quân', 'Tăng/giảm (điểm phần trăm)', 'Tỷ lệ đã nộp đảng phí', 'Hoàn thành 100%'],
      rows: s.rows.map(r => ['Tháng ' + r.x.m + run(r.x), r.rank + '/' + r.x.total, pc(r.avg), r.d == null ? '—' : pt(r.d), pc(r.rate), r.full ? 'Có' : 'Chưa'])
    };
  }

  /* Toàn tỉnh: các dòng nổi bật + bảng mọi đơn vị (giữ thứ tự xếp hạng cả kỳ của báo cáo) */
  function province(list, ranking) {
    const all = ranking.map(r => unit(list, r.unit)).filter(Boolean), lines = [];
    lines.push('Đơn vị dẫn đầu từng tháng: ' + list.map(x => { const t = all.map(s => s.rows.find(r => r.x === x)).findIndex(r => r && r.rank === 1); return mon(x) + run(x) + ': ' + (t < 0 ? '—' : '«' + all[t].name + '» (' + pc(all[t].rows.find(r => r.x === x).avg) + ')'); }).join('; ') + '.');
    const ups = all.filter(s => s.up).sort((a, b) => b.up.d - a.up.d).slice(0, 5);
    if (ups.length) lines.push('Đơn vị tiến bộ nhất so với tháng trước: ' + ups.map(s => s.name + ' (' + mon(s.up.x) + ', tăng ' + pt(s.up.d).replace('+', '') + ' điểm phần trăm)').join('; ') + '.');
    const n = list.length, f = all.filter(s => s.full.length === n);
    lines.push(f.length ? 'Có «' + f.length + '/' + ranking.length + ' đơn vị» hoàn thành 100% thu đảng phí ở cả ' + n + ' tháng (danh sách tại mục II.4).' : 'Chưa có đơn vị nào hoàn thành 100% thu đảng phí ở cả ' + n + ' tháng.');
    /* Bảng xếp hạng cả năm: cùng cách tính, cùng thứ tự với nút "Xếp hạng cả năm" trên trang */
    const R = table(list), N = R.length, y = list[0].y, live = list.some(x => x.live), by = new Map(all.map(s => [s.name, s]));
    lines.unshift('Dẫn đầu cả năm' + (live ? ' (tạm tính)' : '') + ': ' + R.slice(0, 3).map(r => '«' + r.unit + '» (' + pc(r.avg) + ')').join('; ') + '.');
    const mh = x => 'Tháng ' + x.m + (x.live ? ' (tạm tính)' : ''), few = n <= 6, mc = q => q ? pc(q.avg) + ' (' + (few ? 'hạng\u00a0' : '') + q.rank + ')' : '—';
    const upT = r => { const s = by.get(r.unit) || unit(list, r.unit); return s && s.up ? 'Tháng ' + s.up.x.m + ' (+' + pt(s.up.d).replace('+', '') + ')' : '—'; };
    const mw = few ? 1650 : 800, fitW = (a, t) => { const k = t / a.reduce((x, v) => x + v, 0); return a.map(v => Math.floor(v * k)); }, h1 = ['Hạng', 'Đơn vị', 'Tiến độ cả năm'], h2 = ['Số tháng đạt 100% đảng phí', 'Hạng tháng cao nhất'];
    const full = r => [r.rank, r.unit, pc(r.avg), ...r.rs.map(mc), r.full + '/' + r.n, r.best, ...(few ? [upT(r)] : [])];
    /* bảng rút gọn đặt trong mục xếp hạng (trang dọc): nhiều hơn 4 tháng thì chỉ để điểm cả năm */
    const four = n <= 4, sm = r => [r.rank, r.unit, pc(r.avg), ...(four ? r.rs.map(mc) : []), r.full + '/' + r.n, r.best], sh = [...h1, ...(four ? list.map(mh) : []), ...h2];
    const gap = ['…', '… (các đơn vị ở giữa xem Phụ lục)', ...Array(sh.length - 2).fill('…')];
    return {
      lines, title: 'Bảng xếp hạng cả năm ' + y + (n < 12 ? ' (số liệu ' + cover(list) + ')' : '') + ' (' + N + ' đơn vị' + (few ? '' : '; số trong ngoặc là thứ hạng của tháng') + ')',
      head: [...h1, ...list.map(mh), ...h2, ...(few ? ['Tháng tiến bộ nhất (điểm phần trăm)'] : [])], rows: R.map(full),
      w: fitW([700, few ? 3500 : 2500, 1100, ...list.map(() => mw), few ? 1300 : 900, few ? 1100 : 850, ...(few ? [1900] : [])], 15100),
      mix: { cap: 'Xếp hạng cả năm ' + y + (N > 20 ? ' (10 đơn vị dẫn đầu và 10 đơn vị thấp nhất)' : ''), head: sh, rows: N <= 20 ? R.map(sm) : [...R.slice(0, 10).map(sm), gap, ...R.slice(-10).map(sm)], w: fitW([650, four ? 2700 : 4900, 1050, ...(four ? list.map(() => 1150) : []), 1150, 1000], 9050) },
      sheet: tableSheet(list, R, upT)
    };
  }

  /* ---------- Ảnh tổng kết 1080×1350 (gửi Zalo) ---------- */
  let logoP = null;
  const logo = () => logoP || (logoP = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'logo-co.png'; }));
  async function card(list, name) {
    const s = unit(list, name); if (!s) throw new Error('Đơn vị chưa có số liệu trong năm này.');
    const n0 = list.length, img = await logo(), W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), F = (w, z) => { g.font = w + ' ' + z + 'px "Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'; };
    const T = (t, x, y, col, al) => { g.fillStyle = col; g.textAlign = al || 'left'; g.fillText(t, x, y); };
    const fit = (t, w, z, max, min) => { do F(w, z); while (g.measureText(t).width > max && --z > (min || 16)); return z; };
    const box = (x, y, w, h, r, col) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fillStyle = col; g.fill(); };
    const bg = g.createLinearGradient(0, 0, W, 520); bg.addColorStop(0, '#6f0c13'); bg.addColorStop(1, '#b3111b');
    g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, W, H); g.fillStyle = bg; g.fillRect(0, 0, W, 430); g.fillStyle = '#e8b93c'; g.fillRect(0, 430, W, 8);
    if (img) { const k = Math.min(110 / img.width, 110 / img.height); g.drawImage(img, 60, 50, img.width * k, img.height * k); }
    F(600, 26); T('HỆ THỐNG THEO DÕI THỦ TỤC HÀNH CHÍNH', 195, 92, '#ffe9b8'); T('TRONG ĐẢNG', 195, 128, '#ffe9b8');
    F(800, 68); T('TỔNG KẾT NĂM ' + list[0].y, 60, 250, '#ffd76a');
    const lines = []; let z = 50; F(700, z);
    if (g.measureText(name).width > 960) { let l = ''; z = 40; F(700, z); name.split(' ').forEach(w => { if (g.measureText(l + ' ' + w).width > 960) { lines.push(l); l = w; } else l = l ? l + ' ' + w : w; }); lines.push(l); } else lines.push(name);
    lines.slice(0, 2).forEach((l, i) => T(l, 60, (lines.length > 1 ? 306 : 322) + i * 48, '#ffffff'));
    F(500, 28); T((n0 === 12 ? 'Số liệu cả năm' : 'Số liệu ' + cover(list)) + (list.some(x => x.live) ? ', tháng đang chạy là tạm tính' : ''), 60, 398, '#ffdfd8');
    const tiles = [
      ['THỨ HẠNG CAO NHẤT', 'Hạng ' + s.best, 'trên ' + s.bestIn[0].x.total + ' đơn vị · ' + months(s.bestIn), '#a36b00'],
      ['THÁNG TIẾN BỘ NHẤT', s.up ? 'Tháng ' + s.up.x.m : '—', s.up ? 'tăng ' + pt(s.up.d).replace('+', '') + ' điểm phần trăm' : s.hasCmp ? 'chưa có tháng tăng' : 'chưa đủ hai tháng để so sánh', '#0b7a55'],
      ['ĐẠT 100% THU ĐẢNG PHÍ', s.full.length + '/' + s.rows.length + ' tháng', s.full.length ? months(s.full) : 'chưa có tháng nào', '#b3111b'],
      ['THÁNG GẦN NHẤT', pc(s.last.avg), mon(s.last.x) + ' · hạng ' + s.last.rank + '/' + s.last.x.total, '#1d4380']];
    tiles.forEach((t, i) => {
      const x = 60 + (i % 2) * 490, y = 478 + Math.floor(i / 2) * 206;
      box(x, y, 470, 186, 18, '#ffffff'); g.fillStyle = t[3]; g.fillRect(x, y + 24, 6, 138);
      F(700, 22); T(t[0], x + 30, y + 48, '#5d6b80'); fit(t[1], 800, 58, 410); T(t[1], x + 30, y + 114, t[3]); fit(t[2], 500, 24, 415); T(t[2], x + 30, y + 156, '#33445c');
    });
    box(60, 896, 960, 366, 18, '#ffffff'); F(700, 26); T('Tiến độ bình quân 04 thủ tục theo tháng', 90, 944, '#172c4a');
    const n = s.rows.length, st = 900 / n, bw = Math.min(120, st * .62), base = 1172, mh = 150;
    g.fillStyle = '#d9dfe8'; g.fillRect(90, base, 900, 2);
    s.rows.forEach((r, i) => {
      const cx = 90 + st * (i + .5), h = Math.max(3, mh * r.avg);
      g.fillStyle = r === s.last ? '#b3111b' : '#e0a526'; g.fillRect(cx - bw / 2, base - h, bw, h);
      const lb = pc(r.avg); fit(lb, 700, 26, st - 6, 13); T(lb, cx, base - h - 12, '#172c4a', 'center');
      const tl = (n > 8 ? 'T' : 'Tháng ') + r.x.m; fit(tl, 600, 24, st - 6, 13); T(tl, cx, base + 34, '#33445c', 'center');
      const hg = 'hạng ' + r.rank; fit('hạng 100', 500, 22, st - 6, 12); T(hg, cx, base + 64, '#6b7a90', 'center');
    });
    F(500, 23); T('Hệ thống tự động tổng hợp · laocai-tthc.pages.dev', W / 2, 1312, '#6b7a90', 'center');
    return c;
  }
  const blob = (c, type) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Không tạo được ảnh.')), type || 'image/png', .9));
  /* ---------- Bảng xếp hạng cả năm (nút trong "Bảng xếp hạng tiến độ tổng") ----------
     Điểm năm = trung bình cộng tiến độ bình quân của các tháng có số liệu.
     Bằng điểm: nhiều tháng đạt 100% đảng phí hơn, rồi hạng tháng gần nhất cao hơn. */
  const tblMem = new WeakMap();
  function table(list) {
    if (tblMem.has(list)) return tblMem.get(list);
    const names = [...new Set(list.flatMap(x => [...x.by.keys()]))];
    const rows = names.map(n => { const s = unit(list, n), rs = list.map(x => x.by.get(n) || null), ok = rs.filter(Boolean); return { unit: n, rs, avg: ok.reduce((a, r) => a + r.avg, 0) / ok.length, full: s.full.length, n: ok.length, best: s.best, last: s.last.rank }; });
    rows.sort((a, b) => pctN(b.avg * 100) - pctN(a.avg * 100) || b.full - a.full || a.last - b.last || a.unit.localeCompare(b.unit, 'vi'));
    rows.forEach((r, i) => { r.rank = i + 1; });
    tblMem.set(list, rows);
    return rows;
  }
  const z2 = n => String(n).padStart(2, '0');
  const stamp = () => { const d = new Date(); return z2(d.getHours()) + ':' + z2(d.getMinutes()) + ' ' + z2(d.getDate()) + '/' + z2(d.getMonth() + 1) + '/' + d.getFullYear(); };
  const RULE = 'Điểm cả năm là trung bình cộng tiến độ bình quân 04 thủ tục của các tháng có số liệu. Bằng điểm nhau: đơn vị có nhiều tháng đạt 100% thu đảng phí hơn xếp trên; vẫn bằng thì xét thứ hạng tháng gần nhất.';
  const scope = list => (list.length === 12 ? 'Số liệu cả năm' : 'Số liệu ' + cover(list)) + (list.some(x => x.live) ? ', tháng ' + list.find(x => x.live).m + ' là số tạm tính' : '');
  /* Màu hạng trong tháng: 1–3 huy chương, 4–10 xanh lá, nửa trên xanh dương, nửa dưới xám, 10 đơn vị cuối đỏ */
  const rkCls = (k, n) => k <= 3 ? 'k' + k : k <= 10 ? 'kt' : k > n - 10 ? 'kl' : k <= n / 2 ? 'ku' : 'kd';
  const PAL = { k1: ['#ffe88a', '#e9a61a', '#4a2f00'], k2: ['#f4f7fb', '#a9b9cc', '#22344d'], k3: ['#f9cfae', '#cf8450', '#4a1f06'], kt: ['#1fa873', '#087050', '#ffffff'], ku: ['#e4edff', '#c9dcff', '#17439b'], kd: ['#f1f4f8', '#e3e8f0', '#4a586d'], kl: ['#e8534f', '#b81f28', '#ffffff'] };
  /* cùng thang màu tiến độ của bảng xếp hạng tháng: dưới 25% đỏ, 25–50 cam, 50–80 vàng, từ 80 xanh */
  const lvCol = v => v >= .8 ? ['#0a7d55', '#35c48d'] : v >= .5 ? ['#a86f00', '#f2b632'] : v >= .25 ? ['#c4560c', '#f5924a'] : ['#c4262e', '#ee6a66'];
  const TOP = ['#fff6d6', '#eff3f8', '#fdeee2'];
  const RK_CSS = '.rk{display:inline-block!important;margin-top:3px;padding:2px 9px;border-radius:999px;font-weight:800;white-space:nowrap;box-shadow:inset 0 0 0 1px rgba(20,40,75,.08)}' + Object.keys(PAL).map(k => '.rk.' + k + '{background:linear-gradient(160deg,' + PAL[k][0] + ',' + PAL[k][1] + ')!important;color:' + PAL[k][2] + '!important}').join('') +
    '.yb-t *,.yb-lg *{-webkit-print-color-adjust:exact;print-color-adjust:exact}.yb-t tbody tr:nth-child(even) td{background:#f7f9fc!important}.yb-t tbody tr:nth-child(odd) td{background:#fff!important}' + TOP.map((c, i) => '.yb-t tbody tr.t' + (i + 1) + ' td{background:' + c + '!important}').join('') +
    '.yb-t .rk.no{min-width:28px;height:28px;line-height:28px;margin:0;padding:0 4px;box-sizing:border-box;text-align:center}.yb-t .bar{display:block;width:86px;max-width:100%;height:6px;margin:4px auto 0;border-radius:6px;background:#e6ebf2;overflow:hidden}.yb-t .bar i{display:block;height:100%;border-radius:6px}.yb-t .full{display:inline-block;padding:2px 10px;border-radius:999px;font-weight:800;background:#eef1f6;color:#4a586d}.yb-t .full.f{background:#d3f3e3;color:#07623f}.yb-t tbody tr.g td{padding:7px 12px!important;text-align:left!important;font-weight:800!important;font-size:13px;color:#fff!important}.yb-t tbody tr.g.gt td{background:#087050!important}.yb-t tbody tr.g.gl td{background:#b81f28!important}';
  const LEGEND = '<span class="yb-lg">Màu hạng tháng: <small class="rk k1">1</small> <small class="rk k2">2</small> <small class="rk k3">3</small> <small class="rk kt">4–10</small> <small class="rk ku">nửa trên</small> <small class="rk kd">nửa dưới</small> <small class="rk kl">10 đơn vị cuối</small></span>';
  /* Phạm vi xem của bảng: 10 đầu + 10 cuối | 10 đầu | 10 cuối | tất cả. Hạng luôn là hạng trong toàn bộ danh sách */
  const TEN = 10, VIEW = { all: 'Tất cả', both: '10 dẫn đầu và 10 xếp cuối', top: '10 dẫn đầu', last: '10 xếp cuối', full: 'Đạt 100% đảng phí các tháng' };
  const isFull = r => r.n > 0 && r.full === r.n;   // đạt 100% thu đảng phí ở mọi tháng có số liệu
  const VTXT = { both: '10 đơn vị dẫn đầu và 10 đơn vị xếp cuối', top: '10 đơn vị dẫn đầu', last: '10 đơn vị xếp cuối', full: 'Đơn vị đạt 100% đảng phí các tháng' }, VFILE = { both: '-10-dau-10-cuoi', top: '-10-dau', last: '-10-cuoi', full: '-dat-100-dang-phi', all: '' };
  const groups = (rows, v) => v === 'full' ? [{ t: 'Đơn vị đạt 100% thu đảng phí ở tất cả các tháng: ' + rows.filter(isFull).length + ' đơn vị', c: 'gt', col: '#087050', rows: rows.filter(isFull) }] : rows.length <= TEN * 2 || v === 'all' ? [{ rows }] : [
    ...(v !== 'last' ? [{ t: '10 đơn vị dẫn đầu', c: 'gt', col: '#087050', rows: rows.slice(0, TEN) }] : []),
    ...(v !== 'top' ? [{ t: '10 đơn vị xếp cuối', c: 'gl', col: '#b81f28', rows: rows.slice(-TEN) }] : [])];
  const pick = (rows, v) => groups(rows, v).flatMap(x => x.rows);
  const vtxt = (rows, v) => v === 'full' ? rows.filter(isFull).length + ' đơn vị đạt 100% thu đảng phí tất cả các tháng trên ' + rows.length + ' đơn vị' : rows.length > TEN * 2 && VTXT[v] ? VTXT[v] + ' trên ' + rows.length + ' đơn vị' : rows.length + ' đơn vị';
  function tableHtml(list, rows, v) {
    const n = rows.length, G = groups(rows, v || 'all'), nc = 5 + list.length;
    return '<table class="yb-t"><thead><tr><th>Hạng</th><th class="l">Đơn vị</th><th>Tiến độ cả năm</th>' + list.map(x => '<th>Tháng ' + x.m + (x.live ? '<br><small>tạm tính</small>' : '') + '</th>').join('') + '<th>Số tháng đạt 100% đảng phí</th><th>Hạng tháng cao nhất</th></tr></thead><tbody>' +
      G.map(q => (q.t ? '<tr class="g ' + q.c + '"><td colspan="' + nc + '">' + q.t + '</td></tr>' : '') + q.rows.map(r => {
        const c = lvCol(r.avg);
        return '<tr class="t' + r.rank + '" data-n="' + esc(normalizeRankingSearch(r.unit)) + '"><td><b class="rk no ' + rkCls(r.rank, n) + '">' + r.rank + '</b></td><td class="l"><b>' + esc(r.unit) + '</b></td><td class="s"><b style="color:' + c[0] + '">' + pc(r.avg) + '</b><span class="bar"><i style="width:' + Math.min(100, r.avg * 100).toFixed(1) + '%;background:linear-gradient(90deg,' + c[1] + ',' + c[0] + ')"></i></span></td>' +
          r.rs.map((q, i) => '<td>' + (q ? '<b style="color:' + lvCol(q.avg)[0] + '">' + pc(q.avg) + '</b><br><small class="rk ' + rkCls(q.rank, list[i].total) + '">hạng ' + q.rank + '</small>' : '—') + '</td>').join('') +
          '<td><span class="full' + (r.full === r.n ? ' f' : '') + '">' + (r.full === r.n ? '★ ' : '') + r.full + '/' + r.n + '</span></td><td><b class="rk no ' + rkCls(r.best, n) + '">' + r.best + '</b></td></tr>';
      }).join('')).join('') + '</tbody></table>';
  }

  /* ---------- Ảnh bảng xếp hạng cả năm: vẽ thẳng bằng canvas, đầy đủ n đơn vị đầu ---------- */
  async function tableImage(list, rows, n) {   // n: số đơn vị đầu bảng, hoặc 'both' / 'last'
    const G = typeof n === 'number' ? [{ rows: rows.slice(0, n) }] : groups(rows, n), gh = 44, L = []; let off = 0; G.forEach(q => { if (q.t) { L.push({ q, y: off }); off += gh; } q.rows.forEach(r => { L.push({ r, y: off }); off += 62; }); });
    const img = await logo(), R = G.flatMap(q => q.rows), cw = 128, X0 = 40, wNo = 80, wN = 430, wA = 170, wF = 150, W = X0 * 2 + wNo + wN + wA + cw * list.length + wF, hh = 66, rh = 62, top = 190, H = top + hh + off + 110;
    const c = document.createElement('canvas'), k = Math.min(1.5, 16000 / H, 4096 / W); c.width = Math.round(W * k); c.height = Math.round(H * k);
    const g = c.getContext('2d'); g.scale(k, k); g.textBaseline = 'middle';
    const F = (w, z) => { g.font = w + ' ' + z + 'px "Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif'; };
    const T = (t, x, y, col, al) => { g.fillStyle = col; g.textAlign = al || 'center'; g.fillText(t, x, y); };
    const grad = (x, y, w, h, a, b, hz) => { const q = hz ? g.createLinearGradient(x, y, x + w, y) : g.createLinearGradient(x, y, x, y + h); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
    const pill = (x, y, w, h, fill) => { const q = Math.min(h, w) / 2; g.beginPath(); g.arc(x + q, y + h / 2, q, Math.PI / 2, Math.PI * 1.5); g.arc(x + w - q, y + h / 2, q, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fillStyle = fill; g.fill(); };
    const chip = (t, cx, cy, cls, z, h) => { const p = PAL[cls]; F(800, z); const w = Math.max(h, g.measureText(t).width + 18); pill(cx - w / 2, cy - h / 2, w, h, grad(0, cy - h / 2, 0, h, p[0], p[1])); T(t, cx, cy + 1, p[2]); };
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = grad(0, 0, W, top, '#6f0c13', '#c01a24', true); g.fillRect(0, 0, W, top - 6); g.fillStyle = grad(0, 0, W, 0, '#e9a61a', '#ffe88a', true); g.fillRect(0, top - 6, W, 6);
    let tx = X0; if (img) { const q = Math.min(120 / img.width, 100 / img.height); g.drawImage(img, X0, 40, img.width * q, img.height * q); tx = X0 + img.width * q + 24; }
    F(800, 38); T('BẢNG XẾP HẠNG CẢ NĂM ' + list[0].y, tx, 58, '#ffd76a', 'left');
    F(600, 20); T('Tiến độ 04 thủ tục hành chính của Đảng trên môi trường điện tử', tx, 100, '#ffffff', 'left');
    F(500, 18); T(scope(list) + ' · ' + (typeof n !== 'number' ? vtxt(rows, n) : n < rows.length ? R.length + ' đơn vị dẫn đầu trên ' + rows.length : rows.length + ' đơn vị'), tx, 134, '#ffdfd8', 'left');
    g.fillStyle = '#14294a'; g.fillRect(X0, top + 14, W - X0 * 2, hh - 14);
    const cx = [X0 + wNo / 2, X0 + wNo + 12, X0 + wNo + wN + wA / 2], mx = i => X0 + wNo + wN + wA + cw * (i + .5), fx = X0 + wNo + wN + wA + cw * list.length + wF / 2, hy = top + 14 + (hh - 14) / 2;
    F(700, 17); T('Hạng', cx[0], hy, '#fff'); T('Đơn vị', cx[1], hy, '#fff', 'left'); T('Tiến độ cả năm', cx[2], hy, '#fff');
    list.forEach((x, i) => { F(700, 17); T('Tháng ' + x.m, mx(i), x.live ? hy - 9 : hy, '#fff'); if (x.live) { F(500, 13); T('tạm tính', mx(i), hy + 12, '#ffd76a'); } });
    F(700, 15); T('Số tháng đạt', fx, hy - 9, '#fff'); T('100% đảng phí', fx, hy + 11, '#fff');
    L.forEach(z => { if (!z.q) return; g.fillStyle = z.q.col; g.fillRect(X0, top + hh + z.y, W - X0 * 2, gh); F(800, 19); T(z.q.t, X0 + 16, top + hh + z.y + gh / 2 + 1, '#fff', 'left'); });
    L.filter(z => z.r).forEach(({ r, y: yo }) => {
      const i = r.rank - 1, y = top + hh + yo, m = y + rh / 2, lc = lvCol(r.avg);
      g.fillStyle = i < 3 ? TOP[i] : i % 2 ? '#f7f9fc' : '#ffffff'; g.fillRect(X0, y, W - X0 * 2, rh); g.fillStyle = '#e1e7f0'; g.fillRect(X0, y + rh - 1, W - X0 * 2, 1);
      chip(String(r.rank), cx[0], m, rkCls(r.rank, rows.length), 18, 36);
      let z = 20; do F(700, z); while (g.measureText(r.unit).width > wN - 24 && --z > 12); T(r.unit, cx[1], m, '#172c4a', 'left');
      F(800, 22); T(pc(r.avg), cx[2], m - 8, lc[0]); pill(cx[2] - 60, m + 12, 120, 7, '#e6ebf2'); if (r.avg > .03) pill(cx[2] - 60, m + 12, 120 * Math.min(1, r.avg), 7, grad(cx[2] - 60, 0, 120, 0, lc[1], lc[0], true));
      r.rs.forEach((q, j) => { if (!q) { F(500, 16); T('—', mx(j), m, '#6b7a90'); return; } F(700, 17); T(pc(q.avg), mx(j), m - 13, lvCol(q.avg)[0]); chip('hạng ' + q.rank, mx(j), m + 13, rkCls(q.rank, list[j].total), 13, 21); });
      const f = r.full === r.n; F(800, 17); const t = (f ? '★ ' : '') + r.full + '/' + r.n, w = g.measureText(t).width + 24; pill(fx - w / 2, m - 14, w, 28, f ? '#d3f3e3' : '#eef1f6'); T(t, fx, m + 1, f ? '#07623f' : '#4a586d');
    });
    const fy = top + hh + off; F(400, 14); T('Điểm cả năm là trung bình cộng tiến độ bình quân 04 thủ tục của các tháng có số liệu.', W / 2, fy + 34, '#5b6b80');
    F(600, 15); T('Hệ thống tự động tổng hợp · laocai-tthc.pages.dev · ' + stamp(), W / 2, fy + 66, '#5b6b80');
    return c;
  }
  function openImage(list, rows, v) {
    const bk = document.createElement('div'); bk.className = 'yb-img';
    const big = rows.length > TEN * 2, opts = (big ? ['both', 10, 'last', ...(rows.some(isFull) ? ['full'] : []), 20, 50] : [10]).filter(q => typeof q === 'string' || q < rows.length).concat(rows.length), val = () => /^\d+$/.test(sel.value) ? Number(sel.value) : sel.value;
    bk.innerHTML = '<div class="yb-ib"><label>Số đơn vị <select>' + opts.map(q => '<option value="' + q + '">' + (VTXT[q] || (q === rows.length ? 'Tất cả ' + q + ' đơn vị' : q === 10 ? VTXT.top : 'Top ' + q)) + '</option>').join('') + '</select></label><button type="button" data-i="save">⬇ Tải ảnh</button><button type="button" data-i="copy">📋 Chép ảnh</button><button type="button" data-i="x">Đóng</button></div><div class="yb-iv"><img alt="Ảnh bảng xếp hạng cả năm"></div>';
    let b = null, url = '', seq = 0; const sel = bk.querySelector('select'), im = bk.querySelector('img'), cp = bk.querySelector('[data-i=copy]'), sv = bk.querySelector('[data-i=save]');
    sel.value = String(!big || v === 'all' ? rows.length : v === 'top' ? 10 : v || 'both');
    const draw = async () => { const id = ++seq; b = null; sv.disabled = cp.disabled = true; cp.textContent = '📋 Chép ảnh'; try { const q = await blob(await tableImage(list, rows, val())); if (id !== seq) return; b = q; if (url) URL.revokeObjectURL(url); im.src = url = URL.createObjectURL(q); sv.disabled = cp.disabled = false; } catch (e) { console.error(e); alert('Không tạo được ảnh, hãy thử chọn ít đơn vị hơn.'); } };
    sel.onchange = draw;
    bk.onclick = e => { e.stopPropagation(); const a = e.target.dataset && e.target.dataset.i;
      if (a === 'x') { seq++; if (url) URL.revokeObjectURL(url); bk.remove(); }
      if (a === 'save' && b) rptDownload(b, 'bang-xep-hang-nam-' + list[0].y + (VFILE[sel.value] || (Number(sel.value) < rows.length ? '-top' + sel.value : '')) + '.png');
      if (a === 'copy' && b) { const no = () => { cp.textContent = 'Không chép được, hãy tải ảnh'; }; try { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => { cp.textContent = '✔ Đã chép'; }, no); } catch (_) { no(); } } };
    document.getElementById('ybOv').appendChild(bk); draw();
  }
  /* Trang Excel dùng chung cho nút "Xuất Excel" của bảng và cho báo cáo năm (upT: thêm cột tháng tiến bộ nhất) */
  function tableSheet(list, all, upT, v) {
    const rows = pick(all, v || 'all');
    const H = v => ({ v, s: 3 }), T = v => ({ v, s: 4 }), N = v => ({ v, s: 5 }), y = list[0].y, nc = 5 + list.length * 2 + (upT ? 1 : 0);
    let L = '', c = nc; while (c) { c--; L = String.fromCharCode(65 + c % 26) + L; c = Math.floor(c / 26); }
    const head = ['Hạng', 'Đơn vị', 'Tiến độ cả năm', ...list.flatMap(x => ['Tháng ' + x.m + (x.live ? ' (tạm tính)' : ''), 'Hạng tháng ' + x.m]), 'Số tháng đạt 100% đảng phí', 'Hạng tháng cao nhất', ...(upT ? ['Tháng tiến bộ nhất (điểm phần trăm)'] : [])];
    const body = rows.map(r => [N(r.rank), { v: r.unit, s: 7 }, { v: r.avg, s: 9 }, ...r.rs.flatMap(q => q ? [{ v: q.avg, s: 6 }, N(q.rank)] : [T('—'), T('—')]), N(r.full), N(r.best), ...(upT ? [T(upT(r))] : [])]);
    return { name: 'Xếp hạng năm ' + y, cols: [8, 44, 13, ...list.flatMap(() => [12, 9]), 15, 13, ...(upT ? [22] : [])], freeze: 5, filter: 'A5:' + L + (5 + rows.length), merges: ['A1:' + L + '1', 'A2:' + L + '2', 'A3:' + L + '3'], heights: { 0: 28, 2: 32, 4: 48 },
      rows: [[{ v: 'BẢNG XẾP HẠNG TIẾN ĐỘ 04 THỦ TỤC HÀNH CHÍNH CẢ NĂM ' + y, s: 1 }], [{ v: scope(list) + (v && v !== 'all' ? ' · ' + vtxt(all, v) : '') + ' · Xuất lúc ' + stamp(), s: 2 }], [{ v: RULE, s: 8 }], [], head.map(H), ...body] };
  }
  const tableXlsx = (list, rows, v) => rptXlsxBlob([tableSheet(list, rows, null, v)]);
  function tablePrint(list, rows, v) {
    const w = window.open('', '_blank'), y = list[0].y; if (!w) { alert('Trình duyệt đang chặn cửa sổ in. Hãy cho phép cửa sổ bật lên rồi thử lại.'); return; }
    w.document.write('<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>bang-xep-hang-nam-' + y + '</title><style>@page{size:A4 ' + (list.length > 4 ? 'landscape' : 'portrait') + ';margin:14mm 12mm}body{margin:0 auto;max-width:1100px;padding:12px;font-family:"Times New Roman",serif;color:#000}h1{margin:0;text-align:center;font-size:15pt;color:#8f0b12}p{margin:4pt 0;text-align:center;font-size:11pt}p.n{font-style:italic;font-size:10pt}table{width:100%;border-collapse:collapse;font-size:' + (list.length > 8 ? 8 : 10) + 'pt}th,td{border:1px solid #9aa5b5;padding:2.5pt 3pt;text-align:center}th{background:#8f0b12;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.l{text-align:left}.s{font-weight:bold}td small{display:block;font-size:.82em;color:#444}tr{break-inside:avoid}thead{display:table-header-group}' + RK_CSS + (v !== 'all' && list.length <= 4 ? '@page{margin:10mm 12mm}body{padding:0}table{line-height:1.12}td,th{padding:1pt 3pt}th.l{width:34%}.yb-t .rk{margin-top:1px;padding:1px 8px}.yb-t .rk.no{height:22px;line-height:22px;padding:0 4px}.yb-t td .bar{display:none}.yb-t tbody tr.g td{padding:2.5pt 6pt!important}' : '') + '</style></head><body><h1>BẢNG XẾP HẠNG CẢ NĂM ' + y + '</h1><p><b>Tiến độ 04 thủ tục hành chính của Đảng trên môi trường điện tử</b></p><p>' + esc(scope(list)) + (v !== 'all' ? ' · ' + vtxt(rows, v) : '') + ' · Xuất lúc ' + stamp() + '</p>' + tableHtml(list, rows, v) + '<p>' + LEGEND + '</p><p class="n">' + RULE + '</p><p class="n">Tổng hợp từ website: https://laocai-tthc.pages.dev/</p></body></html>');
    w.document.close(); setTimeout(() => { w.focus(); w.print(); }, 400);
  }
  const CSS = `.yb-ov{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(10,22,42,.62)}
.yb{display:flex;flex-direction:column;width:min(1240px,100%);max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:hidden;border-radius:16px;background:#fff;color:#172c4a;font:13px "Segoe UI",Arial,sans-serif}
.yb-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 16px;background:linear-gradient(120deg,#6f0c13,#b3111b);color:#fff}
.yb-h>div{flex:1 1 260px;min-width:0}.yb-h h2{margin:0;font-size:17px;color:#fff}.yb-h p{margin:2px 0 0;font-size:12px;color:#ffdfd8}
.yb-h button,.yb-h select,.yb-h input{box-sizing:border-box;height:34px;padding:0 12px;border:0;border-radius:9px;font:700 12.5px "Segoe UI",Arial,sans-serif;background:#fff;color:#243247}.yb-h button{cursor:pointer}.yb-h input{width:170px;font-weight:500}
.yb-h button.x{background:#12875f;color:#fff}.yb-h button.g{background:linear-gradient(110deg,#ffe88a,#e9a61a);color:#4a2f00}.yb-h button:disabled{opacity:.5;cursor:default}
.yb-f{display:flex;flex-wrap:wrap;gap:6px;padding:8px 16px;background:#f3f6fb;border-bottom:1px solid #e1e7f0}.yb-f[hidden]{display:none}.yb-f button{height:32px;padding:0 14px;border:1px solid #cfd8e6;border-radius:999px;background:#fff;color:#243247;font:700 12.5px "Segoe UI",Arial,sans-serif;cursor:pointer}.yb-f button[aria-pressed=true]{background:#14294a;border-color:#14294a;color:#fff}
.yb-w{display:flex;align-items:center;justify-content:center;gap:10px;margin:14px 0 0;color:#243247;font-size:15px}.yb-w i{flex:none;width:18px;height:18px;box-sizing:border-box;border:3px solid #f0d3d5;border-top-color:#b3111b;border-radius:50%;animation:ybspin .9s linear infinite}.yb-w b{color:#b3111b;font-variant-numeric:tabular-nums}.yb-sl{margin:8px 0 0;color:#6b5a1e}@keyframes ybspin{to{transform:rotate(360deg)}}
.yb-b{flex:1;min-height:120px;overflow:auto}.yb-m{padding:36px 16px;text-align:center;color:#5b6b80}.yb-n{margin:0;padding:8px 16px calc(10px + env(safe-area-inset-bottom));border-top:1px solid #e7ebf2;font-size:12px;color:#5b6b80}
.yb table.yb-t{width:100%;border-collapse:separate;border-spacing:0}.yb .yb-t th{position:sticky;top:0;z-index:1;padding:8px 6px;background:#14294a;color:#fff;font-size:11.5px;text-align:center}.yb .yb-t th small{font-weight:500;color:#ffd76a}
.yb .yb-t td{padding:5px 6px;border-bottom:1px solid #e7ebf2;text-align:center;font-variant-numeric:tabular-nums}.yb .yb-t .l{text-align:left}.yb .yb-t td.l{font-weight:700}.yb .yb-t td.s{font-weight:800;color:#b3111b;font-size:14px}.yb .yb-t td small{display:block;font-size:11px;color:#6b7a90}
.yb .yb-t tr[hidden]{display:none}
.yb .yb-t td b{font-weight:800}
.yb-img{position:fixed;inset:0;z-index:2;display:flex;flex-direction:column;gap:10px;padding:12px;background:rgba(10,18,34,.86)}.yb-ib{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px;color:#fff;font:600 13px "Segoe UI",Arial,sans-serif}.yb-ib button,.yb-ib select{height:36px;padding:0 14px;border:0;border-radius:9px;font:700 13px "Segoe UI",Arial,sans-serif;background:#fff;color:#243247;cursor:pointer}.yb-ib button:disabled{opacity:.5}.yb-iv{flex:1;min-height:0;overflow:auto;text-align:center}.yb-iv img{max-width:min(1000px,100%);height:auto;border-radius:8px}
@media(max-width:640px){.yb-ov{padding:0}.yb{height:100vh;height:100dvh;max-height:none;border-radius:0}.yb-h input{flex:1 1 120px;width:auto}}`;
  function openTable() {
    const old = document.getElementById('ybOv'); if (old) old.remove();
    if (!document.getElementById('ybCss')) { const s = document.createElement('style'); s.id = 'ybCss'; s.textContent = CSS + RK_CSS; document.head.appendChild(s); }
    const Y = new Date().getFullYear(), ov = document.createElement('div'); ov.className = 'yb-ov'; ov.id = 'ybOv';
    ov.innerHTML = '<section class="yb" role="dialog" aria-modal="true" aria-label="Bảng xếp hạng cả năm"><header class="yb-h"><div><h2>🏆 Bảng xếp hạng cả năm</h2><p></p></div><input type="search" placeholder="Tìm đơn vị…" aria-label="Tìm đơn vị"><select aria-label="Chọn năm">' + Array.from({ length: Math.max(1, Y - 2025) }, (_, i) => '<option value="' + (Y - i) + '">Năm ' + (Y - i) + '</option>').join('') + '</select><button type="button" data-a="re" title="Đọc lại số mới nhất từ Google Sheets">⟳ Làm mới</button><button type="button" class="x" data-a="xlsx">⬇ Xuất Excel</button><button type="button" class="g" data-a="img">🖼 Xuất ảnh</button><button type="button" data-a="print">🖨 In / Lưu PDF</button><button type="button" data-a="close" aria-label="Đóng">✕</button></header><div class="yb-f" role="group" aria-label="Phạm vi xem" hidden>' + Object.keys(VIEW).map(k => '<button type="button" data-v="' + k + '">' + VIEW[k] + '</button>').join('') + '</div><div class="yb-b"></div><p class="yb-n">' + LEGEND + '<br>' + RULE + '</p></section>';
    document.body.appendChild(ov);
    const $ = q => ov.querySelector(q), body = $('.yb-b'), sub = $('.yb-h p'), sel = $('select'), inp = $('input'), acts = [$('[data-a=xlsx]'), $('[data-a=img]'), $('[data-a=print]')];
    let list = null, rows = null, seq = 0, at = '', busy = false;
    const re = $('[data-a=re]'), hms = () => new Date().toLocaleTimeString('vi-VN', { hour12: false }), sum0 = () => { const x = list.find(q => q.live); return x ? ' · tháng ' + x.m + ': ' + [...x.by.values()].filter(v => v.full).length + ' đơn vị đạt 100% đảng phí' : ''; };
    let view = 'all'; const bf = $('.yb-f');
    /* đang gõ tìm thì tìm trong tất cả đơn vị, xoá ô tìm thì về lại phạm vi đang chọn */
    const filter = () => {
      if (!list) return; const k = normalizeRankingSearch(inp.value), v = k ? 'all' : view;
      if (body.dataset.v !== v) { body.innerHTML = tableHtml(list, rows, v); body.dataset.v = v; body.scrollTop = 0; }
      body.querySelectorAll('tr[data-n]').forEach(t => { t.hidden = !!k && !t.dataset.n.includes(k); });
      bf.hidden = rows.length <= TEN * 2; bf.querySelectorAll('button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === v)); if (b.dataset.v === 'all') b.textContent = 'Tất cả ' + rows.length + ' đơn vị'; if (b.dataset.v === 'full') b.textContent = VIEW.full + ' (' + rows.filter(isFull).length + ')'; });
      sub.textContent = scope(list) + ' · ' + (k ? rows.length + ' đơn vị' : vtxt(rows, v)) + sum0() + ' · cập nhật lúc ' + at;
    };
    const load = async () => {
      const id = ++seq, y = Number(sel.value); list = null; acts.forEach(b => { b.disabled = true; }); sub.textContent = ''; body.dataset.v = '';
      bf.hidden = true; const t0 = Date.now();
      body.innerHTML = '<div class="yb-m">Đang tải số liệu các tháng, có thể mất khoảng 20 giây…<p class="yb-w"><i></i><span>Đã chạy <b>0 giây</b></span></p><p class="yb-sl" hidden>Lâu hơn bình thường do mạng hoặc Google Sheets phản hồi chậm, vui lòng chờ thêm.</p></div>';
      const sec = body.querySelector('.yb-w b'), slow = body.querySelector('.yb-sl');
      const tm = setInterval(() => { if (!sec.isConnected) { clearInterval(tm); return; } const s = Math.floor((Date.now() - t0) / 1000); sec.textContent = s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + s % 60 + ' giây'; if (s >= 30) slow.hidden = false; }, 250);
      try {
        const got = await window.ReportPeriod.yearData(y, true); if (id !== seq) return;
        if (!got) { body.innerHTML = '<p class="yb-m">Năm ' + y + ' chưa có tháng nào đủ số liệu.</p>'; return; }
        list = got; rows = table(list); at = hms(); filter(); keep(y); acts.forEach(b => { b.disabled = false; });
      } catch (e) { console.error(e); if (id === seq) body.innerHTML = '<p class="yb-m">Không tải được số liệu, hãy đóng và mở lại.</p>'; }
    };
    /* dải chạy ngoài Tổng quan dùng luôn số vừa tải */
    const keep = y => { if (y !== Y) return; const o = { y, at: Date.now(), live: list.some(x => x.live), rows: rows.map(r => [r.unit, r.avg]) }; try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) { /* bộ nhớ đầy hoặc bị chặn */ } useItems(o); };
    /* tự đọc lại mỗi 2 phút khi bảng đang mở, giữ nguyên bảng cũ trong lúc tải */
    const renew = async hand => {
      if (busy || !list || (!hand && (document.hidden || ov.querySelector('.yb-img')))) return; const id = seq, y = Number(sel.value); busy = true; re.disabled = true; re.textContent = '⟳ Đang tải…'; let ok = false;
      try { const got = await window.ReportPeriod.yearData(y, true); if (id === seq && got && got.length >= list.length) { const top = body.scrollTop; list = got; rows = table(list); at = hms(); body.dataset.v = ''; filter(); body.scrollTop = top; keep(y); ok = true; } } catch (e) { console.error(e); }
      busy = false; re.textContent = ok ? '✔ Đã cập nhật' : id === seq ? 'Chưa tải được' : '⟳ Làm mới'; setTimeout(() => { if (!busy) { re.disabled = false; re.textContent = '⟳ Làm mới'; } }, 1800);
    };
    const auto = setInterval(() => { if (!ov.isConnected) clearInterval(auto); else renew(false); }, 120000);
    const close = () => { seq++; clearInterval(auto); ov.remove(); window.removeEventListener('keydown', key, true); };
    const key = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); const im = ov.querySelector('.yb-img [data-i=x]'); if (im) im.click(); else close(); } else if (e.key === '/') e.stopPropagation(); };
    window.addEventListener('keydown', key, true);
    sel.onchange = load; inp.oninput = filter;
    bf.onclick = e => { const b = e.target.closest('[data-v]'); if (b) { view = b.dataset.v; inp.value = ''; filter(); } };
    ov.onclick = e => { const b = e.target.closest('[data-a]'), a = e.target === ov ? 'close' : b && b.dataset.a; if (a === 'close') close(); else if (a === 're') { if (list) renew(true); else load(); } else if (a === 'xlsx' && list) rptDownload(tableXlsx(list, rows, view), 'bang-xep-hang-nam-' + list[0].y + (rows.length > TEN * 2 ? VFILE[view] : '') + '.xlsx'); else if (a === 'img' && list) openImage(list, rows, view); else if (a === 'print' && list) tablePrint(list, rows, view); };
    load();
  }
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#tpYear,#yrBar')) openTable(); });

  /* ---------- Dải chạy "Xếp hạng cả năm" dưới dải Đánh giá mức độ hài lòng ----------
     Lần lượt nháy 10 đơn vị đầu; bấm vào mở bảng. Nhớ kết quả 5 phút trên máy để không tải lại mỗi lần mở trang. */
  const LK = 'tthc.xepHangNam.v2';
  let tick = 0, items = null, flash = null, bar = { n: 10, sec: 3.2, title: '', tam: true };
  function mountBar() {
    const fab = document.getElementById('hlFab'); if (!fab || !fab.parentNode) return false;
    let b = document.getElementById('yrBar');
    if (!b) {
      const st = document.createElement('style');
      st.textContent = '#yrBar{display:flex;align-items:center;justify-content:center;gap:12px;box-sizing:border-box;width:calc(100% - 52px);min-height:34px;margin:8px 26px 0;padding:5px 14px;border:1px solid #f2c24b;border-radius:14px;background:linear-gradient(100deg,#7d4300,#b06200 50%,#8f4d00);color:#fff;font:800 13px "Segoe UI",Arial,sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(200,140,20,.28)}#yrBar:hover{filter:brightness(1.05)}#yrBar:focus-visible{outline:3px solid #1d4380;outline-offset:2px}#yrBar .t{flex:none}#yrBar .f{min-width:0;max-width:62%;padding:3px 12px;border-radius:8px;background:rgba(255,255,255,.16);color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#yrBar .f b{color:#fff;font-weight:900}#yrBar .f.go{animation:yrfl 3.2s both}@keyframes yrfl{0%{opacity:0;transform:translateY(7px);background:#b3111b}12%{opacity:1;transform:none;background:#b3111b}28%{background:rgba(255,255,255,.16)}88%{opacity:1}100%{opacity:.15}}@media(max-width:760px){#yrBar{width:calc(100% - 28px);margin:8px 14px 0;flex-direction:column;gap:4px}#yrBar .f{max-width:100%}}@media(prefers-reduced-motion:reduce){#yrBar .f{animation:none!important}}@media print{#yrBar{display:none}}';
      document.head.appendChild(st);
      b = document.createElement('button'); b.type = 'button'; b.id = 'yrBar'; b.title = 'Bấm để xem bảng xếp hạng cả năm';
      b.innerHTML = '<span class="t">🏆 Xếp hạng cả năm</span><span class="f" hidden></span>';
    }
    if (fab.nextSibling !== b) fab.parentNode.insertBefore(b, fab.nextSibling);
    return true;
  }
  function showItem() {
    const f = document.querySelector('#yrBar .f'); if (!f || !items || document.hidden) return;
    const m = Math.min(bar.n, items.rows.length), n = tick % m + 1, [u, a] = items.rows[n - 1]; tick++;
    f.hidden = false; f.style.animationDuration = bar.sec + 's'; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
    f.innerHTML = (n <= 3 ? ['🥇', '🥈', '🥉'][n - 1] + ' ' : '') + '<b>Hạng ' + n + '</b> · ' + esc(u) + ' · ' + pc(a); f.title = u;
  }
  function useItems(o) {
    const old = items; items = o; if (old && JSON.stringify([old.y, old.live, old.rows]) === JSON.stringify([o.y, o.live, o.rows])) return;   // số không đổi: giữ nhịp đang chạy
    paintBar();
  }
  function paintBar() {
    const t = document.querySelector('#yrBar .t'); if (!t || !items) return;
    t.textContent = '🏆 ' + (bar.title || 'Xếp hạng cả năm ' + items.y) + (items.live && bar.tam ? ' (tạm tính)' : '');
    clearInterval(flash); showItem(); flash = setInterval(showItem, bar.sec * 1000);
  }
  /* Quản trị → Điều khiển dải chạy (dai-chay.js) gọi khi cấu hình đổi */
  function setBar(c) { if (['n', 'sec', 'title', 'tam'].some(k => c[k] !== bar[k])) { bar = { n: c.n, sec: c.sec, title: c.title, tam: c.tam }; tick = 0; paintBar(); } }
  let loading = false;
  /* mở trang: hiện ngay số đã nhớ rồi đọc lại; sau đó 2 phút đọc lại một lần như bảng xếp hạng cả năm */
  async function loadItems() {
    if (loading || document.getElementById('ybOv')) return; loading = true;   // bảng đang mở thì bảng tự cập nhật cho dải chạy
    try { await readItems(); } finally { loading = false; }
  }
  async function readItems() {
    if (!items) try { const o = JSON.parse(localStorage.getItem(LK)); if (o && o.y === new Date().getFullYear() && Date.now() - o.at < 300000 && o.rows.length) useItems(o); } catch (e) { /* không đọc được bộ nhớ máy */ }
    const Y = new Date().getFullYear();
    for (const y of [Y, Y - 1]) {   // đầu năm mới chưa có số liệu: hiện kết quả năm trước
      if (y < 2026) continue;
      const list = await window.ReportPeriod.yearData(y, true).catch(() => null); if (!list) { if (items && items.y === y) return; continue; }
      const o = { y, at: Date.now(), live: list.some(x => x.live), rows: table(list).map(r => [r.unit, r.avg]) };
      try { localStorage.setItem(LK, JSON.stringify(o)); } catch (e) { /* bộ nhớ đầy hoặc bị chặn */ }
      return useItems(o);
    }
  }
  let tries = 0, got = false;
  const boot = setInterval(() => {
    tries++; const on = mountBar(), ready = window.ReportPeriod && typeof sheetsLastSyncedAt !== 'undefined' && sheetsLastSyncedAt && window.__m03cur;
    if (on && ready && !got) { got = true; const go = () => loadItems().catch(e => console.error(e)); go(); setInterval(() => { if (!document.hidden) go(); }, 120000); document.addEventListener('visibilitychange', () => { if (!document.hidden && items && Date.now() - items.at > 120000) go(); }); }
    if ((on && got) || tries > 120) { clearInterval(boot); setInterval(mountBar, 3000); }
  }, 1000);
  root.YearSum = { cover, unit, unitSection, province, card, blob, table, openTable, setBar };
})(window);
