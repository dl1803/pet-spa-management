# Web Nhân viên

Ứng dụng Next.js độc lập cho lễ tân và nhân viên spa.
Khởi tạo TypeScript, TailwindCSS, Axios, TanStack Query và React Hook Form.

Yêu cầu Node.js >= 20.9 và npm. Chạy các lệnh sau tại `frontend/staff-web`:

```powershell
npm ci
npm run dev -- --port 3001
```

Mở http://localhost:3001. Cần backend đang chạy và một tài khoản nhân viên do Quản lý tạo; chưa đăng nhập thì mọi đường dẫn chuyển về `/dang-nhap`. Sau đăng nhập, trang gốc chỉ giới thiệu ứng dụng; màn Lịch sử công việc (`/lich-su-cong-viec`) của Nhân viên spa gọi API thật: tải mọi lịch spa Hoàn tất của mình (`GET /appointments?type=Spa&status=Completed&pageSize=100`, qua mọi trang), sắp xếp, lọc tháng và chia trang 20 dòng ở web vì backend chưa lọc theo tháng, tên dịch vụ lấy từ `GET /appointments/{id}` và loài từ `GET /pets/{id}` chỉ cho các dòng đang hiển thị; màn Thông báo (`/thong-bao`) của Nhân viên spa gọi API thật: tải danh sách (`GET /notifications?page=&pageSize=20`, “Xem thêm” tải trang kế tiếp), đánh dấu đã đọc khi bấm thông báo chưa đọc (`POST /notifications/{id}/read`) với cập nhật lạc quan và liên kết “Xem lịch hẹn” mở `/lich-hen/[appointmentId]`, đồng thời chuông trên thanh tiêu đề cập nhật số chưa đọc 60 giây một lần qua `GET /notifications?page=1&pageSize=1`. Màn Thực hiện dịch vụ của Nhân viên spa (`/lich-hen/[appointmentId]/thuc-hien`) gọi API thật: tải chi tiết lịch (`GET /appointments/{id}`, làm mới 30 giây một lần), hồ sơ thú cưng (`GET /pets/{id}`) và ảnh (`GET /appointments/{id}/photos`); tải ảnh trước/sau (`POST /appointments/{id}/photos`, ảnh được thu nhỏ ở trình duyệt về cạnh dài tối đa 1600px, JPEG chất lượng 0,8 trước khi gửi), bắt đầu (`POST /appointments/{id}/start`), đánh dấu dịch vụ xong (`PATCH /appointments/{id}/services/{serviceId}`) và hoàn tất (`POST /appointments/{id}/complete`); hoàn tất xong màn chuyển sang Lịch sử công việc, lịch vừa hoàn tất hiện ở đó. Dữ liệu mô phỏng trong `features/service-execution/mock-data.ts` chỉ còn dùng cho kiểm thử. Màn Lịch hẹn của Lễ tân (`/lich-hen`) gọi API thật: danh sách lịch toàn cửa hàng gọi riêng năm trạng thái Chờ xác nhận, Đã xác nhận, Đã tiếp nhận, Đang thực hiện, Đang lưu trú (`GET /appointments?status=…&pageSize=100`), lọc theo ngày ở web (backend chưa lọc `date`), chưa gồm lịch Hoàn tất và Đã hủy; loài và giống lấy từ `GET /pets/{id}`, nhân viên của lịch spa đã xếp lấy từ `GET /appointments/{id}`; cột Khách hàng hiện “—” và lịch lưu trú đã xếp chuồng hiện “Đã xếp chuồng” cho tới khi backend trả tên khách và mã chuồng; lịch Đã xác nhận có nút “Tiếp nhận”, lịch lưu trú Đang lưu trú trả trong ngày có nút “Trả thú cưng” (nút “Tiếp nhận” mở màn Tiếp nhận gọi API thật; nút “Trả thú cưng” dẫn tới màn vẫn dùng dữ liệu mô phỏng nên với mã lịch thật màn đó báo không tìm thấy cho tới khi được nối API); mục menu “Lịch hẹn” dùng chung hai vai trò; `/lich-hen` chọn màn theo vai trò (`app/(main)/lich-hen/appointments-by-role.tsx`). Màn của Nhân viên spa (`/lich-hen`) gọi API thật: danh sách lịch spa được phân công gọi riêng ba trạng thái Đã xác nhận, Đã tiếp nhận, Đang thực hiện (`GET /appointments?type=Spa&status=…&pageSize=100`), lọc “Hôm nay” và “Sắp tới” ở web vì backend chưa lọc theo ngày, làm mới 60 giây một lần; lịch Hoàn tất xem ở Lịch sử công việc. Nhãn “Chờ khách xác nhận chi phí mới” chỉ hiện khi backend trả `pendingCostConfirmation` (chưa có). Màn Đặt lịch thay khách của Lễ tân (`/dat-lich`) cần khách đang phục vụ (chọn ở màn Khách hàng; mở thẳng khi chưa chọn khách thì báo “Chưa chọn khách hàng”) và lấy thú cưng từ `GET /pets`; tab Lịch spa gọi API thật (`GET /services`, `GET /spa/slots`, `POST /appointments/spa`); tab Lưu trú gọi API thật (`GET /hotel/availability`, `GET /hotel/pricing`, `POST /appointments/hotel`). Lịch tạo xong ở trạng thái Chờ xác nhận; lịch vừa tạo hiện ở nhóm Chờ xác nhận của màn Lịch hẹn của Lễ tân sau lần làm mới kế tiếp (tối đa 60 giây). Màn Tiếp nhận của Lễ tân (`/tiep-nhan?appointmentId=`) gọi API thật cho phần ghi nhận cân nặng thực tế và phản hồi chi phí mới: tải lịch (`GET /appointments/{id}`) và hồ sơ thú cưng (`GET /pets/{id}`); lịch spa gửi cân nặng bằng `POST /appointments/{id}/check-in` (lịch chuyển Đã tiếp nhận và nhận kết quả đối chiếu), lịch lưu trú gửi bằng `POST /appointments/{id}/weight-check` (lịch giữ nguyên trạng thái); ghi nhận phản hồi của khách bằng `POST /appointments/{id}/cost-confirmation/respond`. Web chỉ gửi `actualWeightKg` hoặc `accept`, nhóm kích cỡ và số tiền do backend trả về. Backend chưa trả `pendingCostConfirmation` ở `GET /appointments/{id}`, nên yêu cầu xác nhận chi phí mới chỉ hiện sau lần đối chiếu cân nặng trong cùng phiên trình duyệt (giữ trong bộ nhớ của tab, mất khi tải lại trang) và bị bỏ khi lịch đã hủy hoặc nhóm kích cỡ của lịch đã đổi; khi backend trả `pendingCostConfirmation`, màn dùng giá trị của backend. Phần còn lại của lịch lưu trú (khoản tiền lưu trú, mã chuồng, nút “Xác nhận tiếp nhận”) chưa nối API: với lịch thật nút “Xác nhận tiếp nhận” của lịch lưu trú luôn bị khóa, và `mockCheckInHotel` trong `features/reception-check-in/mock-api.ts` chỉ còn được gọi từ nút này. Dữ liệu mô phỏng trong `mock-data.ts` và `mock-api.ts` chỉ còn dùng cho kiểm thử và phần lưu trú đó. Màn Khách hàng của Lễ tân (`/khach-hang`) gọi API thật: tìm khách bằng một phần số điện thoại (`GET /customers`, hiển thị tối đa 20 khách đầu tiên theo họ tên), liệt kê thú cưng của khách (`GET /pets?customerId=`) và ghi nhận khách vãng lai (`POST /customers/walk-in`); số chưa có mở form khách vãng lai, ghi nhận bằng số đã có thì báo trùng liên hệ. Khối “Lịch hẹn gần đây” chưa hiển thị vì backend hiện trả 403 cho Lễ tân ở `GET /appointments`; component và dữ liệu mô phỏng được giữ lại để nối khi backend mở phạm vi này. Khách đang phục vụ được giữ trong sessionStorage của tab (khóa `ps.servingCustomer`). Liên kết “Đặt lịch thay” và nút “Lưu và đặt lịch” dẫn tới màn Đặt lịch thay, màn này dùng đúng khách đang phục vụ. Màn Hồ sơ thú cưng của Lễ tân (`/khach-hang/[customerId]/thu-cung/them` và `/khach-hang/[customerId]/thu-cung/[petId]`) gọi API thật (`POST /pets`, `GET /pets/{id}`, `PUT /pets/{id}`) và cần khách đang phục vụ (chọn ở màn Khách hàng); mở thẳng khi chưa chọn khách thì báo “Chưa chọn khách hàng”. Màn Thanh toán tại quầy của Lễ tân (`/thanh-toan`) gọi API thật: tải lịch spa Hoàn tất và lưu trú Đã xác nhận của hôm nay cùng lịch lưu trú Đang lưu trú (`GET /appointments?type=…&status=…&pageSize=100`, hai loại đầu kèm `date`), khoản thanh toán của từng lịch (`GET /appointments/{id}/payments`, giữ khoản chưa thanh toán đã đến hạn), loài thú cưng (`GET /pets/{id}`) và, chỉ để giải thích cách tính, dịch vụ của lịch spa (`GET /appointments/{id}`), giá dịch vụ (`GET /services`), giá lưu trú (`GET /hotel/pricing`); ghi nhận bằng `POST /payments/{id}/counter` qua `lib/api/endpoints/payments.ts`. Dòng "Hoàn tất lúc" chưa hiện vì API chưa trả thời điểm hoàn tất; khoản spa Hoàn tất của các ngày trước không nằm trong danh sách trong ngày. Ghi nhận xong thì khoản biến mất khỏi danh sách; tải lại trang thì dữ liệu về ban đầu. Mã QR chỉ là hình minh họa và tài khoản ngân hàng trong `lib/store-info.ts` là giá trị minh họa chờ nhóm chốt. Màn Tình trạng chuồng của Lễ tân (`/chuong`) dùng dữ liệu mô phỏng gồm 12 chuồng (3 đang chứa, 1 ngừng sử dụng); chuồng B1 của Tuyết trả trong hôm nay nên có nút “Trả thú cưng”. Màn Trả thú cưng của Lễ tân (`/tra-thu-cung`) dùng dữ liệu mô phỏng; mở bằng nút “Trả thú cưng” ở màn Lịch hẹn hoặc màn Chuồng, hoặc bằng `?appointmentId=` với lịch Tuyết `a1000000-0000-4000-8000-000000000008` (trả sớm hay trễ tùy giờ hiện tại so với 18:00), Mun `a1000000-0000-4000-8000-000000000012` (trễ 75 phút: lần xác nhận đầu tiên phát sinh phí trả muộn 50.000đ và bị từ chối vì chưa thu) và Nấm `a1000000-0000-4000-8000-000000000013` (trễ 100 phút, phí trả muộn đã thu). Mức 50.000đ mỗi lần và quy tắc miễn phí 30 phút chỉ thay cho cấu hình và phép tính của backend. Trả xong thì chuyển sang màn Chuồng, chuồng vừa trả chưa trống ở đó vì dữ liệu mô phỏng cố định.
Dừng server bằng Ctrl+C trong terminal đã khởi chạy.

