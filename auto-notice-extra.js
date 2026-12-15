/*
 * Thông báo tự động bổ sung cho thanh THÔNG BÁO (bộ sinh window.__noticeGen trong index.html).
 * Thêm 7 lĩnh vực; mỗi hàm trả về mảng câu, rỗng nếu chưa có gì đáng nói:
 *   low3  số đơn vị còn dưới 20% ở từng thủ tục (cùng nguồn popup "Cần đôn đốc": window.__needUnits)
 *   ton   số đơn vị có hồ sơ chờ xử lý quá 3 ngày (cùng nguồn "Cảnh báo hồ sơ tồn": window.AlertTon.compute)
 *   dem   đếm ngược ngày chốt số liệu cuối tháng
 *   new100 đơn vị vừa đạt 100% thu đảng phí trong ngày (tab HT 100 THEO DON VI, qua DuesRanking.doneTimes)
 *   hl    điểm hài lòng trung bình và số phiếu của tháng (window.hlStat)
 *   stale cảnh báo dữ liệu đảng phí lâu chưa đồng bộ, CHỈ hiện cho quản trị viên đã đăng nhập
 *   mua   lời chúc theo mùa/lễ, theo lịch của popups.js (window.__popupTypes)
 * Không đọc hay ghi thông tin cá nhân: chỉ dùng số đếm và tên đơn vị.
 */
