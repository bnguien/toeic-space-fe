# Ngân hàng đề trong Admin

## Cách sử dụng

- Vào **Ngân hàng đề → Đề thi** tại `/admin/exams/list`. Nhấn **Tạo đề thi**, sau đó chọn một đề để sửa thông tin, đổi trạng thái, xóa hoặc mở từng Part. Tùy chọn hiển thị cho học viên chỉ có hiệu lực khi đề đã xuất bản.
- Vào **Nhóm câu (Passage)** tại `/admin/exams/passages` hoặc mở từ đề để lọc theo đề. Chọn một nhóm để xem các câu liên kết hoặc thêm câu vào nhóm đó. Khi còn câu hỏi, cần chuyển hoặc xóa các câu trước khi đổi đề, đổi Part hay xóa nhóm.
- Tạo câu hỏi từ trang Part của đề hoặc trang Part chung. Không chọn đề sẽ tạo câu độc lập trong ngân hàng. Part 3, 4, 6, 7 cần nhóm cùng Part và cùng đề, kể cả trường hợp cả hai cùng độc lập. Chọn một câu để xem, sửa, chuyển trạng thái hoặc xóa.
- Media dùng URL HTTP(S). Dùng `<image_split>` để phân cách nhiều ảnh. Nhập bản dịch vào trường riêng. Cần triển khai phiên bản Assessment hỗ trợ các trường bản dịch trước khi dùng giao diện này.

## Nhật ký quản trị

Từ **Ngân hàng đề → Tổng quan**, chọn **Nhật ký** để mở `/admin/system/audit-log?service=assessment`. Chọn **Lịch sử** trong chi tiết đề, câu hỏi hoặc nhóm câu để lọc đúng loại và ID. Có thể lọc tiếp theo người thực hiện, thao tác và thời gian. Nhật ký chỉ dành cho Admin đăng nhập trực tiếp.

Chọn **Xem** để đối chiếu văn bản trước và sau. Log mới hiển thị trích đoạn câu hỏi hoặc lời thoại, Part, số câu, độ khó, trạng thái và các thông tin nhận diện đã lưu. Trường thay đổi xuất hiện trong bảng so sánh, gồm cả giải thích và bản dịch nếu có. Dấu ba chấm ở cuối văn bản cho biết nội dung đã được rút gọn. Đáp án đúng, địa chỉ media và dữ liệu nhạy cảm vẫn ẩn.

Mục **Câu hỏi hiện tại** tra theo ID, có thể khác với lúc ghi nhật ký. Với log cũ chỉ đánh dấu đã sửa giải thích, mục này cho biết giải thích hiện tại nếu còn tra được. Không thể khôi phục giá trị trước và sau từ dấu này. Các đường dẫn lịch sử liên quan dùng ID đã lưu nên vẫn xem được sau khi xóa.

## Kiểm tra thủ công với dữ liệu cô lập

| Thao tác                                                                        | Kết quả mong đợi                                                                        |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Tạo đề có audio và bỏ chọn hiển thị, sửa tên rồi mở lại                         | Đề ở trạng thái nháp, giữ audio và lựa chọn hiển thị                                    |
| Tạo trùng mã, xuất bản đề rỗng                                                  | Có thông báo trùng mã hoặc số câu còn thiếu theo Part                                   |
| Tạo câu Part 1 thiếu ảnh, Part 2, Part 5                                        | Part 1 cần ảnh, Part 2 chỉ có A–C, Part 5 có A–D                                        |
| Tạo nhóm Part 3, 4, 6, 7 rồi thêm câu                                           | Nhóm chỉ hiện đúng phạm vi, phải chọn nhóm trước khi lưu, Part 6/7 cần văn bản hoặc ảnh |
| Sửa nhóm hoặc transcript có bản dịch, mở lại chi tiết                           | Giữ cả hai phần. Không thể xóa nhóm còn câu hỏi                                         |
| Mở cùng câu trên hai phiên Admin, lưu lần lượt                                  | Phiên thứ hai thấy lỗi 409 và giữ nội dung form. Đóng và mở lại để lấy phiên bản mới    |
| Hủy form, gửi lặp, thử sửa câu có bài làm cũ bị khóa                            | Hủy không ghi dữ liệu, nút lưu bị khóa trong lúc gửi, lỗi giữ form                      |
| Xóa câu thuộc bộ đã xuất bản, sau đó xóa đề có câu tái sử dụng                  | Chặn xóa câu. Khi xóa đề thành công, câu dùng lại và nhóm cần thiết còn trong ngân hàng |
| Kiểm tra danh sách, chi tiết, tổng quan và dashboard sau thay đổi               | Số liệu khớp, xóa dòng cuối không kẹt ở trang rỗng                                      |
| Dùng tài khoản học viên để duyệt đề, làm bài, lưu, tiếp tục, nộp và xem kết quả | Chỉ thấy đề khả dụng, không nhận trước đáp án, dữ liệu bài đã làm không đổi             |

Kiểm tra nhật ký bằng cách sửa bản dịch một câu, đổi trạng thái rồi xóa đề có câu được dùng lại. Lịch sử câu hiển thị trường đã sửa, trạng thái cũ và mới, sau đó là **Tách khỏi đề thi**. Lịch sử đề cho biết số câu và nhóm giữ lại. Thử lưu lại trạng thái cũ và gửi cập nhật sai phiên bản, cả hai đều không tạo thêm dòng.

Kiểm tra bảng, form dài và hộp xác nhận trên màn hình dưới 768 px, 768–1023 px và từ 1024 px. Kiểm tra thêm trang giáo viên và bộ chọn câu hỏi dùng chung.
