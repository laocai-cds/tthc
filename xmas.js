/* Popup chúc mừng Giáng sinh: hiện khi mở trang (1 lần/ngày/trình duyệt) từ 11/12 đến 26/12; ?xmas=1 để xem thử bất kỳ lúc nào; ?xmas=0 để tắt. Có nút × và phím Esc. */
(function () {
  try {
    var q = location.search, now = new Date(), m = now.getMonth() + 1, d = now.getDate();
    var force = /[?&]xmas=1\b/.test(q);
    if (/[?&]xmas=0\b/.test(q)) return;
    if (!force) {
      if (!(m === 12 && d >= 11 && d <= 26)) return;
      try { if (localStorage.getItem('xmas.seen') === now.toISOString().slice(0, 10)) return; } catch (e) {}
    }
    var css = document.createElement('style');
    css.textContent =
      '#xmOv{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,20,16,.72);backdrop-filter:blur(3px);animation:xmIn .35s ease}' +
      '#xmBox{position:relative;width:min(460px,100%);max-height:94vh;overflow:hidden;border-radius:22px;text-align:center;color:#fff;padding:26px 22px 22px;background:radial-gradient(120% 90% at 50% 0,#c62828 0,#8e1b1b 55%,#5e1010 100%);box-shadow:0 24px 70px rgba(0,0,0,.5),inset 0 0 0 3px rgba(255,215,120,.55);animation:xmPop .5s cubic-bezier(.2,1.3,.4,1)}' +
      '#xmBox:before{content:"";position:absolute;inset:8px;border-radius:16px;border:1.5px dashed rgba(255,225,150,.55);pointer-events:none}' +
      '#xmX{position:absolute;top:10px;right:10px;z-index:3;width:36px;height:36px;border-radius:50%;border:0;cursor:pointer;background:#fff;color:#8e1b1b;font:700 22px/36px Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.35)}' +
      '#xmX:hover{background:#ffe9a8}' +
      '#xmBox svg{width:min(250px,62%);height:auto;display:block;margin:2px auto 6px;position:relative;z-index:2;filter:drop-shadow(0 8px 10px rgba(0,0,0,.35))}' +
      '#xmT{position:relative;z-index:2;margin:4px 0 4px;font:700 clamp(24px,6.4vw,32px)/1.15 "Noto Serif",Georgia,serif;background:linear-gradient(180deg,#fff7d1,#f7c948 55%,#d89a1c);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none}' +
      '#xmS{position:relative;z-index:2;margin:0 0 10px;font:600 15px/1.4 "Be Vietnam Pro",system-ui,sans-serif;color:#ffeab0;letter-spacing:.06em;text-transform:uppercase}' +
      '#xmP{position:relative;z-index:2;margin:0 auto 14px;max-width:360px;font:400 14.5px/1.55 "Be Vietnam Pro",system-ui,sans-serif;color:#fff}' +
      '#xmOk{position:relative;z-index:2;border:0;cursor:pointer;padding:10px 26px;border-radius:999px;font:700 14px "Be Vietnam Pro",system-ui,sans-serif;color:#7a1414;background:linear-gradient(180deg,#ffe9a8,#f1b92f);box-shadow:0 4px 12px rgba(0,0,0,.3)}' +
      '#xmOk:hover{filter:brightness(1.07)}' +
      '#xmBox svg{animation:xmBob 2.6s ease-in-out infinite}' +
      '.xmArm{transform-box:fill-box;transform-origin:20% 90%;animation:xmWave 1s ease-in-out infinite alternate}' +
      '.xmPom{transform-box:fill-box;transform-origin:50% 50%;animation:xmPom 1.3s ease-in-out infinite alternate}' +
      '.xmEye{transform-box:fill-box;transform-origin:50% 50%;animation:xmBlink 4s infinite}' +
      '.xmSt path{transform-box:fill-box;transform-origin:50% 50%;animation:xmTw 1.6s ease-in-out infinite}' +
      '#xmBox:after{content:"";position:absolute;left:50%;top:26%;width:280px;height:280px;margin-left:-140px;border-radius:50%;background:radial-gradient(circle,rgba(255,215,120,.38),rgba(255,215,120,0) 68%);animation:xmGlow 2.6s ease-in-out infinite;pointer-events:none;z-index:1}' +
      '#xmT{animation:xmShine 3s ease-in-out infinite;background-size:100% 200%}' +
      '#xmOk{animation:xmPulse 1.8s ease-in-out infinite}' +
      '.xmSn{position:absolute;top:-12px;z-index:1;color:#fff;opacity:.9;pointer-events:none;animation:xmFall linear infinite}' +
      '@keyframes xmBob{50%{transform:translateY(-7px) rotate(-1.2deg)}}@keyframes xmWave{from{transform:rotate(-14deg)}to{transform:rotate(16deg)}}@keyframes xmPom{from{transform:translate(-3px,1px)}to{transform:translate(4px,-2px)}}@keyframes xmBlink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}@keyframes xmTw{0%,100%{opacity:.25;transform:scale(.6) rotate(0)}50%{opacity:1;transform:scale(1.15) rotate(25deg)}}@keyframes xmGlow{50%{opacity:.45;transform:scale(1.12)}}@keyframes xmShine{50%{filter:brightness(1.25)}}@keyframes xmPulse{50%{transform:scale(1.06);box-shadow:0 4px 18px rgba(255,215,120,.7)}}@keyframes xmFall{to{transform:translateY(560px) translateX(24px) rotate(300deg)}}@keyframes xmIn{from{opacity:0}}@keyframes xmPop{from{opacity:0;transform:scale(.82) translateY(18px)}}' +
      '@media(prefers-reduced-motion:reduce){.xmSn{display:none}#xmBox,#xmBox *,#xmBox:after{animation:none!important}}';
    var svg = '<svg viewBox="0 0 220 230" role="img" aria-label="Ông già Noel"><defs><linearGradient id="xmg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e53935"/><stop offset="1" stop-color="#b71c1c"/></linearGradient></defs>' +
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
      '<g class="xmSt"><path d="M24 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#ffe9a8"/><path d="M192 120l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" fill="#ffe9a8" style="animation-delay:-.7s"/><path d="M30 150l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff" style="animation-delay:-1.3s"/></g></svg>';
    var ov = document.createElement('div');
    ov.id = 'xmOv'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'xmT');
    ov.innerHTML = '<div id="xmBox"><button type="button" id="xmX" aria-label="Đóng">×</button>' + svg +
      '<div id="xmS">Merry Christmas ' + now.getFullYear() + '</div><h2 id="xmT">Chúc mừng Giáng sinh!</h2>' +
      '<p id="xmP">Chúc quý đồng chí và gia đình một mùa Giáng sinh an lành, ấm áp và tràn đầy niềm vui. Chúc công việc thuận lợi, hoàn thành tốt nhiệm vụ cuối năm.</p>' +
      '<button type="button" id="xmOk">Xin cảm ơn</button></div>';
    var box = ov.firstChild;
    for (var i = 0; i < 22; i++) {
      var s = document.createElement('span'); s.className = 'xmSn'; s.textContent = i % 3 ? '❄' : '•';
      s.style.cssText = 'left:' + (Math.random() * 100).toFixed(1) + '%;font-size:' + (10 + Math.random() * 14).toFixed(0) + 'px;animation-duration:' + (6 + Math.random() * 7).toFixed(1) + 's;animation-delay:-' + (Math.random() * 10).toFixed(1) + 's';
      box.appendChild(s);
    }
    var close = function () {
      document.removeEventListener('keydown', esc);
      ov.remove(); css.remove();
      try { localStorage.setItem('xmas.seen', new Date().toISOString().slice(0, 10)); } catch (e) {}
    };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    var go = function () {
      document.head.appendChild(css); document.body.appendChild(ov);
      ov.querySelector('#xmX').onclick = close; ov.querySelector('#xmOk').onclick = close;
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
      document.addEventListener('keydown', esc);
      /* kéo thả popup tới mọi vị trí (chuột và cảm ứng); không kéo khi bấm nút */
      var bx = ov.firstChild, ox = 0, oy = 0, sx = 0, sy = 0, drag = false;
      bx.style.cursor = 'grab'; bx.style.touchAction = 'none'; bx.title = 'Kéo để di chuyển';
      bx.addEventListener('pointerdown', function (e) {
        if (e.button > 0 || e.target.closest('button')) return;
        drag = true; sx = e.clientX - ox; sy = e.clientY - oy; bx.style.cursor = 'grabbing';
        try { bx.setPointerCapture(e.pointerId); } catch (x) {}
      });
      bx.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var r = bx.getBoundingClientRect(), nx = e.clientX - sx, ny = e.clientY - sy;
        var dx = nx - ox, dy = ny - oy, W = window.innerWidth, H = window.innerHeight, m = 40;
        if (r.left + dx > W - m) dx = W - m - r.left;
        if (r.right + dx < m) dx = m - r.right;
        if (r.top + dy > H - m) dy = H - m - r.top;
        if (r.bottom + dy < m) dy = m - r.bottom;
        ox += dx; oy += dy; sx = e.clientX - ox; sy = e.clientY - oy;
        bx.style.translate = ox + 'px ' + oy + 'px';
      });
      var up = function () { drag = false; bx.style.cursor = 'grab'; };
      bx.addEventListener('pointerup', up); bx.addEventListener('pointercancel', up);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(go, 600); }); else setTimeout(go, 600);
  } catch (e) {}
})();
