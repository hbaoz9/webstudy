# Triển khai WebStudy với dữ liệu sạch

Áp dụng cho **PostgreSQL mới, riêng cho khách hàng**. Không chạy các bước này trên database development hoặc database đã có dữ liệu. Không dùng `migrate:fresh`, `db:wipe`, rollback hoặc copy database mẫu.

## 1. Chuẩn bị bản triển khai

- Dùng một commit đã kiểm thử; kiểm tra `git status` và danh sách migration trước khi deploy. Không đưa `.env`, thư mục `storage/`, file upload, cache hoặc dữ liệu QA vào image/release.
- Cài dependencies từ lockfile, build frontend. Lưu ý Composer `setup` của dự án có chạy migration; trên server nên dùng các bước cài đặt tách riêng, kiểm tra kết nối trước khi migrate.
- Tạo PostgreSQL database và user riêng, cấp quyền tối thiểu cho ứng dụng. Kiểm tra tên database, host, môi trường và phiên bản PostgreSQL trước mọi lệnh ghi. Giữ bản backup và phương án khôi phục.
- Tạo `.env` riêng ngoài Git: `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` HTTPS, `APP_KEY` riêng, `DB_CONNECTION=pgsql` và thông số database mới. Không in giá trị secret vào log/terminal chia sẻ. Cấu hình `FRONTEND_ORIGINS`, `SANCTUM_STATEFUL_DOMAINS`, session cookie/HTTPS và CORS theo domain thật; không giữ localhost làm origin production.
- Giữ `DISTRIBUTION_CREATION_ENABLED=false`, `STUDENT_DISTRIBUTION_VISIBILITY_ENABLED=false`, `STUDENT_ATTEMPT_ENABLED=false` cho đến khi có kế hoạch release riêng đã QA. Xác minh cả cấu hình cache sau deploy.

## 2. Schema, danh mục và Admin

1. Kiểm tra `php artisan migrate:status` trên **database mới**. Sau khi xác nhận đúng connection, chạy `php artisan migrate --force` một lần theo quy trình triển khai có giám sát; kiểm tra lại migration status và lỗi log. Không chạy migration trên database cũ chỉ vì tài liệu này.
2. Chạy `php artisan db:seed --class=CurriculumSeeder --force` để nạp **danh mục chương/bài chính thức** cần cho khóa ngoại Question Bank. Không chạy seed dữ liệu demo, factory hoặc import localStorage. Kiểm tra số bản ghi danh mục và không có lớp, người dùng, đề, Distribution, video hoặc infographic phát sinh.
3. Admin không được đăng ký qua API công khai. Sau khi xác minh đúng database, dùng lệnh `php artisan webstudy:admin:create --email=<email-quan-tri> --name=<ten-quan-tri>`; nhập mật khẩu qua prompt ẩn. Dùng email riêng của khách hàng, mật khẩu mạnh và tài khoản Admin tối thiểu. Không dùng tài khoản QA/đăng nhập mẫu, không đưa mật khẩu vào command line hoặc Git.

## 3. File và dịch vụ

- Tạo thư mục `storage/` và `bootstrap/cache` với quyền ghi cho tiến trình PHP, không mở truy cập web trực tiếp đến file riêng. Ảnh infographic và hồ sơ xác minh dùng disk `local` và phải được phục vụ qua endpoint có kiểm tra quyền; kiểm tra upload, GET đúng quyền và 403/404 với tài khoản khác.
- Database mới phải đi cùng vùng lưu file **mới, trống**. Không copy file upload development/QA. Sao lưu database và file upload đồng bộ; kiểm tra restore trên môi trường cô lập.
- Kiểm tra HTTPS, cookie Sanctum, CORS, PHP extensions, queue/scheduler nếu deployment dùng các worker đó, log rotation và health endpoint. Không bật release gate chỉ để làm cho nút giao bài hoạt động.

## 4. QA với browser profile sạch

1. Mở browser profile mới không có cookies, localStorage hoặc IndexedDB cũ. Khi chưa đăng nhập, route Teacher/Student phải yêu cầu đăng nhập; API riêng không được trả dữ liệu.
2. Tạo tài khoản giáo viên và học sinh **QA trên staging riêng**, dùng Admin staging xác minh giáo viên. Trước khi tạo nội dung, kiểm tra Dashboard, lớp, Ngân hàng câu hỏi, đề, video và infographic đều có trạng thái trống hoặc CTA phù hợp; không có lớp 10A mẫu hay bài cũ.
3. Tạo lớp, bài học, video/infographic và đề bằng giáo viên A; đăng xuất, đăng nhập giáo viên B và học sinh chưa thuộc lớp. Xác minh họ không nhìn thấy nội dung của A. Cho học sinh tham gia lớp theo luồng có duyệt rồi kiểm tra chỉ nội dung đã phân phối mới xuất hiện.
4. Kiểm tra tải lại trang, đăng xuất/đăng nhập, hai browser profile và lỗi mạng. Lỗi API phải hiện lỗi/thử lại, không tự thay bằng nội dung local hoặc danh sách rỗng giả.
5. Ghi nhận kết quả riêng cho staging; xóa tài khoản/dữ liệu QA chỉ theo quy trình quản trị staging, không dùng lệnh reset database.

Các URL prototype cũ của giáo viên chuyển về trang Backend hiện hành. Dữ liệu localStorage/IndexedDB cũ trên thiết bị người dùng **không bị xóa hoặc tự nhập**; cần kế hoạch export/import riêng nếu khách hàng có dữ liệu cũ cần giữ.
