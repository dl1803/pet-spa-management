using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.Auth;

// Nhóm Auth (Backend-Conventions 3.2): đăng ký, thông tin cá nhân, khách vãng lai.
public sealed class AccountService(IAccountRepository accounts, IAccountAuditLogger audit)
{
    // FR-ACC-01: Role luôn là Customer do adapter đặt, không nhận từ client.
    public Task<Guid> RegisterAsync(
        string userName, string fullName, string password, string? email, CancellationToken ct = default) =>
        accounts.CreateCustomerAccountAsync(
            PhoneNumber.Normalize(userName), fullName.Trim(), NormalizeEmail(email), password, ct);

    // FR-ACC-03: tài khoản lấy từ token, không nhận id từ client (BR-16).
    public async Task<MeProfile> GetMeAsync(CurrentUser user, CancellationToken ct = default) =>
        await accounts.GetMeAsync(user.UserId, ct) ?? throw new BusinessException(ErrorCodes.Unauthenticated);

    public async Task UpdateMeAsync(
        CurrentUser user, string? fullName, string? phone, string? email, CancellationToken ct = default)
    {
        switch (user.Role)
        {
            case UserRole.Customer:
                await accounts.UpdateCustomerProfileAsync(
                    user.UserId,
                    RequireFullName(fullName),
                    phone is null ? null : PhoneNumber.Normalize(phone),
                    NormalizeEmail(email),
                    ct);
                break;
            case UserRole.Staff:
                // phone và email chỉ áp dụng cho khách hàng (API-Notes mục 8 #10).
                await accounts.UpdateStaffFullNameAsync(user.UserId, RequireFullName(fullName), ct);
                break;
            // Manager: AppUser không có họ tên nên không có gì để cập nhật.
        }
    }

    // FR-ACC-04 (BR-01): khách vãng lai không có tài khoản đăng nhập.
    public Task<Guid> CreateWalkInAsync(string fullName, string phone, CancellationToken ct = default) =>
        accounts.CreateWalkInAsync(fullName.Trim(), PhoneNumber.Normalize(phone), ct);

    // FR-ACC-04: lễ tân tìm mọi khách. FR-BOOK-07: quản lý chỉ nhận khách đang bị khóa tự đặt lịch.
    // Policy ở API đã giới hạn người gọi là lễ tân hoặc quản lý.
    public async Task<PagedResult<CustomerSummary>> SearchCustomersAsync(
        CurrentUser user, string? search, int page, int pageSize, CancellationToken ct = default)
    {
        if (user.Role == UserRole.Customer) throw new BusinessException(ErrorCodes.Forbidden);

        var term = PhoneNumber.Normalize(search);
        return await accounts.SearchCustomersAsync(
            term.Length == 0 ? null : term, user.Role == UserRole.Manager, page, pageSize, ct);
    }

    // C1: Danh bạ khách hàng dành riêng cho quản lý.
    public async Task<PagedResult<CustomerDetail>> GetCustomerDirectoryAsync(
        CurrentUser user,
        string? search,
        CustomerAccountStatus? accountStatus,
        bool? isBookingLocked,
        int page,
        int pageSize,
        CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        var trimmed = string.IsNullOrWhiteSpace(search) ? null : search.Trim();
        var normalizedPhone = trimmed is null ? null : PhoneNumber.Normalize(trimmed);
        if (string.IsNullOrEmpty(normalizedPhone)) normalizedPhone = null;

        return await accounts.GetCustomerDirectoryAsync(
            trimmed, normalizedPhone, accountStatus, isBookingLocked, page, pageSize, ct);
    }

    // C2: Chi tiết khách hàng dành riêng cho quản lý.
    public async Task<CustomerDetail> GetCustomerDetailAsync(
        CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        return await accounts.GetCustomerDetailAsync(customerId, ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);
    }

    // FR-BOOK-07 (BR-15): chỉ quản lý gỡ khóa. Gỡ khóa chỉ đặt Customer.IsBookingLocked = false; luồng đặt lịch
    // chỉ đọc cờ này nên khách đặt lại được ngay. Lịch sử vắng mặt giữ nguyên.
    public async Task UnlockBookingAsync(CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        switch (await accounts.UnlockBookingAsync(customerId, ct))
        {
            case UnlockBookingResult.Unlocked:
                audit.Log(new AccountAuditEntry(
                    "CustomerBookingUnlocked",
                    user.UserId,
                    "Customer",
                    customerId,
                    "BookingLocked=true",
                    "BookingLocked=false"));
                break;
            case UnlockBookingResult.NotFound:
                throw new BusinessException(ErrorCodes.NotFound);
            case UnlockBookingResult.NotLocked:
                throw new BusinessException(ErrorCodes.CustomerNotLocked);
        }
    }

    // B1: Khóa đăng nhập khách hàng (chỉ Manager). Không đụng IsBookingLocked, lịch hẹn hay thanh toán.
    public async Task DeactivateCustomerAsync(CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        var change = await accounts.DeactivateCustomerAsync(customerId, ct);
        if (change.Changed)
        {
            audit.Log(new AccountAuditEntry(
                "CustomerDeactivated",
                user.UserId,
                "Customer",
                customerId,
                $"Active,sv={change.PreviousSessionVersion}",
                $"Disabled,sv={change.NewSessionVersion}"));
        }
    }

    // B2: Mở lại đăng nhập khách hàng (chỉ Manager). Giữ nguyên SessionVersion và IsBookingLocked.
    public async Task ActivateCustomerAsync(CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        var change = await accounts.ActivateCustomerAsync(customerId, ct);
        if (change.Changed)
        {
            audit.Log(new AccountAuditEntry(
                "CustomerActivated",
                user.UserId,
                "Customer",
                customerId,
                $"Disabled,sv={change.PreviousSessionVersion}",
                $"Active,sv={change.NewSessionVersion}"));
        }
    }

    // fullName bắt buộc với khách hàng và nhân viên; quản lý bỏ qua (API-Notes mục 8 #10).
    private static string RequireFullName(string? fullName) =>
        string.IsNullOrWhiteSpace(fullName)
            ? throw new BusinessException(ErrorCodes.ValidationError, "Vui lòng nhập họ tên.")
            : fullName.Trim();

    private static string? NormalizeEmail(string? email) =>
        string.IsNullOrWhiteSpace(email) ? null : email.Trim();
}
