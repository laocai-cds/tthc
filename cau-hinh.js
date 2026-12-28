/*
 * Cấu hình trang (Quản trị → Nội dung & đơn vị → Cấu hình trang). Dùng chung cho mọi người xem, lưu trong khóa bars.site
 * cùng chỗ với cấu hình dải chạy (dai-chay.js: BarStore). Chỉ lưu phần KHÁC mặc định:
 *   al: ngưỡng cảnh báo hồ sơ tồn · bl: khối ẩn + thứ tự trên Tổng quan · ng: ngưỡng khen, nhắc · lh: liên hệ, chân trang (st: màu c, cỡ s, phông f từng dòng; bg: nền chân trang)
 * Công thức chấm điểm cố ý KHÔNG đưa vào đây (nằm ở cả trang và Apps Script, đổi một nơi là lệch số).
 */
(function () {
  'use strict';
  const NUMS = {
    al: { rate: [1, 1, 100, 'Tỷ lệ hồ sơ bị từ chối từ (%)'], min: [1, 1, 999, 'Chỉ tính khi tiếp nhận từ (hồ sơ)'], days: [3, 1, 365, 'Hồ sơ tồn quá (ngày)'], pend: [1, 1, 999, 'Còn hồ sơ chưa xong từ (cộng 3 thủ tục, cả tháng trước)'] },
    ng: { lead: [50, 1, 100, 'Đơn vị dẫn đầu, hai thủ tục chuyển sinh hoạt: từ (%)'], cu: [90, 1, 100, 'Đơn vị dẫn đầu, nhận xét nơi cư trú: từ (%)'], praise: [50, 1, 99, 'Biểu dương khi tiến độ bình quân trên (%)'], low: [20, 1, 100, 'Cần đôn đốc khi một thủ tục dưới (%)'], n: [10, 3, 15, 'Số đơn vị trong bảng tiến độ thấp nhất'] }
  };
  const LH = { sys: ['Hệ thống theo dõi thủ tục hành chính trong Đảng', 80, 'Tên hệ thống (chân trang)'], by: ['Mr. Dũng', 50, 'Người thiết kế, liên hệ'], org: ['Phòng CĐS-CY · Văn phòng Tỉnh ủy Lào Cai', 90, 'Đơn vị công tác (chân trang)'], phone: ['0826066007', 15, 'Điện thoại, Zalo (để trống thì ẩn nút gọi)'] };
  /* kiểu chữ từng dòng: [màu, cỡ, độ đậm] mặc định và chỗ hiện trên trang */
  const ST = { sys: ['#14294a', 14, 800, '.pf-brand b'], by: ['#9b0f1a', 15, 850, '.pf-dev b'], org: ['#3b4a60', 12, 600, '.pf-dev span'], phone: ['#b4151f', 13, 800, '#adpContact a'] }, BG = '#fdf9f5', SMIN = 10, SMAX = 36;
  /* phông: [tên hiện, font-family, tên trên Google Fonts (chỉ tải khi được chọn)] */
  const FONT = { ro: ['Roboto', 'Roboto,Arial,sans-serif', 'Roboto:wght@400;700;800'], bv: ['Be Vietnam Pro', '"Be Vietnam Pro",Arial,sans-serif', 'Be+Vietnam+Pro:wght@400;600;800'], mo: ['Montserrat', 'Montserrat,Arial,sans-serif', 'Montserrat:wght@400;600;800'], ar: ['Arial', 'Arial,sans-serif'], ta: ['Tahoma', 'Tahoma,Arial,sans-serif'], ti: ['Times New Roman', '"Times New Roman",Times,serif'], no: ['Noto Serif (có chân)', '"Noto Serif",Georgia,serif', 'Noto+Serif:wght@400;600;800'], lo: ['Lora (mềm mại)', 'Lora,Georgia,serif', 'Lora:wght@400;600;700'], da: ['Dancing Script (viết tay)', '"Dancing Script",cursive', 'Dancing+Script:wght@400;600;700'] };
  const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '';
  /* nền chân trang tối: dòng nào chưa chọn màu thì dùng chữ sáng cho đọc được */
  const TOI = { sys: '#ffffff', by: '#ffe08a', org: '#f3e9dc' }, toi = c => !!c && (parseInt(c.slice(1, 3), 16) * 299 + parseInt(c.slice(3, 5), 16) * 587 + parseInt(c.slice(5, 7), 16) * 114) / 1000 < 135;
  function needFont(k) {
    const f = FONT[k]; if (!f || !f[2] || document.getElementById('scF-' + k)) return;
    const l = document.createElement('link'); l.id = 'scF-' + k; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + f[2] + '&display=swap'; document.head.appendChild(l);
  }
  const stCss = (x, big) => (x.c ? 'color:' + x.c + '!important;' : '') + (x.s ? 'font-size:' + (big ? x.s + 'px' : 'min(' + x.s + 'px,7vw)') + '!important;' : '') + (x.f ? 'font-family:' + FONT[x.f][1] + '!important;' : '');
  const BLK = { hero: ['Khung đầu trang', '.content>.hero'], tm: ['Đơn vị tiêu biểu của tháng', '#tmRow'], mkb: ['Bảng điện tử tiến độ', '.content>.mkb'], cards: ['Các nút màu số liệu', '#cards,html body #kpiBoard,html body #panelTiles'], hl: ['Mức độ hài lòng', '#hlCard'] };
  const SUB = { map: ['Bản đồ tiến độ', '.hero>.hero-live'], low: ['Bảng đơn vị tiến độ thấp nhất', '#heroLow'], t1: ['Top 03 triển khai 04 thủ tục', '#leaderboard'], t2: ['Top 03 thu đảng phí', '#top3Dues'], t3: ['Top 03 thu tiền cao nhất', '#top3Money'] };
  /* các nhóm xếp được thứ tự: khối lớn, hàng đầu của khung đầu trang, ba bảng Top 03 */
  const GR = { ord: Object.keys(BLK), dau: ['map', 'low'], top: ['t1', 't2', 't3'] }, grOf = k => Object.keys(GR).find(g => GR[g].includes(k));
  const ORD = GR.ord, KEYS = ORD.concat(Object.keys(SUB));
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

  function clean(s) {
    s = s && typeof s === 'object' ? s : {}; const o = { al: {}, ng: {}, bl: {}, lh: {} };
    ['al', 'ng'].forEach(g => Object.keys(NUMS[g]).forEach(k => { const d = NUMS[g][k], v = Math.round(Number((s[g] || {})[k])); o[g][k] = v >= d[1] && v <= d[2] ? v : d[0]; }));
    const b = s.bl || {}; o.bl.hide = (Array.isArray(b.hide) ? b.hide : []).filter((k, i, a) => KEYS.includes(k) && a.indexOf(k) === i);
    Object.keys(GR).forEach(g => { const L = GR[g], od = (Array.isArray(b[g]) ? b[g] : []).filter((k, i, a) => L.includes(k) && a.indexOf(k) === i); o.bl[g] = od.concat(L.filter(k => !od.includes(k))); });
    Object.keys(LH).forEach(k => { const v = (s.lh || {})[k]; o.lh[k] = typeof v === 'string' ? v.trim().slice(0, LH[k][1]) : LH[k][0]; });
    o.lh.phone = o.lh.phone.replace(/\D/g, ''); o.lh.st = {}; const g = hex((s.lh || {}).bg); o.lh.bg = g === BG ? '' : g;
    Object.keys(ST).forEach(k => { const x = ((s.lh || {}).st || {})[k] || {}, c = hex(x.c), z = Math.round(Number(x.s)); o.lh.st[k] = { c: c === ST[k][0] ? '' : c, s: z >= SMIN && z <= SMAX && z !== ST[k][1] ? z : 0, f: FONT[x.f] ? x.f : '' }; });
    return o;
  }
  /* chỉ giữ phần khác mặc định cho gọn chỗ lưu */
  function pack(o) {
    const r = {}; ['al', 'ng'].forEach(g => Object.keys(NUMS[g]).forEach(k => { if (o[g][k] !== NUMS[g][k][0]) (r[g] || (r[g] = {}))[k] = o[g][k]; }));
    Object.keys(LH).forEach(k => { if (o.lh[k] !== LH[k][0]) (r.lh || (r.lh = {}))[k] = o.lh[k]; });
    Object.keys(ST).forEach(k => { const x = o.lh.st[k], y = {}; ['c', 's', 'f'].forEach(q => { if (x[q]) y[q] = x[q]; }); if (Object.keys(y).length) { r.lh = r.lh || {}; (r.lh.st || (r.lh.st = {}))[k] = y; } }); if (o.lh.bg) (r.lh || (r.lh = {})).bg = o.lh.bg;
    if (o.bl.hide.length) (r.bl = r.bl || {}).hide = o.bl.hide; Object.keys(GR).forEach(g => { if (o.bl[g].join() !== GR[g].join()) (r.bl = r.bl || {})[g] = o.bl[g]; }); return r;
  }
  const phoneText = p => p.length === 10 ? p.slice(0, 4) + '.' + p.slice(4, 7) + '.' + p.slice(7) : p;

  /* ---------- áp dụng lên trang ---------- */
  let last = JSON.stringify(clean(null)), lastNg = JSON.stringify(clean(null).ng); /* đang mặc định thì không đụng gì tới trang */
  function apply(s) {
    const o = clean(s), sig = JSON.stringify(o); if (sig === last) return; last = sig;
    /* 1. cảnh báo hồ sơ tồn */
    window.ALERT_CFG = o.al; if (window.AlertTon && AlertTon.setCfg) AlertTon.setCfg(o.al);
    /* 2. khối trên Tổng quan */
    let st = document.getElementById('siteCfgCss'); if (!st) { st = document.createElement('style'); st.id = 'siteCfgCss'; document.head.appendChild(st); }
    const H = o.bl.hide, all = Object.assign({}, BLK, SUB), noMap = H.includes('map'), noLow = H.includes('low');
    let css = H.map(k => 'html body ' + all[k][1] + '{display:none!important}').join('');
    if (['t1', 't2', 't3'].every(k => H.includes(k))) css += 'html body .hero>.leaderboard-pair{display:none!important}';
    if (noMap || noLow) css += '@media(min-width:901px){html body .app .content>.heading.hero{grid-template-columns:' + (noMap && noLow ? 'minmax(0,1fr)' : 'minmax(auto,.8fr) minmax(0,1.6fr)') + '!important}html body .app .content>.heading.hero>.hv{grid-column:' + (noMap ? 2 : 3) + '!important}}';
    if (o.bl.dau[0] === 'low') css += 'html body .content>.hero>.hero-main{order:-3}html body .content>.hero>#heroLow{order:-2}html body .content>.hero>.hero-live{order:-1}' + (noMap || noLow ? '' : '@media(min-width:901px){html body .app .content>.heading.hero>.hero-live{grid-column:3!important}html body .app .content>.heading.hero>.hv{grid-column:2!important}}');
    if (o.bl.top.join() !== GR.top.join()) css += o.bl.top.map((k, i) => 'html body .hero>.leaderboard-pair>' + SUB[k][1] + '{order:' + (i + 1) + '}').join('');
    if (o.bl.ord.join() !== ORD.join()) css += 'html body .content{display:flex!important;flex-direction:column}html body .content>*{min-width:0;max-width:100%;flex:none;order:50}' + o.bl.ord.map((k, i) => 'html body ' + BLK[k][1].split(',').join('{order:' + (i + 1) + '}') + '{order:' + (i + 1) + '}').join('') + 'html body #sourceLine{order:90}html body .content>.page-footer{order:91}';
    Object.keys(ST).forEach(k => { const x = Object.assign({}, o.lh.st[k]); needFont(x.f); if (!x.c && TOI[k] && toi(o.lh.bg)) x.c = TOI[k]; const c = stCss(x); if (c) css += 'html body ' + ST[k][3] + '{' + c + '}'; }); if (o.lh.bg) css += 'html body .pf-in{background:' + o.lh.bg + '!important}' + (toi(o.lh.bg) ? 'html body .pf-dev small{color:#f2c24b!important}' : '');
    st.textContent = css;
    /* 3. ngưỡng khen, nhắc: hàm ng() trong index.html đọc window.NGUONG */
    window.NGUONG = o.ng; const hd = document.querySelector('#heroLow .hv-head>span'); if (hd && hd.firstChild && hd.firstChild.nodeType === 3) hd.firstChild.nodeValue = '⚠️ ' + o.ng.n + ' đơn vị tiến độ thấp nhất ';
    const hl = document.getElementById('heroLow'); if (hl) hl.setAttribute('aria-label', o.ng.n + ' đơn vị có tiến độ thấp nhất');
    const ns = JSON.stringify(o.ng), chg = ns !== lastNg; lastNg = ns;
    if (chg && typeof data !== 'undefined' && data && data.procedures && typeof renderOverview === 'function') { try { renderOverview(); } catch (e) { console.error(e); } }
    window.dispatchEvent(new Event('resize'));
    /* 4. liên hệ, chân trang */
    window.LIENHE = Object.assign({}, o.lh, { phoneText: phoneText(o.lh.phone) });
    const T = (q, v) => { const e = document.querySelector(q); if (e) e.textContent = v; };
    T('.pf-brand b', o.lh.sys); T('.pf-dev b', o.lh.by); T('.pf-dev span', o.lh.org);
    const c = document.getElementById('adpContact'), p = o.lh.phone, pt = phoneText(p); if (c) c.innerHTML = '<b>Liên hệ: ' + esc(o.lh.by) + '</b>' + (p ? ' · ĐT/Zalo: <a href="tel:' + p + '">' + pt + '</a>' : '');
    const z = document.querySelector('.adp-foot a.adp-btn:not(.pri)'), g = document.querySelector('.adp-foot a.adp-btn.pri');
    if (z) { z.hidden = !p; z.style.display = p ? '' : 'none'; z.href = 'https://zalo.me/' + p; } if (g) { g.hidden = !p; g.style.display = p ? '' : 'none'; g.href = 'tel:' + p; g.textContent = '📞 Gọi ' + pt; }
  }
  window.SiteCfg = { apply, clean };

  /* ---------- cửa sổ cấu hình ---------- */
  const TABS = { al: '🔴 Cảnh báo tồn', bl: '🧩 Khối Tổng quan', ng: '🎯 Ngưỡng khen, nhắc', lh: '☎️ Liên hệ' };
  const NOTE = { al: 'Đơn vị vào danh sách cảnh báo khi chạm MỘT trong các mức dưới đây.', bl: 'Nắm ⠿ rồi kéo thả để đổi vị trí (hoặc bấm ▲ ▼). Bỏ tích để ẩn. Ẩn chỉ là không hiện trên Tổng quan, số liệu vẫn giữ nguyên.', ng: 'Áp dụng cho cả báo cáo của các tháng trước. Không làm thay đổi điểm hay thứ hạng của đơn vị.', lh: 'Hiện ở chân trang và cửa sổ giới thiệu thiết kế website. Mỗi dòng chọn được phông, cỡ và màu chữ riêng.' };
  const CSS = '#scOv{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,25,40,.5)}#scBox{box-sizing:border-box;width:min(660px,100%);max-height:96vh;max-height:96dvh;overflow:auto;padding:16px 20px 0;border-radius:16px;background:#fff;color:#26354d;font:14px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}#scBox h3{margin:0 0 10px;font-size:18px}#scTabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}#scTabs button{flex:1 1 auto;height:36px;padding:0 10px;border:1px solid #d7dee8;border-radius:9px;background:#f6f8fb;color:#44536b;font:700 12.5px "Segoe UI",Arial,sans-serif;cursor:pointer}#scTabs button[aria-selected=true]{border-color:#14294a;background:#14294a;color:#fff}#scBox p{margin:0 0 12px;font-size:13px;color:#5d6b82}#scBody{min-height:230px}' +
    '#scBody .f{display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:12px;align-items:center;margin:0 0 9px;font-size:13.5px;font-weight:600}#scBody .f.w{grid-template-columns:1fr;gap:3px;margin:0 0 5px}#scPv{margin:0 0 12px;padding:12px 16px;border:1px solid #ece4dc;border-radius:12px;font-family:"Segoe UI",Arial,sans-serif;line-height:1.35;overflow-wrap:anywhere}#scPv div+div{margin-top:3px}#scBody .st{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 14px;font-size:12.5px;font-weight:600;color:#5d6b82}#scBody .st label{display:flex;align-items:center;gap:6px}#scBody .st select,#scBody .st input[type=number]{height:32px;box-sizing:border-box;padding:0 7px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;color:#26354d;font:600 13px "Segoe UI",Arial,sans-serif}#scBody .st select{max-width:190px}#scBody .st input[type=number]{width:62px}#scBody .st input.er{border-color:#b01218;background:#fff2f1}#scBody .st input[type=color]{width:42px;height:32px;padding:2px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;cursor:pointer}#scBody .st button{height:32px;padding:0 10px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;color:#1c57a8;font:700 12px "Segoe UI",Arial,sans-serif;cursor:pointer}#scBody .f small{display:block;font-weight:500;color:#6b7a90}#scBody .f input{box-sizing:border-box;width:100%;height:36px;padding:0 10px;border:1px solid #c9d3e0;border-radius:8px;font:600 14px "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d}#scBody .f input.er{border-color:#b01218;background:#fff2f1}' +
    '#scBody .b{display:flex;align-items:center;gap:9px;margin:0 0 6px;padding:7px 10px;border:1px solid #e1e7f0;border-radius:10px;font-size:13.5px;font-weight:600}#scBody .b label{flex:1;min-width:0;display:flex;align-items:center;gap:9px}#scBody .b input{flex:none;width:18px;height:18px;margin:0}#scBody .it{position:relative}#scBody .h{flex:none;display:grid;place-items:center;width:26px;height:30px;margin:0 -3px 0 -5px;border-radius:7px;color:#8493a8;font-size:18px;line-height:1;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}#scBody .h:hover{background:#eef2f8;color:#1c57a8}#scBody .it .b{background:#fff;user-select:none;-webkit-user-select:none}#scBody .it.dg{z-index:5;cursor:grabbing}#scBody .it.dg>.b{border-color:#1c57a8;box-shadow:0 8px 22px rgba(20,41,74,.22)}#scBody.dgs *{cursor:grabbing!important}#scBody .ls .ls{margin:0 0 8px;padding-left:8px;border-left:3px solid #e1e7f0}#scBody .b.s{margin-left:18px;padding:5px 10px;border-color:#eef1f6;font-weight:500}#scBody .b button{flex:none;width:32px;height:30px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;color:#26354d;cursor:pointer}#scBox button:disabled{opacity:.35;cursor:default}' +
    '#scBox .a{position:sticky;bottom:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:10px;padding:12px 0 14px;border-top:1px solid #e3e9f1;background:#fff}#scBox .a button{height:38px;padding:0 16px;border:1px solid #c9d3e0;border-radius:9px;background:#fff;color:#26354d;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#scBox .a .s{border-color:#14294a;background:#14294a;color:#fff}#scMsg{flex:1 1 180px;font-size:13px;color:#0a6446}#scMsg.bad{color:#b01218}';
  function open() {
    if (document.getElementById('scOv')) return;
    let o = clean(null), saved = o, t = 'al', busy = false, ready = false; const bad = new Set();
    const ov = document.createElement('div'); ov.id = 'scOv';
    ov.innerHTML = '<style>' + CSS + '</style><div id="scBox" role="dialog" aria-modal="true" aria-labelledby="scT"><h3 id="scT">⚙️ Cấu hình trang</h3><div id="scTabs" role="tablist">' + Object.keys(TABS).map(k => '<button type="button" role="tab" data-t="' + k + '">' + TABS[k] + '</button>').join('') + '</div><p></p><div id="scBody"></div><div class="a"><button type="button" class="s" data-a="save" disabled>💾 Lưu</button><button type="button" data-a="reset">Thẻ này về mặc định</button><button type="button" data-a="hist">↩ Bản trước</button><button type="button" data-a="x">Đóng</button><span id="scMsg" role="status">Đang tải cấu hình…</span></div></div>';
    document.body.appendChild(ov);
    const box = ov.querySelector('#scBox'), body = ov.querySelector('#scBody'), save = ov.querySelector('[data-a=save]'), msg = (m, er) => { const e = ov.querySelector('#scMsg'); e.textContent = m; e.className = er ? 'bad' : ''; };
    const copy = x => JSON.parse(JSON.stringify(x)), touch = () => { apply(o); msg('Chưa lưu'); };
    function draw() {
      ov.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t)); ov.querySelector('#scBox>p').textContent = NOTE[t]; bad.clear();
      if (t === 'al' || t === 'ng') body.innerHTML = Object.keys(NUMS[t]).map(k => { const d = NUMS[t][k]; return '<label class="f"><span>' + d[3] + '<small>Mặc định ' + d[0] + ', nhập từ ' + d[1] + ' đến ' + d[2] + '</small></span><input type="number" inputmode="numeric" min="' + d[1] + '" max="' + d[2] + '" data-n="' + k + '" value="' + o[t][k] + '"></label>'; }).join('');
      else if (t === 'lh') {
        const row = k => { const x = o.lh.st[k], d = ST[k]; return '<div class="st" data-row="' + k + '"><label>Phông <select data-sp="f"><option value="">Mặc định</option>' + Object.keys(FONT).map(q => '<option value="' + q + '"' + (x.f === q ? ' selected' : '') + '>' + FONT[q][0] + '</option>').join('') + '</select></label><label>Cỡ <input type="number" inputmode="numeric" min="' + SMIN + '" max="' + SMAX + '" data-sp="s" value="' + (x.s || d[1]) + '"></label><label>Màu <input type="color" data-sp="c" value="' + (x.c || d[0]) + '"></label><button type="button" data-undo="' + k + '">↺ Kiểu gốc</button></div>'; };
        body.innerHTML = '<div id="scPv" aria-label="Xem trước"></div>' + Object.keys(LH).map(k => '<label class="f w"><span>' + LH[k][2] + '</span><input type="' + (k === 'phone' ? 'tel' : 'text') + '" maxlength="' + LH[k][1] + '" data-l="' + k + '" value="' + esc(k === 'phone' ? phoneText(o.lh.phone) : o.lh[k]) + '"></label>' + row(k)).join('') + '<div class="st" data-row="bg"><label>Màu nền chân trang <input type="color" data-sp="bg" value="' + (o.lh.bg || BG) + '"></label><button type="button" data-undo="bg">↺ Màu gốc</button></div>'; preview();
      }
      else {
        const row = (k, sub) => { const L = o.bl[grOf(k)], i = L.indexOf(k), n = (BLK[k] || SUB[k])[0], off = sub && o.bl.hide.includes('hero'); return '<div class="b' + (sub ? ' s' : '') + '"><span class="h" aria-hidden="true" title="Kéo để đổi vị trí">⠿</span><label><input type="checkbox" data-b="' + k + '"' + (o.bl.hide.includes(k) ? '' : ' checked') + (off ? ' disabled' : '') + '> ' + n + '</label><button type="button" data-m="-1" data-k="' + k + '" aria-label="Đưa lên: ' + n + '"' + (i ? '' : ' disabled') + '>▲</button><button type="button" data-m="1" data-k="' + k + '" aria-label="Đưa xuống: ' + n + '"' + (i < L.length - 1 ? '' : ' disabled') + '>▼</button></div>'; };
        const list = (g, sub) => '<div class="ls" data-g="' + g + '">' + o.bl[g].map(k => '<div class="it" data-i="' + k + '">' + row(k, sub) + (k === 'hero' ? list('dau', true) + list('top', true) : '') + '</div>').join('') + '</div>', y = box.scrollTop; body.innerHTML = list('ord'); box.scrollTop = y;
      }
    }
    function preview() {
      const p = body.querySelector('#scPv'); if (!p) return; p.style.background = o.lh.bg || BG; const dk = toi(o.lh.bg);
      p.innerHTML = Object.keys(LH).filter(k => o.lh[k]).map(k => { const d = ST[k]; return '<div style="' + esc((k === 'phone' ? 'width:fit-content;margin-top:8px;padding:3px 12px;border-radius:8px;background:#fff;' : '') + 'color:' + (dk && TOI[k] || d[0]) + ';font-size:' + d[1] + 'px;font-weight:' + d[2] + ';' + stCss(o.lh.st[k], true)) + '">' + (k === 'phone' ? '📞 ' : '') + esc(k === 'phone' ? phoneText(o.lh.phone) : o.lh[k]) + '</div>'; }).join('');
    }
    body.addEventListener('input', e => {
      const sp = e.target.dataset.sp;
      if (sp) {
        const k = e.target.closest('[data-row]').dataset.row, v = e.target.value;
        if (sp === 'bg') o.lh.bg = v === BG ? '' : hex(v);
        else if (sp === 's') { const z = Number(v), ok = v !== '' && Number.isInteger(z) && z >= SMIN && z <= SMAX; e.target.classList.toggle('er', !ok); if (!ok) { bad.add('s' + k); return msg('Cỡ chữ là số nguyên từ ' + SMIN + ' đến ' + SMAX, true); } bad.delete('s' + k); o.lh.st[k].s = z === ST[k][1] ? 0 : z; }
        else if (sp === 'c') o.lh.st[k].c = v === ST[k][0] ? '' : hex(v); else o.lh.st[k].f = v;
        touch(); return preview();
      }
      const n = e.target.dataset.n, l = e.target.dataset.l;
      if (n) { const d = NUMS[t][n], v = Number(e.target.value), ok = e.target.value !== '' && Number.isInteger(v) && v >= d[1] && v <= d[2]; e.target.classList.toggle('er', !ok); if (!ok) { bad.add(n); msg('Hãy nhập số nguyên từ ' + d[1] + ' đến ' + d[2], true); return; } bad.delete(n); o[t][n] = v; touch(); }
      if (l) { o.lh[l] = l === 'phone' ? e.target.value.replace(/\D/g, '') : e.target.value.trim(); touch(); preview(); }
    });
    /* ---------- kéo thả ---------- */
    let dg = null, vuaKeo = false;
    const place = () => { const y0 = dg.it.getBoundingClientRect().top - dg.dy, P = dg.it.parentNode.getBoundingClientRect(); dg.dy = Math.max(P.top - 12, Math.min(P.top + dg.it.parentNode.offsetHeight + 12 - dg.it.offsetHeight, dg.y - dg.grab)) - y0; dg.it.style.transform = 'translateY(' + dg.dy + 'px)'; };
    function step() {
      if (!dg || !dg.on) return; const B = box.getBoundingClientRect(), foot = ov.querySelector('#scBox .a').offsetHeight;
      if (dg.y < B.top + 60) box.scrollTop -= 9; else if (dg.y > B.bottom - foot - 40) box.scrollTop = Math.min(dg.max, box.scrollTop + 9);   // không vượt chiều cao lúc đầu, vì mục đang kéo làm khung dài thêm
      sort(); dg.raf = requestAnimationFrame(step);
    }
    function sort() {
      place(); const mid = e => { const q = e.getBoundingClientRect(); return q.top + q.height / 2; };
      for (let n = 0; n < 10; n++) {   // kéo nhanh có thể vượt qua nhiều mục một lúc
        const R = dg.it.getBoundingClientRect(), a = dg.it.previousElementSibling, z = dg.it.nextElementSibling;
        if (z && R.bottom > mid(z)) dg.it.parentNode.insertBefore(z, dg.it); else if (a && R.top < mid(a)) dg.it.parentNode.insertBefore(a, dg.it.nextSibling); else break;
        place();
      }
    }
    function drop(ok) {
      if (!dg) return; const d = dg; dg = null; cancelAnimationFrame(d.raf); if (!d.on) return; vuaKeo = true; setTimeout(() => { vuaKeo = false; }, 60);
      const g = d.it.parentNode.dataset.g, L = [...d.it.parentNode.children].map(x => x.dataset.i), doi = ok && L.join() !== o.bl[g].join(); if (doi) o.bl[g] = L; draw(); if (doi) touch();
    }
    body.addEventListener('pointerdown', e => {
      const it = e.target.closest('.it'); if (dg || !it || e.button || e.target.closest('button,input') || (e.pointerType !== 'mouse' && !e.target.closest('.h'))) return;   // chạm: chỉ kéo ở tay nắm để còn cuộn được
      dg = { it, id: e.pointerId, y: e.clientY, y1: e.clientY, grab: e.clientY - it.getBoundingClientRect().top, dy: 0, on: false, max: box.scrollHeight - box.clientHeight };
    });
    const mv = e => { if (!dg || e.pointerId !== dg.id) return; if (!ov.isConnected) { dg = null; return; } dg.y = e.clientY; if (!dg.on && Math.abs(dg.y - dg.y1) > 5) { dg.on = true; dg.it.classList.add('dg'); body.classList.add('dgs'); step(); } if (dg.on) { sort(); e.preventDefault(); } };
    ov.addEventListener('pointermove', mv); ov.addEventListener('pointerup', e => { if (dg && e.pointerId === dg.id) drop(true); }); ov.addEventListener('pointercancel', () => drop(false));
    ov.addEventListener('mouseleave', () => drop(true)); ov.addEventListener('click', e => { if (vuaKeo) { e.preventDefault(); e.stopPropagation(); } }, true);
    body.addEventListener('dragstart', e => e.preventDefault());
    body.addEventListener('change', e => { const b = e.target.dataset.b; if (!b) return; o.bl.hide = o.bl.hide.filter(k => k !== b); if (!e.target.checked) o.bl.hide.push(b); if (b === 'hero') draw(); touch(); });
    const close = () => { if (busy) return; apply(saved); ov.remove(); document.removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    async function doSave() {
      if (bad.size) return msg('Có ô chưa đúng, hãy sửa trước khi lưu.', true);
      busy = true; save.disabled = true; msg('Đang lưu…');
      try { const p = pack(o), b = await window.BarStore.save(x => { if (Object.keys(p).length) x.site = p; else delete x.site; }); if (JSON.stringify(b.site || {}) !== JSON.stringify(p)) throw new Error('Máy chủ chưa giữ đúng cấu hình, hãy thử lại.'); saved = clean(b.site); o = copy(saved); draw(); msg('Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN')); }
      catch (e) { msg(String((e && e.message) || e), true); } finally { busy = false; save.disabled = !ready; }
    }
    ov.addEventListener('click', e => {
      if (e.target === ov) return close(); const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.undo) { const k = b.dataset.undo; if (k === 'bg') o.lh.bg = ''; else o.lh.st[k] = { c: '', s: 0, f: '' }; draw(); return touch(); }
      if (b.dataset.t) { if (bad.size) return msg('Có ô chưa đúng, hãy sửa trước khi chuyển thẻ.', true); t = b.dataset.t; draw(); }
      else if (b.dataset.m) { const L = o.bl[grOf(b.dataset.k)], i = L.indexOf(b.dataset.k), j = i + Number(b.dataset.m); if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; draw(); touch(); const f = body.querySelector('[data-k="' + b.dataset.k + '"][data-m="' + b.dataset.m + '"]'); if (f && !f.disabled) f.focus(); }
      else if (b.dataset.a === 'hist') { if (busy) return; if (JSON.stringify(o) !== JSON.stringify(saved)) return msg('Đang có chỗ chưa lưu. Hãy Lưu, hoặc Đóng rồi mở lại để bỏ, trước khi xem bản trước.', true); close(); window.BarStore.history(); } else if (b.dataset.a === 'x') close(); else if (b.dataset.a === 'save') doSave(); else if (b.dataset.a === 'reset') { o[t] = copy(clean(null)[t]); draw(); apply(o); msg('Đã đưa thẻ này về mặc định, bấm Lưu để áp dụng'); }
    });
    draw();
    window.BarStore.load().then(b => { saved = clean(b.site); o = copy(saved); draw(); apply(o); msg(''); ready = true; save.disabled = false; }).catch(e => msg(String(e.message || e) + ' Đóng rồi mở lại để thử.', true));
  }
  const b = document.getElementById('siteCfgOpen'); if (b) b.addEventListener('click', open);
})();
