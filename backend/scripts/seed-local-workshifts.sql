-- Cấp ca làm việc (08:00–21:00 theo giờ Asia/Ho_Chi_Minh) từ hôm nay đến +7 ngày
-- cho toàn bộ nhân viên spa đang hoạt động (StaffRole = 'SpaStaff', IsActive = true).
-- An toàn khi chạy lặp lại: bỏ qua nhân viên đã có ca giao nhau trong ngày.

INSERT INTO "WorkShift" ("ShiftId", "StaffId", "ShiftStart", "ShiftEnd")
SELECT
    md5(s."StaffId"::text || ':' || d::date::text)::uuid,
    s."StaffId",
    ((d::date + TIME '08:00:00') AT TIME ZONE 'Asia/Ho_Chi_Minh'),
    ((d::date + TIME '21:00:00') AT TIME ZONE 'Asia/Ho_Chi_Minh')
FROM "Staff" s
JOIN "AppUser" u ON s."UserId" = u."UserId"
CROSS JOIN generate_series(
    (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
    (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 7,
    INTERVAL '1 day'
) AS d
WHERE s."StaffRole" = 'SpaStaff'
  AND u."IsActive" = true
  AND NOT EXISTS (
      SELECT 1
      FROM "WorkShift" w
      WHERE w."StaffId" = s."StaffId"
        AND w."ShiftStart" < ((d::date + TIME '21:00:00') AT TIME ZONE 'Asia/Ho_Chi_Minh')
        AND w."ShiftEnd" > ((d::date + TIME '08:00:00') AT TIME ZONE 'Asia/Ho_Chi_Minh')
  );