Ứng dụng dùng Be Vietnam Pro và token màu chung với Web Khách hàng, Web Quản lý (`app/globals.css`).
Lễ tân và Nhân viên spa dùng chung một khung: thanh trên nền `lagoon-700` cao 64px, nội dung tối đa 1320px.
Dưới 980px menu cuộn ngang được; dưới 640px menu chỉ còn biểu tượng (nhãn vẫn có cho trình đọc màn hình).
Liên kết “Đến nội dung chính” hỗ trợ bàn phím.

Menu hiển thị theo vai trò: Lễ tân có Lịch hẹn, Tiếp nhận, Trả thú cưng, Khách hàng, Đặt lịch thay, Chuồng,
Thanh toán; Nhân viên spa có Lịch hẹn, Lịch sử công việc, Dịch vụ và nút Thông báo. Menu tài khoản có Hồ sơ cá nhân,
Danh mục dịch vụ (chỉ Lễ tân) và Đăng xuất. `(main)/layout.tsx` dùng `SessionSiteHeader`: trong lúc khôi phục phiên khung chỉ hiện
logo và ô “Đang tải…”, chưa hiện mục menu nào; có phiên thì truyền vai trò thật (`staffRole` của `GET /me`) vào `SiteHeader`.
Mọi mục chưa có trang đích bị vô hiệu hóa, có mô tả “Chức năng chưa khả dụng”; bật `available` trong
`components/layout/header-nav.tsx` khi trang đích đã có. Người làm trang mới được phép sửa duy nhất cờ `available` trong
`header-nav.tsx` để bật menu của trang mình. Không sửa phần khác của shell. Nút Đăng xuất chỉ hoạt động khi `HeaderNav` nhận `onLogout` (`SessionSiteHeader` truyền vào). Đã bật: Lịch hẹn, Lịch sử công việc và Thông báo của Nhân viên spa, Khách hàng, Đặt lịch thay, Tiếp nhận và Thanh toán của Lễ tân.

