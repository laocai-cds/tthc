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
  /* mục tiêu năm sau, theo năm của báo cáo: td = tiến độ bình quân chung (%), dp = tỷ lệ đảng viên nộp đảng phí hằng tháng (%) */
  const MUC_TIEU = { 2026: { td: 60, dp: 98 } };
  root.rptGoal = y => MUC_TIEU[y] || null;
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const short = u => String(u).replace(/^Đảng bộ (xã |phường )/, ''), q = s => '“' + s + '”', num = v => Number(v || 0);
  const pts = v => rptPct(Math.abs(v)).replace('%', '') + ' điểm phần trăm';
  const mean = a => a.reduce((s, v) => s + v, 0) / Math.max(1, a.length);

  /* Mục I báo cáo năm: kết quả chính trước, rồi cách tính tiến độ và phạm vi số liệu */
  root.rptYearIntro = function (m) {
    const P = m.period, D = m.dues, cs = m.procs.filter(x => x.p.kind === 'case'), S = f => cs.reduce((a, x) => a + num(f(x)), 0);
    const rc = S(x => x.t.received), nd = S(x => x.t.need), dn = S(x => x.t.done), live = P.yearly.find(x => x.live), yr = D && D.multi && D.multi.year, nm = cs.map(x => q(x.p.short)), out = [];
    out.push('Trong ' + P.label + ', hệ thống theo dõi việc thực hiện 04 thủ tục hành chính của Đảng trên môi trường điện tử tại ' + fmt(m.units) + ' đảng bộ, chi bộ trực thuộc. Tiến độ bình quân chung cả năm đạt ' + rptPct(m.avg) + '. Theo từng thủ tục, từ cao xuống thấp: ' + [...m.procs].sort((a, b) => b.t.average - a.t.average).map(x => q(x.p.short) + ' ' + rptPct(x.t.average)).join('; ') + '.');
    out.push('Ba thủ tục về hồ sơ (' + nm.slice(0, -1).join(', ') + ' và ' + nm[nm.length - 1] + ') đã tiếp nhận ' + fmt(rc) + ' hồ sơ, trong đó từ chối ' + fmt(rc - nd) + ' hồ sơ. Số hồ sơ phải xử lý là ' + fmt(nd) + ', đã xử lý xong ' + fmt(dn) + ', đạt ' + rptPct(rptRatio(dn, nd)) + '.' + (yr ? ' Về thu nộp đảng phí, đã nộp ' + fmt(D.dn) + '/' + fmt(D.need) + ' lượt đảng viên phải nộp, đạt ' + rptPctD(D.rate) + ' (chi tiết tại mục III).' : ''));
    out.push('Cách tính tiến độ: mỗi thủ tục về hồ sơ gồm 5% phân công cán bộ phụ trách, 5% hướng dẫn quy trình và 90% kết quả xử lý hồ sơ; thu nộp đảng phí gồm 90% kết quả thu và 10% công tác chuẩn bị (cán bộ, hướng dẫn, tài khoản dịch vụ công, tài khoản ngân hàng). Tháng nào đơn vị không có hồ sơ phải xử lý thì thủ tục đó chỉ đạt tối đa 10%, nên tiến độ bình quân có thể thấp dù không còn hồ sơ tồn. Tiến độ cả năm là trung bình cộng các tháng có số liệu; số hồ sơ và số tiền là số cộng các tháng.');
    if (m.admin && m.admin.accounts) out.push('Tài khoản quản trị dịch vụ công' + (P.live ? '' : ' (tại thời điểm xuất báo cáo)') + ': đã kích hoạt ' + fmt(m.admin.activated) + '/' + fmt(m.admin.accounts) + ' tài khoản (' + rptPct(rptRatio(m.admin.activated, m.admin.accounts)) + ').');
    out.push('Phạm vi số liệu: ' + (P.scope ? P.scope.replace(/^số liệu hồ sơ/, 'hồ sơ') + '. ' : P.range + '. ') + (live ? 'Năm chưa kết thúc nên số liệu trong báo cáo là số tạm tính. ' : '') + (P.frozen ? P.frozen + ' ' : '') + (P.prevTab ? '' : 'Chưa có số liệu năm trước nên chưa so sánh.'));
    return out.map(t => t.trim());
  };
  root.rptAnnual = function (m) {
    const P = m.period, Y = P && P.yearly; if (!Y || !Y.length) return null;
    const D = m.dues, op = Y_KIEN[P.y] || null, cs = m.procs.filter(x => x.p.kind === 'case'), fee = m.procs.find(x => x.p.kind === 'fee');
    let no = D ? 4 : 3; const next = () => ROMAN[++no], R0 = ROMAN[no];
    const S = (f, a) => (a || cs).reduce((s, x) => s + num(f(x)), 0), last = Y[Y.length - 1], prev = Y.length > 1 ? Y[Y.length - 2] : null;
    const mAvg = x => mean([...x.by.values()].map(r => r.avg));

    /* ----- Đánh giá chung ----- */
    const good = [], done = S(x => x.t.done), need = S(x => x.t.need), left = need - done, slots = S(x => x.t.count, m.procs);
    if (need) good.push('Đã xử lý xong «' + fmt(done) + '/' + fmt(need) + ' hồ sơ» phải xử lý của ba thủ tục về hồ sơ, đạt «' + rptPct(rptRatio(done, need)) + '».');
    if (fee && D) { const L = D.multi ? D.multi.list : null, w = fee.win ? fee.win.units.size : 0; good.push('Thu nộp đảng phí là thủ tục có kết quả ' + (m.best === fee ? 'cao nhất' : 'nổi bật') + (L ? ': tỷ lệ đảng viên đã nộp ' + 'cả năm đạt ' + rptPctD(D.rate) : ': tỷ lệ đảng viên đã nộp đạt ' + rptPctD(D.rate)) + (w ? '; «' + fmt(w) + '/' + fmt(fee.t.count) + ' đơn vị» hoàn thành 100% ở tất cả các tháng' : '') + '.'); }
    good.push('Đã phân công cán bộ phụ trách ở «' + fmt(S(x => x.owners, m.procs)) + '/' + fmt(slots) + ' lượt» (mỗi đơn vị tính 04 lượt ứng với 04 thủ tục), hướng dẫn quy trình ở «' + fmt(S(x => x.guided, m.procs)) + '/' + fmt(slots) + ' lượt».');

    const trend = [];
    if (prev) {
      trend.push('Tiến độ bình quân chung: ' + Y.map(x => 'tháng ' + x.m + ' đạt «' + rptPct(mAvg(x)) + '»' + (x.live ? ' (tạm tính)' : '')).join('; ') + '.');
    }
    const H = (m.hlRows || []).filter(r => num(r[2]) > 0), votes = H.reduce((s, r) => s + num(r[2]), 0), hl = [];
    if (votes) {
      const f1 = v => v.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), top = [...H].sort((a, b) => b[2] - a[2]).slice(0, 3);
      hl.push('Lũy kế đến thời điểm xuất báo cáo có «' + fmt(votes) + ' phiếu» đánh giá tại «' + fmt(H.length) + '/' + fmt(m.units) + ' đơn vị», điểm trung bình «' + f1(H.reduce((s, r) => s + r[1] * r[2], 0) / votes) + '/5». Nhiều phiếu nhất: ' + top.map(r => short(r[0]) + ' (' + fmt(r[2]) + ' phiếu)').join('; ') + '.' + (H.length < m.units ? ' Còn «' + fmt(m.units - H.length) + ' đơn vị» chưa có phiếu nào, nên kết quả chưa phản ánh đầy đủ toàn tỉnh.' : ''));
    }
    const B = a => a.map(t => ({ p: '- ' + t })), before = [{ h: next() + '. ĐÁNH GIÁ CHUNG' }]; let k = 1;
    before.push({ h3: k++ + '. Kết quả đạt được' }, ...B(good));
    if (trend.length) before.push({ h3: k++ + '. Kết quả theo tháng' }, ...B(trend));
    if (hl.length) before.push({ h3: k++ + '. Mức độ hài lòng của đảng viên' }, ...B(hl));
    const R1 = next(), mid = [];

    /* ----- Khó khăn, kiến nghị của đơn vị ----- */
    if (op) {
      mid.push({ h: next() + '. KHÓ KHĂN VÀ KIẾN NGHỊ CỦA CÁC ĐƠN VỊ' }, { p: 'Theo bản tổng hợp ý kiến ngày ' + op.den + ', có «' + fmt(op.gui) + '/' + fmt(op.tong) + ' đơn vị» gửi ý kiến. Một số vướng mắc nêu dưới đây cần được rà soát lại kết quả khắc phục đến thời điểm báo cáo.' });
      mid.push({ h3: '1. Khó khăn, vướng mắc' }, ...B(op.kk.map(x => '«' + x[0] + ' (' + fmt(x[1]) + ' đơn vị):» ' + x[2] + '.')), { h3: '2. Kiến nghị, đề xuất' }, ...B(op.kn));
    }

    /* ----- Phương hướng năm sau ----- */
    const y1 = P.y + 1, noOwn = S(x => x.t.count - x.owners, m.procs), noGuide = S(x => x.t.count - x.guided, m.procs), goal = [], task = [];
    const mt = MUC_TIEU[P.y];
    goal.push(mt ? 'tiến độ bình quân chung đạt từ ' + mt.td + '% trở lên (năm ' + P.y + ': ' + rptPct(m.avg) + ')' : m.avg < .5 ? 'tiến độ bình quân chung đạt trên 50%' : 'nâng tiến độ bình quân chung cao hơn năm ' + P.y + ' (' + rptPct(m.avg) + ')');
    goal.push('100% đơn vị phân công cán bộ phụ trách và hướng dẫn quy trình đủ 04 thủ tục', 'tỷ lệ đảng viên nộp đảng phí trên môi trường điện tử hằng tháng từ ' + (mt ? mt.dp : 95) + '% trở lên' + (D && D.multi && D.multi.year ? ' (năm ' + P.y + ': ' + rptPctD(D.rate) + ')' : ''), 'hồ sơ phải xử lý được giải quyết xong trong thời hạn quy định');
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
