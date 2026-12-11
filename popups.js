/* Các popup chào mừng/thông báo: Giáng sinh, Tết Dương lịch, Tết Nguyên đán, Thông báo tùy chỉnh.
   Cấu hình (bật/tắt, ngày, tần suất, lời chúc) lưu ở Apps Script (action popup_get), sửa ở Quản trị → Nội dung & đơn vị → Điều khiển popup.
   Nhiều popup cùng đến hạn thì hiện lần lượt. ?popup=xmas|newyear|tet|notice để xem thử (bất kỳ lúc nào); ?popup=0 để tắt; (cũ: ?xmas=1, ?xmas=0). Có nút ×, phím Esc, kéo thả. */
(function () {
  var API = 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec';
  var YEAR = new Date().getFullYear();
  function star(cx, cy, r) { var d = ''; for (var i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.382 : r, a = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ' ' + (cy + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; }
  function flagArt(big, sub) {
    return '<svg viewBox="0 0 220 200" role="img" aria-label="Quốc kỳ Việt Nam"><rect x="38" y="16" width="6" height="150" rx="3" fill="#e8d9a8"/><circle cx="41" cy="14" r="6" fill="#ffd166"/>' +
      '<g class="xmFlag"><path d="M44 24C80 10 110 38 160 22L160 104C110 120 80 92 44 106Z" fill="#da251d" stroke="#fff3c4" stroke-width="2"/><path fill="#ffff00" d="' + star(100, 64, 24) + '"/></g>' +
      '<text x="110" y="156" text-anchor="middle" font-family="Times New Roman,Times,serif" font-weight="700" font-size="46" fill="#ffd166" stroke="#b8860b" stroke-width="1.4">' + big + '</text>' +
      '<text x="110" y="182" text-anchor="middle" font-family="Times New Roman,Times,serif" font-size="13" fill="#fff3c4" font-style="italic">' + sub + '</text></svg>';
  }
  var ART = {
    xmas: function () { return '<svg viewBox="0 0 220 230" role="img" aria-label="Ông già Noel"><defs><linearGradient id="xmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e53935"/><stop offset="1" stop-color="#b71c1c"/></linearGradient></defs>' +
      '<ellipse cx="110" cy="222" rx="62" ry="6" fill="#000" opacity=".25"/>' +
      '<rect x="72" y="186" width="30" height="34" rx="8" fill="#3b2a24"/><rect x="118" y="186" width="30" height="34" rx="8" fill="#3b2a24"/>' +
      '<path d="M56 112c0-22 16-34 54-34s54 12 54 34v80c0 8-6 14-14 14H70c-8 0-14-6-14-14z" fill="url(#xmg)"/>' +
      '<rect x="56" y="150" width="108" height="16" fill="#222"/><rect x="98" y="147" width="24" height="22" rx="3" fill="#f7c948"/><rect x="104" y="153" width="12" height="10" rx="2" fill="#b71c1c"/>' +
      '<rect x="56" y="196" width="108" height="14" rx="7" fill="#fff"/><rect x="104" y="80" width="12" height="70" fill="#fff" opacity=".0"/>' +
      '<rect x="100" y="80" width="20" height="68" fill="#fff" opacity=".0"/>' +
      '<g class="xmArm"><path d="M164 100c18-6 28-22 30-40" stroke="#c62828" stroke-width="22" stroke-linecap="round" fill="none"/><circle cx="196" cy="54" r="12" fill="#2e7d32"/></g>' +
      '<path d="M56 100c-10 10-14 26-8 40" stroke="#c62828" stroke-width="22" stroke-linecap="round" fill="none"/><circle cx="46" cy="146" r="12" fill="#2e7d32"/>' +
      '<circle cx="110" cy="66" r="38" fill="#f6d4b4"/>' +
      '<path d="M66 70c0 40 20 62 44 62s44-22 44-62c-10 12-26 16-44 16S76 82 66 70z" fill="#fff"/>' +
      '<path d="M84 86c8-6 18-8 26-8s18 2 26 8c-4 10-14 14-26 14s-22-4-26-14z" fill="#fff"/>' +
      '<circle cx="110" cy="74" r="7" fill="#e57368"/>' +
      '<g class="xmEye"><path d="M90 62q5-6 10 0M120 62q5-6 10 0" stroke="#3b2a24" stroke-width="3" fill="none" stroke-linecap="round"/></g>' +
      '<path d="M98 94q12 12 24 0" stroke="#b71c1c" stroke-width="4" fill="none" stroke-linecap="round"/>' +
      '<path d="M68 52c0-34 22-50 52-48 20 2 32 12 34 32-24-8-56-8-86 16z" fill="url(#xmg)"/>' +
      '<rect x="64" y="38" width="92" height="16" rx="8" fill="#fff"/><circle class="xmPom" cx="160" cy="14" r="11" fill="#fff"/>' +
      '<g class="xmSt"><path d="M24 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffe9a8"/><path d="M192 120l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#ffe9a8" style="animation-delay:-.7s"/><path d="M30 150l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" style="animation-delay:-1.3s"/></g></svg>'; },
    newyear: function () {
      var b = '', cols = ['#ffd166', '#ff7b9c', '#7bdff2', '#b8f2a0'], pos = [[60, 70], [150, 55], [105, 120]];
      pos.forEach(function (p, k) { var l = ''; for (var a = 0; a < 12; a++) { var r = a * Math.PI / 6; l += '<line x1="' + (p[0] + Math.cos(r) * 8).toFixed(1) + '" y1="' + (p[1] + Math.sin(r) * 8).toFixed(1) + '" x2="' + (p[0] + Math.cos(r) * 30).toFixed(1) + '" y2="' + (p[1] + Math.sin(r) * 30).toFixed(1) + '" />'; }
        b += '<g class="xmFw" style="animation-delay:' + (k * 0.6) + 's;color:' + cols[k] + '" transform-origin="' + p[0] + ' ' + p[1] + '"><g stroke="currentColor" stroke-width="3" stroke-linecap="round">' + l + '</g><circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="currentColor"/></g>'; });
      return '<svg viewBox="0 0 220 200" role="img" aria-label="Pháo hoa năm mới">' + b + '<text x="110" y="182" text-anchor="middle" font-family="Times New Roman,Times,serif" font-weight="700" font-size="58" fill="#ffd166" stroke="#b8860b" stroke-width="1.5">' + (YEAR + (new Date().getMonth() > 5 ? 1 : 0)) + '</text></svg>';
    },
    tet: function () {
      var fl = '', P = [[50, 60], [98, 40], [150, 70], [78, 105], [130, 120], [175, 38], [30, 118]];
      P.forEach(function (p, k) { var pe = ''; for (var a = 0; a < 5; a++) { var r = a * 2 * Math.PI / 5 - Math.PI / 2; pe += '<circle cx="' + (p[0] + Math.cos(r) * 8).toFixed(1) + '" cy="' + (p[1] + Math.sin(r) * 8).toFixed(1) + '" r="7.5" fill="#ffd23f"/>'; }
        fl += '<g class="xmFl" style="animation-delay:-' + (k * 0.35) + 's">' + pe + '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4.5" fill="#e07b00"/></g>'; });
      return '<svg viewBox="0 0 220 200" role="img" aria-label="Hoa mai ngày Tết"><path d="M10 175C60 150 70 110 110 100S170 70 200 20M78 105C80 80 70 70 50 60M130 118c10 20 30 30 45 36M110 100c-4-22 6-44 28-60" stroke="#5a3418" stroke-width="7" stroke-linecap="round" fill="none"/>' + fl +
        '<g transform="translate(150 118) rotate(10)" class="xmEnv"><rect width="44" height="60" rx="6" fill="#d71920" stroke="#ffd23f" stroke-width="2.5"/><path d="M0 18q22 20 44 0" stroke="#ffd23f" stroke-width="2.5" fill="none"/><circle cx="22" cy="28" r="7" fill="#ffd23f"/></g></svg>';
    },
    giaiphong: function () { return flagArt('30·4', 'Thống nhất non sông'); },
    quockhanh: function () { return flagArt('2·9', 'Độc lập – Tự do – Hạnh phúc'); },
    laodong: function () {
      var teeth = ''; for (var a = 0; a < 12; a++) teeth += '<rect x="-7" y="-52" width="14" height="16" rx="3" transform="rotate(' + (a * 30) + ')"/>';
      return '<svg viewBox="0 0 220 200" role="img" aria-label="Quốc tế Lao động"><g transform="translate(110 88)"><g class="xmGear" fill="#ffd166" stroke="#b8860b" stroke-width="2">' + teeth + '<circle r="44"/></g><circle r="26" fill="#b01218" stroke="#b8860b" stroke-width="2"/><path fill="#ffd23f" d="' + star(0, 1, 20) + '"/></g>' +
        '<text x="110" y="188" text-anchor="middle" font-family="Times New Roman,Times,serif" font-weight="700" font-size="40" fill="#ffd166" stroke="#b8860b" stroke-width="1.2">1·5</text></svg>';
    },
    notice: function () {
      return '<svg viewBox="0 0 220 170" role="img" aria-label="Thông báo"><g class="xmArm" style="transform-origin:60% 60%"><path d="M40 70v34l86 40V30z" fill="#ffd166" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><rect x="18" y="72" width="30" height="30" rx="6" fill="#fff"/><path d="M52 104l10 40h22l-8-36" fill="#fff"/></g><g stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none"><path class="xmW1" d="M148 66c10 10 10 24 0 34"/><path class="xmW2" d="M166 50c20 18 20 58 0 76"/></g></svg>';
    }
  };
  var yd = function (mf, mt) { /* mốc theo năm (MM-DD): tự lấy năm hiện tại, qua hạn thì sang năm sau */
    var y = new Date().getFullYear(), d = today(), f = y + '-' + mf, t = (mt < mf ? y + 1 : y) + '-' + mt;
    if (t < d) { f = (y + 1) + '-' + mf; t = (mt < mf ? y + 2 : y + 1) + '-' + mt; }
    return { mode: 'auto', from: f, to: t, freq: 'day' };
  };
  var T = {
    xmas: { th: 'xmas', sub: function () { return 'Merry Christmas ' + YEAR; }, title: 'Chúc mừng Giáng sinh!', text: 'Chúc quý đồng chí và gia đình một mùa Giáng sinh an lành, ấm áp và tràn đầy niềm vui. Chúc công việc thuận lợi, hoàn thành tốt nhiệm vụ cuối năm.', btn: 'Xin cảm ơn', snow: 1, def: null, mm: ['12-11', '12-26'] },
    newyear: { th: 'ny', sub: function () { return 'Happy New Year'; }, title: 'Chúc mừng năm mới!', text: 'Chúc quý đồng chí và gia đình năm mới sức khỏe, hạnh phúc, thành công. Chúc toàn đơn vị hoàn thành xuất sắc mọi nhiệm vụ được giao.', btn: 'Xin cảm ơn', snow: 0, def: null, mm: ['12-28', '01-03'] },
    tet: { th: 'tet', sub: function () { return 'Xuân Đinh Mùi 2027'; }, title: 'Chúc mừng năm mới!', text: 'Nhân dịp Tết Nguyên đán Đinh Mùi 2027, chúc quý đồng chí và gia đình một năm mới an khang, thịnh vượng, vạn sự như ý.', btn: 'Xin cảm ơn', snow: 0, petals: 1, def: { mode: 'auto', from: '2027-02-01', to: '2027-02-14', freq: 'day' } },
    giaiphong: { th: 'flag', sub: function () { return 'Ngày Giải phóng miền Nam'; }, title: 'Mừng ngày Thống nhất đất nước!', text: 'Kỷ niệm ngày Giải phóng miền Nam, thống nhất đất nước 30/4. Chúc quý đồng chí và gia đình một kỳ nghỉ lễ vui vẻ, ý nghĩa.', btn: 'Xin cảm ơn', snow: 0, def: null, mm: ['04-28', '04-30'] },
    laodong: { th: 'labor', sub: function () { return 'Quốc tế Lao động 1/5'; }, title: 'Mừng ngày Quốc tế Lao động!', text: 'Chúc quý đồng chí và toàn thể cán bộ, người lao động một ngày 1/5 ý nghĩa, nhiều sức khỏe và niềm vui.', btn: 'Xin cảm ơn', snow: 0, def: null, mm: ['05-01', '05-02'] },
    quockhanh: { th: 'flag', sub: function () { return 'Quốc khánh nước CHXHCN Việt Nam'; }, title: 'Mừng Quốc khánh 2/9!', text: 'Chúc mừng ngày Quốc khánh 2/9. Chúc quý đồng chí và gia đình một kỳ nghỉ lễ an lành, hạnh phúc.', btn: 'Xin cảm ơn', snow: 0, def: null, mm: ['08-31', '09-02'] },
    notice: { th: 'notice', sub: function () { return 'Thông báo'; }, title: 'Thông báo', text: '', btn: 'Đã hiểu', snow: 0, def: { mode: 'off', from: '2026-12-11', to: '2026-12-31', freq: 'day' } }
  };
  var ORDER = ['notice', 'xmas', 'newyear', 'tet', 'giaiphong', 'laodong', 'quockhanh'];
  window.__popupTypes = T; window.__popupOrder = ORDER;
  var esc0 = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var today = function () { var n = new Date(), p = function (x) { return String(x).padStart(2, '0'); }; return n.getFullYear() + '-' + p(n.getMonth() + 1) + '-' + p(n.getDate()); };
  Object.keys(T).forEach(function (k) { if (T[k].mm) T[k].def = yd(T[k].mm[0], T[k].mm[1]); });
  var merge = function (k, c) { return Object.assign({}, T[k].def, c || {}); };
  var getCfg = function () {
    return new Promise(function (res) {
      var cached = null; try { cached = JSON.parse(localStorage.getItem('popup.cfg') || 'null'); } catch (e) {}
      var cb = '__pucfg' + Date.now(), sc = document.createElement('script'), done = false;
      var fin = function (c) { if (done) return; done = true; clearTimeout(t); try { delete window[cb]; sc.remove(); } catch (e) {} res(c || cached || {}); };
      var t = setTimeout(function () { fin(null); }, 2500);
      window[cb] = function (d) { var c = d && d.ok && d.cfg; if (c) { try { localStorage.setItem('popup.cfg', JSON.stringify(c)); } catch (e) {} } fin(c || null); };
      sc.onerror = function () { fin(null); }; sc.src = API + '?action=popup_get&callback=' + cb; document.head.appendChild(sc);
    });
  };
  var CSS = '#xmOv{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,20,16,.72);backdrop-filter:blur(3px);animation:xmIn .35s ease}' +
    '#xmBox{position:relative;width:min(460px,100%);max-height:94vh;overflow:hidden;border-radius:22px;text-align:center;color:#fff;padding:26px 22px 22px;box-shadow:0 24px 70px rgba(0,0,0,.5),inset 0 0 0 3px rgba(255,215,120,.55);animation:xmPop .5s cubic-bezier(.2,1.3,.4,1)}' +
    '#xmBox.th-xmas{background:radial-gradient(120% 90% at 50% 0,#c62828 0,#8e1b1b 55%,#5e1010 100%)}' +
    '#xmBox.th-ny{background:radial-gradient(120% 90% at 50% 0,#27408b 0,#16255c 55%,#0b1235 100%)}' +
    '#xmBox.th-tet{background:radial-gradient(120% 90% at 50% 0,#e0262d 0,#b01218 55%,#7a0a10 100%)}' +
    '#xmBox.th-flag{background:radial-gradient(120% 90% at 50% 0,#e22b22 0,#b3140d 55%,#7d0a06 100%)}' +
    '#xmBox.th-labor{background:radial-gradient(120% 90% at 50% 0,#d81f26 0,#a30f16 55%,#6e0a10 100%)}' +
    '#xmBox.th-notice{background:radial-gradient(120% 90% at 50% 0,#2f7bd6 0,#1c57a8 55%,#123a75 100%)}' +
    '#xmBox:before{content:"";position:absolute;inset:8px;border-radius:16px;border:1.5px dashed rgba(255,225,150,.55);pointer-events:none}' +
    '#xmX{position:absolute;top:10px;right:10px;z-index:3;width:36px;height:36px;border-radius:50%;border:0;cursor:pointer;background:#fff;color:#8e1b1b;font:700 22px/36px Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35)}#xmX:hover{background:#ffe9a8}' +
    '#xmBox svg{width:min(250px,62%);height:auto;display:block;margin:2px auto 6px;position:relative;z-index:2;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35));animation:xmBob 2.6s ease-in-out infinite}' +
    '#xmT{position:relative;z-index:2;margin:4px 0 4px;font:700 clamp(24px,6.4vw,32px)/1.15 "Times New Roman",Times,"Noto Serif",serif;background:linear-gradient(180deg,#fff7d1,#f7c948 55%,#d89a1c);-webkit-background-clip:text;background-clip:text;color:transparent;animation:xmShine 3s ease-in-out infinite}' +
    '#xmS{position:relative;z-index:2;margin:0 0 10px;font:600 15px/1.4 "Be Vietnam Pro",system-ui,sans-serif;color:#ffeab0;letter-spacing:.06em;text-transform:uppercase}' +
    '#xmP{position:relative;z-index:2;margin:0 auto 14px;max-width:360px;font:400 14.5px/1.55 "Be Vietnam Pro",system-ui,sans-serif;color:#fff;white-space:pre-line}' +
    '#xmOk{position:relative;z-index:2;border:0;cursor:pointer;padding:10px 26px;border-radius:999px;font:700 14px "Be Vietnam Pro",system-ui,sans-serif;color:#7a1414;background:linear-gradient(180deg,#ffe9a8,#f1b92f);box-shadow:0 4px 12px rgba(0,0,0,.3);text-decoration:none;display:inline-block;animation:xmPulse 1.8s ease-in-out infinite}#xmOk:hover{filter:brightness(1.07)}' +
    '#xmLk{margin-left:8px}' +
    '#xmBox:after{content:"";position:absolute;left:50%;top:26%;width:280px;height:280px;margin-left:-140px;border-radius:50%;background:radial-gradient(circle,rgba(255,215,120,.38),rgba(255,215,120,0) 68%);animation:xmGlow 2.6s ease-in-out infinite;pointer-events:none;z-index:1}' +
    '.xmArm{transform-box:fill-box;transform-origin:20% 90%;animation:xmWave 1s ease-in-out infinite alternate}.xmPom{transform-box:fill-box;transform-origin:50% 50%;animation:xmPom 1.3s ease-in-out infinite alternate}.xmEye{transform-box:fill-box;transform-origin:50% 50%;animation:xmBlink 4s infinite}' +
    '.xmSt path{transform-box:fill-box;transform-origin:50% 50%;animation:xmTw 1.6s ease-in-out infinite}' +
    '.xmFw{transform-box:fill-box;transform-origin:50% 50%;animation:xmBurst 1.8s ease-out infinite}.xmFl{transform-box:fill-box;transform-origin:50% 50%;animation:xmSway 2.2s ease-in-out infinite alternate}.xmEnv{animation:xmSw2 1.6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 0}' +
    '.xmW1,.xmW2{animation:xmTw 1.2s ease-in-out infinite}.xmW2{animation-delay:.3s}' +
    '#xmBox.xmLight{color:#2b1a0e}#xmBox.xmLight #xmP{color:#2b1a0e}#xmBox.xmLight #xmS{color:#7a3d00}#xmBox.xmLight #xmT{background:linear-gradient(180deg,#8a2a00,#b8500a);-webkit-background-clip:text;background-clip:text}#xmBox.xmLight:before{border-color:rgba(120,70,0,.5)}' +
    '.xmFlag{transform-box:fill-box;transform-origin:0 50%;animation:xmFlg 1.6s ease-in-out infinite alternate}.xmGear{animation:xmSpin 14s linear infinite}#xmBox img.xmImg{width:min(300px,80%);max-height:230px;object-fit:contain;display:block;margin:2px auto 8px;border-radius:14px;position:relative;z-index:2;box-shadow:0 8px 22px rgba(0,0,0,.4);animation:xmBob 2.6s ease-in-out infinite}' +
    '@keyframes xmFlg{from{transform:skewY(-3deg) scaleX(.97)}to{transform:skewY(3deg) scaleX(1.03)}}@keyframes xmSpin{to{transform:rotate(360deg)}}' +
    '.xmSn{position:absolute;top:-12px;z-index:1;color:#fff;opacity:.9;pointer-events:none;animation:xmFall linear infinite}' +
    '@keyframes xmFall{to{transform:translateY(560px) translateX(24px) rotate(300deg)}}@keyframes xmIn{from{opacity:0}}@keyframes xmPop{from{opacity:0;transform:scale(.82) translateY(18px)}}' +
    '@keyframes xmBob{50%{transform:translateY(-7px) rotate(-1.2deg)}}@keyframes xmWave{from{transform:rotate(-14deg)}to{transform:rotate(16deg)}}@keyframes xmPom{from{transform:translate(-3px,1px)}to{transform:translate(4px,-2px)}}@keyframes xmBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}' +
    '@keyframes xmTw{0%,100%{opacity:.25;transform:scale(.6) rotate(0)}50%{opacity:1;transform:scale(1.15) rotate(25deg)}}@keyframes xmGlow{50%{opacity:.45;transform:scale(1.12)}}@keyframes xmShine{50%{filter:brightness(1.25)}}@keyframes xmPulse{50%{transform:scale(1.06);box-shadow:0 4px 18px rgba(255,215,120,.7)}}' +
    '@keyframes xmBurst{0%{transform:scale(.15);opacity:0}25%{opacity:1}100%{transform:scale(1.25);opacity:0}}@keyframes xmSway{from{transform:rotate(-8deg) scale(.95)}to{transform:rotate(8deg) scale(1.08)}}@keyframes xmSw2{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}' +
    '@media(prefers-reduced-motion:reduce){.xmSn{display:none}#xmBox,#xmBox *,#xmBox:after{animation:none!important}}';
  function loadImg(k, v, cb) { /* ảnh tải lên lưu ở Apps Script; chỉ lấy khi popup thật sự hiện, nhớ theo phiên bản */
    var f = 'popup.img.' + k, ck = null; try { ck = JSON.parse(localStorage.getItem(f) || 'null'); } catch (e) {}
    if (ck && ck.v === v && ck.d) return cb(ck.d);
    var name = '__puimg' + Date.now(), sc = document.createElement('script'), t = setTimeout(function () { end(null); }, 6000);
    function end(d) { clearTimeout(t); try { delete window[name]; sc.remove(); } catch (e) {} if (d && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(d)) { try { localStorage.setItem(f, JSON.stringify({ v: v, d: d })); } catch (e) {} cb(d); } }
    window[name] = function (r) { end(r && r.ok ? r.data : null); };
    sc.onerror = function () { end(null); }; sc.src = API + '?action=popup_img&k=' + k + '&callback=' + name; document.head.appendChild(sc);
  }
  /* màu nền popup tùy chọn (#rrggbb): sinh dải màu sáng–tối từ một màu gốc; màu nhạt thì đổi chữ sang tối */
  function mix(h, t, p) { var n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = function (v) { return Math.round(v + (t - v) * p); }; return '#' + [f(r), f(g), f(b)].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function lum(h) { var n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; }
  var busy = false;
  function show(k, c, remember, next) {
    var t = T[k], old = document.getElementById('xmOv'); if (old) old.remove();
    var css = document.createElement('style'); css.id = 'xmCss'; css.textContent = CSS;
    var ov = document.createElement('div');
    ov.id = 'xmOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'xmT');
    var imgSrc = c.imgUrl && /^https:\/\//i.test(c.imgUrl) ? c.imgUrl : '';
    var link = c.link && /^https?:\/\//i.test(c.link) ? c.link : '';
    ov.innerHTML = '<div id="xmBox" class="th-' + t.th + '"><button type="button" id="xmX" aria-label="Đóng">×</button><span id="xmArt">' + (imgSrc ? '<img class="xmImg" alt="" src="' + esc0(imgSrc) + '">' : ART[k]()) + '</span>' +
      '<div id="xmS">' + esc0(t.sub()) + '</div><h2 id="xmT">' + esc0(c.title || t.title) + '</h2><p id="xmP">' + esc0(c.text || t.text) + '</p>' +
      (link ? '<a id="xmOk" href="' + esc0(link) + '" target="_blank" rel="noopener">' + esc0(c.btn || 'Xem chi tiết') + '</a>' : '<button type="button" id="xmOk">' + esc0(t.btn) + '</button>') + '</div>';
    var box = ov.firstChild;
    if (/^#[0-9a-f]{6}$/i.test(c.color || '')) { box.style.background = 'radial-gradient(120% 90% at 50% 0,' + mix(c.color, 255, .18) + ' 0,' + c.color + ' 55%,' + mix(c.color, 0, .35) + ' 100%)'; if (lum(c.color) > .6) box.classList.add('xmLight'); }
    if (t.snow || t.petals) for (var i = 0; i < 22; i++) {
      var s = document.createElement('span'); s.className = 'xmSn'; s.textContent = t.petals ? (i % 2 ? '✿' : '❀') : (i % 3 ? '❄' : '•');
      if (t.petals) s.style.color = '#ffd23f';
      s.style.cssText += ';left:' + (Math.random() * 100).toFixed(1) + '%;font-size:' + (10 + Math.random() * 14).toFixed(0) + 'px;animation-duration:' + (6 + Math.random() * 7).toFixed(1) + 's;animation-delay:-' + (Math.random() * 10).toFixed(1) + 's';
      box.appendChild(s);
    }
    if (!imgSrc && c.imgv) loadImg(k, c.imgv, function (d) { var a = ov.querySelector('#xmArt'); if (a && d) a.innerHTML = '<img class="xmImg" alt="" src="' + d + '">'; });
    var key = k === 'xmas' ? 'xmas.seen' : 'popup.seen.' + k;
    var esc = function (e) { if (e.key === 'Escape') close(); };
    var close = function () {
      document.removeEventListener('keydown', esc); ov.remove(); css.remove();
      if (remember) { try { localStorage.setItem(key, c.freq === 'once' ? 'x' + (c.v || 0) : today()); } catch (e) {} }
      if (next) setTimeout(next, 300);
    };
    document.head.appendChild(css); document.body.appendChild(ov);
    if (link) { var art = ov.querySelector('#xmArt'); art.style.cursor = 'pointer'; art.title = 'Bấm để mở liên kết'; }
    ov.querySelector('#xmX').onclick = close; ov.querySelector('#xmOk').addEventListener('click', function () { if (!link) close(); else setTimeout(close, 100); });
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    document.addEventListener('keydown', esc);
    var dn = null, ox = 0, oy = 0, sx = 0, sy = 0, drag = false;
    box.style.cursor = 'grab'; box.style.touchAction = 'none'; box.title = 'Kéo để di chuyển';
    box.addEventListener('pointerdown', function (e) { if (e.button > 0 || e.target.closest('button,a')) return; dn = e.target.closest('#xmArt') ? [e.clientX, e.clientY] : null; drag = true; sx = e.clientX - ox; sy = e.clientY - oy; box.style.cursor = 'grabbing'; try { box.setPointerCapture(e.pointerId); } catch (x) {} });
    box.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var r = box.getBoundingClientRect(), dx = e.clientX - sx - ox, dy = e.clientY - sy - oy, W = window.innerWidth, H = window.innerHeight, m = 40;
      if (r.left + dx > W - m) dx = W - m - r.left; if (r.right + dx < m) dx = m - r.right; if (r.top + dy > H - m) dy = H - m - r.top; if (r.bottom + dy < m) dy = m - r.bottom;
      ox += dx; oy += dy; sx = e.clientX - ox; sy = e.clientY - oy; box.style.translate = ox + 'px ' + oy + 'px';
    });
    var up = function (e) { drag = false; box.style.cursor = 'grab'; if (link && dn && e.type === 'pointerup' && Math.abs(e.clientX - dn[0]) + Math.abs(e.clientY - dn[1]) < 6) { dn = null; window.open(link, '_blank', 'noopener'); close(); } dn = null; }; box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  }
  function run(list) { /* list: [[loại, cấu hình, ghi nhớ]] lần lượt */
    if (!list.length) { busy = false; return; }
    var a = list.shift(); try { show(a[0], a[1], a[2], function () { run(list); }); } catch (e) { run(list); }
  }
  window.__popupPreview = function (k, c) { if (T[k]) show(k, merge(k, c), false, null); };
  function start() {
    var q = location.search;
    if (/[?&](popup|xmas)=0\b/.test(q)) return;
    var m = /[?&]popup=(xmas|newyear|tet|notice|giaiphong|laodong|quockhanh)\b/.exec(q), force = m ? m[1] : (/[?&]xmas=1\b/.test(q) ? 'xmas' : '');
    getCfg().then(function (cfg) {
      var d = today(), list = [];
      ORDER.forEach(function (k) {
        var c = merge(k, cfg[k] || (k === 'xmas' ? cfg.xmas : null));
        if (force) { if (k === force) list.push([k, c, false]); return; }
        var on = c.mode === 'on' || (c.mode === 'auto' && d >= c.from && d <= c.to);
        if (!on) return;
        if (k === 'notice' && !(c.title || c.text)) return;
        if (c.freq !== 'always') {
          var key = k === 'xmas' ? 'xmas.seen' : 'popup.seen.' + k, want = c.freq === 'once' ? 'x' + (c.v || 0) : d;
          try { if (localStorage.getItem(key) === want) return; } catch (e) {}
        }
        list.push([k, c, c.freq !== 'always']);
      });
      run(list);
    });
  }
  var go = function () { setTimeout(start, 600); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
