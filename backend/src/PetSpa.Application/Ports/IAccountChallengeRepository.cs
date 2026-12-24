using PetSpa.Domain.Enums;

namespace PetSpa.Application.Ports;

public sealed record IssuedAccountCode(string Code, DateTimeOffset ExpiresAt);

public interface IAccountChallengeRepository
{
    // A1: Đổi mật khẩu tài khoản hiện tại (Customer / Receptionist / SpaStaff).
    // Kiểm tra mật khẩu cũ trước lỗi trùng; tăng SessionVersion, hủy mã chờ và thu hồi refresh token trong một giao dịch.
    Task ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken ct = default);

    // A2: Quản lý cấp mã đặt lại mật khẩu cho Customer đã liên kết và đang hoạt động.
    Task<IssuedAccountCode> IssueCustomerResetCodeAsync(
        Guid actorUserId,
        Guid customerId,
        CancellationToken ct = default);

    // A3: Quản lý cấp mã đặt lại mật khẩu cho Staff (Receptionist / SpaStaff) đang hoạt động.
    Task<IssuedAccountCode> IssueStaffResetCodeAsync(
        Guid actorUserId,
        Guid staffId,
        CancellationToken ct = default);

    // A4: Quản lý cấp mã kích hoạt cho hồ sơ khách vãng lai (UserId == null).
    Task<IssuedAccountCode> IssueCustomerActivationCodeAsync(
        Guid actorUserId,
        Guid customerId,
        CancellationToken ct = default);

    // A5: Hoàn tất đặt lại mật khẩu hoặc kích hoạt hồ sơ vãng lai bằng mã 8 số.
    Task CompleteAccountActionAsync(
        string normalizedUserName,
        AccountChallengeSubjectType subjectType,
        AccountChallengePurpose purpose,
        string code,
        string newPassword,
        CancellationToken ct = default);

    // Helper dùng chung cho Vương (B1, B3) và PUT /me: hủy toàn bộ mã chờ của đối tượng.
    Task RevokePendingForCustomerAsync(Guid customerId, CancellationToken ct = default);
    Task RevokePendingForStaffAsync(Guid staffId, CancellationToken ct = default);
    Task RevokePendingForUserAsync(Guid userId, CancellationToken ct = default);
}

