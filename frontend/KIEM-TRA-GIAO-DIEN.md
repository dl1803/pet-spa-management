# Kiểm tra giao diện Pet Spa

Ngày kiểm tra 24/12/2026. Phạm vi gồm 15 tuyến trang khách hàng, 17 tuyến trang nhân viên và 13 tuyến trang quản lý. Một số tuyến chuyển hướng hoặc dùng chung cho hai vai trò.

## Môi trường và cách kiểm tra

- Đối chiếu phần VI của tài liệu phân tích và thiết kế giao diện với ba ứng dụng Next.js. Dùng bộ tham chiếu Apple cho màu nền, chữ, khoảng cách và nút. Giữ điều hướng theo vai trò, nhãn trạng thái nghiệp vụ và vùng chạm của nhân viên.
- Chạy Chrome thật trên Windows với bốn phiên tách biệt, mỗi phiên một vai trò. Dùng bản dựng production của ba web với Next.js 16.4.6 theo tệp khóa. Các độ rộng nhỏ là cửa sổ mô phỏng trên máy tính.
- Chạy API .NET trên localhost với PostgreSQL tạm, tài khoản và dữ liệu mẫu riêng. Không chạy migration hay ghi dữ liệu vào Supabase dùng chung.
- Ghi ảnh từng trang, đo chiều rộng tài liệu và phần tử, theo dõi lỗi JavaScript và phản hồi HTTP. Đối chiếu trực quan các màn đại diện và các trường hợp bị cảnh báo. Kiểm tra thêm menu, phím Escape, chuyển tab bằng bàn phím, nhập thiếu trường và các bước đặt lịch.

## Các vòng rà soát

| Lượt | Độ rộng (px) | Kết quả |
| --- | --- | --- |
| 1 | 1440, 390 | Tab lịch hẹn bị khuất, biểu đồ giờ phải cuộn cả trên màn rộng, thao tác của lễ tân nằm ngoài vùng nhìn trên điện thoại. |
| 2 | 1024, 320 | Nhãn đề xuất chuồng tràn ô, tên khách bị ép hẹp khi tiếp nhận, tab giá lưu trú không hiện đủ. |
| 3 và 4 | 1181, 768 rồi 1366, 414 | Không phát hiện thêm lỗi bố cục trang. |
| Kiểm tra biểu mẫu | 360, sau đó 768, 390 rồi 414, 320 | Phát hiện nhắc chọn nhân viên dưới ô giờ kết thúc và phải cuộn ngang để nhập giá thức ăn. Hai lượt sau không phát sinh lỗi mới. |
| Sau sửa | 1440, 1024, 320 rồi 1366, 768, 390 | Kiểm tra lại các tuyến trang. Khi giữ nguyên khổ điện thoại suốt luồng đặt spa, phát hiện chuyển bước giữ vị trí cuộn cũ. Đã chuyển tiêu điểm và cuộn đến bước hiện tại. |
| Xác minh cuối 1 | 1440, 1024, 320 | 71 trường hợp ở mỗi độ rộng, không ghi nhận lỗi mới. |
| Xác minh cuối 2 | 1366, 768, 390 | Lặp lại 71 trường hợp ở mỗi độ rộng, không ghi nhận lỗi mới. |

Hai lượt cuối có 426 lần hiển thị. Một trường hợp có thể là cùng trang ở vai trò khác, một biểu mẫu, một bước đặt lịch hoặc menu đang mở. Dải ngày, trục giờ và một số bảng nhiều cột vẫn cho cuộn trong vùng nội dung. Không có trang nào tràn ngang toàn màn hình trong hai lượt cuối.

## Đối chiếu sau sửa

- **Khách hàng** thấy đủ ba nhóm trạng thái lịch hẹn. Khi chuyển tới chọn giờ, xác nhận và quay lại, bước đang chọn nhận tiêu điểm và nằm dưới thanh điều hướng.
- **Lễ tân** thấy giờ, thú cưng, khách hàng, trạng thái và thao tác ngay trong từng dòng trên điện thoại. Khối tiếp nhận có thể xuống dòng khi thiếu chỗ.
- **Nhân viên spa** xem được lịch được phân công, chi tiết, khu vực ảnh và tiến độ, thông báo và lịch sử công việc. Đã khôi phục nhãn vai trò trong thanh điều hướng.
- **Quản lý** xem được lịch chờ, đổi giữa spa và lưu trú, chọn chuồng, mở biểu mẫu thêm nhân viên, dịch vụ, chuồng và ca làm. Giá chỗ ở và thức ăn hiện cạnh nhau theo nhóm trên màn hình nhỏ. Lỗi thời gian của ca làm được tách khỏi nhắc chọn nhân viên.
- **Liên thông** khách gửi lịch spa 17 giờ, API trả 201. Quản lý xác nhận, API trả 200. Khách xem được trạng thái đã xác nhận. Lễ tân và nhân viên xem được cùng lịch mới.
- **Kiểm thử tự động** đã bổ sung mã lỗi thiếu cấu hình giá lưu trú cho FE. Build production và lint đạt trên cả ba web. Tổng cộng 864 bài kiểm thử đều qua, gồm 23 bài khách hàng, 401 bài nhân viên, 431 bài quản lý, 8 bài kiểm tra khung trang và 1 bài đối chiếu mã lỗi với BE.

## Giới hạn

Chưa xác minh tài khoản trên môi trường dùng chung, thanh toán qua cổng ngoài, tải ảnh lên kho thật, thiết bị di động vật lý hoặc trình duyệt khác Chrome. Trang kết quả thanh toán được kiểm tra khi không có giao dịch trả về. Các kết quả trên không đại diện cho mọi tổ hợp dữ liệu và trạng thái nghiệp vụ.

## Kiểm tra bổ sung ngày 24/12/2026

| Phát hiện | Điều chỉnh | Kiểm tra lại |
| --- | --- | --- |
| Ca làm và dọn dẹp khó phân biệt | Ca làm dùng sọc chéo xám, dọn dẹp dùng sọc dọc hổ phách | Đối chiếu từng ô dịch vụ với chú thích trên trang tổng quan quản lý. |
| Khi chuyển từ tiền mặt sang QR, số đã nhập có thể khác số tiền cần thu | Mã QR và yêu cầu ghi nhận đều lấy số tiền của khoản thu. Nội dung dùng mã lịch bỏ dấu gạch. | Thử nhập thiếu và nhập dư. Khi chọn QR, web hiển thị lại số tiền của đơn và khóa nút xác nhận cho tới khi nhân viên đối chiếu. |
| QR lệch trái ở web khách, hộp thoại quản lý phải cuộn mới thấy nút xác nhận | Căn giữa mã và thông tin người nhận, điều chỉnh ngưỡng xuống dòng | Trên Chrome máy tính, mã và thông tin nằm cạnh nhau. Hộp thoại hiển thị trọn ô đối chiếu và nút xác nhận. |

Hai lượt kiểm tra sau sửa không phát hiện thêm vấn đề ở các mục trên. Lượt đầu đối chiếu cùng một đơn lưu trú trên ba web. Lượt sau đổi qua lại phương thức thu, mở lại mã bằng bàn phím và kiểm tra trạng thái chưa thanh toán. Bộ đọc QR độc lập đọc được cùng đích nhận, mã tham chiếu, nội dung và số tiền trên ba web. Đã kiểm tra mã kiểm tra CRC.

Chỉ kiểm tra dữ liệu mã và giao diện. Chưa thực hiện chuyển tiền hay thử trên ứng dụng ngân hàng. Web khóa các trường của phương thức QR. Việc đối soát tại quầy vẫn cần nhân viên xác nhận.
