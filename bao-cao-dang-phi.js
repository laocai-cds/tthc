/* Báo cáo riêng cho thu, nộp đảng phí theo tháng, quý, lũy kế, năm (Quản trị → Báo cáo → Báo cáo đảng phí): xem trước, tải Word, in/lưu PDF.
 * Số liệu: tab tháng trên Google Sheets đảng phí, bản mới nhất (gồm cả người nộp bù), nên có thể khác số đã chốt dùng ở bảng xếp hạng và Tổng kết năm.
 * Phần Khó khăn, kiến nghị soạn theo ý kiến các đơn vị (Sheet "KHO KHAN, DE XUAT"), mỗi năm một mục trong Y; năm chưa có thì bỏ mục đó. */
(function () {
  'use strict';
  var SHEET = '1N8o54EORq0rgQ2yV62tJUeOh_89n-toiD-M1AGkWO4g', FROM = { 2026: 10 };   // tháng đầu tiên thu trên hệ thống
  /* den: ngày đối chiếu Sheet; số đơn vị đếm trên các dòng "Đã gửi" ở ngày đó. Chỉ lấy ý kiến liên quan tới đảng phí */
  var Y = { 2026: { gui: 62, tong: 103, den: '30/12/2026', muc: 98, kk: [
    ['Về đảng viên và điều kiện ở cơ sở', [
      '24 đơn vị phản ánh kỹ năng số của bí thư chi bộ và đảng viên chưa đồng đều, nhiều người tuổi cao. Một số đảng viên chưa có điện thoại thông minh, chưa có tài khoản ngân hàng hoặc còn e ngại giao dịch trực tuyến; có nơi cán bộ xã phải thao tác hộ.',
      '8 đơn vị phản ánh có thôn chưa có điện, chưa có sóng hoặc mạng yếu (Đảng bộ các xã Bảo Thắng, Gia Hội, Khánh Hòa, Lao Chải, Lùng Phình, Minh Lương, Mỏ Vàng, Mường Hum). Tại xã Lùng Phình, bí thư chi bộ thôn phải đến Đảng ủy xã để khai hộ, nộp hộ.',
      'Đảng viên ở thôn, bản thường thay đổi số điện thoại, có người không có SIM chính chủ nên khó khai báo (Đảng bộ các xã Tả Phìn, Mù Cang Chải).']],
    ['Về cán bộ và trang thiết bị', [
      '27 đơn vị chưa có cán bộ chuyên trách về chuyển đổi số. Người phụ trách kiêm nhiệm nhiều việc nên việc hướng dẫn các chi bộ còn hạn chế. Đây là khó khăn được nêu nhiều nhất.',
      'Chi bộ thôn thiếu máy tính, thiết bị nên phải làm trên điện thoại hoặc nhờ cán bộ xã làm hộ (Đảng bộ các xã Cốc Lầu, Gia Hội, Gia Phú, Phúc Khánh).']],
    ['Về dữ liệu và phần mềm', [
      '21 đơn vị phản ánh hoặc đề nghị khắc phục việc dữ liệu đảng viên đồng bộ từ phần mềm quản lý đảng viên 4.0 sang hệ thống giải quyết thủ tục hành chính còn chậm, chưa đúng. Có đảng viên đã chuyển đi vẫn còn tên ở chi bộ cũ (Đảng bộ các xã Văn Chấn, Bát Xát); tài khoản sai thông tin không tự xóa (Đảng bộ các xã Púng Luông, Mù Cang Chải); có đảng viên bị lặp tên hai lần (Đảng bộ xã Lùng Phình). Những trường hợp này có thể làm giảm tỷ lệ nộp của đơn vị.',
      '^Chi bộ mới chuyển về hoặc mới tách chưa khớp dữ liệu: một chi bộ chuyển về Đảng bộ phường Văn Phú chưa có dữ liệu đảng viên nên chưa nộp được; Đảng bộ xã Lùng Phình có chi bộ vừa tách, dữ liệu chưa đúng thực tế.',
      'Đảng viên đã nộp ở nơi đang học hoặc sinh hoạt tạm thời nhưng nơi quản lý vẫn hiện chưa nộp (Đảng bộ xã Võ Lao, Đảng bộ phường Văn Phú).',
      '~Mức đảng phí do hệ thống tự đồng bộ, trong đó có dữ liệu bảo hiểm xã hội, có trường hợp chưa đúng, phải điều chỉnh (Đảng bộ các xã Lâm Giang, Lùng Phình, Mù Cang Chải, Phúc Khánh, Sín Chéng). Có đảng viên làm việc tại công ty không đồng ý đóng theo mức bảo hiểm xã hội (Đảng bộ xã Sín Chéng).',
      'Có đảng viên được miễn đã khai báo nhưng vẫn nằm trong danh sách chưa khai báo (Đảng bộ xã Bảo Nhai). Đảng viên bị đình chỉ sinh hoạt vẫn phải nộp nhưng không còn tên trên hệ thống nên dễ bị bỏ sót (Đảng bộ xã Văn Chấn).',
      '10 đơn vị phản ánh phần mềm có lúc chậm, nghẽn hoặc lỗi đăng nhập.',
      '^Đảng viên phải dùng ba ứng dụng iCPV khác nhau; điện thoại cũ có trường hợp lỗi liên kết với VNeID (Đảng bộ xã Thượng Bằng La).',
      '~Có giao dịch qua mã QR bị lỗi (Đảng bộ xã Phúc Khánh); có khoản nộp không vào chi bộ mà vào đảng bộ cơ sở (Đảng bộ xã Bảo Nhai).']],
    ['Về nghiệp vụ và phân bổ đảng phí', [
      'Chưa có hướng dẫn rõ về thời điểm phân bổ, trích lại đảng phí cho chi bộ và cách sử dụng phần được trích lại (Đảng bộ các xã Púng Luông, Khao Mang, Mù Cang Chải; Đảng bộ phường Cầu Thia).',
      'Chưa rõ thời hạn nộp trong tháng và cách truy nộp (Đảng bộ các xã Bảo Nhai, Púng Luông, Văn Chấn); thời gian đề nghị hoàn tiền còn ngắn (Đảng bộ các xã Púng Luông, Mù Cang Chải).',
      '@treo',
      'Xã Khao Mang không có ngân hàng trên địa bàn; ngân hàng gần nhất cách trung tâm xã 13 km, thôn xa nhất cách hơn 40 km nên việc giao dịch mất nhiều thời gian và chi phí.']]],
    /* chọn lọc từ trang Hỏi – đáp (hoi-dap-data.js: QA118, QA011, QA033, QA035, QA005, QA120, QA036, QA119, QA028, QA085, QA086); chỉ dùng ở báo cáo năm */
    loi: [
      '**Về thanh toán:** có giao dịch qua mã QR bị lỗi (Đảng bộ xã Phúc Khánh); có giao dịch đã thanh toán thành công nhưng hệ thống vẫn báo chưa nộp (như sự cố ngày 15/10/2026), nếu nộp lại sẽ bị trùng; có trường hợp mã thanh toán hết hạn nhưng không tạo được mã mới.',
      '**Về mức đóng:** mức hệ thống tự tính theo dữ liệu bảo hiểm xã hội có trường hợp chưa đúng, phải điều chỉnh trước khi duyệt (Đảng bộ các xã Lâm Giang, Lùng Phình, Mù Cang Chải, Phúc Khánh, Sín Chéng); có người hưởng lương hưu hoặc đóng bảo hiểm xã hội tự nguyện bị tính theo mức 1%. Có đảng viên làm việc tại công ty không đồng ý đóng theo mức bảo hiểm xã hội (Đảng bộ xã Sín Chéng).',
      '**Về hồ sơ:** có khoản nộp không vào chi bộ mà vào đảng bộ cơ sở (Đảng bộ xã Bảo Nhai); có lúc hệ thống chưa hiện đủ tổ chức đảng đến cấp chi bộ nên hồ sơ bị chuyển nhầm lên đảng bộ.',
      '**Về nộp thiếu, nộp thừa:** chưa có quy trình nộp bù khi nộp thiếu; hồ sơ đã thêm phần truy thu không tự hủy được; chỉ hoàn được tiền của kỳ chưa phân bổ.',
      '**Về danh sách đảng viên:** có đảng viên dự bị không hiện tên hoặc không khai được; khi khai hộ, chi bộ đông người chỉ hiện khoảng 100 người.'],
    kn: [
    ['Với Trung ương', [
      'Đồng bộ kịp thời, chính xác dữ liệu đảng viên từ phần mềm 4.0; tự động xóa tài khoản sai thông tin; xử lý dứt điểm các trường hợp chuyển sinh hoạt, nộp ở nơi sinh hoạt tạm thời và được miễn đảng phí.',
      /* số tháng 7–9: tab Thang7, Thang8, Thang9 của Sheet đảng phí, đồng bộ 31/10/2026 */
      '^Sớm phân bổ đảng phí các tháng 7, 8, 9/2026 cho 11 đơn vị trong tỉnh đã nộp trên hệ thống, với 123 lượt đảng viên, số tiền 23.243.000 đồng (chưa tính trong Bảng 1), gồm: Đảng bộ các phường Lào Cai, Cam Đường, Yên Bái; Đảng bộ các xã Lâm Thượng, Thượng Hà, Nghĩa Đô, Bảo Thắng, Sơn Lương, Việt Hồng, Xuân Quang, Nghĩa Tâm.',
      '^Khắc phục lỗi đã thanh toán nhưng hệ thống chưa ghi nhận; ban hành quy trình nộp bù khi nộp thiếu và hoàn tiền của kỳ đã phân bổ.',
      'Cho phép chi bộ nơi đi chốt thu đảng phí theo ngày cấp giấy giới thiệu; tự động chuyển trạng thái hồ sơ khi nơi đến quá hạn tiếp nhận (Đảng bộ xã Bát Xát).',
      'Chuẩn hóa dữ liệu bảo hiểm xã hội, thống nhất tên các ngân hàng trên hệ thống (Đảng bộ xã Trịnh Tường).',
      'Rà soát mức đảng phí đồng bộ từ bảo hiểm xã hội; hướng dẫn cách xử lý với đảng viên ở nông thôn làm việc tại công ty nhưng không đồng ý đóng theo mức này (Đảng bộ xã Sín Chéng).',
      'Gộp ba ứng dụng iCPV thành một; cho tải nhiều biên lai thu đảng phí cùng lúc (Đảng bộ xã Thượng Bằng La).',
      'Quy định rõ thời hạn nộp, truy nộp, thời điểm phân bổ và cách sử dụng phần đảng phí được trích lại; kéo dài thời gian đề nghị hoàn tiền.',
      'Mở kỳ nộp trước ngày 03 hằng tháng để chi bộ đôn đốc tại buổi sinh hoạt (Đảng bộ xã Phúc Khánh); thông báo trước lịch bảo trì hoặc bảo trì ngoài giờ hành chính (Đảng bộ xã Mậu A).']],
    ['Với Tỉnh ủy', [
      'Tổ chức tập huấn trực tiếp, “cầm tay chỉ việc” đến cán bộ phụ trách và bí thư chi bộ; có video ngắn hướng dẫn từng bước. Đây là kiến nghị được nêu nhiều nhất: 40/62 đơn vị đề nghị tập huấn, hướng dẫn thêm.',
      'Bố trí kinh phí, máy tính và đường truyền cho cấp xã, chi bộ thôn (12 đơn vị đề nghị); phủ sóng các thôn chưa có sóng (Đảng bộ các xã Minh Lương, Mỏ Vàng, Mường Hum).',
      'Bổ sung hoặc đào tạo cán bộ công nghệ thông tin cho cấp xã (Đảng bộ các xã Cao Sơn, Cát Thịnh, Minh Lương, Mường Hum, Ngũ Chỉ Sơn, Phúc Lợi, Thượng Bằng La).',
      '^Làm việc với Ngân hàng Nông nghiệp để giữ ổn định tên chủ tài khoản của các chi bộ, đảng bộ; khi cần thay đổi phải báo trước cho đơn vị.',
      'Có giải pháp phù hợp cho nơi giao dịch ngân hàng khó khăn (Đảng bộ các xã Khao Mang, Bản Hồ).']]] } };
  var $ = function (s, r) { return (r || document).querySelector(s); }, pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var fmt = function (n) { return Math.round(n || 0).toLocaleString('vi-VN'); };
  /* % hai số thập phân; chưa đủ 100% thì không hiện 100,00% */
  var pc = function (a, b) { var v = b > 0 ? a / b * 100 : 0, r = Math.round(v * 100) / 100; if (v < 100 && r >= 100) r = 99.99; return Math.min(100, r).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'; };
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var short = function (n) { return String(n).trim(); };   // tên đầy đủ: Đảng bộ xã…, Đảng bộ phường…
  var Cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  /* dòng cuối phần ký: thời điểm xuất (lấy đúng lúc bấm Word / In) và nguồn số liệu */
  var SITE = 'https://laocai-tthc.pages.dev/', srcLine = function () { return ['Báo cáo xuất lúc ' + dm(Date.now()) + '.', 'Nguồn số liệu: Trang Theo dõi thủ tục hành chính tỉnh Lào Cai, ' + SITE]; };
  /* địa danh, ngày tháng ở đầu trang = ngày xuất; ngày dưới 10 và tháng 1, 2 thêm số 0 theo thể thức văn bản */
  var place = function () { var d = new Date(), m = d.getMonth() + 1; return 'Lào Cai, ngày ' + pad(d.getDate()) + ' tháng ' + (m < 3 ? pad(m) : m) + ' năm ' + d.getFullYear(); };
  var dm = function (t) { var d = new Date(t); return pad(d.getHours()) + ' giờ ' + pad(d.getMinutes()) + ' phút, ngày ' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
  var sum = function (a, f) { return a.reduce(function (s, x) { return s + (+f(x) || 0); }, 0); };

  /* Đọc một tab của Sheet đảng phí (cùng Sheet với DuesRanking) bằng gviz; lỗi thì trả null */
  function gv(tab, tq) {
    return new Promise(function (res) {
      var cb = '__dy' + Date.now() + Math.random().toString(36).slice(2), sc = document.createElement('script'), t = setTimeout(function () { end(null); }, 25000);
      function end(v) { if (!cb) return; clearTimeout(t); delete window[cb]; cb = ''; sc.remove(); res(v); }
      window[cb] = function (p) { end(p && p.table ? p.table.rows.map(function (r) { return (r.c || []).map(function (c) { return c && c.v != null ? c.v : ''; }); }) : null); };
      sc.onerror = function () { end(null); }; sc.src = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/gviz/tq?tqx=out:json;responseHandler:' + cb + '&headers=1&sheet=' + tab + (tq ? '&tq=' + encodeURIComponent(tq) : '') + '&_=' + Date.now(); document.head.appendChild(sc);
    });
  }
  var num = function (v) { return typeof v === 'number' ? v : +String(v || 0).replace(/\./g, '').replace(',', '.') || 0; }, kyOf = function (v) { var m = /(\d{1,2})\/(\d{4})/.exec(String(v)); return m ? m[2] + '-' + pad(+m[1]) : ''; };
  /* Phân bổ đảng phí (app ĐP → tab PhanBo, dòng cấp 1) và phân bổ treo (PhanBoTreo, PhanBoTreoLo) */
  /* tiền còn kẹt ở các tháng đã hết: phần thuộc tổ chức đảng (cấp cuối, không cộng trùng cấp trên) chưa có tài khoản hoặc chưa xác nhận tỷ lệ, và đơn vị kẹt ở mọi tháng đó */
  function ketOf(R, ks) {
    if (!R || !R.length || !ks.length) return null; var tot = 0, bad = 0, U = {}, org = {};
    ks.forEach(function (k) {
      var A = R.filter(function (r) { return kyOf(r[0]) === k && num(r[4]) > 0; }), par = {};
      A.forEach(function (r) { var c = String(r[2]).split('.'); for (var i = 1; i < c.length; i++) par[c.slice(0, i).join('.')] = 1; });
      A.forEach(function (r) { var v = num(r[4]);
        if (String(r[1]) === '1') { var u = U[r[2]] || (U[r[2]] = { name: String(r[3]).trim(), v: 0, n: 0 }); u.v += v; u.n++; }
        if (!par[String(r[2])]) { tot += v; if (/TK: chưa|XN: ch/.test(r[5])) { bad += v; org[r[2]] = 1; } } });
    });
    var top = Object.keys(U).map(function (c) { return U[c]; }).filter(function (u) { return u.n === ks.length; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 7);
    return tot && top.length ? { ks: ks, tl: bad / tot, org: Object.keys(org).length, top: top } : null;
  }
  async function alloc(ks, live) {
    var done = live ? ks.slice(0, -1) : ks;
    var g = await Promise.all([gv('PhanBo', 'select A,B,E,F,G,I,J,L,N').then(function (r) { return r && r.filter(function (x) { return String(x[1]) === '1'; }); }), gv('PhanBoTreo'), gv('PhanBoTreoLo'), gv('PhanBo', 'select A,O,count(D) group by A,O'), done.length ? gv('PhanBo', "select A,B,D,E,N,O where N <> '0' and (" + done.map(function (k) { return "A = '" + k.slice(5) + '/' + k.slice(0, 4) + "'"; }).join(' or ') + ')') : null]), pb = null, treo = null, tk = null;
    if (g[0] && g[0].length) pb = ks.map(function (k) { var R = g[0].filter(function (r) { return kyOf(r[0]) === k; }), S = function (i) { return sum(R, function (r) { return num(r[i]); }); }; return { k: k, m: +k.slice(5), n: R.length, thu: S(3), hoan: S(4), tren: S(5), da: S(6), daTren: S(7), chua: S(8), dv: R.filter(function (r) { return num(r[8]) > 0; }).length, top: R.slice().sort(function (a, b) { return num(b[8]) - num(a[8]); }).slice(0, 5).map(function (r) { return [r[2], num(r[8])]; }) }; }).filter(function (x) { return x.n; });
    var LO = (g[2] || []).filter(function (r) { return /treo/i.test(r[5]) && ks.indexOf(kyOf(r[0])) >= 0; });
    /* tình trạng tài khoản nhận phân bổ của các tổ chức đảng, ở kỳ mới nhất: "… · TK: có|chưa có · XN: đã|chờ|chưa · Tên: HOA|thường" */
    if (g[3] && g[3].length) { var kl = ks.filter(function (k) { return g[3].some(function (r) { return kyOf(r[0]) === k && /TK:/.test(r[1]); }); }).pop(), cn = function (re) { return sum(g[3], function (r) { return kyOf(r[0]) === kl && re.test(r[1]) ? num(r[2]) : 0; }); }; if (kl) tk = { n: cn(/TK:/), co: cn(/TK: có/), xnDa: cn(/XN: đã/), thieu: cn(/TK: chưa có/), chuaXN: cn(/XN: chưa/), choXN: cn(/XN: chờ/), ten: cn(/Tên: thường/) }; }
    if (g[1] && g[1].length) { var U = g[1].filter(function (r) { return r[2] && ks.indexOf(kyOf(r[0])) >= 0; }), cap1 = {}; U.forEach(function (r) { if (r[4]) cap1[r[4]] = 1; }); if (U.length) treo = { ky: Array.from(new Set(U.map(function (r) { return kyOf(r[0]); }))).sort(), dv: U.length, db: Object.keys(cap1).length, lo: LO.length, gd: sum(LO, function (r) { return num(r[2]); }), tien: sum(LO, function (r) { return num(r[3]); }), ly: ((g[2] || [])[0] || [])[4] || '' }; }
    return { pb: pb && pb.length ? pb : null, treo: treo, tk: tk, ket: ketOf(g[4], done) };
  }

  var RM = ['', 'I', 'II', 'III', 'IV'];
  /* Kỳ báo cáo. t: thang | quy | luyke | nam; v: tháng (thang, luyke) hoặc quý (quy). Chỉ gồm các tháng đã có số liệu */
  function period(t, y, v) {
    var now = new Date(), cy = now.getFullYear(), last = y < cy ? 12 : now.getMonth() + 1, a = FROM[y] || 1, z = last;
    if (t === 'thang') a = z = v; else if (t === 'quy') { a = Math.max(a, v * 3 - 2); z = Math.min(last, v * 3); } else if (t === 'luyke') z = Math.min(last, v);
    var ks = []; for (var m = a; m <= z; m++) ks.push(y + '-' + pad(m));
    var one = ks.length === 1, span = one ? 'tháng ' + a + '/' + y : 'từ tháng ' + a + ' đến tháng ' + z + '/' + y;
    var name = t === 'thang' ? 'tháng ' + v + ' năm ' + y : t === 'quy' ? 'quý ' + RM[v] + ' năm ' + y : t === 'luyke' ? 'lũy kế đến tháng ' + z + ' năm ' + y : 'năm ' + y;
    return { t: t, y: y, v: v, ks: ks, one: one, span: span, name: name, live: y === cy && z === now.getMonth() + 1,
      col: t === 'quy' ? 'Cả quý' : t === 'nam' ? 'Cả năm' : 'Lũy kế', all: t === 'quy' ? 'cả quý' : t === 'nam' ? 'cả năm' : 'lũy kế', slug: t === 'thang' ? 'thang-' + pad(v) + '-' + y : t === 'quy' ? 'quy-' + v + '-' + y : t === 'luyke' ? 'luy-ke-den-thang-' + pad(z) + '-' + y : 'nam-' + y };
  }
  /* Kỳ liền trước để so sánh (chỉ với tháng, quý); trước 10/2026 chưa thu trên hệ thống nên không có */
  function before(P) {
    if (P.t !== 'thang' && P.t !== 'quy') return null;
    var v = P.v - 1, y = P.y; if (v < 1) { y--; v = P.t === 'thang' ? 12 : 4; }
    if (y < 2026 || (P.t === 'thang' ? v : v * 3) < (FROM[y] || 1)) return null; return period(P.t, y, v);
  }
  async function collect(P) {
    if (typeof P !== 'object') P = period('nam', P); var y = P.y, ks = P.ks, Q = before(P), pv = Q ? Promise.all(Q.ks.map(function (k) { return DuesRanking.load(k, true); })).catch(function () { return null; }) : null;
    var al = alloc(ks, P.live).catch(function () { return {}; });
    var sync = await DuesRanking.syncTimes().catch(function () { return new Map(); });
    var got = await Promise.all(ks.map(function (k) { return Promise.all([DuesRanking.load(k, true), DuesRanking.load(k)]); }));
    var by = new Map(), months = got.map(function (g, i) {
      var R = g[0].rows;
      R.forEach(function (r) { var u = by.get(r.key); if (!u) by.set(r.key, u = { name: r.name, m: {}, need: 0, dn: 0, kb: 0, nop: 0, no: 0 }); u.m[ks[i]] = r; u.need += r.need; u.dn += Math.min(r.dn, r.need); u.kb += r.kb; u.nop += r.nop; u.no += Math.max(0, r.kb - r.nop); });
      return { k: ks[i], m: +ks[i].slice(5), at: sync.get(ks[i]) || 0, n: R.length, need: sum(R, function (r) { return r.need; }), dn: sum(R, function (r) { return r.dn; }), dcn: sum(R, function (r) { return r.dcn; }), t: sum(R, function (r) { return r.t; }), mien: sum(R, function (r) { return r.mien; }), miss: sum(R, function (r) { return Math.max(0, r.need - r.dn); }), over: R.filter(function (r) { return r.dn > r.need; }).length, kb: sum(R, function (r) { return r.kb; }), nop: sum(R, function (r) { return r.nop; }), no: sum(R, function (r) { return Math.max(0, r.kb - r.nop); }), noU: R.filter(function (r) { return r.kb > r.nop; }).length, full: R.filter(function (r) { return r.rate >= 100; }).length, top: g[1].rows.slice(0, 3) };
    });
    var units = Array.from(by.values());
    units.forEach(function (u) { u.r = u.need ? u.dn / u.need : 0; u.full = ks.filter(function (k) { return u.m[k] && u.m[k].rate >= 100; }).length; u.all = u.full === ks.length; });
    units.sort(function (a, b) { return b.full - a.full || b.r - a.r || b.dn - a.dn || b.nop - a.nop; });
    al = await al; pv = pv && await pv;
    var prev = null; if (pv) { var pu = new Map(), A = []; pv.forEach(function (d) { d.rows.forEach(function (r) { A.push(r); var u = pu.get(r.name) || { need: 0, dn: 0 }; u.need += r.need; u.dn += Math.min(r.dn, r.need); pu.set(r.name, u); }); }); prev = { name: Q.name, need: sum(A, function (r) { return r.need; }), dn: sum(A, function (r) { return r.dn; }), nop: sum(A, function (r) { return r.nop; }), u: pu }; }
    return { P: P, y: y, ks: ks, months: months, units: units, live: P.live, pb: al.pb, treo: al.treo, tk: al.tk, ket: al.ket, prev: prev };
  }

  /* Dựng nội dung thành các khối dùng chung cho bản xem và bản Word: h1, h2, p, b (gạch đầu dòng), cap, tb. **chữ đậm** */
  function build(D, opt) {
    var P = D.P, one = P.one, B = [], y = D.y, M = D.months, U = D.units, n = U.length, T = function (f) { return sum(M, function (x) { return x[f]; }); };
    var h1 = function (t) { B.push({ h1: t }); }, h2 = function (t) { B.push({ h2: t }); }, p = function (t) { B.push({ p: t }); }, b = function (t) { B.push({ p: '- ' + t }); };
    var need = T('need'), dn = T('dn'), nop = T('nop'), kb = T('kb'), no = T('no'), mr = M.map(function (x) { return 'tháng ' + x.m; }), range = P.span;
    var all = U.filter(function (u) { return u.all; }), ROM = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'], ri = 0, next = function () { return ROM[++ri] + '. '; }, tb = 0, cap = function (t) { B.push({ cap: 'Bảng ' + (++tb) + '. ' + t }); };
    var hi = M.slice().sort(function (a, c) { return c.dn / c.need - a.dn / a.need; })[0], lo = M.slice().sort(function (a, c) { return a.dn / a.need - c.dn / c.need; })[0];
    p('Văn phòng Tỉnh ủy báo cáo kết quả thu, nộp đảng phí trên môi trường điện tử ' + P.name + ' của ' + n + ' đảng bộ, chi bộ trực thuộc Tỉnh ủy như sau:');
    h1(next() + 'TÌNH HÌNH CHUNG');
    p(Cap(P.name) + ', việc thu, nộp đảng phí trên hệ thống giải quyết thủ tục hành chính của Đảng được theo dõi ' + (one ? '' : 'qua ' + M.length + ' kỳ, ' + range + ', ') + 'tại **' + n + '/' + n + '** đơn vị.');
    p((one ? 'Trong kỳ, có **' : 'Tính chung các kỳ, có **') + fmt(dn) + '/' + fmt(need) + '** ' + (one ? '' : 'lượt ') + 'đảng viên đã nộp, đạt **' + pc(dn, need) + '**. Tổng số tiền đã nộp là **' + fmt(nop) + ' đồng**. Có **' + all.length + '/' + n + '** đơn vị hoàn thành 100%' + (one ? '' : ' ở tất cả các kỳ') + '.');
    if (D.prev) { var q = D.prev, dv = Math.round(dn / need * 1e4) / 100 - Math.round(q.dn / q.need * 1e4) / 100, dt = nop - q.nop; p('So với ' + q.name + ' (' + pc(q.dn, q.need) + '), tỷ lệ nộp ' + (Math.abs(dv) < .005 ? 'không đổi' : (dv > 0 ? 'tăng ' : 'giảm ') + Math.abs(dv).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' điểm phần trăm') + '; số tiền đã nộp ' + (dt === 0 ? 'không đổi' : (dt > 0 ? 'tăng ' : 'giảm ') + fmt(Math.abs(dt)) + ' đồng') + (D.live ? '. ' + 'Kỳ này đang thu nên so sánh chỉ là tạm thời.' : '.')); }
    var L = M[M.length - 1]; p('Đến kỳ tháng ' + L.m + ', hệ thống quản lý ' + fmt(L.t) + ' đảng viên. ' + (L.t - L.mien - L.need > 0 ? 'Sau khi trừ ' + fmt(L.mien) + ' người được miễn và ' + fmt(L.t - L.mien - L.need) + ' người đã chuyển đi hoặc chưa xác định hình thức sinh hoạt, còn ' + fmt(L.need) + ' đảng viên phải nộp.' : fmt(L.mien) + ' người được miễn, ' + fmt(L.need) + ' người phải nộp.'));
    p('Số liệu tính đến lần đồng bộ gần nhất' + (one ? ':' : ' của từng kỳ: ') + (M.length > 4 && M.every(function (x) { return x.at; }) ? 'từ ' + dm(Math.min.apply(null, M.map(function (x) { return x.at; }))) + ' đến ' + dm(Math.max.apply(null, M.map(function (x) { return x.at; }))) : M.map(function (x) { return (one ? '' : 'tháng ' + x.m) + (x.at ? ' lúc ' + dm(x.at) : ' chưa rõ thời điểm'); }).join('; ')) + '. Số đã nộp gồm cả đảng viên nộp muộn sau khi hết tháng' + (D.live ? '. Kỳ báo cáo chưa kết thúc nên đây là số tạm tính.' : '.'));

    h1(next() + 'KẾT QUẢ THỰC HIỆN');
    h2(one ? '1. Kết quả thu, nộp' : '1. Kết quả theo từng kỳ');
    cap('Kết quả thu, nộp đảng phí ' + (one ? '' : 'theo từng kỳ, ') + P.name);
    B.push({ tb: { sz: M.length > 4 ? 22 : 24, w: [1080, 1060, 1060, 950, 965, 1690, 1480, 1070], head: ['Kỳ', 'Phải nộp (đảng viên)', 'Đã nộp (đảng viên)', 'Tỷ lệ', 'Đơn vị đạt 100%', 'Tiền đã nộp (đồng)', 'Đã khai, chưa nộp (đồng)', 'Đơn vị chưa nộp hết'], sum: !one,
      rows: M.map(function (x) { return ['Tháng ' + x.m, fmt(x.need), fmt(x.dn), pc(x.dn, x.need), x.full + '/' + x.n, fmt(x.nop), fmt(x.no), fmt(x.noU)]; }).concat(one ? [] : [['Cộng', fmt(need), fmt(dn), pc(dn, need), '', fmt(nop), fmt(no), fmt(U.filter(function (u) { return u.no > 0; }).length)]]) } });
    if (M.length > 1) p('Tỷ lệ nộp cao nhất là tháng ' + hi.m + ' (' + pc(hi.dn, hi.need) + '), thấp nhất là tháng ' + lo.m + ' (' + pc(lo.dn, lo.need) + ')' + (D.live && lo === M[M.length - 1] ? '; tháng này vẫn đang thu.' : '.'));
    h2('2. Kết quả của các đơn vị');
    p('**Hoàn thành 100%' + (one ? '' : ' ở cả ' + M.length + ' kỳ') + ' (' + all.length + ' đơn vị):** ' + (all.length ? all.map(function (u) { return short(u.name); }).join(', ') + '.' : 'chưa có đơn vị.'));
    var sao = all.filter(function (u) { return u.no > 0; }), saoT = sum(sao, function (u) { return u.no; });
    if (sao.length) p('Trong đó, ' + sao.length + ' đơn vị đã đủ số người phải nộp nhưng còn hồ sơ đã khai chưa nộp tiền, tổng cộng ' + fmt(saoT) + ' đồng (đánh dấu * tại Phụ lục).');
p('**Các đơn vị dẫn đầu** (xếp theo tỷ lệ nộp, sau đó theo thời điểm đạt 100%): ' + M.map(function (x) { return (one ? '' : 'tháng ' + x.m + ' gồm ') + x.top.map(function (r) { return short(r.name); }).join(', '); }).join('; ') + '.');
    var bands = [['Đạt 100%', function (r) { return r >= 1; }], ['Từ 95% đến dưới 100%', function (r) { return r >= .95 && r < 1; }], ['Từ 80% đến dưới 95%', function (r) { return r >= .8 && r < .95; }], ['Dưới 80%', function (r) { return r < .8; }]];
    cap('Phân nhóm đơn vị theo tỷ lệ nộp' + (one ? '' : ' ' + P.all));
    B.push({ tb: { w: [3400, 1800, 4155], head: ['Nhóm', 'Số đơn vị', 'Tỷ trọng'], rows: bands.map(function (g) { var c = U.filter(function (u) { return g[1](u.r); }).length; return [g[0], String(c), pc(c, n)]; }) } });
    var low = U.slice().sort(function (a, c) { return a.r - c.r; }).slice(0, 10).filter(function (u) { return u.r < 1; });
    if (low.length) { cap(low.length + ' đơn vị có tỷ lệ nộp ' + (one ? '' : P.all + ' ') + 'thấp nhất'); B.push({ tb: unitTable(low, D) }); }
    h2('3. Tiền đã khai nhưng chưa nộp');
    var ow = U.filter(function (u) { return u.no > 0; }).sort(function (a, c) { return c.no - a.no; }), t10 = ow.slice(0, 10);
    if (ow.length) {
      p('Đến lần đồng bộ gần nhất, còn **' + fmt(no) + ' đồng** đã khai nhưng chưa nộp tại **' + ow.length + ' đơn vị**, bằng ' + pc(no, kb) + ' số tiền đã khai. ' + (t10.length < ow.length ? 'Riêng ' + t10.length + ' đơn vị có số tiền lớn nhất chiếm ' + pc(sum(t10, function (u) { return u.no; }), no) + ' tổng số này.' : ''));
      cap(t10.length + ' đơn vị có số tiền đã khai nhưng chưa nộp lớn nhất');
      var mw = Math.min(1250, Math.floor((9355 - 600 - 2600 - 1450) / M.length)), mz = M.length > 4;
      if (one) B.push({ tb: { w: [700, 4155, 2000, 2500], left: 1, head: ['STT', 'Đơn vị', 'Số hồ sơ chưa nộp', 'Số tiền (đồng)'], rows: t10.map(function (u, i) { return [String(i + 1), Cap(short(u.name)), fmt(u.m[D.ks[0]].dcn), fmt(u.no)]; }) } });
      else if (mz) B.push({ tb: { w: [700, 5155, 3500], left: 1, head: ['STT', 'Đơn vị', 'Cộng các kỳ (đồng)'], rows: t10.map(function (u, i) { return [String(i + 1), Cap(short(u.name)), fmt(u.no)]; }) } });
      else B.push({ tb: { sz: 22, w: [600, 9355 - 600 - 1450 - mw * M.length].concat(M.map(function () { return mw; }), [1450]), left: 1, head: ['STT', 'Đơn vị'].concat(M.map(function (x) { return 'Tháng ' + x.m; }), ['Cộng (đồng)']), rows: t10.map(function (u, i) { return [String(i + 1), Cap(short(u.name))].concat(D.ks.map(function (k) { var r = u.m[k]; return r && r.kb > r.nop ? fmt(r.kb - r.nop) : '-'; }), [fmt(u.no)]); }) } });
    } else p('Không còn đơn vị nào có tiền đã khai nhưng chưa nộp.');

    if (D.pb) {
      var pb = D.pb, Z = function (f) { return sum(pb, function (x) { return x[f]; }); }, wo = pb.slice().sort(function (a, c) { return c.chua - a.chua; })[0];
      h2('4. Phân bổ đảng phí');
      cap('Kết quả phân bổ đảng phí' + (pb.length > 1 ? ' theo từng kỳ' : ', tháng ' + pb[0].m + '/' + y));
      B.push({ tb: { sz: 22, w: [1050, 1600, 1600, 900, 1480, 1225, 1500], head: ['Kỳ', 'Tiền thu (đồng)', 'Đã phân bổ (đồng)', 'Tỷ lệ', 'Chưa phân bổ (đồng)', 'Đơn vị chưa phân bổ hết', 'Đã chuyển lên Tỉnh ủy (đồng)'], sum: pb.length > 1,
        rows: pb.map(function (x) { return ['Tháng ' + x.m, fmt(x.thu), fmt(x.da), pc(x.da, x.thu - x.hoan), fmt(x.chua), x.dv + '/' + x.n, fmt(x.daTren)]; }).concat(pb.length < 2 ? [] : [['Cộng', fmt(Z('thu')), fmt(Z('da')), pc(Z('da'), Z('thu') - Z('hoan')), fmt(Z('chua')), '', fmt(Z('daTren'))]]) } });
      p('Tỷ lệ phân bổ tính trên số tiền thu, sau khi trừ tiền đã hoàn hoặc chờ hoàn. ' + (pb.length > 1 ? 'Số tiền chưa phân bổ lớn nhất ở tháng ' + wo.m + ': **' : 'Còn chưa phân bổ **') + fmt(wo.chua) + ' đồng** tại ' + wo.dv + ' đơn vị' + (D.live && wo.m === L.m ? ', do tháng này vẫn đang thu và phân bổ' : '') + '. Số tiền phải chuyển lên Tỉnh ủy ' + (one ? '' : 'của các kỳ ') + 'là ' + fmt(Z('tren')) + ' đồng, đã chuyển ' + fmt(Z('daTren')) + ' đồng, đạt ' + pc(Z('daTren'), Z('tren')) + '.');
      var tk0 = P.t === 'nam' && D.tk;
      if (tk0 && tk0.n) p('Toàn tỉnh có **' + fmt(tk0.co) + '/' + fmt(tk0.n) + '** tổ chức đảng đã có tài khoản ngân hàng nhận phân bổ (' + pc(tk0.co, tk0.n) + '); ' + fmt(tk0.xnDa) + ' tổ chức đảng đã xác nhận tỷ lệ phân bổ (' + pc(tk0.xnDa, tk0.n) + ').');
      var kt = P.t === 'nam' && D.ket;
      if (kt) p('Số tiền chưa phân bổ của ' + (kt.ks.length > 4 ? 'các tháng đã kết thúc' : kt.ks.map(function (k) { return 'tháng ' + (+k.slice(5)); }).join(', ').replace(/, ([^,]*)$/, ' và $1')) + (kt.tl > .5 ? ' chủ yếu' : '') + ' thuộc các tổ chức đảng chưa có tài khoản ngân hàng hoặc chưa xác nhận xong tỷ lệ phân bổ (khoảng ' + Math.round(kt.tl * 100) + '%, ở ' + fmt(kt.org) + ' tổ chức đảng). Các đơn vị còn nhiều' + (kt.ks.length > 1 ? ', kéo dài qua các tháng' : '') + ': ' + kt.top.map(function (u) { return short(u.name) + ' (' + fmt(u.v) + ' đồng)'; }).join(', ') + '.');
      var df = pbDiff(D); if (df.length) p('Tiền thu ở bảng này được lấy khác thời điểm với Bảng 1 và có thể gồm cả tiền chờ hoàn nên có chênh lệch: ' + df.map(function (x) { return (one ? '' : 'tháng ' + x.m + ' ') + (x.d > 0 ? 'cao hơn ' : 'thấp hơn ') + fmt(Math.abs(x.d)) + ' đồng'; }).join('; ') + '.');
    }

    h1(next() + 'ĐÁNH GIÁ CHUNG');
    h2('1. Kết quả đạt được');
    b('Việc thu, nộp đảng phí trên môi trường điện tử được thực hiện ở tất cả ' + n + ' đơn vị; tỷ lệ đảng viên nộp ' + (one ? '' : 'tính chung các kỳ ') + 'đạt ' + pc(dn, need) + '.');
    if (all.length || one) b(all.length + (one ? ' đơn vị hoàn thành 100%; ' : ' đơn vị hoàn thành 100% ở tất cả các kỳ; ') + U.filter(function (u) { return u.r >= .95; }).length + '/' + n + ' đơn vị đạt từ 95% trở lên' + (one ? '' : ' tính ' + P.all) + '.');
    if (D.pb && Z('da') > 0) b('Đã phân bổ ' + fmt(Z('da')) + ' đồng, đạt ' + pc(Z('da'), Z('thu') - Z('hoan')) + ' số tiền phải phân bổ; số tiền chuyển lên Tỉnh ủy đạt ' + pc(Z('daTren'), Z('tren')) + '.');
    h2('2. Tồn tại, hạn chế');
    var never = U.filter(function (u) { return !u.full; }), b80 = U.filter(function (u) { return u.r < .8; });
    var ovr = T('miss') - (need - dn);
    b('Còn ' + fmt(T('miss')) + (one ? ' đảng viên' : ' lượt đảng viên') + ' chưa nộp, trong đó ' + fmt(T('dcn')) + ' hồ sơ đã duyệt nhưng chưa nộp tiền.' + (ovr > 0 ? ' Số này cộng theo từng đơn vị, nhiều hơn ' + fmt(ovr) + (one ? ' người' : ' lượt') + ' so với chênh lệch ở Bảng 1 vì một số đơn vị có số đã nộp cao hơn số phải nộp.' : ''));
    if (never.length) b(never.length + (one ? ' đơn vị chưa đạt 100%.' : ' đơn vị chưa đạt 100% ở kỳ nào.'));
    if (b80.length) b(b80.length + ' đơn vị có tỷ lệ ' + (one ? '' : P.all + ' ') + 'dưới 80%: ' + b80.sort(function (a, c) { return a.r - c.r; }).map(function (u) { return short(u.name) + ' (' + pc(u.dn, u.need) + ')'; }).join(', ') + '.');
    if (ow.length) b('Tiền đã khai nhưng chưa nộp còn nhiều ở ' + ow.slice(0, 3).map(function (u) { return short(u.name); }).join(', ') + '.');
    if (D.pb && Z('chua') > 0) b('Còn ' + fmt(Z('chua')) + ' đồng chưa phân bổ' + (one ? '' : ', chủ yếu của tháng ' + wo.m) + '.');

    var op = opt && opt.kk === false ? null : Y[y], mt = Y[y] || Y[2026];
    if (op) {
      h1(next() + 'KHÓ KHĂN, VƯỚNG MẮC'); p('Đến ngày ' + op.den + ', có ' + op.gui + '/' + op.tong + ' đơn vị gửi ý kiến về việc thực hiện thủ tục hành chính của Đảng trên môi trường điện tử. Phần này tổng hợp các ý kiến liên quan đến thu, nộp đảng phí; một số vướng mắc có thể đã được khắc phục, cần rà soát lại.');
      var yr = P.t === 'nam', q = D.treo, tkn = D.tk, mv = [];
      var treoT = q && 'có ' + fmt(q.dv) + ' tổ chức đảng thuộc ' + q.db + ' đảng bộ có hồ sơ nằm trong ' + (q.lo ? q.lo + ' lô' : 'các lô') + ' phân bổ bị treo', treoK = q && 'Kỳ ' + q.ky.map(function (k) { return 'tháng ' + (+k.slice(5)); }).join(', ') + '/' + y + ', ', treoL = q && q.ly ? 'ý do ghi trên hệ thống' : '';
      op.kk.forEach(function (g, i) { h2((i + 1) + '. ' + g[0]); g[1].forEach(function (t) {
        if (t === '@treo') { if (q && !yr) b(treoK + treoT + (treoL ? '; l' + treoL + ': ' + String(q.ly).toLowerCase() : '') + '.'); return; }
        if (t.charAt(0) === '~') { t = t.slice(1); if (yr) { mv.push(t); return; } } if (t.charAt(0) === '^') { if (!yr) return; t = t.slice(1); } b(t);
      }); });
      if (yr) {   // báo cáo năm: mục riêng về lỗi phát sinh, số liệu lấy từ Sheet đảng phí
        h2((op.kk.length + 1) + '. Về lỗi phát sinh trong thu, nộp và phân bổ');
        if (q) b('**Phân bổ bị treo:** ' + treoK.charAt(0).toLowerCase() + treoK.slice(1) + treoT + (q.gd ? ', gồm ' + fmt(q.gd) + ' giao dịch, số tiền **' + fmt(q.tien) + ' đồng**' : '') + '.' + (treoL ? ' L' + treoL + ': ' + String(q.ly).toLowerCase() + '.' : ''));
        if (tkn) { var tl = []; if (tkn.thieu) tl.push(fmt(tkn.thieu) + ' tổ chức đảng chưa có tài khoản ngân hàng trên hệ thống'); if (tkn.chuaXN + tkn.choXN) tl.push(fmt(tkn.chuaXN + tkn.choXN) + ' tổ chức đảng chưa hoàn tất xác nhận tỷ lệ phân bổ (' + [tkn.chuaXN ? fmt(tkn.chuaXN) + ' chưa xác nhận' : '', tkn.choXN ? fmt(tkn.choXN) + ' đang chờ' : ''].filter(Boolean).join(', ') + ')'); if (tl.length) b('**Tài khoản nhận phân bổ chưa đủ thông tin:** ' + tl.join('; ') + '.' + (tl.length > 1 ? ' Một tổ chức đảng có thể thuộc cả hai trường hợp.' : ''));
          if (tkn.ten) b('**Tên chủ tài khoản:** ' + fmt(tkn.ten) + ' tổ chức đảng có tên chủ tài khoản chưa đúng kiểu chữ in hoa. Nguyên nhân do Ngân hàng Nông nghiệp thường xuyên thay đổi tên chủ tài khoản của các chi bộ, đảng bộ, làm sai lệch cấu hình trên hệ thống giải quyết thủ tục hành chính, gây khó khăn cho các đơn vị khi thực hiện.'); }
        var ho = (D.pb || []).filter(function (x) { return x.hoan > 0; }), hs = sum(ho, function (x) { return x.hoan; });
        if (hs) b('**Hoàn tiền:** số tiền đã hoàn hoặc chờ hoàn trong năm là **' + fmt(hs) + ' đồng**' + (ho.length > 4 ? ', nhiều nhất ở ' + (function (m) { return 'tháng ' + m.m + ' (' + fmt(m.hoan) + ' đồng)'; })(ho.slice().sort(function (a, c) { return c.hoan - a.hoan; })[0]) : ho.length > 1 ? ' (' + ho.map(function (x) { return 'tháng ' + x.m + ': ' + fmt(x.hoan) + ' đồng'; }).join('; ') + ')' : '') + '.');
        (op.loi || mv).forEach(b);
        p('Các lỗi về thanh toán, mức đóng, hồ sơ nêu trên được tổng hợp từ phản ánh của đơn vị và tài liệu hỏi – đáp hỗ trợ kỹ thuật; hiện chưa có số liệu thống kê về số lượng.');
      }
    }
    h1(next() + (P.t === 'nam' ? 'NHIỆM VỤ NĂM ' + (y + 1) : 'NHIỆM VỤ THỜI GIAN TỚI') + (op ? ' VÀ KIẾN NGHỊ' : ''));
    h2('1. Nhiệm vụ trọng tâm');
    b('Phấn đấu tỷ lệ đảng viên nộp đảng phí trên môi trường điện tử hằng tháng đạt từ ' + mt.muc + '% trở lên' + ' (' + P.name + ': ' + pc(dn, need) + ').');
    if (ow.length) b('Đôn đốc nộp hết số tiền đã khai nhưng chưa nộp của ' + P.name + ', nhất là ở các đơn vị nêu tại mục II.3.');
    var lk = D.ks[D.ks.length - 1], rl = function (u) { var x = u.m[lk]; return x && x.need ? x.dn / x.need : 1; }, sup = U.filter(function (u) { return rl(u) < .95; }).sort(function (a, c) { return rl(a) - rl(c); }).slice(0, 10);   // theo kỳ gần nhất: không nêu đơn vị đã khắc phục
    if (sup.length) b('Tập trung hỗ trợ các đơn vị có tỷ lệ nộp ' + (one ? '' : 'tháng ' + L.m + ' ') + 'còn thấp: ' + sup.map(function (u) { return short(u.name); }).join(', ') + '.');
    b('Phân công người hỗ trợ đảng viên cao tuổi, đảng viên chưa có điện thoại thông minh hoặc tài khoản ngân hàng.');
    b('Rà soát dữ liệu đảng viên chuyển sinh hoạt, sinh hoạt tạm thời và được miễn đảng phí.');
    b('Hoàn thành khai báo tài khoản nhận phân bổ, xác nhận tỷ lệ phân bổ; kịp thời sửa các tài khoản không hợp lệ để phân bổ hết số tiền còn lại' + (P.t === 'nam' && D.ket ? ', trước hết ở các đơn vị nêu tại mục II.4' : '') + '.');
    if (op) op.kn.forEach(function (g, i) { h2((i + 2) + '. Kiến nghị ' + g[0].charAt(0).toLowerCase() + g[0].slice(1)); g[1].forEach(function (t) { if (t.charAt(0) !== '^') b(t); else if (P.t === 'nam') b(t.slice(1)); }); });   // ^: chỉ báo cáo năm (đi với mục Lỗi phát sinh)
    B.slice(-2).forEach(function (x) { if (x.p) x.kn = 1; });   // hai ý cuối đi cùng phần ký, tránh trang chỉ có chữ ký
    B.push({ sign: 1 });
    B.push({ br: 1 }); B.push({ ct: 'PHỤ LỤC' }); B.push({ ct: 'Kết quả thu, nộp đảng phí ' + P.name + ' của ' + n + ' đơn vị' }); B.push({ it: one ? 'Xếp theo tỷ lệ nộp, sau đó theo số đảng viên đã nộp' : 'Xếp theo số kỳ đạt 100%, sau đó theo tỷ lệ ' + P.all });
    if (sao.length) B.push({ it: '(*) Đủ số người phải nộp nhưng còn hồ sơ đã khai chưa nộp tiền' });
    B.push({ tb: unitTable(U, D) });
    B.push({ p: '**Ghi chú:** Tỷ lệ tính theo số đảng viên đã nộp trên số phải nộp (không tính người được miễn). Cột tiền tính theo mọi hồ sơ đã khai. Một số đơn vị có số đã nộp cao hơn số phải nộp; phần vượt này nằm trong số cộng ở Bảng 1 nhưng không bù cho người chưa nộp ở đơn vị khác khi tính số lượt chưa nộp.' });
    return B;
  }
  /* chênh lệch tiền thu giữa bảng phân bổ và bảng thu nộp, theo tháng */
  function pbDiff(D) { return (D.pb || []).map(function (x) { var m = D.months.filter(function (y) { return y.k === x.k; })[0]; return { m: x.m, d: m ? x.thu - m.nop : 0, base: m ? m.nop : 0 }; }).filter(function (x) { return x.d; }); }
  function unitTable(L, D) {
    var nm = function (u) { return Cap(short(u.name)) + (u.all && u.no > 0 ? ' *' : ''); }   /* *: đủ số người nhưng còn hồ sơ đã khai chưa nộp tiền */, nk = D.ks.length;
    if (D.P.one) {   // một tháng: số người và so với tháng trước
      var pu = D.prev && D.prev.u;
      return { sz: 22, left: 1, w: pu ? [600, 3155, 1050, 1050, 1000, 1150, 1350] : [600, 3655, 1200, 1200, 1100, 1600], head: ['STT', 'Đơn vị', 'Phải nộp', 'Đã nộp', 'Tỷ lệ'].concat(pu ? ['So với tháng trước (điểm %)'] : [], ['Đã khai, chưa nộp (đồng)']),
        rows: L.map(function (u, i) { var r = u.m[D.ks[0]], q = pu && pu.get(u.name), d = q && q.need ? (u.r - q.dn / q.need) * 100 : null; return [String(i + 1), nm(u), fmt(r.need), fmt(r.dn), pc(u.dn, u.need)].concat(pu ? [d == null ? '-' : Math.abs(d) < .005 ? '0,00' : (d > 0 ? '+' : '-') + Math.abs(d).toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })] : [], [u.no ? fmt(u.no) : '-']); }) };
    }
    if (nk > 4) {   // nhiều tháng: gộp theo quý cho đọc được
      var qs = Array.from(new Set(D.ks.map(function (k) { return Math.ceil(+k.slice(5) / 3); })));
      return { sz: 22, left: 1, w: [600, 9355 - 600 - 880 * qs.length - 900 - 850 - 1250].concat(qs.map(function () { return 880; }), [900, 850, 1250]), head: ['STT', 'Đơn vị'].concat(qs.map(function (q) { return 'Quý ' + RM[q]; }), [D.P.col, 'Số kỳ đạt 100%', 'Đã khai, chưa nộp (đồng)']),
        rows: L.map(function (u, i) { return [String(i + 1), nm(u)].concat(qs.map(function (q) { var R = D.ks.filter(function (k) { return Math.ceil(+k.slice(5) / 3) === q && u.m[k]; }).map(function (k) { return u.m[k]; }); return R.length ? pc(sum(R, function (r) { return Math.min(r.dn, r.need); }), sum(R, function (r) { return r.need; })) : '-'; }), [pc(u.dn, u.need), u.full + '/' + nk, u.no ? fmt(u.no) : '-']); }) };
    }
    var c = Math.min(960, Math.floor(3300 / nk));
    return { sz: 22, left: 1, w: [600, 9355 - 600 - c * nk - 950 - 1400].concat(D.ks.map(function () { return c; }), [950, 1400]), head: ['STT', 'Đơn vị'].concat(D.months.map(function (x) { return 'Tháng ' + x.m; }), [D.P.col, 'Đã khai, chưa nộp (đồng)']), rows: body() };
    function body() { return L.map(function (u, i) { return [String(i + 1), nm(u)].concat(D.ks.map(function (k) { var r = u.m[k]; return r ? pc(Math.min(r.dn, r.need), r.need) : '-'; }), [pc(u.dn, u.need), u.no ? fmt(u.no) : '-']); }); }
  }

  /* ---------- bản xem / in ---------- */
  var bold = function (t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); };
  function html(B, D, s) {
    return '<div class="dy-hd"><div>TỈNH ỦY LÀO CAI<br><b>VĂN PHÒNG</b><br><b>*</b><br>Số &emsp;&emsp;-BC/VPTU</div><div><b class="dy-q">ĐẢNG CỘNG SẢN VIỆT NAM</b><br><i>' + place() + '</i></div></div>' +
      '<p class="dy-t"><b style="font-size:16pt">BÁO CÁO</b><br><b>Kết quả thu, nộp đảng phí trên môi trường điện tử<br>' + esc(D.P.name) + '</b><br>-----</p>' +
      B.map(function (x) {
        if (x.h1) return '<h4>' + esc(x.h1) + '</h4>'; if (x.h2) return '<h5>' + esc(x.h2) + '</h5>'; if (x.p) return '<p' + (x.kn ? ' style="break-after:avoid;break-inside:avoid"' : '') + '>' + bold(x.p) + '</p>'; if (x.cap) return '<p class="dy-c">' + esc(x.cap) + '</p>';
        if (x.ct) return '<p class="dy-c">' + esc(x.ct) + '</p>'; if (x.it) return '<p class="dy-c" style="font-weight:400;font-style:italic">' + esc(x.it) + '</p>'; if (x.br) return '<div class="dy-br"></div>';
        if (x.sign) return '<div class="dy-sg"><div><u>Nơi nhận:</u><br>- Thường trực Tỉnh ủy (để báo cáo),<br>- Các đảng bộ, chi bộ trực thuộc Tỉnh ủy,<br>- Lưu Văn phòng Tỉnh ủy.</div><div><b>HỆ THỐNG TỰ ĐỘNG</b><br><i>(Báo cáo do hệ thống tự động lập)</i></div></div><div class="dy-src">' + srcLine().map(esc).join('<br>') + '</div>';
        var t = x.tb, tw = sum(t.w, Number);
        return '<table' + (t.rows.length <= 14 ? ' class="kp"' : '') + ' style="font-size:' + (t.sz ? t.sz / 2 : 12) + 'pt"><colgroup>' + t.w.map(function (w) { return '<col style="width:' + (w / tw * 100).toFixed(2) + '%">'; }).join('') + '</colgroup><thead><tr>' + t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.rows.map(function (r, i) { return '<tr' + (t.sum && i === t.rows.length - 1 ? ' class="s"' : '') + '>' + r.map(function (c, j) { return '<td' + (t.left === j || (!t.left && !j) ? ' class="l"' : '') + '>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
      }).join('');
  }
  var PAPER = '.dy-pp{font:14pt/1.35 "Times New Roman",Times,serif;color:#000}.dy-pp p{margin:5px 0;text-align:justify;text-indent:1.27cm}.dy-pp h4,.dy-pp h5{font:bold 14pt/1.35 "Times New Roman",Times,serif;color:#000;margin:11px 0 5px;text-indent:1.27cm;break-after:avoid}.dy-pp h5{font-style:italic}.dy-pp .dy-t,.dy-pp .dy-c{text-align:center;text-indent:0}.dy-pp .dy-c{font-weight:700;margin-top:10px;font-size:13pt;break-after:avoid}.dy-pp .dy-t{margin:22px 0 14px}' +
    '.dy-pp table{border-collapse:collapse;width:100%;table-layout:fixed;margin:6px 0 10px;line-height:1.25}.dy-pp th,.dy-pp td{border:1px solid #000;padding:3px 5px;text-align:center;vertical-align:middle;background:#fff;color:#000;font-weight:400;overflow-wrap:break-word}.dy-pp th,.dy-pp td{white-space:normal!important;border-color:#000!important;min-width:0!important;position:static!important}.dy-pp th,.dy-pp .s td{font-weight:700}.dy-pp td.l{text-align:left}.dy-pp thead{display:table-header-group}.dy-pp tr,.dy-pp table.kp{break-inside:avoid}.dy-pp .dy-src{margin-top:14pt;font-size:11pt;font-style:italic;line-height:1.35;text-align:left;break-inside:avoid;break-before:avoid}' +
    '.dy-hd,.dy-sg{display:flex;justify-content:space-between;gap:10px;text-align:center}.dy-hd>div:first-child{width:42%}.dy-hd>div:last-child{width:56%}.dy-q{border-bottom:1px solid #000;font-size:15pt;white-space:nowrap}.dy-sg{margin-top:16px;break-inside:avoid}.dy-sg>div:first-child{text-align:left;font-size:12pt;width:50%}.dy-sg>div:last-child{width:48%}.dy-br{break-before:page;margin:26px 0}';

  /* ---------- Word ---------- */
  function docx(B, D, s) {
    var X = function (t) { return esc(String(t).replace(/[\u0000-\u001f]/g, ' ')); };
    var run = function (t, o) { o = o || {}; return '<w:r><w:rPr>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') + (o.u ? '<w:u w:val="single"/>' : '') + '<w:sz w:val="' + (o.sz || 28) + '"/><w:szCs w:val="' + (o.sz || 28) + '"/></w:rPr><w:t xml:space="preserve">' + X(t) + '</w:t></w:r>'; };
    var runs = function (t, o) { return String(t).split('**').map(function (x, i) { return x ? run(x, i % 2 ? Object.assign({}, o, { b: 1 }) : o) : ''; }).join(''); };
    var par = function (r, o) { o = o || {}; return '<w:p><w:pPr>' + (o.st ? '<w:pStyle w:val="' + o.st + '"/>' : '') + (o.keep ? '<w:keepNext/>' : '') + (o.pb ? '<w:pageBreakBefore/>' : '') + (o.bd || '') + '<w:spacing w:before="' + (o.bf || 0) + '" w:after="' + (o.af || 0) + '" w:line="' + (o.ln || 240) + '" w:lineRule="' + (o.lr || 'auto') + '"/>' + (o.ind || '') + '<w:jc w:val="' + (o.jc || 'center') + '"/></w:pPr>' + r + '</w:p>'; };
    var FI = '<w:ind w:firstLine="720"/>', body = function (r, o) { return par(r, Object.assign({ jc: 'both', bf: 80, af: 80, ln: 340 * .9 | 0, ind: FI }, o)); };
    var bx = function (v) { return ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (k) { return '<w:' + k + ' w:val="' + v + '"' + (v === 'nil' ? '' : ' w:sz="4" w:space="0" w:color="000000"') + '/>'; }).join(''); };
    var tbl = function (w, rows, v) { return '<w:tbl><w:tblPr><w:tblW w:w="' + sum(w, Number) + '" w:type="dxa"/><w:tblBorders>' + bx(v) + '</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="60" w:type="dxa"/><w:right w:w="60" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + w.map(function (x) { return '<w:gridCol w:w="' + x + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>'; };
    var tc = function (w, inner) { return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>' + inner + '</w:tc>'; }, tct = function (w, inner) { return tc(w, inner).replace('center', 'top'); };
    var tab = function (t) {
      var z = t.sz || 24, few = t.rows.length <= 12, row = function (r, hd, last, i) { return '<w:tr><w:trPr><w:cantSplit/>' + (hd ? '<w:tblHeader/>' : '') + '</w:trPr>' + r.map(function (c, j) { return tc(t.w[j], par(run(c, { b: hd || (t.sum && last), sz: z }), { bf: 30, af: 30, keep: few && !last, jc: !hd && (t.left === j || (!t.left && !j)) ? 'left' : 'center' })); }).join('') + '</w:tr>'; };
      return tbl(t.w, [row(t.head, 1)].concat(t.rows.map(function (r, i) { return row(r, 0, i === t.rows.length - 1, i); })), 'single') + par('', { af: 40, ln: 160, lr: 'exact' });
    };
    var line = par('', { bf: 20, ln: 120, lr: 'exact', bd: '<w:pBdr><w:top w:val="single" w:sz="6" w:space="1" w:color="000000"/></w:pBdr>', ind: '<w:ind w:left="560" w:right="560"/>' });
    var d = tbl([4155, 5200], ['<w:tr>' + tct(4155, par(run('TỈNH ỦY LÀO CAI')) + par(run('VĂN PHÒNG', { b: 1 })) + par(run('*', { b: 1 })) + par(run('Số           -BC/VPTU'))) + tct(5200, par(run('ĐẢNG CỘNG SẢN VIỆT NAM', { b: 1, sz: 30 })) + line + par(run(place(), { i: 1 }))) + '</w:tr>'], 'nil') +
      par(run('BÁO CÁO', { b: 1, sz: 32 }), { bf: 360 }) + par(run('Kết quả thu, nộp đảng phí trên môi trường điện tử', { b: 1 })) + par(run(D.P.name, { b: 1 })) + par(run('-----'), { af: 160 });
    var pb = false;
    B.forEach(function (x) {
      if (x.h1) d += body(run(x.h1, { b: 1 }), { st: 'Heading1', keep: 1, bf: 160 }); else if (x.h2) d += body(run(x.h2, { b: 1, i: 1 }), { st: 'Heading2', keep: 1, bf: 120 }); else if (x.p) d += body(runs(x.p), x.kn ? { keep: 1 } : undefined); else if (x.cap) d += par(run(x.cap, { b: 1, sz: 26 }), { keep: 1, bf: 120, af: 80 });
      else if (x.br) pb = true; else if (x.ct) { d += par(run(x.ct, { b: 1 }), { keep: 1, pb: pb }); pb = false; } else if (x.it) d += par(run(x.it, { i: 1, sz: 26 }), { keep: 1, af: 120 });
      else if (x.sign) d += par('', { af: 60, keep: 1 }) + tbl([4655, 4700], ['<w:tr><w:trPr><w:cantSplit/></w:trPr>' + tct(4655, par(run('Nơi nhận:', { u: 1, sz: 24 }), { jc: 'left' }) + ['- Thường trực Tỉnh ủy (để báo cáo),', '- Các đảng bộ, chi bộ trực thuộc Tỉnh ủy,', '- Lưu Văn phòng Tỉnh ủy.'].map(function (t) { return par(run(t, { sz: 24 }), { jc: 'left' }); }).join('')) + tct(4700, par(run('HỆ THỐNG TỰ ĐỘNG', { b: 1 })) + par(run('(Báo cáo do hệ thống tự động lập)', { i: 1, sz: 24 }))) + '</w:tr>'], 'nil') + srcLine().map(function (t, i) { return par(run(t, { i: 1, sz: 22 }), { jc: 'left', bf: i ? 0 : 200 }); }).join('');
      else if (x.tb) d += tab(x.tb);
    });
    var H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', RT = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', RN = 'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"';
    var st = function (id, nm, lv) { return '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + nm + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:outlineLvl w:val="' + lv + '"/></w:pPr></w:style>'; };
    return rptZip({
      '[Content_Types].xml': H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + CT + 'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="' + CT + 'styles+xml"/><Override PartName="/word/header1.xml" ContentType="' + CT + 'header+xml"/></Types>',
      '_rels/.rels': H + '<Relationships ' + RN + '><Relationship Id="rId1" Type="' + RT + 'officeDocument" Target="word/document.xml"/></Relationships>',
      'word/_rels/document.xml.rels': H + '<Relationships ' + RN + '><Relationship Id="rId1" Type="' + RT + 'styles" Target="styles.xml"/><Relationship Id="rId2" Type="' + RT + 'header" Target="header1.xml"/></Relationships>',
      'word/header1.xml': H + '<w:hdr ' + W + '><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>2</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:hdr>',
      'word/styles.xml': H + '<w:styles ' + W + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="28"/><w:szCs w:val="28"/><w:lang w:val="vi-VN"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' + st('Heading1', 'heading 1', 0) + st('Heading2', 'heading 2', 1) + '</w:styles>',
      'word/document.xml': H + '<w:document ' + W + '><w:body>' + d + '<w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="1701" w:header="567" w:footer="567" w:gutter="0"/><w:titlePg/></w:sectPr></w:body></w:document>' });
  }

  /* ---------- cửa sổ ---------- */
  var css = document.createElement('style');
  css.textContent = '#dyOv{position:fixed;inset:0;z-index:99999;background:rgba(15,25,40,.55);display:none;align-items:center;justify-content:center;padding:8px;font-family:"Segoe UI",system-ui,sans-serif}#dyOv.on{display:flex}#dyOv .dy-box{background:#e9edf3;border-radius:14px;width:min(1080px,100%);height:94vh;height:94dvh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}' +
    '#dyOv .dy-top{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 16px;background:linear-gradient(100deg,#142a4d,#244a80);color:#fff}#dyOv h3{margin:0;font-size:17px;color:#fff}#dyOv button{font:700 13px "Segoe UI",system-ui,sans-serif;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;color:#fff}#dyOv button:disabled{opacity:.5;cursor:default}#dyOv .dy-x{background:rgba(255,255,255,.18)}' +
    '#dyOv .dy-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:8px 14px;background:#f6f8fb;border-bottom:1px solid #dbe2ee;font-size:13px;color:#182b44}#dyOv .dy-bar input,#dyOv .dy-bar select{font:inherit;padding:6px 9px;border:1px solid #cdd6e2;border-radius:8px;background:#fff;color:#182b44}#dyOv .dy-bar input{flex:1 1 88px;min-width:0;width:88px;max-width:180px}#dyOv .dy-bar button{padding:8px 11px;white-space:nowrap}#dyOv .dy-bar .dy-ck input{width:auto;flex:none;margin:0 4px 0 0;vertical-align:-2px}#dyW{background:#1d4ed8}#dyP{background:#b3121f}#dyR{background:#3d5678}' +
    '#dyOv .dy-warn{padding:8px 14px;background:#fff3d6;color:#6b4300;font-size:13px;border-bottom:1px solid #efd9a2}#dyOv .dy-sc{flex:1;overflow:auto;padding:16px 8px}#dyOv .dy-pp{background:#fff;max-width:21cm;margin:0 auto;padding:2cm 1.5cm 2cm 3cm;box-shadow:0 2px 14px rgba(20,40,70,.18)}@media(max-width:760px){#dyOv .dy-pp{padding:18px 14px;font-size:12.5pt}#dyOv .dy-pp h4,#dyOv .dy-pp h5{font-size:12.5pt}#dyOv .dy-q{font-size:10.5pt;white-space:normal}#dyOv .dy-hd,#dyOv .dy-sg{font-size:10.5pt}#dyOv .dy-pp table{font-size:8pt!important}#dyOv .dy-pp th,#dyOv .dy-pp td{padding:2px 0!important;font-size:7.4pt!important}#dyOv .dy-bar input{flex:1 1 130px;width:auto}}' + PAPER;
  document.head.appendChild(css);
  var cur = null, seq = 0;
  function paint() { if (cur) $('#dyPp').innerHTML = html(cur.B, cur.D, {}); }
  /* Tháng 1 vẫn làm báo cáo năm trước: quý, năm đến hết tháng 1; tháng, lũy kế trong 10 ngày đầu. Người dùng đã tự chọn năm thì giữ nguyên */
  var pickedY = false;
  function defY() { if (pickedY) return; var n = new Date(), t = $('#dyT').value, y = n.getFullYear(); if (n.getMonth() === 0 && (t === 'quy' || t === 'nam' || n.getDate() <= 10)) y--; if (y >= 2026) $('#dyY').value = y; }
  /* Ô "Kỳ" theo loại báo cáo và năm: chỉ liệt kê tháng/quý đã có số liệu, mặc định kỳ mới nhất */
  function fillKy(keep) {
    var t = $('#dyT').value, y = +$('#dyY').value, now = new Date(), a = FROM[y] || 1, z = y < now.getFullYear() ? 12 : now.getMonth() + 1, o = '', i;
    if (t === 'quy') for (i = Math.ceil(z / 3); i >= Math.ceil(a / 3); i--) o += '<option value="' + i + '">Quý ' + RM[i] + '</option>';
    else if (t !== 'nam') for (i = z; i >= a; i--) o += '<option value="' + i + '">' + (t === 'luyke' ? 'Đến tháng ' : 'Tháng ') + i + '</option>';
    $('#dyV').innerHTML = o; $('#dyVl').style.display = t === 'nam' ? 'none' : ''; if (keep) $('#dyV').value = keep; if (!$('#dyV').value && o) $('#dyV').selectedIndex = 0;
  }
  async function load() {
    var P = period($('#dyT').value, +$('#dyY').value, +$('#dyV').value || 0), me = ++seq; cur = null; $('#dyW').disabled = $('#dyP').disabled = true; $('#dyWarn').hidden = true; $('#dyPp').innerHTML = '<p style="text-indent:0;text-align:center">Đang tổng hợp số liệu ' + P.name + '…</p>';
    try { localStorage.setItem('dy.type', P.t); } catch (e) {}
    try {
      var D = await collect(P); if (me !== seq) return; cur = { D: D, B: build(D, { kk: $('#dyK').checked }) }; paint(); $('#dyW').disabled = $('#dyP').disabled = false;
      var old = D.months.filter(function (x) { return !x.at || Date.now() - x.at > 36 * 3600e3; });
var ms = []; if (D.y === new Date().getFullYear() && old.length) ms.push('Số thu nộp ' + old.map(function (x) { return 'tháng ' + x.m + (x.at ? ' (đồng bộ ' + dm(x.at) + ')' : ''); }).join(', ') + ' đã cũ: bấm 💰 Đồng bộ nợ ngay trong app ĐP.');
      if (!D.pb) ms.push('Chưa đọc được số phân bổ nên báo cáo không có phần phân bổ.'); else { var lag = pbDiff(D).filter(function (x) { return x.d < 0 && -x.d > x.base * 2e-4; }); if (lag.length) ms.push('Số phân bổ ' + lag.map(function (x) { return 'tháng ' + x.m; }).join(', ') + ' cũ hơn số thu (thiếu ' + fmt(-sum(lag, function (x) { return x.d; })) + ' đồng): bấm Theo dõi phân bổ trong app ĐP.'); }
      if (ms.length) { $('#dyWarn').hidden = false; $('#dyWarn').textContent = '⚠ ' + ms.join(' ') + ' Xong thì bấm “Cập nhật” rồi hãy xuất báo cáo.'; }
    } catch (e) { if (me === seq) $('#dyPp').innerHTML = '<p style="text-indent:0;text-align:center;color:#b3121f">Chưa tổng hợp được: ' + esc(e && e.message || e) + '</p>'; }
  }
  /* Tên tệp khi lưu PDF, Word: "Báo cáo thu nộp đảng phí quý IV năm 2026 - 31-12-2026 09h15" (giờ xuất; tên tệp không được có / và :) */
  function fileName(P) { var n = new Date(); return 'Báo cáo thu nộp đảng phí ' + P.name + ' - ' + pad(n.getDate()) + '-' + pad(n.getMonth() + 1) + '-' + n.getFullYear() + ' ' + pad(n.getHours()) + 'h' + pad(n.getMinutes()); }
  var printHtml = function (cur) { return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>' + esc(fileName(cur.D.P)) + '</title><style>@page{size:A4;margin:2cm 1.5cm 2cm 3cm;@top-center{content:counter(page);font:14pt "Times New Roman",Times,serif}}@page:first{@top-center{content:none}}body{margin:0}' + PAPER + '</style></head><body><div class="dy-pp">' + html(cur.B, cur.D, {}) + '</div></body></html>'; };
  function open() {
    var ov = $('#dyOv');
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'dyOv'; var ny = new Date().getFullYear(), o = ''; for (var y = ny; y >= 2026; y--) o += '<option value="' + y + '">' + y + '</option>';
      ov.innerHTML = '<div class="dy-box" role="dialog" aria-modal="true" aria-label="Báo cáo đảng phí"><div class="dy-top"><h3>📄 Báo cáo thu, nộp đảng phí</h3><button class="dy-x" type="button">Đóng</button></div><div class="dy-bar"><label>Loại <select id="dyT"><option value="thang">Tháng</option><option value="quy">Quý</option><option value="luyke">Lũy kế</option><option value="nam">Năm</option></select></label><label id="dyVl">Kỳ <select id="dyV"></select></label><label>Năm <select id="dyY">' + o + '</select></label><label class="dy-ck" title="Kèm mục Khó khăn, vướng mắc và Kiến nghị tổng hợp từ ý kiến các đơn vị"><input type="checkbox" id="dyK" checked> Kèm khó khăn</label><button id="dyR" type="button">↻ Cập nhật</button><button id="dyW" type="button">⬇ Word</button><button id="dyP" type="button">🖨 In / PDF</button></div><div class="dy-warn" id="dyWarn" hidden></div><div class="dy-sc"><div class="dy-pp" id="dyPp"></div></div></div>';
      document.body.appendChild(ov);
      var close = function () { ov.classList.remove('on'); }; $('.dy-x', ov).onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) { e.stopPropagation(); close(); } }, true);
      try { $('#dyT').value = localStorage.getItem('dy.type') || 'nam'; } catch (e) {} if (!$('#dyT').value) $('#dyT').value = 'nam'; $('#dyK').checked = $('#dyT').value !== 'thang'; defY(); fillKy();
      $('#dyT').onchange = function () { $('#dyK').checked = this.value !== 'thang'; defY(); fillKy(); load(); }; $('#dyY').onchange = function () { pickedY = true; fillKy($('#dyV').value); load(); }; $('#dyV').onchange = load; $('#dyR').onclick = load;
      $('#dyK').onchange = function () { if (cur) { cur.B = build(cur.D, { kk: this.checked }); paint(); } };
      $('#dyW').onclick = function () { if (cur) rptDownload(docx(cur.B, cur.D, {}), fileName(cur.D.P) + '.docx'); };
      $('#dyP').onclick = function () {
        if (!cur) return; var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
        var d = f.contentDocument; d.open(); d.write(printHtml(cur)); d.close();
        /* Trình duyệt đặt tên tệp PDF theo tiêu đề trang ngoài: đổi tạm khi in, đóng cửa sổ in thì trả lại */
        setTimeout(function () {
          var w = f.contentWindow, t0 = document.title, t1 = d.title, back = function () { if (document.title === t1) document.title = t0; };
          w.addEventListener('afterprint', back); document.title = t1; w.focus(); w.print(); setTimeout(function () { back(); f.remove(); }, 60000);
        }, 300);
      };
    }
    ov.classList.add('on'); load();
  }
  window.DuesYearReport = { period: period, collect: collect, build: build, docx: docx, print: function (B, D) { return printHtml({ B: B, D: D }); }, open: open };
  var bt = document.createElement('button'); bt.type = 'button'; bt.id = 'duesYearOpen'; bt.hidden = true; bt.style.display = 'none'; bt.onclick = open; document.body.appendChild(bt);
})();
