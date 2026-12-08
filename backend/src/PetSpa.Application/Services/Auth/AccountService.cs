using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.Auth;

// Nhóm Auth (Backend-Conventions 3.2): đăng ký, thông tin cá nhân, khách vãng lai.
public sealed class AccountService(IAccountRepository accounts, INoShowStatisticsRepository noShows)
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
            term.Length == 0 ? null : term, false, page, pageSize, ct);
    }

    public async Task<CustomerPage> ListCustomersForManagerAsync(
        CurrentUser user, CustomerListFilter filter, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        var normalizedSearch = string.IsNullOrWhiteSpace(filter.Search) ? null : filter.Search.Trim();
        var cleanFilter = filter with { Search = normalizedSearch };

        var paged = await accounts.ListCustomersForManagerAsync(cleanFilter, ct);
        var counts = await accounts.GetCustomerCountsAsync(ct);

        return new CustomerPage(paged.Items, paged.Page, paged.PageSize, paged.Total, counts);
    }

    public async Task<CustomerDetail> GetCustomerDetailAsync(
        CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        var detail = await accounts.GetCustomerDetailAsync(customerId, ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        var windowDays = await noShows.GetWindowDaysAsync(ct);
        var noShowCountInWindow = await noShows.CountNoShowsSinceAsync(
            customerId, DateTimeOffset.UtcNow.AddDays(-windowDays), ct);

        return detail with
        {
            NoShowCountInWindow = noShowCountInWindow,
            NoShowWindowDays = windowDays,
        };
    }

    // FR-BOOK-07 (BR-15): chỉ quản lý gỡ khóa. Gỡ khóa chỉ đặt Customer.IsBookingLocked = false; luồng đặt lịch
    // chỉ đọc cờ này nên khách đặt lại được ngay. Lịch sử vắng mặt giữ nguyên.
    public async Task UnlockBookingAsync(CurrentUser user, Guid customerId, CancellationToken ct = default)
    {
        if (user.Role != UserRole.Manager) throw new BusinessException(ErrorCodes.Forbidden);

        switch (await accounts.UnlockBookingAsync(customerId, ct))
        {
            case UnlockBookingResult.NotFound:
                throw new BusinessException(ErrorCodes.NotFound);
            case UnlockBookingResult.NotLocked:
                throw new BusinessException(ErrorCodes.CustomerNotLocked);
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
