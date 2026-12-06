// Mốc giờ đặt lịch mặc định của Booking.SlotTimes (openapi ConfigSettings, seed backend), dùng làm lựa chọn “Mốc bắt đầu muộn nhất”.
// Dùng khi GET /config chưa cung cấp Booking.SlotTimes. Máy chủ kiểm tra mốc đã chọn theo cấu hình hiện hành.
export const SLOT_TIMES = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"];
