using PetSpa.Application.Common;
using PetSpa.Domain.Enums;

namespace PetSpa.Application.Ports;

// Hồ sơ của chính người gọi. StaffRole chỉ có khi Role = Staff; Phone chỉ có với khách hàng.
public sealed record MeProfile(
    Guid UserId, string UserName, UserRole Role, StaffRole? StaffRole,
    string? FullName, string? Phone, string? Email);

public sealed record CustomerSummary(Guid CustomerId, string FullName, string Phone, string? Email, bool IsBookingLocked);

public enum CustomerAccountStatus
{
    Active,
    Locked,
    NoAccount,
}

public enum CustomerSort
{
    CreatedAtDesc,
    NameAsc,
    LastAppointmentDesc,
}

public sealed record CustomerListFilter(
    string? Search,
    CustomerAccountStatus? AccountStatus,
    bool? BookingLocked,
    CustomerSort Sort,
    int Page,
    int PageSize);

public sealed record CustomerListItem(
    Guid CustomerId,
    string FullName,
    string Phone,
    string? Email,
    bool HasAccount,
    CustomerAccountStatus AccountStatus,
    bool IsBookingLocked,
    DateTimeOffset CreatedAt,
    int PetCount,
    int AppointmentCount,
    DateTimeOffset? LastAppointmentAt);

public sealed record CustomerCounts(int All, int Active, int Locked, int NoAccount, int BookingLocked);

public sealed record CustomerPage(
    IReadOnlyList<CustomerListItem> Items,
    int Page,
    int PageSize,
    int Total,
    CustomerCounts Counts);

public sealed record CustomerStats(
    int TotalAppointments,
    int Upcoming,
    int Completed,
    int Cancelled,
    int NoShowTotal,
    long TotalPaid);

public sealed record CustomerPetItem(
    Guid PetId,
    string Name,
    Species Species,
    string Breed,
    SizeGroup SizeGroup,
    decimal WeightKg,
    bool IsActive);

public sealed record CustomerAppointmentItem(
    Guid AppointmentId,
    AppointmentType Type,
    string PetName,
    AppointmentStatus Status,
    CancelReason? CancelReason,
    DateTimeOffset StartAt,
    DateTimeOffset EndAt);

public sealed record CustomerDetail(
    Guid CustomerId,
    string FullName,
    string Phone,
    string? Email,
    DateTimeOffset CreatedAt,
    bool HasAccount,
    CustomerAccountStatus AccountStatus,
    DateTimeOffset? AccountLockedAt,
    string? AccountLockReason,
    bool IsBookingLocked,
    DateTimeOffset? BookingLockedAt,
    int NoShowCountInWindow,
    int NoShowWindowDays,
    CustomerStats Stats,
    IReadOnlyList<CustomerPetItem> Pets,
    IReadOnlyList<CustomerAppointmentItem> RecentAppointments);

// Kết quả gỡ khóa quyền tự đặt lịch (FR-BOOK-07).
public enum UnlockBookingResult
{
    Unlocked,
    NotFound,
    NotLocked,
}

// Port truy cập dữ liệu tài khoản và hồ sơ khách hàng/nhân viên (Backend-Conventions 3.3).
public interface IAccountRepository
{
    // Tạo AppUser (Role = Customer) và Customer trong một giao dịch.
    // Trùng số điện thoại -> DUPLICATE_CONTACT; mật khẩu không đạt -> VALIDATION_ERROR.
    Task<Guid> CreateCustomerAccountAsync(
        string phone, string fullName, string? email, string password, CancellationToken ct = default);

    Task<MeProfile?> GetMeAsync(Guid userId, CancellationToken ct = default);

    // Cập nhật Customer; nếu đổi số thì cập nhật cả AppUser.UserName trong cùng giao dịch (X-02).
    // phone = null: giữ nguyên số. email = null: xóa email.
    Task UpdateCustomerProfileAsync(
        Guid userId, string fullName, string? phone, string? email, CancellationToken ct = default);

    Task UpdateStaffFullNameAsync(Guid userId, string fullName, CancellationToken ct = default);

    // Customer.UserId = NULL, không tạo AppUser. Trùng số điện thoại -> DUPLICATE_CONTACT.
    Task<Guid> CreateWalkInAsync(string fullName, string phone, CancellationToken ct = default);

    // phone = null: lấy tất cả. Tìm theo số điện thoại chứa chuỗi tìm.
    // onlyLocked = true: chỉ khách đang bị khóa tự đặt lịch (quản lý, FR-BOOK-07).
    Task<PagedResult<CustomerSummary>> SearchCustomersAsync(
        string? phone, bool onlyLocked, int page, int pageSize, CancellationToken ct = default);

    Task<PagedResult<CustomerListItem>> ListCustomersForManagerAsync(
        CustomerListFilter filter, CancellationToken ct = default);

    Task<CustomerCounts> GetCustomerCountsAsync(CancellationToken ct = default);

    Task<CustomerDetail?> GetCustomerDetailAsync(Guid customerId, CancellationToken ct = default);

    // Đặt Customer.IsBookingLocked = false bằng một câu cập nhật có điều kiện (chỉ khi đang bị khóa).
    // Không có khách -> NotFound; khách không bị khóa -> NotLocked.
    Task<UnlockBookingResult> UnlockBookingAsync(Guid customerId, CancellationToken ct = default);
}