- `app/(main)`: layout có thanh trên, `SessionGate` và trang giới thiệu.
- `app/(auth)/dang-nhap`: màn Đăng nhập nhân viên, không có khung; `features/auth` chứa form và màn hình.
- `app/api/session/{login,refresh,logout}`, `proxy.ts`, `lib/auth`: phiên đăng nhập (xem mục “Đăng nhập và phiên”).
- `components/layout`: thanh trên, menu theo vai trò, menu tài khoản; phần đọc đường dẫn nằm trong `Suspense`.
- `components/icons.tsx`: biểu tượng SVG và logo theo UI demo.
- `lib/routes.ts`: đường dẫn các màn của Web Nhân viên.
- `lib/api/types.ts`, `lib/labels.ts`: vai trò nhân viên (`Receptionist`, `SpaStaff`), lịch hẹn, thú cưng, ảnh lịch hẹn, thông báo và nhãn tiếng Việt.
- `lib/api`: Axios client và chuẩn hóa lỗi thành `ApiError`; đủ 25 mã lỗi, cùng nội dung với Web Quản lý.
- `app/providers.tsx`, `lib/query-client.ts`: Query Provider và cấu hình retry; cache server tách riêng, trình duyệt giữ cùng client.
- `components/feedback`: lỗi nội tuyến, cảnh báo nghiệp vụ, lỗi trường, trạng thái không có quyền và toast.
- `components/ui`, `components/domain`, `components/layout/page-header.tsx`: thành phần giao diện dùng chung, sao chép từ Web Khách hàng (riêng `pet-avatar.tsx` từ Web Quản lý); `button.tsx`, `select.tsx` theo vùng chạm 44px của Web Nhân viên.
- `features/work-history`, `features/notifications`, `features/service-execution`: màn Lịch sử công việc, Thông báo và Thực hiện dịch vụ; cả ba màn gọi API thật (`mock-data.ts` của Lịch sử công việc và Thông báo chỉ còn dùng làm dữ liệu mẫu cho test).
- `features/reception-appointments`: màn Lịch hẹn của Lễ tân (toàn cửa hàng, gọi `GET /appointments`, `GET /appointments/{id}`, `GET /pets/{id}` qua `lib/api/endpoints` và `lib/queries`); `mock-data.ts` chỉ còn dữ liệu mẫu cho kiểm thử.
- `features/spa-appointments`: màn Lịch hẹn của Nhân viên spa (`/lich-hen`, lịch được phân công, gọi `GET /appointments`, `GET /appointments/{id}`, `GET /pets/{id}` qua `lib/api/endpoints/appointments.ts`, `lib/api/endpoints/pets.ts` và `lib/queries`) và màn Chi tiết lịch hẹn (`/lich-hen/[appointmentId]`, đầu trang và hồ sơ thú cưng chỉ xem).
- `features/reception-booking`: màn Đặt lịch thay khách của Lễ tân (tab Lịch spa và tab Lưu trú, gọi API thật).
- `features/reception-check-in`: màn Tiếp nhận của Lễ tân (ghi nhận cân nặng thực tế, phản hồi chi phí mới, khoản tiền lưu trú `GET /appointments/{id}/payments`, mã chuồng `GET /cages`, đơn giá `GET /hotel/pricing` và xác nhận tiếp nhận lưu trú `POST /appointments/{id}/check-in` đều gọi API thật qua `lib/api/endpoints/appointments.ts`, `lib/api/endpoints/cages.ts`, `lib/api/endpoints/hotel.ts`, `lib/api/endpoints/payments.ts` và `lib/queries`); `mock-data.ts` và `mock-api.ts` chỉ còn là dữ liệu mẫu cho test.
- `features/reception-customers`: màn Khách hàng và Hồ sơ thú cưng của Lễ tân (tìm khách, ghi nhận khách vãng lai, tạo/sửa hồ sơ thú cưng) gọi API qua `lib/api/endpoints/customers.ts`, `lib/api/endpoints/pets.ts` và `lib/queries`; `mock-data.ts` và `mock-api.ts` chỉ còn dữ liệu mô phỏng cho khối “Lịch hẹn gần đây” (chưa hiển thị) và dữ liệu mẫu cho test.
- `features/reception-payments`: màn Thanh toán tại quầy của Lễ tân (ghi nhận tiền mặt hoặc chuyển khoản QR); `load-payments.ts` tải khoản cần thu từ API, `mock-data.ts` chỉ còn là dữ liệu mẫu cho test.
- `features/reception-cages`: màn Tình trạng chuồng của Lễ tân gọi `GET /cages` và `GET /appointments?type=Hotel&status=InStay&pageSize=100` qua `lib/api/endpoints` và `lib/queries`; `mock-data.ts` và `mock-api.ts` chỉ còn là dữ liệu mẫu cho test.
- `features/reception-check-out`: màn Trả thú cưng lưu trú của Lễ tân (ghi nhận giờ trả, phí trả muộn, bàn giao) gọi `GET /appointments?type=Hotel&status=InStay&pageSize=100`, `GET /appointments/{id}`, `GET /appointments/{id}/payments`, `GET /pets/{id}`, `GET /cages` và `POST /appointments/{id}/check-out` qua `lib/api/endpoints` và `lib/queries`; nhận 409 `PAYMENT_NOT_DUE` nghĩa là phát sinh phí trả muộn cần thu rồi xác nhận lại; `mock-data.ts` và `mock-api.ts` chỉ còn là dữ liệu mẫu cho test.
- `lib/serving-customer.tsx`: khách đang phục vụ của Lễ tân, giữ trong `sessionStorage`.
- `lib/format.ts`, `lib/time.ts`: định dạng ngày giờ theo múi giờ cửa hàng.

