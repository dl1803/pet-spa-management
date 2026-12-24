using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.Auth;

// Xử lý nghiệp vụ A1–A5: đổi mật khẩu, cấp mã một lần (đặt lại & kích hoạt vãng lai), hoàn tất bằng mã.
public sealed class AccountChallengeService(IAccountChallengeRepository challenges)
{
    public Task ChangePasswordAsync(
        CurrentUser user,
        string currentPassword,
        string newPassword,
        string confirmPassword,
        CancellationToken ct = default)
    {
        if (user.Role == UserRole.Manager)
            throw new BusinessException(ErrorCodes.Forbidden);

        ValidateNewPassword(newPassword, confirmPassword);
        return challenges.ChangePasswordAsync(user.UserId, currentPassword, newPassword, ct);
    }

    public Task<IssuedAccountCode> IssueCustomerResetCodeAsync(
        CurrentUser actor,
        Guid customerId,
        bool identityVerified,
        CancellationToken ct = default)
    {
        EnsureManagerVerified(actor, identityVerified);
        return challenges.IssueCustomerResetCodeAsync(actor.UserId, customerId, ct);
    }

    public Task<IssuedAccountCode> IssueStaffResetCodeAsync(
        CurrentUser actor,
        Guid staffId,
        bool identityVerified,
        CancellationToken ct = default)
    {
        EnsureManagerVerified(actor, identityVerified);
        return challenges.IssueStaffResetCodeAsync(actor.UserId, staffId, ct);
    }

    public Task<IssuedAccountCode> IssueCustomerActivationCodeAsync(
        CurrentUser actor,
        Guid customerId,
        bool identityVerified,
        CancellationToken ct = default)
    {
        EnsureManagerVerified(actor, identityVerified);
        return challenges.IssueCustomerActivationCodeAsync(actor.UserId, customerId, ct);
    }

    public Task CompleteAccountActionAsync(
        string userName,
        AccountChallengeSubjectType subjectType,
        AccountChallengePurpose purpose,
        string code,
        string newPassword,
        string confirmPassword,
        CancellationToken ct = default)
    {
        if (subjectType == AccountChallengeSubjectType.Staff && purpose == AccountChallengePurpose.Activate)
            throw new BusinessException(ErrorCodes.ValidationError, "Không hỗ trợ kích hoạt hồ sơ nhân viên bằng mã.");

        var normalized = PhoneNumber.Normalize(userName);
        if (!PhoneNumber.IsValid(normalized))
            throw new BusinessException(ErrorCodes.ValidationError, "Số điện thoại không đúng định dạng.");

        if (!IsValidCode(code))
            throw new BusinessException(ErrorCodes.ValidationError, "Mã xác minh phải gồm đúng 8 chữ số.");

        ValidateNewPassword(newPassword, confirmPassword);

        return challenges.CompleteAccountActionAsync(normalized, subjectType, purpose, code, newPassword, ct);
    }

    private static void EnsureManagerVerified(CurrentUser actor, bool identityVerified)
    {
        if (actor.Role != UserRole.Manager)
            throw new BusinessException(ErrorCodes.Forbidden);

        if (!identityVerified)
            throw new BusinessException(ErrorCodes.ValidationError, "Cần xác minh danh tính trực tiếp trước khi cấp mã.");
    }

    private static void ValidateNewPassword(string newPassword, string confirmPassword)
    {
        if (!PasswordPolicy.IsValid(newPassword))
            throw new BusinessException(ErrorCodes.ValidationError, PasswordPolicy.RequirementMessage);

        if (!string.Equals(newPassword, confirmPassword, StringComparison.Ordinal))
            throw new BusinessException(ErrorCodes.ValidationError, "Mật khẩu xác nhận không khớp.");
    }

    public static bool IsValidCode(string? code) =>
        code is { Length: 8 } && code.All(char.IsAsciiDigit);
}

