export type StaffRole = "Receptionist" | "SpaStaff";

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
  weightKg: number;
  heightCm?: number | null;
  coatNote?: string | null;
  notes?: string | null;
  sizeGroup: SizeGroup;
  isActive: boolean;
};

export type PetPage = {
  items: Pet[];
  page: number;
  pageSize: number;
  total: number;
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

export type ConfirmSpaRequest = {
  // Đủ số nhân viên cần của lịch hẹn (staffRequired).
  staffIds: string[];
  // Đề xuất OpenAPI cho xác nhận nhân viên ngoài ca.
  confirmOutOfShift?: boolean;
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
  status?: CostConfirmationStatus;
  createdAt?: string;
  expiresAt: string;
  respondedAt?: string | null;
};

export type AppointmentDetail = Appointment & {
  services?: AppointmentServiceItem[];
  staff?: AppointmentStaffItem[];
  pendingCostConfirmation?: CostConfirmation | null;
  hasValidBeforePhoto?: boolean;
};

export type AppointmentPage = {
  items: Appointment[];
  page: number;
  pageSize: number;
  total: number;
};

export type PhotoKind = "Before" | "After";

export type Photo = {
  photoId: string;
  kind: PhotoKind;
  url: string;
  uploadedAt: string;
};

// Body của POST /appointments/{id}/photos (multipart/form-data) là FormData { kind, file }; phản hồi 201.
export type PhotoCreated = {
  photoId: string;
};

// Body của PATCH /appointments/{id}/services/{serviceId} (openapi: ServiceProgressRequest); phản hồi 200 không có body.
export type ServiceProgressRequest = {
  isDone: boolean;
  note?: string;
};

export type NotificationType =
  | "BookingReceived"
  | "ConfirmedAssigned"
  | "StatusChanged"
  | "Cancelled"
  | "PaymentRecorded"
  | "CostConfirmation";

export type Notification = {
  notificationId: string;
  type: NotificationType;
  appointmentId?: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
};

export type NotificationPage = {
  items: Notification[];
  page: number;
  pageSize: number;
  total: number;
  // Tổng số thông báo chưa đọc của người gọi (không chỉ trong trang này).
  unread: number;
};

export type Customer = {
  customerId: string;
  fullName: string;
  phone: string;
  email?: string | null;
  isBookingLocked: boolean;
};

export type CustomerPage = {
  items: Customer[];
  page: number;
  pageSize: number;
  total: number;
};

export type HotelBookingRequest = {
  petId: string;
  plannedCheckIn: string;
  plannedCheckOut: string;
  customerId?: string;
};

export type HotelBookingCreated = {
  appointmentId: string;
  status: AppointmentStatus;
  nights: number;
  estimatedAmount: number;
};

export type HotelPricing = {
  pricing: HotelPricingRow[];
  lateFeePerBlock: number;
};

export type PricingRow = {
  species: Species;
  sizeGroup: SizeGroup;
  price: number;
  durationMinutes: number;
  staffRequired: 1 | 2;
};

export type Service = {
  serviceId: string;
  name: string;
  description?: string | null;
  latestStartTime: string;
  isActive: boolean;
  pricing: PricingRow[];
};

export type SlotStatus = "Available" | "Full" | "NotAccepted" | "Past";

export type SlotInfo = {
  time: string;
  group: string;
  status: SlotStatus;
};

export type SpaSlots = {
  durationMinutes: number;
  staffRequired: 1 | 2;
  bufferMinutes: number;
  slots: SlotInfo[];
};

export type SpaBookingRequest = {
  petId: string;
  serviceIds: string[];
  slotStart: string;
  customerId: string;
};

export type SpaBookingCreated = {
  appointmentId: string;
  type?: AppointmentType;
  status: AppointmentStatus;
  sizeGroup?: SizeGroup;
  slotStart?: string;
  slotEnd: string;
  staffRequired: 1 | 2;
  estimatedAmount: number;
};

export type HotelAvailability = {
  available: boolean;
  nights: number;
  estimatedAmount: number;
};

export type HotelPricingRow = {
  species: Species;
  sizeGroup: SizeGroup;
  pricePerNight: number;
  foodPerNight: number;
};

export type ActualWeightRequest = {
  actualWeightKg: number;
};

export type WeightCheckResult = "OK" | "PRICE_DECREASED" | "NEEDS_CONFIRMATION";

export type WeightCheck = {
  result: WeightCheckResult;
  newSizeGroup?: SizeGroup;
  oldAmount?: number;
  newAmount?: number;
  expiresAt?: string;
};

export type CheckInResult = {
  status: AppointmentStatus;
  weightCheck?: WeightCheck;
};

export type CheckOutResult = {
  status: AppointmentStatus;
  // Phí phạt trả muộn (VND), nếu có.
  lateFee?: number;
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
  code: string;
  species: Species;
  sizeGroup: SizeGroup;
  isActive: boolean;
  // null hoặc không có = chuồng trống.
  occupant?: CageOccupant | null;
};

export type CagePage = {
  page: number;
  pageSize: number;
  total: number;
  items: Cage[];
};

export type WeightCheckResponse = {
  weightCheck: WeightCheck;
};

export type CostConfirmationRespondRequest = {
  accept: boolean;
};

export type StatusResult = {
  status: AppointmentStatus;
};

export type WalkInRequest = {
  fullName: string;
  phone: string;
};

export type WalkInCreated = {
  customerId: string;
};

export type PetRequest = {
  name: string;
  species: Species;
  breed: string;
  temperament?: Temperament;
  weightKg: number;
  heightCm?: number | null;
  coatNote?: string | null;
  notes?: string | null;
  // Lễ tân bắt buộc kèm khi tạo hồ sơ; khi sửa API bỏ qua trường này.
  customerId?: string;
};

export type PetSizeResult = {
  // Chỉ có ở phản hồi tạo hồ sơ.
  petId?: string;
  sizeGroup: SizeGroup;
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

export type CounterPaymentRequest = {
  method: CounterPaymentMethod;
  // VND, số nguyên; phải ≥ amount của khoản (BR-17).
  receivedAmount: number;
};

export type PaymentStatusResult = {
  status: PaymentStatus;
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

export type AccountChallengeSubjectType = "Customer" | "Staff";
export type AccountChallengePurpose = "ResetPassword" | "Activate";

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

export type CompleteAccountActionRequest = {
  userName: string;
  subjectType: AccountChallengeSubjectType;
  purpose: AccountChallengePurpose;
  code: string;
  newPassword: string;
  confirmPassword: string;
};