## Đăng nhập và phiên

Tài khoản đăng nhập bằng số điện thoại và mật khẩu qua route handler của chính web này (`/api/session/login`,
`/api/session/refresh`, `/api/session/logout`); các route này gọi backend `/auth/*` ở phía server của Next.js.
Refresh token chỉ nằm trong cookie `ps_staff_rt` (httpOnly, SameSite=Lax, Secure khi chạy https, sống 7 ngày), trình duyệt không đọc được.
Access token chỉ nằm trong bộ nhớ trình duyệt và mất khi tải lại trang; `SessionGate` lấy lại bằng `/api/session/refresh`
rồi gọi `GET /me`. Không lưu token vào `localStorage` hay `sessionStorage`.

- `proxy.ts` chỉ kiểm tra có cookie `ps_staff_rt` khác rỗng hay không: chưa có thì chuyển về `/dang-nhap?next=…`; đã có thì chuyển khỏi `/dang-nhap` về `/`.
  Quyền thật luôn do backend kiểm tra.
- Chỉ tài khoản `role = Staff` có `staffRole` hợp lệ được vào. Tài khoản khác đăng nhập đúng vẫn bị từ chối (403) và không được lưu phiên.
- `RoleGate allow={[…]}` bọc các màn chỉ dành cho một vai trò; sai vai trò thì hiện `ForbiddenState` trong khung. `/lich-hen` chọn màn theo vai trò nên không bọc `RoleGate`; `/lich-hen/[appointmentId]` bọc `RoleGate allow={["SpaStaff"]}`. Sau đăng nhập cả Lễ tân và Nhân viên spa vào `/lich-hen`.
- Đăng xuất hoặc hết phiên tải lại trang `/dang-nhap` để xóa sạch token, bộ đệm Query và khách đang phục vụ.
- Mỗi lần làm mới, backend thu hồi refresh token cũ; hai lời gọi làm mới cùng một token sẽ bị coi là lộ token và thu hồi cả phiên.
  Vì vậy `refreshAccessToken` dùng `singleFlight` trong tab và Web Lock liên tab (`navigator.locks`) để tránh gửi trùng refresh token cũ.
