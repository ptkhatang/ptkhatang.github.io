# Website PTK Hạ Tầng

Website tĩnh giới thiệu phần mềm PTK (Địa hình · San nền · Thoát nước · Đường).
Không cần máy chủ, không cần database — chạy miễn phí trên **GitHub Pages**,
file cài đặt để trên **GitHub Releases**.

## Cấu trúc

| File | Trang |
|---|---|
| `index.html` | Giới thiệu (trang chủ) |
| `chuc-nang.html` | Tổng quan chức năng |
| `chuc-nang/dia-hinh.html` · `san-nen.html` · `thoat-nuoc.html` · `duong.html` | Trang con từng phân hệ |
| `huong-dan.html` | Hướng dẫn sử dụng chi tiết (có tìm kiếm) |
| `tai-ve.html` | Tải về (tự đọc danh sách file từ GitHub Releases) |
| `phien-ban.html` | Lịch sử phiên bản |
| `cai-dat.html` | Hướng dẫn cài đặt |
| `lien-he.html` | Liên hệ |
| `assets/js/admin.js` · `assets/css/admin.css` | Công cụ quản trị (chỉ nạp khi đăng nhập) |
| `assets/uploads/` | Ảnh, video tải lên từ công cụ quản trị |
| `assets/js/config.js` | **Thông tin cần sửa** (GitHub, email, điện thoại, lịch sử phiên bản) |

## Việc cần làm trước khi đưa lên mạng

1. Mở `assets/js/config.js`, sửa:
   - `githubOwner`, `githubRepo` — tài khoản và kho GitHub chứa file cài.
   - `contact` — tên, email, điện thoại, Zalo, Facebook, YouTube (để `""` nếu không dùng).
2. Xem thử: mở `index.html` bằng trình duyệt (bấm đúp).

## Đưa lên GitHub Pages (khi đã đồng ý công khai)

1. Tạo kho mới trên GitHub, ví dụ `ptkhatang.github.io` (tài khoản `ptkhatang`), chế độ **Public**.
2. Tải toàn bộ nội dung thư mục này lên kho (Add file → Upload files).
3. Vào **Settings → Pages** → Source: **Deploy from a branch** → Branch `main` / `(root)` → Save.
4. Sau 1–2 phút website có địa chỉ `https://ptkhatang.github.io/`.

## Đăng nhập quản trị (dành cho người nhận bàn giao)

Nút **Đăng nhập** ở menu và chân trang. Sau khi đăng nhập có thanh công cụ dưới màn hình:

- **Sửa trang này** — bấm vào chữ để sửa; thêm văn bản, ảnh, video (YouTube, Facebook, Vimeo, Google Drive hoặc file MP4 ≤ 40 MB), thẻ, bảng, nút; nhân bản, di chuyển, xoá khối. Bấm **Lưu và đăng**, website cập nhật sau 1–2 phút.
- **Co giãn và kéo thả** — bấm vào khối: kéo 4 góc để đổi rộng/cao (ảnh, video giữ tỷ lệ); cầm nút **✥ Kéo** thả vào chỗ có vạch xanh hoặc ô xanh. Khoảng trống bên trái/phải một khối sẽ sáng lên để thả vào; thả sát mép trái/phải của khối khác để xếp cạnh nhau. **Cỡ gốc** bỏ co giãn, **Esc** bỏ thao tác đang kéo. Kích thước riêng chỉ áp dụng trên màn hình rộng; điện thoại tự xếp một cột.
- **Các trang** — tạo trang mới, đổi tên/ẩn/sắp xếp menu, xoá trang đã tạo.
- **Cài đặt web** — liên hệ, logo, màu, chân trang, lịch sử phiên bản.
- **Lịch sử** — khôi phục bản cũ của trang hoặc cài đặt.

### Tạo mã đăng nhập

1. Đăng nhập GitHub bằng tài khoản **chủ kho** → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
2. *Repository access*: **Only select repositories** → chỉ chọn kho website này.
3. *Permissions* → Repository permissions → **Contents: Read and write**. Không cấp quyền nào khác.
4. Chọn ngày hết hạn, tạo, rồi gửi mã cho khách qua kênh riêng. Mã chỉ hiện một lần.

Ai có mã đều sửa được website **và file cài trong Releases của cùng kho**. Không ghi mã vào bất kỳ file nào.
Khi cần thu hồi quyền, vào lại trang trên và xoá mã.

## Gán link tải

Vào **Đăng nhập → Cài đặt web**:

- **Phiên bản phần mềm** → ở từng phiên bản bấm **+ Thêm link tải**, nhập tên nút và link (Google Drive, OneDrive, GitHub…). Link hiện thành nút ở trang Phiên bản; link của phiên bản mới nhất hiện cả ở trang Tải về. Ghi năm trong tên nút (`AutoCAD 2020`, `AutoCAD 2015-2020`) để khách lọc theo đời AutoCAD.
- **Nút tải về** → link chung cho mọi nút Tải về. Để trống thì nút mở trang Tải về.
- Muốn một nút riêng trong trang đi nơi khác: **Sửa trang này** → bấm vào nút → **Liên kết**.

Khi phiên bản mới nhất có link gán tay, trang Tải về dùng link đó thay cho GitHub Releases.

## Phát hành phiên bản mới (GitHub Releases)

1. Trong kho, vào **Releases → Draft a new release**.
2. Tag: ví dụ `V50.3`. Tiêu đề: `PTK V50.3`.
3. Kéo thả các file zip vào. **Đặt tên file có năm AutoCAD** để trang Tải về lọc được, ví dụ:
   `PTK_V50.3_AutoCAD2020.zip`, `PTK_V50.3_AutoCAD2026_net10.zip`.
4. Publish. Trang Tải về tự hiện file mới, không cần sửa website.
5. Thêm một mục mới lên đầu `changelog` trong `config.js` và sửa `latestVersion`, `latestDate`.

Mỗi file zip nên chứa: `SanNenPTK.dll`, `settings.json`, `Thuvien.dwg`.
