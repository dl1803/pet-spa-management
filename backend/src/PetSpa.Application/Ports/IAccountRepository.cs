using PetSpa.Application.Common;
using PetSpa.Domain.Enums;

namespace PetSpa.Application.Ports;

// Hồ sơ của chính người gọi. StaffRole chỉ có khi Role = Staff; Phone chỉ có với khách hàng.
public sealed record MeProfile(
    Guid UserId, string UserName, UserRole Role, StaffRole? StaffRole,
    string? FullName, string? Phone, string? Email);

public sealed record CustomerSummary(Guid CustomerId, string FullName, string Phone, string? Email, bool IsBookingLocked);

// Chi tiết khách hàng dành riêng cho quản lý (C1, C2).
public sealed record CustomerDetail(
    Guid CustomerId,
    string FullName,
    string Phone,
    string? Email,
    CustomerAccountStatus AccountStatus,
    bool IsBookingLocked,
    DateTimeOffset CreatedAt);

// Kết quả gỡ khóa quyền tự đặt lịch (FR-BOOK-07).
public enum UnlockBookingResult
{
    Unlocked,
    NotFound,
    NotLocked,
}

// Kết quả đổi trạng thái đăng nhập (B1, B2, B3, B4) phục vụ idempotency và nhật ký quản trị.
public sealed record AccountStateChangeResult(
    bool Changed,
    int PreviousSessionVersion,
    int NewSessionVersion);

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

    // Danh bạ khách hàng cho quản lý (C1): AsNoTracking + left join AppUser, phát hiện lỗi toàn vẹn.
    Task<PagedResult<CustomerDetail>> GetCustomerDirectoryAsync(
        string? search,
        string? normalizedPhoneSearch,
        CustomerAccountStatus? accountStatus,
        bool? isBookingLocked,
        int page,
        int pageSize,
        CancellationToken ct = default);

    // Chi tiết khách hàng cho quản lý (C2): trả null nếu không tồn tại; phát hiện lỗi toàn vẹn.
    Task<CustomerDetail?> GetCustomerDetailAsync(Guid customerId, CancellationToken ct = default);

    // Đặt Customer.IsBookingLocked = false bằng một câu cập nhật có điều kiện (chỉ khi đang bị khóa).
    // Không có khách -> NotFound; khách không bị khóa -> NotLocked.
    Task<UnlockBookingResult> UnlockBookingAsync(Guid customerId, CancellationToken ct = default);

    // B1: Vô hiệu hóa đăng nhập khách hàng (IsActive = false, tăng SessionVersion, hủy mã chờ & thu hồi phiên).
    // Không chạm IsBookingLocked, lịch hẹn hay thanh toán. Hồ sơ vãng lai -> ACCOUNT_NOT_LINKED.
    Task<AccountStateChangeResult> DeactivateCustomerAsync(Guid customerId, CancellationToken ct = default);

    // B2: Mở lại đăng nhập khách hàng (IsActive = true, giữ SessionVersion & IsBookingLocked, không cấp lại token cũ).
    // Hồ sơ vãng lai -> ACCOUNT_NOT_LINKED.
    Task<AccountStateChangeResult> ActivateCustomerAsync(Guid customerId, CancellationToken ct = default);
}
