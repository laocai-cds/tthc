(function(){'use strict';
  /* Nút "03" – đồng bộ số liệu 03 thủ tục (chuyển SH chính thức, tạm thời, nhận xét nơi cư trú) của 103 đơn vị từ gqtthc.dcs.vn
     vào Google Sheet "Theo dõi 03 thủ tục" qua Apps Script dự án "03 thủ tục". Số mới ghi đè số cũ. Chạy trên trang gqtthc.dcs.vn. */
  const K_03 = 'tthc03.code';
  const API03 = 'https://script.google.com/macros/s/AKfycbym3FHqtE20kg8F3SCuc6LizXSwGhSFT-KBY90c58BuOuRigFbOdyruPkTx4uBscZ-ibw/exec';
  const G = 'https://gateway-gqtthc.dcs.vn/report/api/v1/thong-ke-ho-so/', PROV = 2122408, ORDER = [10002, 10003, 10001];
  const NAMES = { 10001: 'Nhận xét nơi cư trú', 10002: 'Chuyển SH chính thức', 10003: 'Chuyển SH tạm thời' };
  const num = x => Number(x) || 0, p2 = n => String(n).padStart(2, '0');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;z-index:2147483647;top:14px;right:14px;left:14px;margin:0 auto;text-align:center;width:max-content;max-width:min(380px,calc(100vw - 28px));width:max-content;max-width:min(380px,90vw);padding:12px 16px;border-radius:12px;background:#12315f;color:#fff;font:600 14px/1.45 system-ui,sans-serif;white-space:pre-line;box-shadow:0 8px 28px rgba(0,0,0,.35)';
  const T0 = performance.now(); let tick = null, msg = '', bg = '#12315f';
  const f1 = ms => (ms / 1000).toFixed(0) + 's';
  const paint = () => { box.textContent = msg + (tick ? '   ⏱ ' + f1(performance.now() - T0) : ''); box.style.background = bg; if (!box.parentNode) document.body.appendChild(box); };
  const say = (m, kind) => { if (kind === 'bad') m = '✕ ' + String(m).replace(/^(✕|❌)\s*/, ''); msg = m; bg = kind === 'bad' ? '#a50d26' : kind === 'ok' ? '#0f8a3c' : '#12315f'; if (kind) { if (tick) { clearInterval(tick); tick = null; } } else if (!tick) tick = setInterval(paint, 500); paint(); };
  (async function () {
    try {
      /* Luôn hỏi mã ngay khi bấm (không lưu), nhập xong chạy một mạch đến khi hoàn thành. */
      let saved = ''; try { saved = localStorage.getItem(K_03) || ''; } catch (e) {}
      const code = (prompt('Đồng bộ 03 thủ tục – mã truy cập chung' + (saved ? ' (đã nhớ, bấm OK để dùng):' : ':'), saved) || '').trim();
      if (!code) { say('Đã hủy: chưa nhập mã truy cập.', 'bad'); setTimeout(() => box.remove(), 6000); return; }
      const tk = localStorage.getItem('token');
      if (!tk) { say('Chưa đăng nhập gqtthc.dcs.vn.', 'bad'); setTimeout(() => box.remove(), 8000); return; }
      /* Lấy số liệu theo từng tháng đã chọn, mỗi tháng một tab trong Sheet. */
      const now = new Date(), y = now.getFullYear(), cm = now.getMonth() + 1, first = y === 2026 ? 10 : 1;
      let months = []; for (let m = first; m <= cm; m++) months.push(p2(m) + '/' + y);
      let per = months[0], den = months[months.length - 1]; const curMo = p2(cm) + '/' + y;
      /* Chọn tháng cần LẤY MỚI (các tháng còn lại dùng số đã nhớ trong trình duyệt, chưa có thì tự lấy). Ví dụ: 11 · 10-11 · 10,11 · * (tất cả). Mặc định: tháng hiện tại. */
      const lastSel = (() => { try { return localStorage.getItem('tthc03.sel') || ''; } catch (e) { return ''; } })();
      const ans = prompt('Chọn tháng cần lấy (từ ' + first + ' đến ' + cm + '/' + y + ').\nVí dụ: ' + cm + '   hoặc   ' + first + '-' + cm + '   hoặc   *  (tất cả)', String(cm));
      if (ans === null) { say('Đã hủy.', 'bad'); setTimeout(() => box.remove(), 4000); return; }
            const sel = new Set(), txt = String(ans).trim() || String(cm);
      if (txt === '*') months.forEach(m => sel.add(m));
      else txt.split(/[,;\s]+/).filter(Boolean).forEach(part => { const mm = /^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/.exec(part); if (!mm) return; const a = +mm[1], b = mm[2] ? +mm[2] : a; for (let m = Math.min(a, b); m <= Math.max(a, b); m++) if (m >= first && m <= cm) sel.add(p2(m) + '/' + y); });
      if (!sel.size) { say('Không có tháng hợp lệ (' + first + '–' + cm + ').', 'bad'); setTimeout(() => box.remove(), 6000); return; }
      /* CHẾ ĐỘ CHỈ-THÁNG: chọn tháng đã qua (không gồm tháng hiện tại) thì chỉ lấy đúng tháng đó và chỉ ghi vào tab tháng ("03 THANG mm-yyyy"), không đụng tab cộng dồn → nhanh hơn nhiều. Cần Apps Script Tthc03.gs bản có monthsOnly. */
      const monthsOnly = true; /* luôn chỉ chạy đúng tháng đã chọn (kể cả tháng hiện tại): không lấy lại tháng khác, không đụng 3 tab cộng dồn */
      if (monthsOnly) { months = months.filter(m => sel.has(m)); per = months[0]; den = months[months.length - 1]; }
      const dropped = {};
      const retry = async (fn, n) => { let le; for (let a = 0; a < n; a++) { try { return await fn(); } catch (e) { le = e; if (a < n - 1) await new Promise(r => setTimeout(r, 800 + 1500 * a * a)); } } throw le; };
      let gAct = 0, gLim = 20, gReq = 0, gErr = 0, gOkRun = 0; const gDown = () => { gErr++; gOkRun = 0; gLim = Math.max(8, gLim - 4); }; const gUp = () => { gReq++; if (++gOkRun >= 25) { gOkRun = 0; gLim = Math.min(20, gLim + 2); } }; const gSt = () => ' · ' + gReq + ' lệnh gọi' + (gErr ? ', ' + gErr + ' lỗi' : '') + ', luồng ' + gLim + '/20'; const gQ = []; const gSlot = () => new Promise(res => { const go = () => { if (gAct < gLim) { gAct++; res(); } else gQ.push(go); }; go(); }); const gFree = () => { gAct--; const n = gQ.shift(); if (n) n(); };
      const api = (path, body) => gSlot().then(() => fetch(G + path, { method: 'POST', headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) })
        .then(rr => { if (!rr.ok) throw new Error((rr.status === 401 || rr.status === 403) ? 'Phiên đăng nhập gqtthc đã hết hạn (HTTP ' + rr.status + ') — hãy đăng nhập lại gqtthc (VNeID) rồi chạy lại' : 'HTTP ' + rr.status); return rr.json(); })
        .then(jj => { const d = jj && jj.data && jj.data.data; if (!Array.isArray(d)) throw new Error('gqtthc trả dữ liệu không đúng dạng'); gUp(); return d; })).catch(e => { gDown(); throw e; }).finally(gFree);
      /* Số của MỘT đảng bộ: lấy thẳng từ báo cáo theo-tthc (gqtthc đã gồm đơn vị trực thuộc, mỗi hồ sơ tính một lần).
         KHÔNG cộng từng chi bộ: hồ sơ chuyển sinh hoạt bị đếm lặp, tổng 103 đơn vị cao hơn số toàn tỉnh. */
      const three = async (uid, mo) => { const list = await api('theo-tthc', { tuThang: mo, denThang: mo, coQuanId: uid, page: 0, size: 1000 }); const o = {}; list.forEach(x => { o[Number(x.dvcId)] = [num(x.dangXuLy), num(x.daTuChoi), num(x.daXuLyXong)]; }); return o; };
      const unitsOf = async mo => { const list = await api('theo-co-quan', { dvcId: 10002, coQuanId: PROV, page: 0, size: 300, tuThang: mo, denThang: mo }); const seen = {}; const units = list.filter(x => { const n = String(x.coQuanTen || '').trim(); if (Number(x.coQuanId) === PROV || !/^đảng bộ\s/i.test(n) || seen[n.toLowerCase()]) { dropped[n || '(trống)'] = 1; return false; } seen[n.toLowerCase()] = 1; return true; }).map(x => [x.coQuanTen, x.coQuanId]); if (units.length < 100) throw new Error('trả thiếu đơn vị (' + units.length + ') tháng ' + mo); return units; };
      const errs = {}, warns = [], byMonth = { 10001: {}, 10002: {}, 10003: {} }, prog = {};
      const show = () => say('Đang lấy số liệu 03 thủ tục\n' + [...sel].map(mo => '· Tháng ' + (+mo.slice(0, 2)) + ': ' + (prog[mo] || 'đang tải danh sách đơn vị…')).join('\n'));
      const getMonth = async mo => { try {
        const units = await retry(() => unitsOf(mo), 7), vals = new Array(units.length); let done = 0, left = units.map((_, i) => i), last = '';
        for (let pass = 0; pass < 3 && left.length; pass++) { const queue = left; left = []; let next = 0;
          await Promise.all(Array.from({ length: pass ? 3 : 10 }, async () => { while (next < queue.length) { const i = queue[next++];
            try { vals[i] = await retry(() => three(units[i][1], mo), 4); done++; prog[mo] = done + '/' + units.length + ' đơn vị'; } catch (e) { left.push(i); last = String(e && e.message || e).slice(0, 80); } } })); }
        /* thiếu dù chỉ một đơn vị thì không ghi tháng đó (tránh ghi số 0 giả) */
        if (left.length) throw new Error(left.length + ' đơn vị không lấy được (' + last + ')');
        const prov = await retry(() => three(PROV, mo), 4);
        ORDER.forEach(id => { byMonth[id][mo] = units.map((u, i) => { const v = vals[i][id] || [0, 0, 0]; return [u[0], v[0], v[1], v[2]]; });
          const sum = byMonth[id][mo].reduce((a, r) => [a[0] + r[1], a[1] + r[2], a[2] + r[3]], [0, 0, 0]), tot = prov[id] || [0, 0, 0];
          if (sum.join() !== tot.join()) warns.push('T' + (+mo.slice(0, 2)) + ' ' + NAMES[id] + ': cộng đơn vị ' + sum.join('/') + ', toàn tỉnh ' + tot.join('/')); });
        prog[mo] = '✓ ' + units.length + '/' + units.length + ' đơn vị';
      } catch (e2) { prog[mo] = '✕'; const m = 'tháng ' + (+mo.slice(0, 2)) + ': ' + String(e2 && e2.message || e2).slice(0, 140); ORDER.forEach(id => { errs[id] = m; }); } };
      const ti = setInterval(show, 1500);
      show();
      const ids = ORDER;
      try { for (const mo of months) await getMonth(mo); } finally { clearInterval(ti); }
      const got = ids.map(id => Object.keys(byMonth[id]).length ? true : null);
      const t03 = {}, m03 = {};
      ids.forEach((id, k) => { if (!got[k]) return;
        const acc = {}; months.forEach(mo => (byMonth[id][mo] || []).forEach(r => { const a = acc[r[4]] || (acc[r[4]] = [r[0], 0, 0, 0]); a[0] = r[0]; a[1] += r[1]; a[2] += r[2]; a[3] += r[3]; }));
        t03[id] = Object.keys(acc).map(u => acc[u]);
        m03[id] = {}; months.filter(mo => sel.has(mo)).forEach(mo => { m03[id][mo] = (byMonth[id][mo] || []).map(r => [r[0], r[1], r[2], r[3]]); });
      });
      say('Đang ghi lên Google Sheet…');
      const sync = 's3' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await fetch(API03, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ payload: JSON.stringify(Object.assign({ action: 'tthc03', accessCode: code, syncId: sync, period: per + ' - ' + den, months03: m03, errors: errs }, monthsOnly ? { monthsOnly: true } : { tthc03: t03 })) }) });
      let ok = null;
      for (let k = 0; k < 45 && !ok; k++) {
        ok = await new Promise(res => {
          const cb = '__dp03' + Date.now() + k, s = document.createElement('script');
          const t = setTimeout(() => { delete window[cb]; s.remove(); res(null); }, 9000);
          window[cb] = v => { clearTimeout(t); delete window[cb]; s.remove(); res(v); };
          s.onerror = () => { clearTimeout(t); res(null); };
          s.src = API03 + '?action=tthc03_status&callback=' + cb + '&_=' + Date.now();
          document.head.appendChild(s);
        });
        if (ok && ok.last03 && ok.last03.syncId === sync && ok.last03.ok === false && /Mã truy cập/.test(ok.last03.error || '')) { try { localStorage.removeItem(K_03); } catch (e) {} throw new Error(ok.last03.error); }
        if (!(ok && ok.last03 && ok.last03.syncId === sync)) { ok = null; await new Promise(r => setTimeout(r, 800)); }
      }
      if (!ok) { say('✓ Đã gửi, chưa xác nhận được. Kiểm tra Sheet "Theo dõi 03 thủ tục" (cần triển khai Apps Script bản mới).', 'bad'); setTimeout(() => box.remove(), 20000); return; }
      try { if (ok.last03.ok !== false) localStorage.setItem(K_03, code); } catch (e) {}
      if (monthsOnly) { const Lm = ok.last03, mt = [...sel].map(m => +m.slice(0, 2)).join(', '); const errT = Object.keys(errs).length ? '\nLỗi lấy số: ' + Object.keys(errs).map(i => NAMES[i] + ' — ' + errs[i]).join('; ') : '';
        if (!Lm.monthsOnly) { say('Apps Script chưa là bản mới (chưa có chế độ chỉ-tháng): cần dán Tthc03.gs mới và Triển khai phiên bản mới.' + (Lm.error ? '\nLý do: ' + String(Lm.error).slice(0, 160) : ''), 'bad'); setTimeout(() => box.remove(), 30000); return; }
        const good = Lm.ok !== false && (Lm.months || 0) > 0 && !errT;
        try { localStorage.setItem('tthc03.last', JSON.stringify({ t: Date.now(), ok: !!good })); } catch (e) {}
        say((good ? '✅ HOÀN THÀNH tháng ' + mt + ' — đã ghi ' + Lm.months + ' dòng vào tab tháng (tab cộng dồn giữ nguyên)' : 'THẤT BẠI tháng ' + mt + (Lm.error ? ' — ' + String(Lm.error).slice(0, 160) : ' — chưa ghi được dòng nào') + errT) + '\n' + (good ? '🕒 Xong lúc ' : '🕒 Kết thúc lúc ') + (() => { const d = new Date(), q = n => String(n).padStart(2, '0'); return q(d.getHours()) + ':' + q(d.getMinutes()) + ':' + q(d.getSeconds()) + ' ngày ' + q(d.getDate()) + '/' + q(d.getMonth() + 1) + '/' + d.getFullYear(); })() + ' · mất ' + f1(performance.now() - T0) + gSt() + ' · chi tiết xem tab NHAT KY 03' + (warns.length ? '\n⚠ Lệch so với toàn tỉnh:\n' + warns.join('\n') : ''), good ? 'ok' : 'bad'); setTimeout(() => box.remove(), good ? 25000 : 40000); return; }
      const L = ok.last03; Object.keys(L.tabs || {}).forEach(id => { const t = L.tabs[id]; if (t && t.ok === undefined) t.ok = !t.error && (t.hit || 0) > 0; if (t && t.total === undefined) t.total = (t.hit || 0) + (t.miss || 0); }); const line = id => { const t = (L.tabs || {})[id]; return t ? (t.ok ? '✅ ' + NAMES[id] + ': ' + t.hit + '/' + t.total + ' đơn vị' + (t.miss ? ' (không khớp ' + t.miss + ')' : '') : '❌ ' + NAMES[id] + ': ' + t.error) : '❔ ' + NAMES[id] + ': chưa rõ'; };
      const nOk = [10002, 10003, 10001].filter(id => (L.tabs || {})[id] && L.tabs[id].ok).length;
      const errTxt = (L.ok === false && L.error ? '\nLý do: ' + String(L.error).slice(0, 200) : '') + (Object.keys(errs).length ? '\nLỗi lấy số: ' + Object.keys(errs).map(i => NAMES[i] + ' — ' + errs[i]).join('; ') : '');
      const head = nOk === 3 ? '✅ HOÀN THÀNH 03 thủ tục — đã thay số cũ bằng số mới' : nOk === 0 ? '❌ THẤT BẠI — chưa cập nhật thủ tục nào' : '⚠ XONG MỘT PHẦN (' + nOk + '/3 thủ tục) — bấm lại để thử các thủ tục còn lỗi';
      try { localStorage.setItem('tthc03.last', JSON.stringify({ t: Date.now(), ok: nOk === 3 })); } catch (e) {}
      say(head + errTxt + '\n' + (L.ok === false ? '' : [10002, 10003, 10001].map(line).join('\n')) + (Object.keys(dropped).length ? '\nĐã bỏ ' + Object.keys(dropped).length + ' dòng không phải đơn vị (chi bộ, cơ quan tỉnh…)' : '') + '\nLúc ' + L.at + ' · ' + f1(performance.now() - T0) + gSt() + ' · chi tiết xem tab NHAT KY', nOk === 3 ? 'ok' : 'bad');
      setTimeout(() => box.remove(), nOk === 3 ? 25000 : 40000);
    } catch (e) { say('✕ ' + (e && e.message || e), 'bad'); setTimeout(() => box.remove(), 20000); }
  })();
})();
