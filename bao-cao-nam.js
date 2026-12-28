/*
 * Báo cáo năm – các phần bổ sung: Đánh giá chung, Khó khăn và kiến nghị của đơn vị, Phương hướng năm sau.
 * index.html gọi rptAnnual(m) ở cả bản xem/PDF và bản Word; trả về null nếu không phải báo cáo năm.
 * Số liệu tính từ mô hình báo cáo (m). Riêng ý kiến của đơn vị lấy theo bản tổng hợp trong Sheet "KHO KHAN, DE XUAT",
 * mỗi năm một mục trong Y_KIEN; năm chưa có bản tổng hợp thì bỏ mục đó, các mục sau tự đánh số lại.
 */
(function (root) {
  'use strict';
  const Y_KIEN = {
    2026: {
      den: '28/10/2026', gui: 58, tong: 103,
      kk: [
        ['Đội ngũ cán bộ', 32, 'chưa có cán bộ chuyên trách về chuyển đổi số, công nghệ thông tin; cán bộ phụ trách chủ yếu kiêm nhiệm, đảm nhiệm nhiều đầu việc, chưa được đào tạo chuyên môn. Đây là khó khăn được nhiều đơn vị nêu nhất'],
        ['Kỹ năng số và hạ tầng', 29, 'kỹ năng số của bí thư chi bộ, đảng viên không đồng đều, nhiều đồng chí cao tuổi; một số đảng viên chưa có điện thoại thông minh, tài khoản ngân hàng; một số thôn, bản sóng yếu hoặc chưa có sóng, chi bộ thôn chưa có máy tính'],
        ['Đồng bộ dữ liệu', 17, 'dữ liệu đảng viên từ phần mềm 4.0 sang hệ thống Dịch vụ công chưa kịp thời, chính xác, nhất là sau sắp xếp, sáp nhập'],
        ['Liên thông phần mềm', 11, 'một nhiệm vụ phải thực hiện trên nhiều hệ thống chưa liên thông với nhau'],
        ['Tính ổn định của phần mềm', 6, 'hệ thống có lúc chậm, treo, xử lý mất nhiều thời gian'],
        ['Ký số, đóng dấu', 6, 'vướng mắc về cấu hình người ký, chữ ký của bí thư chi bộ và việc đóng dấu trên hồ sơ'],
        ['Nghiệp vụ đảng phí', 6, 'chưa rõ thời hạn nộp, thời điểm trích lại, phân bổ, hoàn tiền, truy thu và cách xử lý đảng viên đang học tập trung']
      ],
      kn: [
        'Tổ chức tập huấn trực tiếp theo cụm, “cầm tay chỉ việc”, mở rộng đến bí thư chi bộ và các chi bộ cơ sở; xây dựng video ngắn hướng dẫn quy trình, ký số, đóng dấu («40/58 đơn vị» đề nghị).',
        'Liên thông, hợp nhất các phần mềm và ứng dụng ICPV; đồng bộ thường xuyên, chính xác dữ liệu đảng viên.',
        'Rà soát, điều chỉnh cấu hình ký số, đóng dấu; cập nhật mẫu phiếu nhận xét theo Quy định số 221-QĐ/TW.',
        'Ban hành hướng dẫn cụ thể về nghiệp vụ thu nộp đảng phí trực tuyến; bổ sung chức năng theo dõi, xuất báo cáo cho cấp xã.',
        'Quan tâm bố trí nhân lực, kinh phí, máy tính, thiết bị và đường truyền cho cấp xã, chi bộ thôn, bản.',
        'Triển khai theo lộ trình phù hợp, thực hiện dứt điểm từng thủ tục, tránh dồn dập.'
      ],
      tapHuan: 40, kiemNhiem: 32
    }
  };
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const short = u => String(u).replace(/^Đảng bộ (xã |phường )/, ''), q = s => '“' + s + '”', num = v => Number(v || 0);
  const pts = v => rptPct(Math.abs(v)).replace('%', '') + ' điểm phần trăm';
  const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);

  root.rptAnnual = function (m) {
    const P = m.period, Y = P && P.yearly; if (!Y || !Y.length) return null;
    const D = m.dues, op = Y_KIEN[P.y] || null, cs = m.procs.filter(x => x.p.kind === 'case'), fee = m.procs.find(x => x.p.kind === 'fee');
    let no = D ? 4 : 3; const next = () => ROMAN[++no], R0 = ROMAN[no];
    const S = (f, a) => (a || cs).reduce((s, x) => s + num(f(x)), 0), last = Y[Y.length - 1], prev = Y.length > 1 ? Y[Y.length - 2] : null;
    const mAvg = x => mean([...x.by.values()].map(r => r.avg));

    /* ----- Đánh giá chung ----- */
    const good = [], done = S(x => x.t.done), need = S(x => x.t.need), left = need - done, slots = S(x => x.t.count, m.procs);
    if (need) good.push('Đã xử lý xong «' + fmt(done) + '/' + fmt(need) + ' hồ sơ» phải xử lý của ba thủ tục về hồ sơ, đạt «' + rptPct(rptRatio(done, need)) + '».');
    if (fee && D) { const L = D.multi ? D.multi.list : null, w = fee.win ? fee.win.units.size : 0; good.push('Thu nộp đảng phí là thủ tục có kết quả ' + (m.best === fee ? 'cao nhất' : 'nổi bật') + (L ? ': tỷ lệ đảng viên đã nộp ' + (D.multi.year ? 'cả năm đạt ' + rptPctD(D.rate) + '; ' : '') + L.map(x => 'tháng ' + x.m + ' đạt ' + rptPctD(x.rate)).join(', ') : ': tỷ lệ đảng viên đã nộp đạt ' + rptPctD(D.rate)) + (w ? '; «' + fmt(w) + '/' + fmt(fee.t.count) + ' đơn vị» hoàn thành 100% ở tất cả các tháng' : '') + '.'); }
    good.push('Đã phân công cán bộ phụ trách ở «' + fmt(S(x => x.owners, m.procs)) + '/' + fmt(slots) + ' lượt» đơn vị – thủ tục, hướng dẫn quy trình ở «' + fmt(S(x => x.guided, m.procs)) + '/' + fmt(slots) + ' lượt».');
    if (Y.length > 1) { const a = mAvg(Y[0]), b = mAvg(last), up = [...last.by].filter(([u, r]) => Y[0].by.get(u) && r.avg - Y[0].by.get(u).avg > 0.00005).length; if (b > a) good.push('Tiến độ bình quân chung tăng từ ' + rptPct(a) + ' (tháng ' + Y[0].m + ') lên «' + rptPct(b) + '» (tháng ' + last.m + '); «' + fmt(up) + '/' + fmt(last.total) + ' đơn vị» có tiến độ cao hơn tháng đầu triển khai.'); }

    const trend = [];
    if (prev) {
      trend.push('Tiến độ bình quân chung từng tháng: ' + Y.map(x => 'tháng ' + x.m + (x.live ? ' (đến nay)' : '') + ': «' + rptPct(mAvg(x)) + '»').join('; ') + '.');
      const df = [...last.by].filter(([u]) => prev.by.get(u)).map(([u, r]) => r.avg - prev.by.get(u).avg), up = df.filter(d => d > 0.00005).length, dn = df.filter(d => d < -0.00005).length, d = mAvg(last) - mAvg(prev);
      const ch = m.procs.map(x => { const v = L => mean([...L.by.values()].map(r => num(r.vals.get(x.p.id)))); return { x, a: v(prev), b: v(last) }; }).sort((a, b) => d < 0 ? (a.b - a.a) - (b.b - b.a) : (b.b - b.a) - (a.b - a.a))[0];
      trend.push('So với tháng ' + prev.m + ', tháng ' + last.m + (Math.abs(d) < 0.00005 ? ' không thay đổi' : (d > 0 ? ' tăng ' : ' giảm ') + pts(d)) + ': «' + fmt(up) + ' đơn vị» tăng, «' + fmt(dn) + ' đơn vị» giảm, ' + fmt(df.length - up - dn) + ' đơn vị giữ nguyên.' + (Math.abs(ch.b - ch.a) > 0.00005 && (ch.b - ch.a) * d > 0 ? ' Thay đổi nhiều nhất ở thủ tục ' + q(ch.x.p.short) + ' (từ ' + rptPct(ch.a) + ' ' + (ch.b > ch.a ? 'lên ' : 'xuống ') + rptPct(ch.b) + ').' : '') + (last.live ? ' Tháng ' + last.m + ' chưa kết thúc nên kết quả này là tạm tính.' : ''));
      const lim = ng('praise') / 100, L = m.ranking.filter(r => r.average > lim && last.by.get(r.unit) && last.by.get(r.unit).avg < lim).map(r => [r.unit, last.by.get(r.unit)]).sort((a, b) => b[1].rank - a[1].rank);
      if (L.length) trend.push('Trong các đơn vị được biểu dương theo kết quả cả năm, có «' + fmt(L.length) + ' đơn vị» tháng ' + last.m + ' xuống dưới ' + ng('praise') + '%, cần lưu ý giữ kết quả: ' + L.map(([u, r]) => short(u) + ' (' + rptPct(r.avg) + ', hạng ' + r.rank + ')').join('; ') + '.');
    }
    const H = (m.hlRows || []).filter(r => num(r[2]) > 0), votes = H.reduce((s, r) => s + num(r[2]), 0), hl = [];
    if (votes) {
      const f1 = v => v.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), top = [...H].sort((a, b) => b[2] - a[2]).slice(0, 3);
      hl.push('Lũy kế đến thời điểm xuất báo cáo có «' + fmt(votes) + ' phiếu» đánh giá tại «' + fmt(H.length) + '/' + fmt(m.units) + ' đơn vị», điểm trung bình «' + f1(H.reduce((s, r) => s + r[1] * r[2], 0) / votes) + '/5». Nhiều phiếu nhất: ' + top.map(r => short(r[0]) + ' (' + fmt(r[2]) + ' phiếu)').join('; ') + '.' + (H.length < m.units ? ' Còn «' + fmt(m.units - H.length) + ' đơn vị» chưa có phiếu nào, nên kết quả chưa phản ánh đầy đủ toàn tỉnh.' : ''));
    }
    const B = a => a.map(t => ({ p: '- ' + t })), before = [{ h: next() + '. ĐÁNH GIÁ CHUNG' }]; let k = 1;
    before.push({ h3: k++ + '. Kết quả đạt được' }, ...B(good));
    if (trend.length) before.push({ h3: k++ + '. Xu hướng theo tháng' }, ...B(trend));
    if (hl.length) before.push({ h3: k++ + '. Mức độ hài lòng của đảng viên' }, ...B(hl));
    const R1 = next(), mid = [];

    /* ----- Khó khăn, kiến nghị của đơn vị ----- */
    if (op) {
      mid.push({ h: next() + '. KHÓ KHĂN VÀ KIẾN NGHỊ CỦA CÁC ĐƠN VỊ' }, { p: 'Theo bản tổng hợp ý kiến ngày ' + op.den + ', có «' + fmt(op.gui) + '/' + fmt(op.tong) + ' đơn vị» gửi ý kiến. Một số vướng mắc nêu dưới đây cần được rà soát lại kết quả khắc phục đến thời điểm báo cáo.' });
      mid.push({ h3: '1. Khó khăn, vướng mắc' }, ...B(op.kk.map(x => '«' + x[0] + ' (' + fmt(x[1]) + ' đơn vị):» ' + x[2] + '.')), { h3: '2. Kiến nghị, đề xuất' }, ...B(op.kn));
    }

    /* ----- Phương hướng năm sau ----- */
    const y1 = P.y + 1, noOwn = S(x => x.t.count - x.owners, m.procs), noGuide = S(x => x.t.count - x.guided, m.procs), goal = [], task = [];
    goal.push(m.avg < .5 ? 'tiến độ bình quân chung đạt trên 50%' : 'nâng tiến độ bình quân chung cao hơn năm ' + P.y + ' (' + rptPct(m.avg) + ')');
    goal.push('100% đơn vị phân công cán bộ phụ trách và hướng dẫn quy trình đủ 04 thủ tục', 'tỷ lệ đảng viên nộp đảng phí trên môi trường điện tử hằng tháng từ 95% trở lên', 'hồ sơ phải xử lý được giải quyết xong trong thời hạn quy định');
    if (left > 0) task.push('«Xử lý dứt điểm hồ sơ tồn:» ' + fmt(left) + ' hồ sơ phải xử lý chuyển tiếp từ năm ' + P.y + ' (' + cs.filter(x => x.t.need > x.t.done).map(x => q(x.p.short) + ' ' + fmt(x.t.need - x.t.done)).join('; ') + '); phân tích nguyên nhân hồ sơ bị từ chối để hướng dẫn đảng viên làm đúng ngay từ đầu.');
    if (noOwn + noGuide > 0) task.push('«Kiện toàn đầu mối thực hiện:» hoàn thành phân công cán bộ ở ' + fmt(noOwn) + ' lượt và hướng dẫn quy trình ở ' + fmt(noGuide) + ' lượt đơn vị – thủ tục còn thiếu.');
    task.push('«Tập trung hỗ trợ nhóm đơn vị có tiến độ thấp:» ' + m.ranking.slice(-10).map(r => short(r.unit)).join('; ') + '.');
    task.push('«Tập huấn, hướng dẫn:» tổ chức tập huấn trực tiếp theo cụm cho cán bộ đầu mối và bí thư chi bộ, kết hợp video hướng dẫn ngắn' + (op ? '; đây là kiến nghị của ' + fmt(op.tapHuan) + '/' + fmt(op.gui) + ' đơn vị đã gửi ý kiến' : '') + '.');
    task.push('«Dữ liệu và phần mềm:» rà soát dữ liệu đảng viên, tài khoản dịch vụ công và ngân hàng; tổng hợp lỗi đồng bộ, ký số, đóng dấu để đề nghị đơn vị quản trị hệ thống khắc phục.');
    task.push('«Theo dõi, đánh giá:» công bố kết quả xếp hạng hằng tháng, vận động đảng viên tham gia đánh giá mức độ hài lòng tại tất cả các đơn vị.');
    mid.push({ h: next() + '. PHƯƠNG HƯỚNG, NHIỆM VỤ NĂM ' + y1 }, { h3: '1. Mục tiêu' }, { p: 'Phấn đấu trong năm ' + y1 + ': ' + goal.join('; ') + '.' }, { h3: '2. Nhiệm vụ trọng tâm' }, ...B(task));
    return { R: [R0, R1, next()], before, mid };
  };
})(window);
