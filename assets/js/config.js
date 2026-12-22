/* =====================================================================
   CẤU HÌNH WEBSITE PTK — CHỈ CẦN SỬA FILE NÀY
   Sửa xong, lưu lại và tải lên GitHub là website tự cập nhật.
   ===================================================================== */
window.PTK_CONFIG = {
  // Tên phần mềm hiển thị trên website
  productName: "PTK Hạ Tầng",
  productFull: "PTK — Bộ công cụ thiết kế Hạ tầng kỹ thuật trên AutoCAD",

  // Kho GitHub chứa file cài (GitHub Releases). Ví dụ: https://github.com/ptkhatang/ptkhatang.github.io
  githubOwner: "ptkhatang",              // tên tài khoản GitHub
  githubRepo: "ptkhatang.github.io",     // tên kho (repository) chứa website và file cài

  // Thông tin liên hệ (để trống "" nếu không muốn hiện)
  contact: {
    author: "Nhóm phát triển PTK",       // tên hiện công khai
    email: "",                            // để trống thì biểu mẫu gửi email cũng được ẩn
    phone: "",
    zalo: "",                             // số Zalo (chỉ số, không dấu cách)
    facebook: "",                         // link trang/nhóm Facebook, ví dụ https://facebook.com/groups/...
    youtube: ""                           // link kênh YouTube hướng dẫn
  },

  // Phiên bản mới nhất (dùng khi chưa đọc được dữ liệu từ GitHub)
  latestVersion: "V50.3",
  latestDate: "21/12/2026",

  // Lịch sử phiên bản: thêm phiên bản mới lên ĐẦU danh sách
  changelog: [
    { version: "V50.3", date: "21/12/2026", tag: "Mới nhất", items: [
      "Vẽ hiện trạng: lấy viền nhà từ dữ liệu Google Open Buildings v3 (tải 1 lần, lưu trên máy, dùng lại cho cả vùng ~150 km).",
      "Tự chuyển sang nhận diện nhà từ ảnh khi không kết nối được máy chủ dữ liệu nhà; tải tiếp phần còn thiếu ở lần chạy sau."
    ]},
    { version: "V50.2", date: "21/12/2026", items: [
      "Nhận diện hiện trạng từ ảnh vệ tinh: nhà/công trình, tim và mép đường, mương rãnh, ao hồ, cây đơn, vùng cây xanh — mỗi loại một layer riêng.",
      "Chọn vùng bằng 2 góc, tự giới hạn số ô ảnh và báo khi vùng quá lớn."
    ]},
    { version: "V50.1", date: "21/12/2026", items: [
      "Ảnh nền bản đồ nét hơn: tự làm nét, tăng màu; ô chưa có ảnh vệ tinh được lấy từ mức Zoom thấp hơn và phóng mịn."
    ]},
    { version: "V50", date: "21/12/2026", items: [
      "Tab Địa hình: chèn ảnh bản đồ / vệ tinh (GOOGLE MAP) vào bản vẽ theo toạ độ VN-2000, hỗ trợ danh sách tỉnh/thành và kinh tuyến trục."
    ]},
    { version: "V48.1", date: "21/12/2026", items: [
      "Sửa lỗi cơ chế kiểm tra & cập nhật phiên bản tự động trong tab Tài khoản.",
      "Bộ cài cập nhật kiểm tra mã băm (SHA-256), tự sao lưu DLL cũ trước khi thay."
    ]},
    { version: "V48", date: "19/12/2026", items: [
      "Tab Đường: vuốt nối khi đổi mặt cắt điển hình (cong S hoặc thẳng, tỷ lệ vuốt, chiều dài tối thiểu, vị trí vuốt).",
      "Thiết kế cao độ nút giao, bình đồ tim tuyến ghi cao độ/đồng mức."
    ]},
    { version: "V46 – V47", date: "19/12/2026", items: [
      "Mở rộng cài đặt tab Đường; lưu/mở cấu hình dự án, quản lý tuyến, bước tiếp theo.",
      "Hỗ trợ AutoCAD 2015 – 2027 (.NET Framework 4.5 – 4.8, .NET 8, .NET 10)."
    ]},
    { version: "V34 – V45", date: "2026", items: [
      "Khối lượng theo vùng trên mặt cắt ngang (Region), kiểm tra lại diện tích, liên kết đào cống với nền đường.",
      "Xuất Excel từng MCN, Excel toàn tuyến và thuyết minh Word toàn tuyến.",
      "Phím tắt tuỳ chỉnh (file PGP), mỗi nút trên giao diện đều có lệnh gõ tương ứng."
    ]},
    { version: "V20 – V27", date: "2026", items: [
      "Trắc dọc, đường đỏ, PVI và cong đứng; sửa cao độ/độ dốc ngay trên nhãn cọc mặt bằng.",
      "Đào cống trên mặt cắt ngang đường, tính diện tích đào chung/riêng chính xác."
    ]},
    { version: "V09 – V19", date: "2026", items: [
      "Ra đời tab Đường: tim tuyến, bán kính cong, rải cọc, mặt cắt điển hình, bó vỉa nút giao.",
      "Tab Thoát nước: tim tuyến, hố ga, đoạn cống, trắc dọc cống, mặt cắt đào cống."
    ]}
  ]
};
