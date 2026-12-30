/* Service worker của DVC Lào Cai: trang và dữ liệu ưu tiên mạng (luôn lấy bản mới nhất), mất mạng mới dùng bản lưu.
   Tệp có ?v=... lấy thẳng bản đã lưu cho nhanh, nên SỬA TỆP NÀO PHẢI ĐỔI ?v= CỦA TỆP ĐÓ và tăng số CACHE bên dưới.
   Không bao giờ lưu yêu cầu tới Google Sheets / Apps Script / Firebase / gqtthc (khác nguồn gốc). */
const CACHE = 'tthc-shell-v264';
const SHELL = ['./app-mode.css', './app-mode.js', './status-popup.js', './alert-ton.js', './quan-tri-them.js', './bao-cao-dang-phi.js', './panel-tiles.js', './panel-tiles.css','./kpi-board.js','./kpi-board.css', './', './manifest.webmanifest', './logo.png', './app-icons/icon-192.png', './app-icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.allSettled(SHELL.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.registration.navigationPreload && self.registration.navigationPreload.enable())
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // API bên ngoài: để trình duyệt tự xử lý
  if (req.headers.has('range')) return;                // âm thanh/video: không can thiệp
  if (/\/(audio)\//.test(url.pathname)) return;

  /* tệp mã, CSS, ảnh có đánh số phiên bản: nội dung không đổi theo thời gian */
  const fixed = url.searchParams.has('v') && /\.(js|css|png|webp|jpg|svg)$/.test(url.pathname);
  const html = res => /text\/html/.test(res.headers.get('content-type') || '');   // tệp thiếu thì máy chủ trả trang chủ: không lưu nhầm
  const net = () => req.mode === 'navigate' && e.preloadResponse ? e.preloadResponse.then(r => r || fetch(req)) : fetch(req);

  if (fixed) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.status === 200 && res.type === 'basic' && !html(res)) c.put(req, res.clone());
      return res;
    }))));
    return;
  }

  e.respondWith(
    net()
      .then(res => {
        if (res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : Response.error()))
      )
  );
});