- Backend giới hạn đăng nhập/làm mới theo IP; route handler chuyển `X-Forwarded-For` của người dùng để không dùng chung một giới hạn.

Để gọi backend, sao chép `.env.example` thành `.env.local` và điền `NEXT_PUBLIC_API_BASE_URL`
gồm tiền tố `/api/v1`. Biến này công khai trong bundle trình duyệt; không chứa secret.
Nếu thiếu URL, client dừng trước khi gửi request và trả `ApiError` loại `configuration`, không retry.
Development hiển thị tên biến cần cấu hình; production hiển thị câu lỗi chung.
Khung sau đăng nhập gọi `GET /me` khi khôi phục phiên; các màn nghiệp vụ hiện vẫn dùng dữ liệu mô phỏng.

`apiClient` và `setAccessTokenProvider` chỉ dùng trong trình duyệt, sau khi component đã mount hoặc
trong event handler; gọi khi SSR/Server Component/Server Action sẽ bị chặn trước khi đọc token hay gửi request.
Module có ranh giới `use client` và kiểm tra runtime, vì Client Component vẫn có thể được render trên server.
Dùng `useQuery`/`useMutation` trong client component. Chưa dùng `useSuspenseQuery` hay prefetch ở
Server Component với `apiClient` cho tới khi có API client phía server. Chưa cung cấp API client phía server.

