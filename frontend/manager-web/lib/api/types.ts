// Kiểu dữ liệu chép đúng tên và kiểu của schema trong openapi.yaml (Frontend-Architecture 7.2).
// Chỉ khai báo kiểu đang được dùng.

export type StaffSuggestion = {
  staffId: string;
  fullName: string;
  // Số lịch được phân công trong Suggest.LookbackDays ngày gần nhất.
  recentAssignmentCount?: number;
};

export type SpaSuggestions = {
  staffRequired: 1 | 2;
  // Đủ staffRequired người.
  suggested: StaffSuggestion[];
  alternatives: StaffSuggestion[];
};

export type Species = "Dog" | "Cat" | "Rabbit" | "GuineaPig";
export type SizeGroup = "Small" | "Medium" | "Large";
export type Temperament = "Calm" | "Normal" | "Difficult";

export type Pet = {
  petId: string;
  customerId: string;
  name: string;
  species: Species;
  breed: string;
  temperament: Temperament;
  // kg.
  weightKg: number;
  // cm; chỉ có ở chó.
  heightCm?: number | null;
  coatNote?: string | null;
  notes?: string | null;
  // Do backend xác định theo bảng mốc (BR-19).
  sizeGroup: SizeGroup;
  // false: khách đã gỡ hồ sơ (xóa mềm).
  isActive: boolean;
};

export type PricingRow = {
  species: Species;
  sizeGroup: SizeGroup;
  // VND, số nguyên ≥ 0.
  price: number;
  durationMinutes: number;
  staffRequired: 1 | 2;
};

export type Service = {
  serviceId: string;
  name: string;
  description?: string | null;
  // HH:mm, thuộc Booking.SlotTimes.
  latestStartTime: string;
  isActive: boolean;
  pricing: PricingRow[];
};

export type ServiceRequest = {
  name: string;
  description?: string;
  latestStartTime: string;
  pricing: PricingRow[];
};

export type ServiceCreated = {
  serviceId: string;
};

export type ActiveToggleRequest = {
  isActive: boolean;
};

export type CageOccupant = {
  petId: string;
  petName: string;
  customerId: string;
  customerName: string;
  // ISO 8601.
  plannedCheckOut: string;
};

export type Cage = {
  cageId: string;
  // Tối đa 20 ký tự.
  code: string;
  species: Species;
  sizeGroup: SizeGroup;
  isActive: boolean;
  // null hoặc không có = chuồng trống.
  occupant?: CageOccupant | null;
};

export type CageCreateRequest = {
  // Tối đa 20 ký tự.
  code: string;
  species: Species;
  sizeGroup: SizeGroup;
};

// Mọi trường đều tùy chọn theo openapi; web luôn gửi đủ cả ba.
export type CageUpdateRequest = Partial<CageCreateRequest>;

export type CageCreated = {
  cageId: string;
};

export type CagePage = {
  page: number;
  pageSize: number;
  total: number;
  items: Cage[];
};

export type HotelPricingRow = {
  species: Species;
  sizeGroup: SizeGroup;
  // VND, số nguyên ≥ 0.
  pricePerNight: number;
  foodPerNight: number;
};

export type HotelPricing = {
  pricing: HotelPricingRow[];
  // VND, số nguyên ≥ 0 (Hotel.LateFeePerBlock).
  lateFeePerBlock: number;
};

export type HotelSuggestions = {
  // null: không còn chuồng phù hợp trong khoảng ngày lưu trú (backend trả cage = null theo mô tả của getSuggestions; openapi khai báo bắt buộc).
  cage: Cage | null;
};

export type ConfirmHotelRequest = {
  cageId: string;
};

export type ConfirmSpaRequest = {
  // Đủ số nhân viên cần của lịch hẹn (staffRequired).
  staffIds: string[];
  // Đề xuất OpenAPI cho xác nhận nhân viên ngoài ca.
  confirmOutOfShift?: boolean;
};

export type StaffRole = "Receptionist" | "SpaStaff";

export type Staff = {
  staffId: string;
  // Số điện thoại, dùng làm tên đăng nhập.
  userName: string;
  fullName: string;
  staffRole: StaffRole;
  isActive: boolean;
};

export type StaffCreateRequest = {
  // Số điện thoại, tối đa 20 ký tự.
  userName: string;
  // Tối đa 150 ký tự.
  fullName: string;
  staffRole: StaffRole;
  password: string;
};

export type StaffUpdateRequest = {
  // Tối đa 150 ký tự.
  fullName: string;
  staffRole: StaffRole;
};

export type StaffPage = {
  page: number;
  pageSize: number;
  total: number;
  items: Staff[];
};

export type StaffCreated = {
  staffId: string;
};

export type DeactivateResult = {
  // Số lịch spa Đã xác nhận có nhân viên đó đã quay về Chờ xác nhận (BR-27); 0 với lễ tân hoặc khi không có lịch nào.
  returnedToPending: number;
};

export type CustomerAccountStatus = "WalkIn" | "Active" | "Disabled";

export type Customer = {
  customerId: string;
  fullName: string;
  phone: string;
  email?: string | null;
  isBookingLocked: boolean;
};

export type CustomerDetail = {
  customerId: string;
  fullName: string;
  phone: string;
  email: string | null;
  accountStatus: CustomerAccountStatus;
  isBookingLocked: boolean;
  createdAt: string;
};

export type CustomerPage = {
  page: number;
  pageSize: number;
  total: number;
  items: Customer[];
};

export type CustomerDirectoryPage = {
  page: number;
  pageSize: number;
  total: number;
  items: CustomerDetail[];
};

