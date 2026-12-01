# Điều chỉnh giao diện WebStudy

Chỉnh các biến trong [theme.css](./theme.css) để đổi màu chủ đạo, màu nhấn, màu chữ/nền, font, chiều rộng trang, góc bo và bóng thẻ. Các giá trị hiện tại giữ nguyên giao diện đã triển khai.

| Muốn đổi | Biến cần sửa |
| --- | --- |
| Ocean Teal chủ đạo, nút chính | `--ws-primary-700` (cùng dải `--ws-primary-*` cho hover/nền nhạt) |
| Xanh dương cho hành động phụ | `--ws-brand-secondary` |
| Vàng nhấn | `--ws-accent` (cùng dải `--ws-amber-*`) |
| Chữ tối, nền, thẻ, viền | `--ws-ink`, `--ws-canvas`, `--ws-surface`, `--ws-border` |
| Chữ phụ và sắc xám | `--ws-secondary`, `--ws-muted`, `--ws-slate-*` |
| Trạng thái thành công | `--ws-success-*` |
| Font giao diện | `--font-ui` và các khai báo `@font-face` |
| Chiều rộng và lề trang | `--ws-page-max-width`, `--ws-page-gutter*` |
| Góc thẻ/nút và bóng thẻ | `--ws-radius-*`, `--ws-shadow-card` |

Màu được ghi bằng ba kênh **RGB** cách nhau bởi dấu cách, ví dụ `16 185 129` tương ứng `#10b981`. Cách ghi này cho phép các lớp Tailwind có độ trong suốt như `bg-emerald/10` hoạt động. Khi đổi màu chủ đạo, chỉnh cả dải sáng–đậm để chữ, nền và trạng thái hover vẫn có độ tương phản phù hợp.

[tailwind.config.js](../../tailwind.config.js) nối các lớp màu/bo góc dùng chung với biến CSS. [globals.css](./globals.css) chỉ chứa reset và quy tắc bố cục toàn cục. Các màu riêng của biểu đồ, bản đồ, mô phỏng và minh họa SVG vẫn do từng học liệu quản lý vì chúng biểu thị dữ liệu hoặc hình ảnh riêng; không dùng bảng màu giao diện để đổi ý nghĩa khoa học của chúng.

Các lớp `emerald-*` cũ vẫn hoạt động và trỏ vào Ocean Teal để giữ giao diện đồng bộ trong giai đoạn chuyển đổi. Dùng `primary-*` cho code mới; dùng `success-*` cho thông báo thành công. `text-secondary` hiện là màu **chữ phụ**, không phải màu xanh dương hành động phụ (`brandSecondary`).
