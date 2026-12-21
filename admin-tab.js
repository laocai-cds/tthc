/* Đọc tab chỉ dành cho quản trị qua Apps Script (kèm phiên đăng nhập). Trả cùng dạng dữ liệu với gviz.
 * Máy chủ chưa cập nhật (không có "values") thì tạm đọc gviz như cũ. */
window.admTab = async function (name, sheetId) {
  const API = (() => { try { return (localStorage.getItem('hscx.api') || '').trim(); } catch (_) { return ''; } })() || 'https://script.google.com/macros/s/AKfycbzM63_09XGNRPq8S6lcItzJRnb8BjwL4f-EBN-FZA_wbIbEUBQ7MBApN7GHwAdYH82kbw/exec';
  const jsonp = (build, ms) => new Promise((ok, no) => {
    const cb = '__adm_' + Date.now() + Math.random().toString(36).slice(2, 6), s = document.createElement('script');
    const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
    const timer = setTimeout(() => { done(); no(new Error('timeout')); }, ms);
    window[cb] = d => { done(); ok(d); };
    s.onerror = () => { done(); no(new Error('network')); };
    s.src = build(cb);
    document.head.appendChild(s);
  });
  const token = window.AUTH ? await AUTH.fresh() : '';
  if (!token) throw new Error('Cần đăng nhập quản trị.');
  const d = await jsonp(cb => API + '?action=adm_tab&name=' + name + '&idToken=' + encodeURIComponent(token) + '&callback=' + cb, 60000);
  if (d && d.error) throw new Error(d.error);
  if (d && Array.isArray(d.values)) {
    const v = d.values;
    return { table: { cols: (v[0] || []).map(label => ({ label })), rows: v.slice(1).map(r => ({ c: r.map(x => ({ v: x })) })) } };
  }
  return jsonp(cb => 'https://docs.google.com/spreadsheets/d/' + sheetId + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&sheet=' + name + '&headers=1&_=' + Date.now(), 25000);
};