export type IssueCodeRequest = {
  identityVerified: true;
};

export type IssueCodeResponse = {
  code: string;
  expiresAt: string;
};

export type PaymentKind = "Spa" | "Stay" | "LateFee";
export type PaymentStatus = "Unpaid" | "Paid";
export type PaymentMethod = "Cash" | "BankQR" | "Online";
// Phương thức được ghi nhận tại quầy (openapi CounterPaymentMethod); Online chỉ do webhook của cổng đặt.
export type CounterPaymentMethod = "Cash" | "BankQR";

export type Payment = {
  paymentId: string;
  appointmentId: string;
  kind: PaymentKind;
  // VND, số nguyên ≥ 0, do hệ thống tính (FR-PAY-01); web chỉ hiển thị, không tính lại và không gửi lên.
  amount: number;
  status: PaymentStatus;
  method?: PaymentMethod | null;
  receivedAmount?: number | null;
  // ISO 8601.
  paidAt?: string | null;
};

export type PaymentPage = {
  page: number;
  pageSize: number;
  total: number;
  items: Payment[];
};

export type CounterPaymentRequest = {
  method: CounterPaymentMethod;
  // VND, số nguyên; phải ≥ amount của khoản (BR-17).
  receivedAmount: number;
};

// Phản hồi của POST /payments/{id}/counter (openapi PaymentStatusResult): luôn là Paid khi thành công.
export type PaymentStatusResult = {
  status: PaymentStatus;
};

export type AppointmentType = "Spa" | "Hotel";
export type AppointmentStatus =
  | "Pending"
  | "Confirmed"
  | "Received"
  | "InProgress"
  | "InStay"
  | "Completed"
  | "Cancelled";
export type CancelReason =
  | "CustomerCancelled"
  | "StoreUnable"
  | "CustomerBeyondDeadline"
  | "NoShow"
  | "CostNotConfirmed";

export type Appointment = {
  appointmentId: string;
  type: AppointmentType;
  customerId: string;
  petId: string;
  customerName?: string;
  petName?: string;
  status: AppointmentStatus;
  cancelReason?: CancelReason | null;
  cancelledAt?: string | null;
  sizeGroup: SizeGroup;
  actualWeightKg?: number | null;
  slotStart?: string | null;
  slotEnd?: string | null;
  staffRequired?: 1 | 2 | null;
  plannedCheckIn?: string | null;
  plannedCheckOut?: string | null;
  actualCheckOut?: string | null;
  cageId?: string | null;
  cageCode?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AppointmentPage = {
  page: number;
  pageSize: number;
  total: number;
  items: Appointment[];
};

export type AppointmentServiceItem = {
  serviceId: string;
  name?: string;
  isDone: boolean;
  doneAt?: string | null;
  note?: string | null;
};

export type AppointmentStaffItem = {
  staffId: string;
  fullName?: string;
  isHolding: boolean;
  assignedAt?: string;
};

export type CostConfirmationStatus = "Pending" | "Accepted" | "Rejected" | "Expired";

export type CostConfirmation = {
  actualWeightKg: number;
  newSizeGroup: SizeGroup;
  oldAmount: number;
  newAmount: number;
  status: CostConfirmationStatus;
  createdAt?: string;
  expiresAt: string;
  respondedAt?: string | null;
};

export type AppointmentDetail = Appointment & {
  services?: AppointmentServiceItem[];
  staff?: AppointmentStaffItem[];
  pendingCostConfirmation?: CostConfirmation | null;
  hasValidBeforePhoto?: boolean | null;
};

// Lý do hủy mà Quản lý được chọn (openapi ManagerCancelReason).
export type ManagerCancelReason = Extract<CancelReason, "StoreUnable" | "CustomerBeyondDeadline">;

// Web Quản lý luôn gửi reason; chỉ Khách hàng mới không gửi (openapi CancelRequest).
export type CancelRequest = {
  reason: ManagerCancelReason;
};

// petId luôn gửi vì backend bắt buộc (validator). Spa: slotStart, serviceIds. Lưu trú: plannedCheckIn, plannedCheckOut.
// staffIds chỉ cho lịch spa Đã xác nhận; confirmOutOfShift chỉ khi xác nhận lại nhân viên ngoài ca; cageId chỉ cho lịch lưu trú Đã xác nhận.
export type UpdateAppointmentRequest = {
  petId: string;
  slotStart?: string;
  serviceIds?: string[];
  plannedCheckIn?: string;
  plannedCheckOut?: string;
  staffIds?: string[];
  cageId?: string;
  confirmOutOfShift?: boolean;
};

export type StatusResult = {
  status: AppointmentStatus;
};


export type PhotoKind = "Before" | "After";

export type Photo = {
  photoId: string;
  kind: PhotoKind;
  // URL tạm thời do backend trả (listPhotos).
  url: string;
  // ISO 8601.
  uploadedAt: string;
};

export type WorkShift = {
  shiftId: string;
  staffId: string;
  // ISO 8601.
  shiftStart: string;
  shiftEnd: string;
};

export type Role = "Customer" | "Staff" | "Manager";

export type Me = {
  userId: string;
  userName: string;
  role: Role;
  // Chỉ có khi role là Staff.
  staffRole?: StaffRole | null;
  fullName?: string | null;
  phone?: string | null;
  email?: string | null;
};

export type LoginRequest = {
  userName: string;
  password: string;
};

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
};

// Phản hồi của route handler phiên (/api/session/*); refresh token chỉ nằm trong cookie httpOnly.
export type SessionLoginResponse = {
  accessToken: string;
  me: Me;
};

export type SessionRefreshResponse = {
  accessToken: string;
};