Mọi lời gọi backend từ trình duyệt dùng `apiClient`. Lỗi mất mạng và 5xx hiển thị câu chung; 429 hiển thị cảnh báo
thử lại sau; 403 `FORBIDDEN` dùng `ForbiddenState`, khác với 403 `BOOKING_LOCKED` là lỗi nghiệp vụ.
Các lỗi còn lại ưu tiên `detail`, rồi `title`. Query không retry 4xx; mạng/5xx retry tối đa 3 lần;
mutation không tự retry. `setAccessTokenProvider` nhận hàm lấy token trong bộ nhớ; `setSessionHandlers` đăng ký cách làm mới phiên khi API trả 401 (làm mới rồi gửi lại đúng một lần).

Form dùng React Hook Form đã cài, luật validation đặt tại form nghiệp vụ.
Gắn `FieldError` với ô nhập qua `id` và `aria-describedby`, đặt `aria-invalid` khi có lỗi.
Backend hiện trả validation trong `detail`, chưa có lỗi theo trường: hiển thị bằng `ErrorAlert`, giữ dữ liệu đã nhập.
`useToast().showSuccess(message)` tự ẩn sau 3,4 giây; `showError(error)` giữ tới khi người dùng đóng.

Kiểm tra trước khi commit:

```powershell
npm run lint
npm run build
npx tsc --noEmit
npm test
```

Build sinh kiểu Next.js trước khi kiểm tra TypeScript. Để chạy bản production:

```powershell
npm run start -- --port 3001
```

Trong terminal khác, kiểm tra chuyển hướng đăng nhập và khung của server đang chạy:

```powershell
npm run test:smoke
```

`npm test` chạy test infrastructure với HTTP stub tự khởi động và tự dừng trong tiến trình test, cùng test menu theo vai trò của `HeaderNav`, đường dẫn và `proxy` đăng nhập, route handler phiên, làm mới phiên khi API trả 401, form đăng nhập, hàm định dạng, hai màn Lịch sử công việc, Thông báo, màn Lịch hẹn, màn Đặt lịch thay khách, màn Tiếp nhận, các hàm gọi API khách hàng và thú cưng (với HTTP stub), các màn Khách hàng và Hồ sơ thú cưng, màn Thanh toán tại quầy của Lễ tân, các hàm gọi API chuồng và trả thú cưng (với HTTP stub), các màn Chuồng và Trả thú cưng. Lệnh này không cần backend, Next.js server hoặc source ngoài thư mục app.
Loader ESM của Node biên dịch TypeScript/TSX trong bộ nhớ bằng dependency TypeScript đã có, không sinh file build cho test.

`npm run test:smoke` kiểm tra chuyển hướng về `/dang-nhap` khi chưa đăng nhập, khung chờ khi có cookie phiên giả, liên kết
không dẫn tới 404, route handler phiên từ chối yêu cầu không có `Origin`, icon và đường dẫn không tồn tại; cần production server
đang chạy như hướng dẫn trên. Mặc định dùng
`http://127.0.0.1:3001`; đặt biến `SMOKE_BASE_URL` để kiểm tra server ở địa chỉ khác.
Các test này không xác nhận backend thật hay đăng nhập thật (cookie phiên giả chỉ để qua `proxy.ts`).

Build cần truy cập Google Fonts để tải Be Vietnam Pro.