(function () {
  'use strict';
  var NEW_KEYS = ['low3', 'ton', 'dem', 'new100', 'hl', 'stale', 'mua'];
  var STALE_HOURS = 4;            /* quá ngần này giờ chưa có đồng bộ mới thì cảnh báo */
  var STALE_FROM = 9, STALE_TO = 17.5; /* chỉ xét trong giờ làm việc, thứ 2 đến thứ 6 (ban đêm không ai đồng bộ) */

  var p2 = function (n) { return String(n).padStart(2, '0'); };
  var fmt = function (n) { return Math.round(Number(n) || 0).toLocaleString('vi-VN'); };
  var f2 = function (n) { return Number(n).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var norm = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var shortName = function (n) { return String(n || '').replace(/^Đảng bộ (xã |phường )/, ''); };
  var names = function (arr, max, sh) {
    var a = arr.slice(0, max).map(function (n) { return sh ? shortName(n) : n; }).join(', ');
    return arr.length > max ? a + ' và ' + (arr.length - max) + ' đơn vị khác' : a;
  };
  var monthNo = function () { return new Date().getMonth() + 1; };
  var curKey = function () { try { return window.DuesMonth.currentKey(); } catch (e) { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1); } };
  var isAdmin = function () { try { return !!(window.AUTH && window.AUTH.isAdmin()); } catch (e) { return false; } };

  /* ----- 1. Số đơn vị dưới 20% ở từng thủ tục ----- */
  function low3(short) {
    /* Chỉ tính thủ tục hồ sơ đã có hồ sơ tiếp nhận (>0); đảng phí luôn tính. Thủ tục 0 hồ sơ không bị coi là dưới 20%. */
    if (typeof data === 'undefined' || !data || !data.procedures || typeof progressM !== 'function') return [];
    var by = {}, seen = {}, total = {}, units = 0;
    data.procedures.forEach(function (p) {
      var lb = p.short || p.name || '';
      p.units.forEach(function (u) {
        var nm = String(u.unit || '').trim(); if (!nm) return;
        total[nm] = 1;
        if (p.kind === 'case') {
          var e = typeof effU === 'function' ? effU(p, u) : u;
          if (!(Number(e.received || 0) > 0)) return;
        }
        if (progressM(p, u) < 0.2) { by[lb] = (by[lb] || 0) + 1; if (!seen[nm]) { seen[nm] = 1; units++; } }
      });
    });
    var all = Object.keys(total).length;
    if (!units || units * 2 > all) return []; /* quá nửa tổng số đơn vị thì không còn giá trị đôn đốc */
    var parts = Object.keys(by).map(function (k) { return k + ': ' + fmt(by[k]) + ' đơn vị'; });
    if (short) return ['📉 Đôn đốc: còn ' + fmt(units) + ' đơn vị có thủ tục đã tiếp nhận hồ sơ nhưng tiến độ dưới 20% (' + parts.join('; ') + ')! ⏰'];
    return ['📉 Đôn đốc: hiện còn ' + fmt(units) + ' đơn vị có thủ tục đã phát sinh hồ sơ nhưng chỉ số dưới 20% (' + parts.join('; ') + '). Đề nghị các đơn vị tập trung xử lý hồ sơ, cập nhật tiến độ ngay! ⏰'];
  }

  /* ----- 2. Hồ sơ tồn quá 3 ngày ----- */
  function ton(short) {
    if (!window.AlertTon || typeof window.AlertTon.compute !== 'function') return [];
    var list; try { list = window.AlertTon.compute(); } catch (e) { return []; }
    var old = list.filter(function (x) { return x.old && x.old.length; }),
      late = list.filter(function (x) { return x.late && x.late.length; });
    if (old.length || late.length) {
      var s = '📬 Cảnh báo hồ sơ tồn: có ' + fmt(old.length) + ' đơn vị có hồ sơ chờ xử lý quá 3 ngày' + (late.length ? ', ' + fmt(late.length) + ' đơn vị có hồ sơ quá hạn' : '');
      if (!short) s += ' (' + names(old.concat(late.filter(function (x) { return old.indexOf(x) < 0; })).map(function (x) { return x.unit; }), 4, true) + ')';
      return [s + '. Đề nghị khẩn trương xử lý! ⏰'];
    }
    return [];
  }

  /* ----- 3. Đếm ngược chốt số liệu cuối tháng ----- */
  function dem(short) {
    var n = new Date(), last = new Date(n.getFullYear(), n.getMonth() + 1, 0),
      left = last.getDate() - n.getDate(), m = n.getMonth() + 1, dl = p2(last.getDate()) + '/' + p2(m);
    var head = left <= 0 ? '⏳ Hôm nay là ngày chốt số liệu tháng ' + m + ' (' + dl + ')'
      : left === 1 ? '⏳ Ngày mai (' + dl + ') chốt số liệu tháng ' + m
        : '⏳ Còn ' + left + ' ngày chốt số liệu tháng ' + m + ' (hạn ' + dl + ')';
    return [head + (short ? '! ⏰' : '. Đề nghị các đơn vị hoàn thành thu nộp đảng phí và cập nhật tiến độ thủ tục trước hạn! ⏰')];
  }

  /* ----- 4. Đơn vị vừa đạt 100% trong ngày (làm mới nền mỗi 90 giây) ----- */
  var done = [];
  function refreshDone() {
    var DR = window.DuesRanking, D = window.__duesDetailData;
    if (!DR || !DR.doneTimes || !D || !D.length) return;
    var key = curKey();
    DR.doneTimes(key).then(function (map) {
      var t0 = new Date(); t0.setHours(0, 0, 0, 0);
      var res = [];
      D.forEach(function (d) {
        var t = map.get(norm(d.name));
        if (t && t >= t0.getTime() && (+d.mrate || 0) >= 99.995) res.push({ name: d.name, t: t });
      });
      done = res.sort(function (a, b) { return b.t - a.t; });
    }).catch(function () { });
  }
  function new100(short) {
    if (!done.length) return [];
    var m = monthNo(), hhmm = function (t) { var d = new Date(t); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
    var out = done.slice(0, 3).map(function (x) {
      return '⚡ Vừa có ' + (short ? shortName(x.name) : x.name) + ' hoàn thành 100% thu đảng phí tháng ' + m + ' lúc ' + hhmm(x.t) + '! 🎉👏';
    });
    if (done.length > 1) out.unshift('🏆 Hôm nay đã có ' + fmt(done.length) + ' đơn vị hoàn thành 100% thu đảng phí tháng ' + m + ': ' + names(done.map(function (x) { return x.name; }), 5, true) + '! 🎉');
    return out;
  }

  /* ----- 5. Điểm hài lòng trung bình của tháng ----- */
  function hl(short) {
    if (typeof window.hlStat !== 'function') return [];
    var s = window.hlStat();
    if (!s.loaded || s.n <= 0) return [];
    var m = monthNo();
    if (short) return ['⭐ Mức độ hài lòng tháng ' + m + ': ' + f2(s.avg) + ' điểm, ' + fmt(s.n) + ' phiếu đánh giá! 👏'];
    return ['⭐ Mức độ hài lòng của đảng viên tháng ' + m + ': ' + f2(s.avg) + ' điểm (thang 1-5) từ ' + fmt(s.n) + ' phiếu đánh giá của ' + fmt(s.units) + ' đơn vị. Cảm ơn các đồng chí đã tham gia đánh giá! 🙏'];
  }

  /* ----- 6. Dữ liệu đảng phí lâu chưa đồng bộ (chỉ quản trị) ----- */
  var syncMs = 0;
  function refreshSync() {
    var DR = window.DuesRanking; if (!DR || !DR.lastSync) return;
    DR.lastSync(curKey()).then(function (t) { if (t > 0) syncMs = t; }).catch(function () { });
  }
  function stale(short) {
    if (!isAdmin() || !syncMs) return [];
    var n = new Date(), h = n.getHours() + n.getMinutes() / 60, wd = n.getDay();
    if (wd === 0 || wd === 6 || h < STALE_FROM || h > STALE_TO) return [];
    var hours = (Date.now() - syncMs) / 3600000;
    if (hours < STALE_HOURS) return [];
    var d = new Date(syncMs), at = p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' ngày ' + p2(d.getDate()) + '/' + p2(d.getMonth() + 1);
    return ['🛰️ Cảnh báo: dữ liệu đảng phí chưa có đồng bộ mới từ ' + at + (short ? '' : ' (hơn ' + Math.floor(hours) + ' giờ). Đề nghị kiểm tra máy đồng bộ ĐP và phiên đăng nhập gqtthc') + '! ⚠️'];
  }

  /* ----- 7. Lời chúc theo mùa, lễ: lấy lịch và lời chúc mặc định từ popups.js ----- */
  var ICO = { xmas: '🎄', newyear: '🎆', tet: '🧧', giaiphong: '🇻🇳', laodong: '🛠️', quockhanh: '🇻🇳' };
  function mua() {
    var T = window.__popupTypes; if (!T) return [];
    var n = new Date(), td = n.getFullYear() + '-' + p2(n.getMonth() + 1) + '-' + p2(n.getDate()), out = [];
    Object.keys(ICO).forEach(function (k) {
      var t = T[k], d = t && t.def;
      if (!d || !d.from || !d.to || td < d.from || td > d.to) return;
      out.push(ICO[k] + ' ' + (t.title || '') + ' ' + (t.text || ''));
    });
    return out.map(function (s) { return s.replace(/\s+/g, ' ').trim(); });
  }

  var EX = { low3: low3, ton: ton, dem: dem, new100: new100, hl: hl, stale: stale, mua: function () { return mua(); } };

  function attach() {
    var g = window.__noticeGen; if (!g || g.__ext) return false;
    var base = g.gen;
    g.gen = function (k, md) {
      if (EX[k]) { try { return EX[k](md === 'short').filter(function (x) { return typeof x === 'string' && x.trim(); }); } catch (e) { console.warn('auto-notice', k, e); return []; } }
      return base.call(g, k, md);
    };
    g.__ext = NEW_KEYS;
    return true;
  }
  var tries = 0, tm = setInterval(function () { if (attach() || ++tries > 60) clearInterval(tm); }, 500);
  setTimeout(function () { refreshDone(); refreshSync(); }, 3000);
  setInterval(refreshDone, 90000);
  setInterval(refreshSync, 300000);
  window.AutoNoticeExtra = { keys: NEW_KEYS, gen: function (k, short) { return EX[k] ? EX[k](!!short) : []; } };
})();
