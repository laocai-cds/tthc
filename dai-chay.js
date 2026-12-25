/*
 * Điều khiển dải chạy trên Tổng quan (Quản trị → Nội dung & đơn vị → Điều khiển dải chạy).
 * Cấu hình dùng chung cho mọi người xem, lưu cùng chỗ với cấu hình popup (Apps Script: popup_get / popup_set), dưới khóa "bars":
 *   { nam:{on,title,n,sec,bg,fg,tam}, ton:{on,bg}, hl:{on,bg}, qc:{on,bg}, xa:{on,speed,dir,hide,add:[[tên,địa chỉ,khóa]],ver:{khóa:số lần chụp}},
 *     them:[{id,on,t:tiêu đề,nd:nội dung mỗi dòng một ý,k:'n' đổi lần lượt|'c' chạy ngang|'d' đứng yên,s:1 chậm..3 nhanh,bg,fg,url,a:hiện từ ngày,z:đến hết ngày}] (dải tự thêm, tối đa 4), v }
 * Lưu xong đọc lại để chắc máy chủ đã giữ; máy chủ bỏ khóa này thì báo rõ, không báo "Đã lưu".
 */
(function () {
  'use strict';
  const API = 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec', CK = 'popup.cfg';
  const NAMES = { nam: '🏆 Xếp hạng cả năm', hl: '⭐ Đánh giá mức độ hài lòng', ton: '🔴 Cảnh báo hồ sơ tồn', qc: '🌐 QC thiết kế website', xa: '🖼 Slide web các xã' };
  const DEF = { nam: { on: true, title: '', n: 10, sec: 3.2, bg: '', fg: 'w', tam: true }, hl: { on: true, bg: '' }, ton: { on: true, bg: '' }, qc: { on: false, bg: '' }, xa: { on: true, speed: 34, dir: 'r', hide: [], add: [], ver: {} } };   // QC: mặc định ẩn (style#hide-ad-strip trong index.html)
  const BASE = { nam: '#b06200', hl: '#0b4f8c', ton: '#d3242b', qc: '#7a0c22', tu: '#5b2a86' }, SEL = { nam: '#yrBar', hl: '#hlFab', ton: '#alertTonChip', qc: '#adStrip', xa: '#xaSlide' };
  const PAL = ['#b01218', '#c2185b', '#8f4d00', '#b06200', '#1f7a3a', '#0e7c7b', '#1c57a8', '#16255c', '#5b2a86', '#5a3418', '#263238', '#f4bd3a'];
  const hex = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '', num = (v, a, b, d) => { const n = Number(v); return isFinite(n) && n > 0 ? Math.min(b, Math.max(a, n)) : d; };
  const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.round(Math.max(0, Math.min(255, parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const grad = c => 'linear-gradient(100deg,' + shade(c, .72) + ',' + c + ' 50%,' + shade(c, .82) + ')';
  /* Địa chỉ web xã: nhận cả khi thiếu https://, chỉ giữ tên miền và đường dẫn; sai thì trả '' */
  function webUrl(t) {
    t = String(t || '').trim(); if (!t) return ''; if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
    try { const u = new URL(t); return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) && !u.username && !u.port ? ('https://' + u.hostname + u.pathname).slice(0, 120) : ''; } catch (e) { return ''; }
  }
  const siteKey = u => u.replace(/^https:\/\//, '').replace(/\/+$/, '').toLowerCase().replace(/\.pages\.dev$/, '').replace(/[^a-z0-9]+/g, '-').slice(0, 40);
  /* Liên kết khi bấm vào dải tự thêm: chỉ nhận http/https, thiếu thì tự thêm https:// */
  function linkUrl(t) {
    t = String(t || '').trim(); if (!t) return ''; if (!/^[a-z][a-z0-9+.-]*:/i.test(t)) t = 'https://' + t;
    try { const u = new URL(t); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && u.href.length <= 200 ? u.href : ''; } catch (e) { return ''; }
  }
  const ngay = d => /^20\d\d-\d\d-\d\d$/.test(d || '') && !isNaN(new Date(d)) ? d : '', homNay = () => new Date(Date.now() + 252e5).toISOString().slice(0, 10), dmy = d => d.split('-').reverse().join('/');   // ngày theo giờ Việt Nam
  /* '' = đang trong thời gian hiện; ngược lại là lý do đang không hiện */
  const lich = x => x.z && homNay() > x.z ? 'hết hạn từ ' + dmy(x.z) : x.a && homNay() < x.a ? 'chờ đến ' + dmy(x.a) : '';
  const MAXT = 4, lines = t => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
  const cleanTu = x => ({ id: x.id, on: x.on !== false, t: String(x.t || '').slice(0, 60), nd: String(x.nd || '').slice(0, 300), k: ['n', 'c', 'd'].includes(x.k) ? x.k : 'c', s: Math.round(num(x.s, 1, 3, 2)), bg: hex(x.bg), fg: x.fg === 'd' ? 'd' : 'w', url: linkUrl(x.url), a: ngay(x.a), z: ngay(x.z) });
  function clean(b) {
    b = b && typeof b === 'object' ? b : {}; const x = Object.assign({}, DEF.nam, b.nam);
    const o = { nam: { on: x.on !== false, title: String(x.title || '').slice(0, 60), n: Math.round(num(x.n, 1, 103, 10)), sec: num(x.sec, 1.5, 15, 3.2), bg: hex(x.bg), fg: x.fg === 'd' ? 'd' : 'w', tam: x.tam !== false }, v: Number(b.v) || 0 };
    ['hl', 'ton', 'qc'].forEach(k => { const y = Object.assign({}, DEF[k], b[k]); o[k] = { on: y.on !== false, bg: hex(y.bg) }; });
    const z = Object.assign({}, DEF.xa, b.xa);
    o.xa = { on: z.on !== false, speed: num(z.speed, 5, 200, 34), dir: z.dir === 'l' ? 'l' : 'r', hide: (Array.isArray(z.hide) ? z.hide : []).filter(x => /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 60), add: [], ver: {} };
    Object.keys(z.ver && typeof z.ver === 'object' ? z.ver : {}).slice(0, 60).forEach(x => { const n = Math.floor(Number(z.ver[x])); if (/^[a-z0-9-]{1,40}$/.test(x) && n > 0 && n < 1e11) o.xa.ver[x] = n; });
    (Array.isArray(z.add) ? z.add : []).slice(0, 30).forEach(x => { const u = webUrl(x && x[1]), n = String((x && x[0]) || '').trim().slice(0, 30); if (u && n && !o.xa.add.some(y => y[2] === siteKey(u))) o.xa.add.push([n, u, siteKey(u)]); });
    o.them = (Array.isArray(b.them) ? b.them : []).filter((x, i, a) => x && /^t[a-z0-9]{1,12}$/.test(x.id) && a.findIndex(y => y && y.id === x.id) === i).slice(0, MAXT).map(cleanTu);
    return o;
  }
  /* ---------- dải tự thêm: nằm dưới dải Xếp hạng cả năm ---------- */
  const TUCSS = '#dcThem{display:contents}#dcThem .dc-tu{display:flex;align-items:center;justify-content:center;gap:12px;box-sizing:border-box;width:calc(100% - 52px);min-height:34px;margin:8px 26px 0;padding:5px 14px;border-radius:14px;color:#fff;font:800 13px/1.35 "Segoe UI",Arial,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(20,40,80,.22)}#dcThem .dc-tu.d{color:#2b1700}#dcThem a.dc-tu:hover{filter:brightness(1.06)}#dcThem a.dc-tu:focus-visible{outline:3px solid #1d4380;outline-offset:2px}#dcThem .t{flex:none;max-width:100%}#dcThem .f{min-width:0;padding:3px 12px;border-radius:8px;background:rgba(255,255,255,.16);text-align:center}#dcThem .d .f{background:rgba(255,255,255,.6)}#dcThem .f.go{animation:dctu .5s both}@keyframes dctu{0%{opacity:0;transform:translateY(7px)}100%{opacity:1;transform:none}}' +
    '#dcThem .m{flex:1 1 auto;min-width:0;overflow:hidden;white-space:nowrap;display:flex}#dcThem .m span{flex:none;box-sizing:border-box;min-width:100%;padding-right:60px;animation:dcch linear infinite}#dcThem .dc-tu:hover .m span{animation-play-state:paused}@keyframes dcch{to{transform:translateX(-100%)}}@media(max-width:760px){#dcThem .dc-tu{width:calc(100% - 28px);margin:8px 14px 0;flex-direction:column;gap:4px}#dcThem .m{width:100%;flex:none}}@media print{#dcThem{display:none}}';
  let tuSig = '', tuAll = [], tuTimers = [];
  function drawTu(list) {
    if (list) tuAll = list; const tuList = tuAll.filter(x => x.on && !lich(x) && (x.t || lines(x.nd).length));
    const at = ['yrBar', 'hlFab', 'alertTonChip', 'adStrip'].map(i => document.getElementById(i)).find(Boolean); let box = document.getElementById('dcThem');
    if (!tuList.length && !box) return; if (!at) return;
    if (!box) { const st = document.createElement('style'); st.textContent = TUCSS; document.head.appendChild(st); box = document.createElement('div'); box.id = 'dcThem'; }
    if (at.nextSibling !== box) at.parentNode.insertBefore(box, at.nextSibling);
    const sig = JSON.stringify(tuList); if (sig === tuSig) return; tuSig = sig; tuTimers.forEach(clearInterval); tuTimers = []; box.textContent = '';
    tuList.forEach(x => {
      const L = lines(x.nd), e = document.createElement(x.url ? 'a' : 'div'); e.className = 'dc-tu' + (x.fg === 'd' ? ' d' : ''); e.style.background = grad(x.bg || BASE.tu);
      if (x.url) { e.href = x.url; e.target = '_blank'; e.rel = 'noopener noreferrer'; }
      if (x.t) { const t = document.createElement('span'); t.className = 't'; t.textContent = x.t; e.appendChild(t); }
      if (L.length && x.k === 'c') {
        const m = document.createElement('div'), txt = L.join('   •   '), sec = Math.max(900, txt.length * 8) / [45, 80, 130][x.s - 1]; m.className = 'm';
        for (let i = 0; i < 2; i++) { const c = document.createElement('span'); c.textContent = txt; c.style.animationDuration = sec.toFixed(1) + 's'; if (i) c.setAttribute('aria-hidden', 'true'); m.appendChild(c); } e.appendChild(m);
      } else if (L.length) {
        const f = document.createElement('span'); f.className = 'f'; e.appendChild(f); let i = 0;
        const show = () => { f.textContent = L[i++ % L.length]; f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); };
        if (x.k === 'd') f.textContent = L.join(' • '); else { show(); if (L.length > 1) tuTimers.push(setInterval(() => { if (!document.hidden) show(); }, [6000, 4000, 2500][x.s - 1])); }
      }
      box.appendChild(e);
    });
  }
  setInterval(() => drawTu(), 2000);   // các dải khác lên trễ hơn: giữ đúng chỗ bên dưới

  /* ---------- áp dụng lên trang ---------- */
  function apply(b) {
    const o = clean(b); let st = document.getElementById('daiChayCss');
    if (!st) { st = document.createElement('style'); st.id = 'daiChayCss'; document.head.appendChild(st); }
    st.textContent = Object.keys(SEL).map(k => 'html' + (k === 'qc' && o[k].on ? ':not(.app-mode)' : '') + ' body ' + SEL[k] + '{' + (!o[k].on ? 'display:none!important;' : k === 'qc' ? 'display:flex!important;' : '') + (o[k].bg ? 'background:' + grad(o[k].bg) + '!important;' : '') + '}').join('') +
      (o.nam.fg === 'd' ? 'html body #yrBar{color:#2b1700!important}html body #yrBar .f{color:#2b1700;background:rgba(255,255,255,.6)}html body #yrBar .f b{color:#2b1700}html body #yrBar .f.go{animation-name:yrfd}@keyframes yrfd{0%{opacity:0;transform:translateY(7px);background:#fff}12%{opacity:1;transform:none;background:#fff}28%{background:rgba(255,255,255,.6)}88%{opacity:1}100%{opacity:.15}}' : '');
    if (window.__xaCfg) Object.assign(window.__xaCfg, { speed: o.xa.speed, dir: o.xa.dir, hide: o.xa.hide, add: o.xa.add, ver: o.xa.ver });
    if (window.YearSum && YearSum.setBar) YearSum.setBar(o.nam);
    drawTu(o.them);
  }
  const jsonp = q => new Promise((ok, no) => {
    const cb = '__dc' + Date.now() + Math.random().toString(36).slice(2, 6), s = document.createElement('script');
    const end = (f, v) => { clearTimeout(t); window[cb] = () => { }; s.remove(); f(v); }, t = setTimeout(() => end(no, new Error('Máy chủ không trả lời')), 20000);
    window[cb] = d => end(ok, d); s.onerror = () => end(no, new Error('Không kết nối được máy chủ')); s.src = API + q + '&callback=' + cb; document.head.appendChild(s);
  });
  /* Các bản cấu hình đã từng thấy trên máy này (10 bản gần nhất), để khôi phục khi lưu nhầm */
  const HK = 'bars.hist', hist = () => { try { const h = JSON.parse(localStorage.getItem(HK) || '[]'); return Array.isArray(h) ? h.filter(b => b && b.v) : []; } catch (e) { return []; } };
  const keep = b => { if (!b || !b.v) return; const h = hist(); if (h.some(x => x.v === b.v)) return; h.push(b); h.sort((x, y) => y.v - x.v); try { localStorage.setItem(HK, JSON.stringify(h.slice(0, 10))); } catch (e) { /* bộ nhớ bị chặn */ } };
  const remember = c => { keep(c && c.bars); try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { /* bộ nhớ bị chặn */ } };
  try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.bars) { keep(c.bars); apply(c.bars); if (window.SiteCfg) SiteCfg.apply(c.bars.site); } } catch (e) { /* bản nhớ hỏng: chờ máy chủ */ }
  setTimeout(() => jsonp('?action=popup_get').then(d => { if (d && d.ok && !document.getElementById('dcOv') && !document.getElementById('scOv') && !document.getElementById('bhOv')) { const b = (d.cfg || {}).bars; remember(d.cfg || {}); apply(b); if (window.SiteCfg) SiteCfg.apply((b || {}).site); } }, () => { }), 1500);

  /* Lưu dùng chung cho Điều khiển dải chạy và Cấu hình trang: đọc bản mới nhất trên máy chủ, chỉ sửa phần của mình, ghi rồi đọc lại để chắc */
  async function store(edit) {
    const tk = window.AUTH && AUTH.fresh ? await AUTH.fresh() : ''; if (!tk) throw new Error('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.');
    const cur = await jsonp('?action=popup_get'); if (!cur || !cur.ok) throw new Error('Không đọc được cấu hình hiện tại nên chưa lưu.');
    keep((cur.cfg || {}).bars); const cfg = Object.assign({}, cur.cfg), b = Object.assign({}, cfg.bars); edit(b); b.v = Date.now(); cfg.bars = b;
    if (JSON.stringify(b).length > 2000) throw new Error('Cấu hình quá dài, hãy rút gọn dải tự thêm hoặc xóa bớt xã tự thêm trên slide rồi lưu lại.');
    const q = '?action=popup_set&idToken=' + encodeURIComponent(tk) + '&cfg=' + encodeURIComponent(JSON.stringify(cfg)); if (API.length + q.length > 9800) throw new Error('Nội dung quá dài so với mức máy chủ nhận được, hãy rút gọn dải tự thêm rồi lưu lại.');
    const r = await jsonp(q);
    if (!r || !r.ok) throw new Error(r && r.error === 'forbidden' ? 'Tài khoản chưa đủ quyền.' : 'Máy chủ báo lỗi: ' + ((r && r.error) || 'không rõ'));
    const chk = await jsonp('?action=popup_get');
    if (!(chk && chk.cfg && chk.cfg.bars && chk.cfg.bars.v === b.v)) throw new Error('Máy chủ chưa giữ cấu hình này, cần cập nhật Apps Script “Input DangPhi”. Chưa lưu được cho mọi người.');
    remember(chk.cfg); return chk.cfg.bars;
  }
  window.BarStore = { save: store, history: () => openHist(), load: () => jsonp('?action=popup_get').then(d => { if (!d || !d.ok) throw new Error('Không tải được cấu hình.'); return (d.cfg || {}).bars || {}; }) };

  /* ---------- khôi phục bản trước (dùng cho cả Điều khiển dải chạy và Cấu hình trang) ---------- */
  function parts(b) {
    const c = clean(b), s = window.SiteCfg && SiteCfg.clean ? SiteCfg.clean((b || {}).site) : {}, xa = Object.assign({}, c.xa, { ver: 0 });
    return [['Xếp hạng cả năm', c.nam], ['Mức độ hài lòng', c.hl], ['Dải cảnh báo tồn', c.ton], ['QC website', c.qc], ['Slide web các xã', xa], ['Dải tự thêm', c.them], ['Ngưỡng cảnh báo tồn', s.al], ['Khối Tổng quan', s.bl], ['Ngưỡng khen, nhắc', s.ng], ['Liên hệ', s.lh]].map(x => [x[0], JSON.stringify(x[1])]);
  }
  function openHist() {
    if (document.getElementById('bhOv')) return;
    const ov = document.createElement('div'); ov.id = 'bhOv'; let now = null, busy = false;
    ov.innerHTML = '<style>#bhOv{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,25,40,.5)}#bhBox{box-sizing:border-box;width:min(620px,100%);max-height:96vh;max-height:96dvh;overflow:auto;padding:16px 20px;border-radius:16px;background:#fff;color:#26354d;font:14px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}#bhBox h3{margin:0 0 4px;font-size:18px}#bhBox p{margin:0 0 12px;font-size:13px;color:#5d6b82}#bhBox .r{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 8px;padding:9px 12px;border:1px solid #e1e7f0;border-radius:10px}#bhBox .r.v{border-color:#1c57a8;background:#f3f7fd}#bhBox .r div{flex:1 1 240px;min-width:0;font-weight:700}#bhBox .r small{display:block;font-weight:500;color:#5d6b82}#bhBox button{height:34px;padding:0 13px;border:1px solid #c9d3e0;border-radius:8px;background:#fff;color:#26354d;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#bhBox button.s{border-color:#14294a;background:#14294a;color:#fff}#bhBox button:disabled{opacity:.5}#bhMsg{margin-left:10px;font-size:13px;color:#0a6446}#bhMsg.bad{color:#b01218}</style><div id="bhBox" role="dialog" aria-modal="true" aria-labelledby="bhT"><h3 id="bhT">↩ Khôi phục bản trước</h3><p>10 bản gần nhất của Điều khiển dải chạy và Cấu hình trang mà máy này đã thấy. Xem thử chỉ hiện trên máy anh, bấm Khôi phục mới áp dụng cho mọi người.</p><div id="bhL"></div><button type="button" data-h="x">Đóng</button><span id="bhMsg" role="status">Đang tải…</span></div>';
    document.body.appendChild(ov);
    const msg = (t, bad) => { const m = ov.querySelector('#bhMsg'); m.textContent = t; m.className = bad ? 'bad' : ''; }, use = b => { apply(b); if (window.SiteCfg) SiteCfg.apply((b || {}).site); };
    const close = () => { if (busy) return; if (now) use(now); ov.remove(); document.removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', key);
    function draw() {
      const P = parts(now), box = ov.querySelector('#bhL'); box.textContent = '';
      hist().forEach(b => {
        const Q = parts(b), diff = Q.filter((x, i) => x[1] !== P[i][1]).map(x => x[0]), cur = b.v === now.v, r = document.createElement('div'); r.className = 'r'; r.dataset.v = b.v;
        const d = document.createElement('div'), sm = document.createElement('small'); d.textContent = new Date(b.v).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) + (cur ? ' · đang dùng' : ''); sm.textContent = cur ? 'Bản hiện tại trên trang' : diff.length ? 'Khác hiện tại: ' + diff.join(', ') : 'Giống bản hiện tại'; d.appendChild(sm); r.appendChild(d);
        if (!cur && diff.length) [['see', 'Xem thử', ''], ['back', 'Khôi phục', 's']].forEach(x => { const t = document.createElement('button'); t.type = 'button'; t.dataset.h = x[0]; t.textContent = x[1]; t.className = x[2]; r.appendChild(t); });
        box.appendChild(r);
      });
      msg(hist().some(b => b.v !== now.v) ? '' : 'Máy này chưa có bản nào cũ hơn.');
    }
    ov.addEventListener('click', async e => {
      if (e.target === ov) return close(); const t = e.target.closest('[data-h]'); if (!t || busy) return; if (t.dataset.h === 'x') return close();
      const row = t.closest('.r'), b = hist().find(x => x.v === Number(row.dataset.v)); if (!b) return;
      if (t.dataset.h === 'see') { ov.querySelectorAll('.r').forEach(x => x.classList.toggle('v', x === row)); use(b); return msg('Đang xem thử, chưa áp dụng cho mọi người'); }
      busy = true; ov.querySelectorAll('button').forEach(x => { x.disabled = true; }); msg('Đang khôi phục…');
      try {
        now = await store(n => { const ver = (n.xa || {}).ver; Object.keys(n).forEach(x => delete n[x]); Object.assign(n, JSON.parse(JSON.stringify(b))); if (ver) n.xa = Object.assign({}, n.xa, { ver }); });   // giữ ảnh xã mới chụp
        use(now); draw(); msg('Đã khôi phục lúc ' + new Date().toLocaleTimeString('vi-VN'));
      } catch (er) { msg(String((er && er.message) || er), true); }
      finally { busy = false; ov.querySelectorAll('button').forEach(x => { x.disabled = false; }); }
    });
    window.BarStore.load().then(b => { keep(b); now = b; draw(); }).catch(er => msg(String(er.message || er) + ' Đóng rồi mở lại để thử.', true));
  }

  /* ---------- cửa sổ điều khiển ---------- */
  const CSS = '#dcOv{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,25,40,.5)}#dcBox{box-sizing:border-box;width:min(680px,100%);max-height:96vh;max-height:96dvh;overflow:auto;padding:16px 20px 0;border-radius:16px;background:#fff;color:#26354d;font:14px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}#dcBox h3{margin:0 0 4px;font-size:18px}#dcBox p{margin:0 0 10px;font-size:13px;color:#5d6b82}#dcBox label.l,#dcBox div.l{display:block;margin:0 0 10px;font-size:13px;font-weight:600}#dcBox .l>select,#dcBox .l>input:not([type=checkbox]){display:block;box-sizing:border-box;width:100%;height:36px;margin-top:3px;padding:0 9px;border:1px solid #c9d3e0;border-radius:8px;font:14px "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d}#dcBox .l>textarea{display:block;box-sizing:border-box;width:100%;height:84px;margin-top:3px;padding:7px 9px;border:1px solid #c9d3e0;border-radius:8px;font:14px/1.4 "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d;resize:vertical}#dcSel{display:flex;flex-wrap:wrap;align-items:flex-end;gap:0 8px}#dcSel label{flex:1 1 240px}#dcSel button{height:36px;margin:0 0 10px;padding:0 14px;border:0;border-radius:8px;background:#12875f;color:#fff;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#dcBox .a .x{border-color:#f0c4c1;color:#a81d27}#dcBox .ck{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14px;font-weight:600}#dcBox .ck input{width:18px;height:18px;margin:0}#dcBox .g{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}@media(max-width:560px){#dcBox .g{grid-template-columns:1fr}}' +
    '#dcXa{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px 14px;margin-top:6px}#dcAdd{display:grid;grid-template-columns:1fr 1.4fr auto;gap:8px;margin-top:5px}#dcAdd input,#dcAdd button{box-sizing:border-box;min-width:0;height:36px;padding:0 10px;border:1px solid #c9d3e0;border-radius:8px;font:14px "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d}#dcAdd button{background:#12875f;border-color:#12875f;color:#fff;font-weight:700;cursor:pointer}@media(max-width:560px){#dcAdd{grid-template-columns:1fr}}#dcAll{margin-left:6px;height:28px;padding:0 10px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;color:#1c57a8;font:700 12px "Segoe UI",Arial,sans-serif;cursor:pointer}#dcXa .th{flex:none;width:48px;height:30px;border-radius:5px;background:#e3e8f0;overflow:hidden;display:grid;place-items:center;font-size:13px}#dcXa .th img{grid-area:1/1;width:100%;height:100%;object-fit:cover;object-position:top}#dcXa .th i{grid-area:1/1;font-style:normal}#dcXa button.re{background:#e4edff;color:#1c57a8;font-size:15px}#dcXa button+button{margin-left:0}#dcXa button{width:24px;height:24px;margin-left:auto;padding:0;border:0;border-radius:6px;background:#fde0de;color:#a81d27;font:700 13px Arial,sans-serif;cursor:pointer}#dcXa label span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#dcXa input,#dcXa button{flex:none}#dcXa label{min-width:0;display:flex;align-items:center;gap:7px;font-weight:500}#dcXa input{width:17px;height:17px;margin:0}#dcPal{display:flex;flex-wrap:wrap;gap:7px;margin-top:5px}#dcPal button,#dcPal label{box-sizing:border-box;width:30px;height:30px;padding:0;border:2px solid #fff;border-radius:8px;box-shadow:0 0 0 1px #c9d3e0;cursor:pointer}#dcPal .on{box-shadow:0 0 0 3px #1c57a8}#dcPal .df{width:auto;padding:0 10px;background:#eef1f6;font:600 12px "Segoe UI",Arial,sans-serif;color:#26354d}#dcPal label{background:conic-gradient(red,#ff0,lime,cyan,blue,#f0f,red);overflow:hidden}#dcPal input{opacity:0;width:100%;height:100%;cursor:pointer}' +
    '#dcPv{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;min-height:38px;margin:4px 0 12px;padding:6px 12px;box-sizing:border-box;border-radius:14px;font:800 13px "Segoe UI",Arial,sans-serif;text-align:center}#dcPv.off{opacity:.35;text-decoration:line-through}#dcPv span+span{padding:3px 12px;border-radius:8px}#dcBox .a{position:sticky;bottom:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 0 14px;border-top:1px solid #e3e9f1;background:#fff}#dcBox .a button{height:38px;padding:0 16px;border:1px solid #c9d3e0;border-radius:9px;background:#fff;color:#26354d;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#dcBox .a .s{border-color:#14294a;background:#14294a;color:#fff}#dcBox button:disabled{opacity:.5}#dcMsg{flex:1 1 200px;font-size:13px;color:#0a6446}#dcMsg.bad{color:#b01218}';
  function open() {
    if (document.getElementById('dcOv')) return;
    let o = clean(null), saved = o, k = 'nam', busy = false;
    const ov = document.createElement('div'); ov.id = 'dcOv';
    ov.innerHTML = '<style>' + CSS + '</style><div id="dcBox" role="dialog" aria-modal="true" aria-labelledby="dcT"><h3 id="dcT">🎞 Điều khiển dải chạy</h3><p>Các dải ở đầu trang Tổng quan. Bấm Lưu để áp dụng cho mọi người truy cập (tải lại trang là thấy).</p>' +
      '<div id="dcSel"><label class="l">Dải cần chỉnh<select data-f="k"></select></label><button type="button" data-a="new" disabled>+ Thêm dải mới</button></div><div id="dcPv" aria-hidden="true"></div><label class="ck"><input type="checkbox" data-f="on"> Hiện dải này trên trang</label>' +
      '<div class="l" data-for="nam hl ton qc tu">Màu nền<div id="dcPal"><button type="button" class="df" data-c="">Mặc định</button>' + PAL.map(c => '<button type="button" data-c="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Màu ' + c + '"></button>').join('') + '<label title="Chọn màu khác"><input type="color" value="#b06200" aria-label="Chọn màu khác"></label></div></div>' +
      '<div class="g" data-for="xa"><label class="l">Tốc độ trượt<select data-f="speed"><option value="15">Rất chậm</option><option value="34">Vừa</option><option value="60">Nhanh</option><option value="100">Rất nhanh</option></select></label><label class="l">Chiều chạy<select data-f="dir"><option value="r">Trái sang phải →</option><option value="l">← Phải sang trái</option></select></label></div><div class="l" data-for="xa">Xã được hiện trên slide (ảnh lỗi thì bấm ↻ để chụp lại) <button type="button" id="dcAll">↻ Chụp lại tất cả</button><div id="dcXa"></div></div><div class="l" data-for="xa">Thêm xã mới<div id="dcAdd"><input type="text" maxlength="30" placeholder="Tên xã, ví dụ: Hợp Thành" aria-label="Tên xã"><input type="text" inputmode="url" maxlength="140" placeholder="Địa chỉ web, ví dụ: hopthanh.pages.dev" aria-label="Địa chỉ web"><button type="button">➕ Thêm</button></div></div>' +
      '<div data-for="tu"><label class="l">Tiêu đề (đứng yên ở đầu dải, có thể để trống)<input type="text" maxlength="60" data-u="t" placeholder="Ví dụ: 📢 Thông báo"></label><label class="l">Nội dung (mỗi dòng một ý, tối đa 300 ký tự)<textarea maxlength="300" data-u="nd" placeholder="Ví dụ: Đề nghị các đơn vị hoàn thành thu đảng phí trước ngày 31/12"></textarea></label><label class="l">Liên kết khi bấm vào dải (có thể để trống)<input type="text" inputmode="url" maxlength="200" data-u="url" placeholder="Ví dụ: https://laocai.gov.vn"></label></div><div class="g" data-for="tu"><label class="l">Kiểu chạy<select data-u="k"><option value="c">Chữ chạy ngang</option><option value="n">Đổi lần lượt từng dòng</option><option value="d">Đứng yên</option></select></label><label class="l">Tốc độ<select data-u="s"><option value="1">Chậm</option><option value="2">Vừa</option><option value="3">Nhanh</option></select></label><label class="l">Màu chữ<select data-u="fg"><option value="w">Trắng (hợp nền đậm)</option><option value="d">Nâu đậm (hợp nền sáng)</option></select></label></div><div class="g" data-for="tu"><label class="l">Hiện từ ngày (để trống: hiện ngay)<input type="date" min="2026-01-01" max="2099-12-31" data-u="a"></label><label class="l">Đến hết ngày (để trống: không hẹn)<input type="date" min="2026-01-01" max="2099-12-31" data-u="z"></label></div>' +
      '<div class="g" data-for="nam"><label class="l">Màu chữ<select data-f="fg"><option value="w">Trắng (hợp nền đậm)</option><option value="d">Nâu đậm (hợp nền sáng)</option></select></label><label class="l">Số đơn vị chạy<select data-f="n">' + [3, 5, 10, 20, 30, 50, 103].map(n => '<option value="' + n + '">' + (n === 103 ? 'Tất cả 103 đơn vị' : 'Top ' + n) + '</option>').join('') + '</select></label><label class="l">Tốc độ đổi đơn vị<select data-f="sec"><option value="2">Nhanh (2 giây)</option><option value="3.2">Vừa (3 giây)</option><option value="5">Chậm (5 giây)</option><option value="8">Rất chậm (8 giây)</option></select></label><label class="l">Tiêu đề dải<input type="text" maxlength="60" data-f="title" placeholder="Để trống: Xếp hạng cả năm + năm"></label></div>' +
      '<label class="ck" data-for="nam"><input type="checkbox" data-f="tam"> Hiện chữ “(tạm tính)” khi tháng cuối chưa hết</label><div class="a"><button type="button" class="s" data-a="save">💾 Lưu</button><button type="button" data-a="reset">Về mặc định</button><button type="button" class="x" data-a="del">🗑 Xóa dải này</button><button type="button" data-a="hist">↩ Bản trước</button><button type="button" data-a="x">Đóng</button><span id="dcMsg" role="status"></span></div></div>';
    document.body.appendChild(ov);
    const f = n => ov.querySelector('[data-f=' + n + ']'), msg = (t, bad) => { const m = ov.querySelector('#dcMsg'); m.textContent = t; m.className = bad ? 'bad' : ''; }, save = ov.querySelector('[data-a=save]'), pick = ov.querySelector('#dcPal input');
    const U = n => ov.querySelector('[data-u=' + n + ']'), cur = () => NAMES[k] ? o[k] : o.them.find(x => x.id === k), kind = () => NAMES[k] ? k : 'tu', tuName = x => '📢 ' + (x.t.replace(/^📢\s*/, '') || (lines(x.nd)[0] || '').slice(0, 40) || 'Dải mới (chưa có nội dung)') + (lich(x) ? ' (' + lich(x) + ')' : '');
    const drawSel = () => { const el = f('k'); el.textContent = ''; Object.keys(NAMES).map(x => [x, NAMES[x]]).concat(o.them.map(x => [x.id, tuName(x)])).forEach(x => el.add(new Option(x[1], x[0]))); if (!NAMES[k] && !cur()) k = 'nam'; el.value = k; };
    const near = (el, v) => { const L = [...el.options].map(x => Number(x.value)); el.value = String(L.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a)); };
    const xaBox = ov.querySelector('#dcXa'), sites = (window.__xaCfg && window.__xaCfg.sites) || [];
    const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), all = () => o.xa.add.map(x => [x[0], x[2], x[1]]).concat(sites);
    const drawXa = () => { xaBox.innerHTML = all().map(x => '<label' + (x[2] ? ' title="' + esc(x[2]) + '"' : '') + '><input type="checkbox" data-x="' + esc(x[1]) + '"' + (o.xa.hide.includes(x[1]) ? '' : ' checked') + '><span class="th"><i>⏳</i></span><span>' + esc(x[0]) + '</span><button type="button" class="re" data-re="' + esc(x[1]) + '" title="Chụp lại ảnh" aria-label="Chụp lại ảnh ' + esc(x[0]) + '">↻</button>' + (x[2] ? '<button type="button" data-del="' + esc(x[1]) + '" title="Xóa khỏi slide" aria-label="Xóa ' + esc(x[0]) + '">✕</button>' : '') + '</label>').join(''); all().forEach(x => thumb(x[1])); };
    const urlOf = x => x[2] || 'https://' + x[1] + '.pages.dev/', cell = key => xaBox.querySelector('[data-x="' + key + '"]').parentNode.querySelector('.th');
    /* ảnh nhỏ trong bảng để nhìn ra xã nào lỗi; done(ok) khi có ảnh thật hoặc chờ quá lâu */
    function thumb(key, done) {
      const x = all().find(y => y[1] === key), box = cell(key), C = window.__xaCfg; if (!x || !C || !C.shot) return;
      const t = Object.assign({}, C.ver, o.xa.ver); C.ver = t; box.innerHTML = '<i>⏳</i>'; const im = document.createElement('img'); im.alt = ''; im.src = C.shot(urlOf(x), key); box.appendChild(im);
      C.watch(im, ok => { const i = box.querySelector('i'); if (i) i.textContent = ok ? '' : '⚠️'; if (!ok) im.remove(); if (done) done(ok, x[0]); });
    }
    function reshoot(keys) {
      const v = Math.floor(Date.now() / 1000); let left = keys.length, bad = []; keys.forEach(x => { o.xa.ver[x] = v; }); paint();
      msg('Đang chụp lại ' + (left > 1 ? left + ' ảnh' : 'ảnh') + ', có thể mất tới 1 phút…');
      keys.forEach(x => thumb(x, (ok, name) => { left--; if (!ok) bad.push(name); if (left <= 0) msg(bad.length ? 'Chưa chụp được: ' + bad.join(', ') + '. Kiểm tra trang xã có mở được không rồi thử lại.' : 'Đã có ảnh mới, bấm Lưu để mọi người cùng thấy', bad.length > 0); }));
    }
    ov.querySelector('#dcAll').onclick = () => reshoot(all().map(x => x[1]));
    const addIn = ov.querySelectorAll('#dcAdd input');
    function addXa() {
      const n = addIn[0].value.trim().replace(/^(đảng bộ\s+)?(xã|phường)\s+/i, ''), u = webUrl(addIn[1].value);
      if (!n) return msg('Hãy nhập tên xã.', true); if (!u) return msg('Địa chỉ web chưa đúng, ví dụ: hopthanh.pages.dev', true);
      const key = siteKey(u), had = all().find(x => x[1] === key); if (had) return msg('Địa chỉ này đã có trên slide (' + had[0] + ').', true);
      if (o.xa.add.length >= 30) return msg('Đã thêm tối đa 30 xã.', true);
      o.xa.add.unshift([n, u, key]); o.xa.hide = o.xa.hide.filter(h => h !== key); addIn[0].value = addIn[1].value = ''; drawXa(); paint(); msg('Đã thêm ' + n + ', bấm Lưu để áp dụng'); addIn[0].focus();
    }
    ov.querySelector('#dcAdd button').onclick = addXa; addIn.forEach(i => { i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addXa(); } }; });
    xaBox.onclick = e => { const g = e.target.closest('[data-re]'), d = e.target.closest('[data-del]'); if (g) { e.preventDefault(); reshoot([g.dataset.re]); return; } if (!d) return; e.preventDefault(); delete o.xa.ver[d.dataset.del]; o.xa.add = o.xa.add.filter(x => x[2] !== d.dataset.del); o.xa.hide = o.xa.hide.filter(h => h !== d.dataset.del); drawXa(); paint(); msg('Đã xóa, bấm Lưu để áp dụng'); };
    function paint() {
      const c = cur(), pv = ov.querySelector('#dcPv'), dark = c.fg === 'd', tu = kind() === 'tu';
      if (k === 'xa') { pv.style.background = '#eef1f6'; pv.style.color = '#26354d'; pv.className = c.on ? '' : 'off'; pv.innerHTML = '<span></span>'; pv.children[0].textContent = '🖼 Đang chọn hiện ' + all().filter(x => !c.hide.includes(x[1])).length + '/' + all().length + ' xã ' + (c.dir === 'l' ? '←' : '→'); apply(o); return; }
      pv.style.background = grad(c.bg || BASE[kind()]); pv.style.color = dark ? '#2b1700' : '#fff'; pv.className = c.on ? '' : 'off';
      pv.innerHTML = '<span></span><span style="background:rgba(255,255,255,' + (dark ? '.6' : '.16') + ')"></span>';
      if (tu) { const L = lines(c.nd); pv.children[0].textContent = c.t; pv.children[0].hidden = !c.t; pv.children[1].textContent = L.join(' • ') || (c.t ? '' : 'Nội dung sẽ hiện ở đây'); pv.children[1].hidden = !pv.children[1].textContent; f('k').selectedOptions[0].text = tuName(c); }
      else pv.children[0].textContent = k === 'nam' ? '🏆 ' + (c.title || 'Xếp hạng cả năm ' + new Date().getFullYear()) + (c.tam ? ' (tạm tính)' : '') : NAMES[k];
      if (!tu) pv.children[1].textContent = k === 'nam' ? '🥇 Hạng 1 · Tên đơn vị · 62,50%' : k === 'hl' ? '⭐ 5,00 · Tên đơn vị · 1 phiếu' : k === 'qc' ? 'Thiết kế website theo dõi đảng phí riêng cho xã của bạn' : 'Tên đơn vị – chưa xong 15 hồ sơ';
      ov.querySelectorAll('#dcPal button').forEach(b => b.classList.toggle('on', b.dataset.c === c.bg)); pick.parentNode.classList.toggle('on', !!c.bg && !PAL.includes(c.bg));
      apply(o);   // xem trước ngay trên trang phía sau; đóng mà chưa lưu thì trả lại như cũ
    }
    function fill() {
      drawSel(); const c = cur(), tu = kind() === 'tu'; f('on').checked = c.on; ov.querySelectorAll('[data-for]').forEach(e => { e.style.display = e.dataset.for.split(' ').includes(kind()) ? '' : 'none'; });
      ov.querySelector('[data-a=del]').style.display = tu ? '' : 'none'; ov.querySelector('[data-a=reset]').style.display = tu ? 'none' : ''; if (tu) ['t', 'nd', 'url', 'k', 's', 'fg', 'a', 'z'].forEach(n => { U(n).value = c[n]; });
      if (k === 'xa') { near(f('speed'), c.speed); f('dir').value = c.dir; drawXa(); }
      if (k === 'nam') { f('fg').value = c.fg; near(f('n'), c.n); near(f('sec'), c.sec); f('title').value = c.title; f('tam').checked = c.tam; } if (c.bg) pick.value = c.bg; paint();
    }
    const read = () => { const c = cur(); c.on = f('on').checked; if (k === 'nam') { c.fg = f('fg').value; c.n = Number(f('n').value); c.sec = Number(f('sec').value); c.title = f('title').value.trim(); c.tam = f('tam').checked; } if (k === 'xa') { c.speed = Number(f('speed').value); c.dir = f('dir').value; c.hide = [...xaBox.querySelectorAll('input:not(:checked)')].map(i => i.dataset.x); } paint(); msg('Chưa lưu'); };
    const close = () => { if (busy) return; apply(saved); ov.remove(); document.removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    f('k').onchange = () => { k = f('k').value; fill(); };
    ['on', 'fg', 'n', 'sec', 'tam', 'speed', 'dir'].forEach(n => { f(n).onchange = read; }); xaBox.onchange = read; f('title').oninput = read;
    ov.querySelectorAll('[data-u]').forEach(el => { el.oninput = () => { const n = el.dataset.u, c = cur(); if (n === 'url') { c.url = linkUrl(el.value); if (el.value.trim() && !c.url) { paint(); return msg('Liên kết chưa đúng, ví dụ: https://laocai.gov.vn', true); } } else c[n] = n === 's' ? Number(el.value) : n === 'a' || n === 'z' ? ngay(el.value) : el.value; paint(); if (c.a && c.z && c.z < c.a) return msg('Ngày kết thúc đang trước ngày bắt đầu.', true); msg('Chưa lưu' + (c.on && lich(c) ? '. Dải ' + lich(c) + ' nên chưa hiện trên trang' : '')); }; });
    function addTu() {
      if (o.them.length >= MAXT) return msg('Đã có tối đa ' + MAXT + ' dải tự thêm, hãy xóa bớt hoặc sửa dải cũ.', true);
      const x = cleanTu({ id: 't' + Date.now().toString(36) }); o.them.push(x); k = x.id; fill(); msg('Nhập nội dung rồi bấm Lưu'); U('t').focus();
    }
    pick.oninput = () => { cur().bg = pick.value; paint(); msg('Chưa lưu'); };
    async function doSave() {
      const empty = o.them.find(x => x.on && !x.t.trim() && !lines(x.nd).length); if (empty) { k = empty.id; fill(); U('nd').focus(); return msg('Dải này chưa có nội dung, hãy nhập hoặc xóa đi.', true); }
      if (kind() === 'tu' && U('url').value.trim() && !cur().url) return msg('Liên kết chưa đúng, hãy sửa hoặc để trống rồi lưu.', true);
      const sai = o.them.find(x => x.a && x.z && x.z < x.a); if (sai) { k = sai.id; fill(); return msg('Ngày kết thúc đang trước ngày bắt đầu, hãy sửa lại.', true); }
      busy = true; save.disabled = true; msg('Đang lưu…');
      try {
        const nb = await store(b => Object.assign(b, clean(o)));
        saved = clean(nb); o = clean(nb); fill(); msg('Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN'));
      } catch (e) { msg(String((e && e.message) || e), true); }
      finally { busy = false; save.disabled = false; }
    }
    ov.addEventListener('click', e => {
      const c = e.target.closest('#dcPal button'), a = e.target.closest('[data-a]');
      if (c) { cur().bg = c.dataset.c; paint(); msg('Chưa lưu'); } else if (e.target === ov || (a && a.dataset.a === 'x')) close(); else if (a && a.dataset.a === 'new') addTu(); else if (a && a.dataset.a === 'hist') { if (busy) return; if (JSON.stringify(clean(o)) !== JSON.stringify(clean(saved))) return msg('Đang có chỗ chưa lưu. Hãy Lưu, hoặc Đóng rồi mở lại để bỏ, trước khi xem bản trước.', true); close(); openHist(); } else if (a && a.dataset.a === 'del') { o.them = o.them.filter(x => x.id !== k); k = 'nam'; fill(); msg('Đã xóa dải, bấm Lưu để áp dụng'); } else if (a && a.dataset.a === 'reset') { o[k] = clean({ [k]: k === 'xa' ? { add: o.xa.add, ver: o.xa.ver } : DEF[k] })[k]; fill(); msg('Đã đưa về mặc định, bấm Lưu để áp dụng'); } else if (a && a.dataset.a === 'save') doSave();
    });
    save.disabled = true; fill(); msg('Đang tải cấu hình…');
    jsonp('?action=popup_get').then(d => { if (!d || !d.ok) throw new Error('Không tải được cấu hình.'); saved = clean((d.cfg || {}).bars); o = clean((d.cfg || {}).bars); fill(); msg(''); save.disabled = false; ov.querySelector('[data-a=new]').disabled = false; }).catch(e => msg(String(e.message || e) + ' Đóng rồi mở lại để thử.', true));
  }
  const b = document.getElementById('barCtlOpen'); if (b) b.addEventListener('click', open);
})();
