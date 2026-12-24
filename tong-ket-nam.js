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
    paras.push('Thứ hạng cao nhất: «hạng ' + s.best + '/' + s.bestIn[0].x.total + '» (' + months(s.bestIn) + ').');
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
    lines.push(f.length ? 'Có «' + f.length + '/' + ranking.length + ' đơn vị» hoàn thành 100% thu đảng phí ở cả ' + n + ' tháng: ' + f.map(s => s.name).join('; ') + '.' : 'Chưa có đơn vị nào hoàn thành 100% thu đảng phí ở cả ' + n + ' tháng.');
    if (list.some(x => x.live)) lines.push('Tháng đang chạy là số tạm tính.');
    return {
      lines, title: 'Tổng kết năm ' + list[0].y + ' theo đơn vị' + (n < 12 ? ' (số liệu ' + cover(list) + ')' : ''),
      head: ['Thứ tự', 'Đơn vị', 'Thứ hạng cao nhất', 'Đạt ở tháng', 'Tháng tiến bộ nhất', 'Mức tăng (điểm phần trăm)', 'Số tháng đạt 100% đảng phí', 'Tiến độ tháng gần nhất'],
      rows: all.map((s, i) => [i + 1, s.name, s.best, s.bestIn.map(r => r.x.m).join(', '), s.up ? 'Tháng ' + s.up.x.m : '—', s.up ? pt(s.up.d) : '—', s.full.length + '/' + s.rows.length, pc(s.last.avg)]),
      w: [700, 4600, 1300, 1500, 1600, 1700, 1800, 1700]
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
    F(600, 26); T('HỆ THỐNG THEO DÕI THỦ TỤC HÀNH CHÍNH', 195, 92, '#ffe9b8'); T('TRONG ĐẢNG · TỈNH ỦY LÀO CAI', 195, 128, '#ffe9b8');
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
  root.YearSum = { cover, unit, unitSection, province, card, blob };
})(window);
