/*
 * ĐƠN VỊ TIÊU BIỂU CỦA THÁNG – khung thu gọn đặt ngay trên "Bảng điện tử tiến độ – trực tuyến".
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
    if (first == null) return '<div class="tm-first tm-first-ph" aria-hidden="true"><span class="tf-ic">★</span><span class="tf-tx"><span class="tf-lb">&nbsp;</span><em>&nbsp;</em></span></div>';
    if (!L.length) return '<div class="tm-first tm-first-none"><span class="tf-ic" aria-hidden="true">★</span><span class="tf-tx"><span class="tf-lb">HT đảng phí đầu tiên</span><em>Chưa ghi nhận</em></span></div>';
    const t = tsOf(L[0].when), d = t ? new Date(t) : null,
      at = d ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ngày ' + String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') : '';
    return '<div class="tm-first"><span class="tf-ic" aria-hidden="true">★</span><span class="tf-tx"><span class="tf-lb">HT đảng phí đầu tiên</span><em>' + esc(L[0].unit) + '</em></span>' + (at ? '<small>' + at + '</small>' : '') + '</div>';
  }

  const css = doc.createElement('style');
  css.textContent = '.tm-top3{margin:0 0 14px;padding:0;overflow:hidden;border-radius:14px}' +
    '.tm-top3 .tm-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;padding:11px 18px;border:0;background:linear-gradient(135deg,#6f0c13,#a81d27);color:#fff;font-family:inherit;font-weight:800!important;font-size:12.5px!important;letter-spacing:.06em;cursor:pointer;text-align:left;text-transform:uppercase}' +
    '.tm-top3 .tm-ttl{display:flex;align-items:center;gap:10px;min-width:0}' +
    '@media(max-width:760px){.tm-top3 .tm-toggle{font-size:clamp(9px,2.9vw,12.5px)!important;letter-spacing:.02em}}' +
    '.tm-top3 .tm-ico{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);font-size:14px;flex:none}' +
    '.tm-top3 .tm-sub{display:block;margin-top:2px;font-weight:500;font-size:.8em;letter-spacing:.02em;text-transform:none;opacity:.82}' +
    '.tm-top3 .tm-chev{transition:transform .2s;font-size:18px;opacity:.9}.tm-top3.open .tm-chev{transform:rotate(180deg)}' +
    '.tm-top3 .tm-body{display:none;padding:8px 10px 10px;background:#f5f7fb}.tm-top3.open .tm-body{display:block}' +
    '.tm-top3 .tm-grid{display:grid;grid-template-columns:minmax(0,380px);justify-content:center;gap:10px}' +
    '.tm-top3 .tm-card{position:relative;border:1px solid #e2e7f0;border-radius:12px;background:#fff;padding:0 0 8px;min-width:0;overflow:hidden;box-shadow:0 1px 3px rgba(16,36,70,.06)}' +
    '.tm-top3 .tm-card:before{content:"";display:block;height:3px;background:linear-gradient(90deg,#a81d27,#e0a526)}' +
    '.tm-top3 .tm-card h3{display:flex;align-items:center;justify-content:space-between;margin:0;padding:7px 12px 6px;font-size:var(--tm-fs,13px)!important;color:#1b2a44;letter-spacing:.04em;font-weight:800;text-transform:uppercase;border-bottom:1px solid #eef1f6}' +
    '.tm-top3 .tm-card h3 em{font-style:normal;font-size:.8em;font-weight:700;letter-spacing:.02em;color:#a81d27;background:#fbeaec;border-radius:999px;padding:2px 9px}' +
    '.tm-top3 .tm-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:end;gap:0;margin:8px 10px 0;padding:8px 6px 0;border-radius:10px 10px 0 0;background:#f1f4f9}' +
    '.tm-top3 .tm-row{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px;width:100%;padding:0 3px;border:0;background:none;cursor:pointer;text-align:center;font:inherit;font-size:var(--tm-fs,13px)!important;color:#182b44;min-width:0}' +
    '.tm-top3 .tm-row:nth-child(1){order:2}.tm-top3 .tm-row:nth-child(2){order:1}.tm-top3 .tm-row:nth-child(3){order:3}' +
    '.tm-top3 .tm-row:nth-child(1)::before{content:"🏆";order:0;font-size:18px;line-height:1}' +
    '.tm-top3 .tm-row span.n{order:1;min-width:0;white-space:normal;overflow-wrap:anywhere;line-height:1.25;font-weight:700!important;font-size:.92em!important;color:#7a1018}' +
    '.tm-top3 .tm-row b{order:2;font-variant-numeric:tabular-nums;font-size:1.02em!important;font-weight:800;margin-bottom:6px;padding:1px 10px;border-radius:999px;letter-spacing:.01em;color:#8a5a00;background:#fdf0d0;box-shadow:inset 0 0 0 1px #f0d9a0}' +
    '.tm-top3 .tm-row:nth-child(2) b{color:#3d4654;background:#eceff4;box-shadow:inset 0 0 0 1px #d3d9e3}.tm-top3 .tm-row:nth-child(3) b{color:#9a3b17;background:#fde6dc;box-shadow:inset 0 0 0 1px #f3c4af}' +
    '.tm-top3 .tm-rk{order:3;display:flex;align-items:center;justify-content:center;width:calc(100% + 6px);margin:0 -3px;box-sizing:border-box;font-weight:800}' +
    '.tm-top3 .tm-rk.r1{height:44px;background:#ef9f27;color:#412402;font-size:20px;border-radius:8px 8px 0 0}' +
    '.tm-top3 .tm-rk.r2{height:32px;background:#b4b2a9;color:#2c2c2a;font-size:16px;border-radius:8px 0 0 0;border-right:1px solid #fff}' +
    '.tm-top3 .tm-rk.r3{height:24px;background:#f0997b;color:#4a1b0c;font-size:14px;border-radius:0 8px 0 0;border-left:1px solid #fff}' +
    '.tm-top3 .tm-row:hover .tm-rk{filter:brightness(.95)}' +
    '.tm-top3 .tm-bar{display:none}' +
    '.tm-top3 .tm-stage{display:flex;align-items:center;justify-content:center;gap:10px}.tm-top3 .tm-stage .tm-grid{flex:0 1 380px;width:380px;max-width:100%}' +
    '.tm-top3 .tm-wr{position:relative;flex:none;width:150px;filter:drop-shadow(0 2px 3px rgba(122,82,0,.22))}.tm-top3 .tm-wr img{display:block;width:100%;height:auto}' +
    '.tm-top3 .tm-wr span{position:absolute;left:0;right:0;text-align:center;font-weight:800;color:#6b4500;text-shadow:0 1px 0 rgba(255,244,191,.75)}.tm-top3 .tm-wr .lbl{top:33%;font-size:9px;letter-spacing:1.2px}.tm-top3 .tm-wr .num{top:41%;font-size:36px;line-height:1.1}' +
    '@media(max-width:900px){.tm-top3 .tm-wr{display:none}}' +
    '.tm-top3 .tm-card[hidden]{display:none}.tm-top3 .tm-sel{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0 0 8px}' +
    '.tm-top3 .tm-pick{display:inline-flex;align-items:center;gap:8px;font-size:var(--tm-fs,13px)!important;font-weight:700;color:#44566f}' +
    '.tm-top3 .tm-pick select{font:inherit;font-weight:700;color:#a81d27;padding:4px 30px 4px 12px;border-radius:999px;border:1px solid #e2e7f0;background:#fff;cursor:pointer;min-width:170px}' +
    '.tm-top3 .tm-first{min-height:44px;box-sizing:border-box;margin:6px 10px 0!important;padding:5px 10px!important}.tm-top3 .tm-first-ph{visibility:hidden}.tm-top3 .tm-first-none{background:#f4f6fa;border-color:#e2e7f0;color:#6b7a90}.tm-top3 .tm-first-none .tf-ic{background:#c3ccd9}.tm-top3 .tm-first-none .tf-lb{color:#8a96a8}.tm-top3 .tm-first-none em{color:#6b7a90;font-weight:600}' +
    '.tm-top3 .tm-card{display:flex;flex-direction:column}.tm-top3 .tm-card .tm-list{flex:1 1 auto}' +
    '.tm-top3 .tm-ph{cursor:default;pointer-events:none}.tm-top3 .tm-ph .n,.tm-top3 .tm-ph b{color:#9aa6b6!important;font-weight:600}.tm-top3 .tm-row.tm-ph b{background:none!important;box-shadow:none!important;padding:0;margin-bottom:5px}.tm-top3 .tm-ph .tm-rk{background:#e6eaf1!important;color:#9aa6b6!important;border:1px dashed #c3ccd9;border-bottom:0}.tm-top3 .tm-hg{order:0;display:block;width:22px;height:28px;margin:0 auto 2px;animation:tmHgFlip 4s ease-in-out infinite}.tm-top3 .tm-hg .st{animation:tmHgTop 4s linear infinite}.tm-top3 .tm-hg .sb{animation:tmHgBot 4s linear infinite}.tm-top3 .tm-hg .sm{stroke:#e0a526;stroke-width:1.2;stroke-dasharray:1.6 1.8;animation:tmHgStream .5s linear infinite}@keyframes tmHgFlip{0%,86%{transform:rotate(0)}100%{transform:rotate(180deg)}}@keyframes tmHgTop{0%{transform:translateY(0)}84%,100%{transform:translateY(11px)}}@keyframes tmHgBot{0%{transform:translateY(0)}84%,100%{transform:translateY(-11px)}}@keyframes tmHgStream{to{stroke-dashoffset:-3.4}}@media(prefers-reduced-motion:reduce){.tm-top3 .tm-hg,.tm-top3 .tm-hg .st,.tm-top3 .tm-hg .sb,.tm-top3 .tm-hg .sm{animation:none}}.tm-top3 .tm-row.tm-ph:nth-child(1)::before{display:none}.tm-top3 .tm-card.tm-pend h3 em{background:#e3f4ee;color:#0b7a63}' +
    '.tm-top3 .tm-first{display:flex;align-items:center;gap:10px;margin:10px 14px 0;padding:8px 10px;border-radius:9px;background:#fff8e6;border:1px solid #f0dca4;font-size:var(--tm-fs,13px)!important;line-height:1.3;color:#5b3a00}' +
    '.tm-top3 .tm-first .tf-ic{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:#f4c542;color:#fff;font-size:13px;flex:none}' +
    '.tm-top3 .tm-first .tf-tx{min-width:0;display:flex;flex-direction:column;gap:1px}.tm-top3 .tm-first .tf-lb{font-size:.78em;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#8a6a1c}' +
    '.tm-top3 .tm-first em{font-style:normal;font-weight:800;color:#8f0b12;overflow-wrap:anywhere}.tm-top3 .tm-first small{margin-left:auto;flex:none;font-size:.82em;font-weight:700;color:#7a5a0a;background:#fdeebc;border-radius:999px;padding:2px 9px;white-space:nowrap}' +
    '.tm-top3 .tm-note{margin:8px 14px 0;font-size:11px;color:#7a6a3c}.tm-top3 .tm-msg{padding:12px 14px;color:#44566f;font-size:13px}';
  doc.head.appendChild(css);

  const box = doc.createElement('section');
  box.className = 'panel tm-top3'; box.id = 'tmTop3';
  box.setAttribute('aria-label', 'Đơn vị tiêu biểu của tháng');
  box.innerHTML = '<button type="button" class="tm-toggle" aria-expanded="false" aria-controls="tmBody"><span class="tm-ttl"><span class="tm-ico" aria-hidden="true">🏆</span><span>Đơn vị tiêu biểu của tháng<span class="tm-sub">Top 3 theo tiến độ bình quân 04 thủ tục</span></span></span><span class="tm-chev" aria-hidden="true">⌄</span></button><div class="tm-body" id="tmBody"><div class="tm-msg">Bấm để xem.</div></div>';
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
    const [st, m03, t100, end] = await Promise.all([
      root.DuesRanking && root.DuesRanking.stats ? root.DuesRanking.stats(k).catch(() => null) : Promise.resolve(null),
      load03(k),
      root.DuesRanking && root.DuesRanking.doneTimes ? root.DuesRanking.doneTimes(k).catch(() => null) : Promise.resolve(null),
      root.ReportPeriod && root.ReportPeriod.monthEnd ? root.ReportPeriod.monthEnd(k).catch(() => null) : Promise.resolve(null)   // cán bộ, hướng dẫn, tài khoản theo ngày cuối tháng
    ]);
    const rates = st ? new Map([...st].map(([n, v]) => [n, Math.round(v.rate * 100) / 100])) : null;
    let out = null;
    if (rates || m03) {
      const rows = new Map(), ov = {}, skip = {};
      data.procedures.forEach(p => {
        skip[p.id] = p.kind === 'fee' ? !rates : !m03;
        const um = p.kind === 'case' ? m03 && m03[p.id] : null;
        p.units.forEach(u => {
          const unit = String(u.unit || '').trim(); if (!unit) return;
          let v = null, f = null; const e0 = end && end.get(p.id) && end.get(p.id).get(Number(u.id)) || {};
          if (p.kind === 'fee') { if (rates) { const rt = rates.get(NF(unit)); f = Object.assign({}, e0, { collected: (rt == null ? 0 : rt) + '%' }); v = progress(p, Object.assign({}, u, f)); } }
          else if (m03) { const a = (um && um.get(NF(unit))) || [0, 0, 0], rc = a[0] + a[1] + a[2]; f = Object.assign({}, e0, { received: rc, total: rc, processed: a[2], need: rc - a[1], done: a[2] }); v = progress(p, Object.assign({}, u, f)); }
          if (v == null) return;
          (ov[p.id] || (ov[p.id] = new Map())).set(unit, f);
          const r = rows.get(unit) || { unit, sum: 0, n: 0 }; r.sum += v; r.n++; rows.set(unit, r);
        });
      });
      const tv = u => { const v = t100 && t100.get(NF(u)); return v > 0 ? v : Infinity; }, tc = (a, b) => { const x = tv(a), y = tv(b); return x === y ? 0 : x < y ? -1 : 1; };
      /* Xếp hạng: tiến độ (so theo số hiển thị) → đạt 100% đảng phí sớm hơn → nhiều đảng viên đã nộp hơn → nhiều tiền hơn; bằng hết thì đồng hạng */
      const sOf = u => (st && st.get(NF(u))) || { dn: 0, nop: 0 }, q = r => pctN(r.avg * 100);
      const cmp = (a, b) => q(b) - q(a) || tc(a.unit, b.unit) || sOf(b.unit).dn - sOf(a.unit).dn || sOf(b.unit).nop - sOf(a.unit).nop;
      const list = [...rows.values()].map(r => ({ unit: r.unit, avg: r.n ? r.sum / r.n : 0 })).filter(r => r.avg > 0)
        .sort((a, b) => cmp(a, b) || a.unit.localeCompare(b.unit, 'vi'));
      list.forEach((r, i) => { r.rank = i && !cmp(list[i - 1], r) ? list[i - 1].rank : i + 1; });
      const third = list[2], grp = third ? list.filter(x => x.rank === third.rank) : [], inPod = grp.filter(x => list.indexOf(x) < 3).length;
      const tie = grp.length > inPod || (grp.length > 1 && grp.length <= 8) ? grp : [];
      out = { key: k, rows: list.map(r => ({ unit: r.unit, average: r.avg })), ov, skip, top: list.slice(0, 3), tie: tie.length > 1 && tie.length <= 12 ? tie.map(x => x.unit) : [], tieRank: third ? third.rank : 0, partial: !(rates && m03), note: !m03 ? 'Chỉ tính theo thu nộp đảng phí (chưa có số liệu 03 thủ tục của tháng này).' : !rates ? 'Chỉ tính theo 03 thủ tục (chưa có số liệu đảng phí của tháng này).' : '' };
    }
    cache.set(k, out); return out;
  }

  function cardHTML(k, r, first) {
    const t = '<h3><span>Tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4) + '</span><em>Top 3</em></h3>';
    if (!r || !r.top.length) return '<div class="tm-card" data-k="' + k + '">' + t + '<div class="tm-msg">Chưa có số liệu.</div>' + firstLine(k, first) + '</div>';
    return '<div class="tm-card" data-k="' + k + '">' + t + '<div class="tm-list">' + r.top.map((x, i) => '<button type="button" class="tm-row" data-k="' + k + '" data-unit="' + esc(x.unit) + '" title="' + esc(x.unit) + '"><span class="tm-rk r' + (i + 1) + '" aria-label="Hạng ' + (x.rank || i + 1) + '">' + (x.rank || i + 1) + '</span><span class="n">' + esc(x.unit) + '</span><b>' + pct(x.avg) + '</b><span class="tm-bar" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, x.avg * 100)).toFixed(1) + '%"></i></span></button>').join('') + '</div>' + (r.tie && r.tie.length ? '<p class="tm-note">Đồng hạng ' + r.tieRank + ' (' + r.tie.length + ' đơn vị): ' + esc(r.tie.join(', ')) + '.</p>' : '') + (r.note ? '<p class="tm-note">' + esc(r.note) + '</p>' : '') + firstLine(k, first) + '</div>';
  }

  function wreath(num) {
    return '<div class="tm-wr" aria-hidden="true"><img src="wreath-medal.webp?v=1" alt="" width="338" height="301" decoding="async"><span class="lbl">THÁNG</span><span class="num">' + num + '</span></div>';
  }

  function pendHTML(k, first) {
    const t = '<h3><span>Tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4) + '</span><em>Đang diễn ra</em></h3>';
    const HG = '<svg class="tm-hg" viewBox="0 0 24 30" aria-hidden="true" focusable="false"><defs><clipPath id="tmHgC"><path d="M5 3H19C19 10 14 12 12 15C14 18 19 20 19 27H5C5 20 10 18 12 15C10 12 5 10 5 3Z"/></clipPath></defs><g clip-path="url(#tmHgC)"><svg x="0" y="0" width="24" height="15" viewBox="0 0 24 15"><rect class="st" x="4" y="4" width="16" height="11" fill="#e0a526"/></svg><svg x="0" y="15" width="24" height="15" viewBox="0 15 24 15"><rect class="sb" x="4" y="26" width="16" height="11" fill="#e0a526"/></svg><line class="sm" x1="12" y1="15" x2="12" y2="27"/></g><path d="M5 3H19C19 10 14 12 12 15C14 18 19 20 19 27H5C5 20 10 18 12 15C10 12 5 10 5 3Z" fill="rgba(255,255,255,.35)" stroke="#a87400" stroke-width="1.2" stroke-linejoin="round"/><rect x="3" y="1" width="18" height="2.2" rx="1" fill="#a87400"/><rect x="3" y="26.8" width="18" height="2.2" rx="1" fill="#a87400"/></svg>';
    const ph = [1, 2, 3].map(i => '<div class="tm-row tm-ph">' + (i === 1 ? HG : '') + '<span class="tm-rk r' + i + '" aria-label="Hạng ' + i + '">' + i + '</span><span class="n">Chờ chốt</span><b>—</b></div>').join('');
    return '<div class="tm-card tm-pend" data-k="' + k + '" data-pend="1">' + t + '<div class="tm-list">' + ph + '</div>' + firstLine(k, first) + '</div>';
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
    body.innerHTML = '<div class="tm-sel" id="tmSel"></div><div class="tm-stage"><div id="tmWrL"></div><div class="tm-grid" id="tmGrid"></div><div id="tmWrR"></div></div>';
    const grid = body.querySelector('#tmGrid'), selBox = body.querySelector('#tmSel');
    const pend = /^\d{4}-\d{2}$/.test(cur) && cur >= '2026-10' ? cur : '';
    grid.innerHTML = (pend ? pendHTML(pend, null) : '') + keys.map(k => '<div class="tm-card" data-k="' + k + '"><h3>THÁNG ' + (+k.slice(5)) + '/' + k.slice(0, 4) + '</h3><div class="tm-msg">Đang tải…</div></div>').join('');
    const allKeys = (pend ? [pend] : []).concat(keys);
    let sel = allKeys[0];
    const applySel = () => {
      grid.querySelectorAll('.tm-card').forEach(c => { c.hidden = c.dataset.k !== sel; });
      const sl = selBox.querySelector('select'); if (sl) sl.value = sel;
      body.querySelectorAll('.tm-wr .num').forEach(n => { n.textContent = +sel.slice(5); });
    };
    selBox.innerHTML = '<label class="tm-pick">Xem tháng khác<select aria-label="Chọn tháng">' + allKeys.map(k => '<option value="' + k + '">Tháng ' + (+k.slice(5)) + '/' + k.slice(0, 4) + (k === pend ? ' (hiện tại)' : '') + '</option>').join('') + '</select></label>';
    selBox.addEventListener('change', e => { if (e.target.tagName !== 'SELECT') return; sel = e.target.value; applySel(); });
    if (allKeys.length < 2) selBox.hidden = true;
    body.querySelector('#tmWrL').outerHTML = wreath(+allKeys[0].slice(5));
    body.querySelector('#tmWrR').outerHTML = wreath(+allKeys[0].slice(5));
    applySel();
    let i = 0;
    const worker = async () => {
      while (i < keys.length) {
        const k = keys[i++];
        let r = null, first = []; try { [r, first] = await Promise.all([compute(k), loadFirst()]); } catch (e) { r = null; }
        const el = grid.querySelector('[data-k="' + k + '"]'); if (el) { el.outerHTML = cardHTML(k, r, first); applySel(); }
      }
    };
    if (pend) loadFirst().then(f => { const el = grid.querySelector('[data-pend="1"]'); if (el) { el.outerHTML = pendHTML(pend, f); applySel(); } }).catch(() => {});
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
