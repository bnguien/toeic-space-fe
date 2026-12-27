# Quản trị giáo viên, học viên và hệ thống

- **Giáo viên → Đăng ký / Phê duyệt** nhận đơn từ trang Hồ sơ cá nhân. Xem nội dung, duyệt hoặc từ chối kèm lý do. Học viên có thể nộp lại sau khi bị từ chối. Người được duyệt cần đăng nhập lại để nhận vai trò mới.
- **Giáo viên → Khóa học** lọc theo giáo viên, mã, tên khóa hoặc các khóa chưa có người phụ trách. Chọn một giáo viên hoạt động đã xác minh hoặc gỡ phân công. Khóa lưu trữ chỉ cho xem.
- **Học viên → Hiệu quả học tập** lấy danh sách từ Identity và số liệu theo nhóm ID từ Assessment. Ba ô tổng hợp chỉ tính các dòng trang đang xem. Không có lượt làm bài khác với làm bài nhưng chưa nộp. Dấu gạch ngang cho biết chưa đủ dữ liệu để tính.
- **Hệ thống → Roles & Permissions** hiển thị các quyền chính ứng với ba vai trò do backend quy định. Mở tài khoản để đổi vai trò. Không thể đổi vai trò của chính mình hoặc loại bỏ quản trị viên hoạt động cuối cùng.
- **Hệ thống → Cấu hình hệ thống** bật hoặc tắt đăng ký bằng email, nhận đơn giáo viên và sửa hướng dẫn cho học viên. Có thể bỏ thay đổi, tải lại và xem nhật ký.

## Kiểm tra thủ công trên môi trường cô lập

1. Mở từng trang với màn hình dưới 768 px, 768–1023 px và từ 1024 px. Kiểm tra bảng cuộn ngang, nút thao tác, chuyển trang, thao tác bằng bàn phím và lỗi mạng.
2. Nộp đơn từ hai tab cùng tài khoản. Chỉ một đơn chờ được tạo. Từ chối, nộp lại rồi duyệt từ hai tab Admin. Lần duyệt sau báo xung đột. Kiểm tra vai trò và nhật ký.
3. Gán, thay, gỡ giáo viên và thử lưu sau khi Admin khác đã sửa khóa. Dữ liệu mới không bị ghi đè. Khi Identity lỗi vẫn đọc được danh sách khóa và ID.
4. Lọc học viên có lượt bỏ dở, luyện Part và nộp đề đầy đủ. Đối chiếu số câu đúng, điểm tối đa và thời gian bắt đầu theo từng khoảng. Không lấy điểm luyện Part làm điểm đề đầy đủ.
5. Mở cấu hình trên hai tab. Đổi một công tắc và lưu. Tab cũ phải tải lại trước khi ghi. Kiểm tra tác động tại trang đăng ký và hồ sơ học viên. Thử gọi API quản trị mới bằng phiên học viên hoặc giáo viên, mong đợi 403.
6. Mở cùng tài khoản trong hai tab quản trị. Duyệt đơn ở tab thứ nhất rồi đổi vai trò từ dữ liệu cũ ở tab thứ hai. Máy chủ phải từ chối ghi đè và giao diện làm mới tài khoản. Thử lặp lại sau khi tài khoản quản trị bị thu hồi quyền.
7. Trong cửa sổ phân công, chọn giáo viên rồi đổi trang hoặc tìm một người khác. Nút lưu chỉ bật lại khi chọn lại giáo viên. Mô phỏng lỗi kết nối lúc tải lại cấu hình và kiểm tra bản nháp vẫn còn.
