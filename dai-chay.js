/*
 * Điều khiển dải chạy trên Tổng quan (Quản trị → Nội dung & đơn vị → Điều khiển dải chạy).
 * Cấu hình dùng chung cho mọi người xem, lưu cùng chỗ với cấu hình popup (Apps Script: popup_get / popup_set), dưới khóa "bars":
 *   { nam:{on,title,n,sec,bg,fg,tam}, ton:{on,bg}, hl:{on,bg}, qc:{on,bg}, xa:{on,speed,dir,hide,add:[[tên,địa chỉ,khóa]],ver:{khóa:số lần chụp}}, v }
 * Lưu xong đọc lại để chắc máy chủ đã giữ; máy chủ bỏ khóa này thì báo rõ, không báo "Đã lưu".
 */
(function () {
  'use strict';
  const API = 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec', CK = 'popup.cfg';
  const NAMES = { nam: '🏆 Xếp hạng cả năm', hl: '⭐ Đánh giá mức độ hài lòng', ton: '🔴 Cảnh báo hồ sơ tồn', qc: '🌐 QC thiết kế website', xa: '🖼 Slide web các xã' };
  const DEF = { nam: { on: true, title: '', n: 10, sec: 3.2, bg: '', fg: 'w', tam: true }, hl: { on: true, bg: '' }, ton: { on: true, bg: '' }, qc: { on: false, bg: '' }, xa: { on: true, speed: 34, dir: 'r', hide: [], add: [], ver: {} } };   // QC: mặc định ẩn (style#hide-ad-strip trong index.html)
  const BASE = { nam: '#b06200', hl: '#0b4f8c', ton: '#d3242b', qc: '#7a0c22' }, SEL = { nam: '#yrBar', hl: '#hlFab', ton: '#alertTonChip', qc: '#adStrip', xa: '#xaSlide' };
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
  function clean(b) {
    b = b && typeof b === 'object' ? b : {}; const x = Object.assign({}, DEF.nam, b.nam);
    const o = { nam: { on: x.on !== false, title: String(x.title || '').slice(0, 60), n: Math.round(num(x.n, 1, 103, 10)), sec: num(x.sec, 1.5, 15, 3.2), bg: hex(x.bg), fg: x.fg === 'd' ? 'd' : 'w', tam: x.tam !== false }, v: Number(b.v) || 0 };
    ['hl', 'ton', 'qc'].forEach(k => { const y = Object.assign({}, DEF[k], b[k]); o[k] = { on: y.on !== false, bg: hex(y.bg) }; });
    const z = Object.assign({}, DEF.xa, b.xa);
    o.xa = { on: z.on !== false, speed: num(z.speed, 5, 200, 34), dir: z.dir === 'l' ? 'l' : 'r', hide: (Array.isArray(z.hide) ? z.hide : []).filter(x => /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 60), add: [], ver: {} };
    Object.keys(z.ver && typeof z.ver === 'object' ? z.ver : {}).slice(0, 60).forEach(x => { const n = Math.floor(Number(z.ver[x])); if (/^[a-z0-9-]{1,40}$/.test(x) && n > 0 && n < 1e11) o.xa.ver[x] = n; });
    (Array.isArray(z.add) ? z.add : []).slice(0, 30).forEach(x => { const u = webUrl(x && x[1]), n = String((x && x[0]) || '').trim().slice(0, 30); if (u && n && !o.xa.add.some(y => y[2] === siteKey(u))) o.xa.add.push([n, u, siteKey(u)]); });
    return o;
  }
  /* ---------- áp dụng lên trang ---------- */
  function apply(b) {
    const o = clean(b); let st = document.getElementById('daiChayCss');
    if (!st) { st = document.createElement('style'); st.id = 'daiChayCss'; document.head.appendChild(st); }
    st.textContent = Object.keys(SEL).map(k => 'html' + (k === 'qc' && o[k].on ? ':not(.app-mode)' : '') + ' body ' + SEL[k] + '{' + (!o[k].on ? 'display:none!important;' : k === 'qc' ? 'display:flex!important;' : '') + (o[k].bg ? 'background:' + grad(o[k].bg) + '!important;' : '') + '}').join('') +
      (o.nam.fg === 'd' ? 'html body #yrBar{color:#2b1700!important}html body #yrBar .f{color:#2b1700;background:rgba(255,255,255,.6)}html body #yrBar .f b{color:#2b1700}html body #yrBar .f.go{animation-name:yrfd}@keyframes yrfd{0%{opacity:0;transform:translateY(7px);background:#fff}12%{opacity:1;transform:none;background:#fff}28%{background:rgba(255,255,255,.6)}88%{opacity:1}100%{opacity:.15}}' : '');
    if (window.__xaCfg) Object.assign(window.__xaCfg, { speed: o.xa.speed, dir: o.xa.dir, hide: o.xa.hide, add: o.xa.add, ver: o.xa.ver });
    if (window.YearSum && YearSum.setBar) YearSum.setBar(o.nam);
  }
  const jsonp = q => new Promise((ok, no) => {
    const cb = '__dc' + Date.now() + Math.random().toString(36).slice(2, 6), s = document.createElement('script');
    const end = (f, v) => { clearTimeout(t); window[cb] = () => { }; s.remove(); f(v); }, t = setTimeout(() => end(no, new Error('Máy chủ không trả lời')), 20000);
    window[cb] = d => end(ok, d); s.onerror = () => end(no, new Error('Không kết nối được máy chủ')); s.src = API + q + '&callback=' + cb; document.head.appendChild(s);
  });
  const remember = c => { try { localStorage.setItem(CK, JSON.stringify(c)); } catch (e) { /* bộ nhớ bị chặn */ } };
  try { const c = JSON.parse(localStorage.getItem(CK) || 'null'); if (c && c.bars) { apply(c.bars); if (window.SiteCfg) SiteCfg.apply(c.bars.site); } } catch (e) { /* bản nhớ hỏng: chờ máy chủ */ }
  setTimeout(() => jsonp('?action=popup_get').then(d => { if (d && d.ok && !document.getElementById('dcOv') && !document.getElementById('scOv')) { const b = (d.cfg || {}).bars; remember(d.cfg || {}); apply(b); if (window.SiteCfg) SiteCfg.apply((b || {}).site); } }, () => { }), 1500);

  /* Lưu dùng chung cho Điều khiển dải chạy và Cấu hình trang: đọc bản mới nhất trên máy chủ, chỉ sửa phần của mình, ghi rồi đọc lại để chắc */
  async function store(edit) {
    const tk = window.AUTH && AUTH.fresh ? await AUTH.fresh() : ''; if (!tk) throw new Error('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.');
    const cur = await jsonp('?action=popup_get'); if (!cur || !cur.ok) throw new Error('Không đọc được cấu hình hiện tại nên chưa lưu.');
    const cfg = Object.assign({}, cur.cfg), b = Object.assign({}, cfg.bars); edit(b); b.v = Date.now(); cfg.bars = b;
    if (JSON.stringify(b).length > 2000) throw new Error('Cấu hình quá dài, hãy xóa bớt xã tự thêm trên slide rồi lưu lại.');
    const r = await jsonp('?action=popup_set&idToken=' + encodeURIComponent(tk) + '&cfg=' + encodeURIComponent(JSON.stringify(cfg)));
    if (!r || !r.ok) throw new Error(r && r.error === 'forbidden' ? 'Tài khoản chưa đủ quyền.' : 'Máy chủ báo lỗi: ' + ((r && r.error) || 'không rõ'));
    const chk = await jsonp('?action=popup_get');
    if (!(chk && chk.cfg && chk.cfg.bars && chk.cfg.bars.v === b.v)) throw new Error('Máy chủ chưa giữ cấu hình này, cần cập nhật Apps Script “Input DangPhi”. Chưa lưu được cho mọi người.');
    remember(chk.cfg); return chk.cfg.bars;
  }
  window.BarStore = { save: store, load: () => jsonp('?action=popup_get').then(d => { if (!d || !d.ok) throw new Error('Không tải được cấu hình.'); return (d.cfg || {}).bars || {}; }) };

  /* ---------- cửa sổ điều khiển ---------- */
  const CSS = '#dcOv{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(15,25,40,.5)}#dcBox{box-sizing:border-box;width:min(680px,100%);max-height:96vh;max-height:96dvh;overflow:auto;padding:16px 20px 0;border-radius:16px;background:#fff;color:#26354d;font:14px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.35)}#dcBox h3{margin:0 0 4px;font-size:18px}#dcBox p{margin:0 0 10px;font-size:13px;color:#5d6b82}#dcBox label.l,#dcBox div.l{display:block;margin:0 0 10px;font-size:13px;font-weight:600}#dcBox .l>select,#dcBox .l>input:not([type=checkbox]){display:block;box-sizing:border-box;width:100%;height:36px;margin-top:3px;padding:0 9px;border:1px solid #c9d3e0;border-radius:8px;font:14px "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d}#dcBox .ck{display:flex;align-items:center;gap:8px;margin:0 0 10px;font-size:14px;font-weight:600}#dcBox .ck input{width:18px;height:18px;margin:0}#dcBox .g{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}@media(max-width:560px){#dcBox .g{grid-template-columns:1fr}}' +
    '#dcXa{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px 14px;margin-top:6px}#dcAdd{display:grid;grid-template-columns:1fr 1.4fr auto;gap:8px;margin-top:5px}#dcAdd input,#dcAdd button{box-sizing:border-box;min-width:0;height:36px;padding:0 10px;border:1px solid #c9d3e0;border-radius:8px;font:14px "Segoe UI",Arial,sans-serif;background:#fff;color:#26354d}#dcAdd button{background:#12875f;border-color:#12875f;color:#fff;font-weight:700;cursor:pointer}@media(max-width:560px){#dcAdd{grid-template-columns:1fr}}#dcAll{margin-left:6px;height:28px;padding:0 10px;border:1px solid #c9d3e0;border-radius:7px;background:#fff;color:#1c57a8;font:700 12px "Segoe UI",Arial,sans-serif;cursor:pointer}#dcXa .th{flex:none;width:48px;height:30px;border-radius:5px;background:#e3e8f0;overflow:hidden;display:grid;place-items:center;font-size:13px}#dcXa .th img{grid-area:1/1;width:100%;height:100%;object-fit:cover;object-position:top}#dcXa .th i{grid-area:1/1;font-style:normal}#dcXa button.re{background:#e4edff;color:#1c57a8;font-size:15px}#dcXa button+button{margin-left:0}#dcXa button{width:24px;height:24px;margin-left:auto;padding:0;border:0;border-radius:6px;background:#fde0de;color:#a81d27;font:700 13px Arial,sans-serif;cursor:pointer}#dcXa label span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#dcXa input,#dcXa button{flex:none}#dcXa label{min-width:0;display:flex;align-items:center;gap:7px;font-weight:500}#dcXa input{width:17px;height:17px;margin:0}#dcPal{display:flex;flex-wrap:wrap;gap:7px;margin-top:5px}#dcPal button,#dcPal label{box-sizing:border-box;width:30px;height:30px;padding:0;border:2px solid #fff;border-radius:8px;box-shadow:0 0 0 1px #c9d3e0;cursor:pointer}#dcPal .on{box-shadow:0 0 0 3px #1c57a8}#dcPal .df{width:auto;padding:0 10px;background:#eef1f6;font:600 12px "Segoe UI",Arial,sans-serif;color:#26354d}#dcPal label{background:conic-gradient(red,#ff0,lime,cyan,blue,#f0f,red);overflow:hidden}#dcPal input{opacity:0;width:100%;height:100%;cursor:pointer}' +
    '#dcPv{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;min-height:38px;margin:4px 0 12px;padding:6px 12px;box-sizing:border-box;border-radius:14px;font:800 13px "Segoe UI",Arial,sans-serif;text-align:center}#dcPv.off{opacity:.35;text-decoration:line-through}#dcPv span+span{padding:3px 12px;border-radius:8px}#dcBox .a{position:sticky;bottom:0;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 0 14px;border-top:1px solid #e3e9f1;background:#fff}#dcBox .a button{height:38px;padding:0 16px;border:1px solid #c9d3e0;border-radius:9px;background:#fff;color:#26354d;font:700 13px "Segoe UI",Arial,sans-serif;cursor:pointer}#dcBox .a .s{border-color:#14294a;background:#14294a;color:#fff}#dcBox button:disabled{opacity:.5}#dcMsg{flex:1 1 200px;font-size:13px;color:#0a6446}#dcMsg.bad{color:#b01218}';
  function open() {
    if (document.getElementById('dcOv')) return;
    let o = clean(null), saved = o, k = 'nam', busy = false;
    const ov = document.createElement('div'); ov.id = 'dcOv';
    ov.innerHTML = '<style>' + CSS + '</style><div id="dcBox" role="dialog" aria-modal="true" aria-labelledby="dcT"><h3 id="dcT">🎞 Điều khiển dải chạy</h3><p>Các dải ở đầu trang Tổng quan. Bấm Lưu để áp dụng cho mọi người truy cập (tải lại trang là thấy).</p>' +
      '<label class="l">Dải cần chỉnh<select data-f="k">' + Object.keys(NAMES).map(x => '<option value="' + x + '">' + NAMES[x] + '</option>').join('') + '</select></label><div id="dcPv" aria-hidden="true"></div><label class="ck"><input type="checkbox" data-f="on"> Hiện dải này trên trang</label>' +
      '<div class="l" data-for="nam hl ton qc">Màu nền<div id="dcPal"><button type="button" class="df" data-c="">Mặc định</button>' + PAL.map(c => '<button type="button" data-c="' + c + '" style="background:' + c + '" title="' + c + '" aria-label="Màu ' + c + '"></button>').join('') + '<label title="Chọn màu khác"><input type="color" value="#b06200" aria-label="Chọn màu khác"></label></div></div>' +
      '<div class="g" data-for="xa"><label class="l">Tốc độ trượt<select data-f="speed"><option value="15">Rất chậm</option><option value="34">Vừa</option><option value="60">Nhanh</option><option value="100">Rất nhanh</option></select></label><label class="l">Chiều chạy<select data-f="dir"><option value="r">Trái sang phải →</option><option value="l">← Phải sang trái</option></select></label></div><div class="l" data-for="xa">Xã được hiện trên slide (ảnh lỗi thì bấm ↻ để chụp lại) <button type="button" id="dcAll">↻ Chụp lại tất cả</button><div id="dcXa"></div></div><div class="l" data-for="xa">Thêm xã mới<div id="dcAdd"><input type="text" maxlength="30" placeholder="Tên xã, ví dụ: Hợp Thành" aria-label="Tên xã"><input type="text" inputmode="url" maxlength="140" placeholder="Địa chỉ web, ví dụ: hopthanh.pages.dev" aria-label="Địa chỉ web"><button type="button">➕ Thêm</button></div></div>' +
      '<div class="g" data-for="nam"><label class="l">Màu chữ<select data-f="fg"><option value="w">Trắng (hợp nền đậm)</option><option value="d">Nâu đậm (hợp nền sáng)</option></select></label><label class="l">Số đơn vị chạy<select data-f="n">' + [3, 5, 10, 20, 30, 50, 103].map(n => '<option value="' + n + '">' + (n === 103 ? 'Tất cả 103 đơn vị' : 'Top ' + n) + '</option>').join('') + '</select></label><label class="l">Tốc độ đổi đơn vị<select data-f="sec"><option value="2">Nhanh (2 giây)</option><option value="3.2">Vừa (3 giây)</option><option value="5">Chậm (5 giây)</option><option value="8">Rất chậm (8 giây)</option></select></label><label class="l">Tiêu đề dải<input type="text" maxlength="60" data-f="title" placeholder="Để trống: Xếp hạng cả năm + năm"></label></div>' +
      '<label class="ck" data-for="nam"><input type="checkbox" data-f="tam"> Hiện chữ “(tạm tính)” khi tháng cuối chưa hết</label><div class="a"><button type="button" class="s" data-a="save">💾 Lưu</button><button type="button" data-a="reset">Về mặc định</button><button type="button" data-a="x">Đóng</button><span id="dcMsg" role="status"></span></div></div>';
    document.body.appendChild(ov);
    const f = n => ov.querySelector('[data-f=' + n + ']'), msg = (t, bad) => { const m = ov.querySelector('#dcMsg'); m.textContent = t; m.className = bad ? 'bad' : ''; }, save = ov.querySelector('[data-a=save]'), pick = ov.querySelector('#dcPal input');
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
      const c = o[k], pv = ov.querySelector('#dcPv'), dark = k === 'nam' && c.fg === 'd';
      if (k === 'xa') { pv.style.background = '#eef1f6'; pv.style.color = '#26354d'; pv.className = c.on ? '' : 'off'; pv.innerHTML = '<span></span>'; pv.children[0].textContent = '🖼 Đang chọn hiện ' + all().filter(x => !c.hide.includes(x[1])).length + '/' + all().length + ' xã ' + (c.dir === 'l' ? '←' : '→'); apply(o); return; }
      pv.style.background = grad(c.bg || BASE[k]); pv.style.color = dark ? '#2b1700' : '#fff'; pv.className = c.on ? '' : 'off';
      pv.innerHTML = '<span></span><span style="background:rgba(255,255,255,' + (dark ? '.6' : '.16') + ')"></span>';
      pv.children[0].textContent = k === 'nam' ? '🏆 ' + (c.title || 'Xếp hạng cả năm ' + new Date().getFullYear()) + (c.tam ? ' (tạm tính)' : '') : NAMES[k];
      pv.children[1].textContent = k === 'nam' ? '🥇 Hạng 1 · Tên đơn vị · 62,50%' : k === 'hl' ? '⭐ 5,00 · Tên đơn vị · 1 phiếu' : k === 'qc' ? 'Thiết kế website theo dõi đảng phí riêng cho xã của bạn' : 'Tên đơn vị – chưa xong 15 hồ sơ';
      ov.querySelectorAll('#dcPal button').forEach(b => b.classList.toggle('on', b.dataset.c === c.bg)); pick.parentNode.classList.toggle('on', !!c.bg && !PAL.includes(c.bg));
      apply(o);   // xem trước ngay trên trang phía sau; đóng mà chưa lưu thì trả lại như cũ
    }
    function fill() {
      const c = o[k]; f('on').checked = c.on; ov.querySelectorAll('[data-for]').forEach(e => { e.style.display = e.dataset.for.split(' ').includes(k) ? '' : 'none'; });
      if (k === 'xa') { near(f('speed'), c.speed); f('dir').value = c.dir; drawXa(); }
      if (k === 'nam') { f('fg').value = c.fg; near(f('n'), c.n); near(f('sec'), c.sec); f('title').value = c.title; f('tam').checked = c.tam; } if (c.bg) pick.value = c.bg; paint();
    }
    const read = () => { const c = o[k]; c.on = f('on').checked; if (k === 'nam') { c.fg = f('fg').value; c.n = Number(f('n').value); c.sec = Number(f('sec').value); c.title = f('title').value.trim(); c.tam = f('tam').checked; } if (k === 'xa') { c.speed = Number(f('speed').value); c.dir = f('dir').value; c.hide = [...xaBox.querySelectorAll('input:not(:checked)')].map(i => i.dataset.x); } paint(); msg('Chưa lưu'); };
    const close = () => { if (busy) return; apply(saved); ov.remove(); document.removeEventListener('keydown', key); }, key = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    f('k').onchange = () => { k = f('k').value; fill(); };
    ['on', 'fg', 'n', 'sec', 'tam', 'speed', 'dir'].forEach(n => { f(n).onchange = read; }); xaBox.onchange = read; f('title').oninput = read;
    pick.oninput = () => { o[k].bg = pick.value; paint(); msg('Chưa lưu'); };
    async function doSave() {
      busy = true; save.disabled = true; msg('Đang lưu…');
      try {
        const nb = await store(b => Object.assign(b, clean(o)));
        saved = clean(nb); o = clean(nb); fill(); msg('Đã lưu lúc ' + new Date().toLocaleTimeString('vi-VN'));
      } catch (e) { msg(String((e && e.message) || e), true); }
      finally { busy = false; save.disabled = false; }
    }
    ov.addEventListener('click', e => {
      const c = e.target.closest('#dcPal button'), a = e.target.closest('[data-a]');
      if (c) { o[k].bg = c.dataset.c; paint(); msg('Chưa lưu'); } else if (e.target === ov || (a && a.dataset.a === 'x')) close(); else if (a && a.dataset.a === 'reset') { o[k] = clean({ [k]: k === 'xa' ? { add: o.xa.add, ver: o.xa.ver } : DEF[k] })[k]; fill(); msg('Đã đưa về mặc định, bấm Lưu để áp dụng'); } else if (a && a.dataset.a === 'save') doSave();
    });
    save.disabled = true; fill(); msg('Đang tải cấu hình…');
    jsonp('?action=popup_get').then(d => { if (!d || !d.ok) throw new Error('Không tải được cấu hình.'); saved = clean((d.cfg || {}).bars); o = clean((d.cfg || {}).bars); fill(); msg(''); save.disabled = false; }).catch(e => msg(String(e.message || e) + ' Đóng rồi mở lại để thử.', true));
  }
  const b = document.getElementById('barCtlOpen'); if (b) b.addEventListener('click', open);
})();
