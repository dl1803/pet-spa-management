using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Domain.Enums;
using PetSpa.Domain.Exceptions;
using PetSpa.Infrastructure.Identity;

namespace PetSpa.Infrastructure.Persistence.Repositories;

// Adapter xử lý A1–A5: đổi mật khẩu, cấp mã một lần (HMAC-SHA256), đặt lại mật khẩu và kích hoạt hồ sơ vãng lai.
// Thứ tự khóa thống nhất trên toàn bộ giao dịch để tránh deadlock (40P01):
//   Customer / Staff -> AppUser -> AccountChallenge -> RefreshToken
public sealed class AccountChallengeRepository(
    UserManager<AppUser> userManager,
    AppDbContext db,
    AccountChallengeOptions options,
    IAccountAuditLogger audit) : IAccountChallengeRepository
{
    private DbSet<AccountChallenge> Challenges => db.Set<AccountChallenge>();
    private DbSet<RefreshToken> RefreshTokens => db.Set<RefreshToken>();

    public async Task ChangePasswordAsync(
        Guid userId,
        string currentPassword,
        string newPassword,
        CancellationToken ct = default)
    {
        // Đọc vai trò không khóa để xác định bảng đích (Customer/Staff) cần khóa trước AppUser.
        var userMeta = await db.Users.AsNoTracking()
            .Where(u => u.Id == userId)
            .Select(u => new { u.Id, u.Role, u.IsActive })
            .FirstOrDefaultAsync(ct);

        if (userMeta is null || !userMeta.IsActive)
            throw new BusinessException(ErrorCodes.Unauthenticated);

        if (userMeta.Role == UserRole.Manager)
            throw new BusinessException(ErrorCodes.Forbidden);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer / Staff -> AppUser -> AccountChallenge -> RefreshToken
        if (userMeta.Role == UserRole.Customer)
        {
            await db.Set<Customer>()
                .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"UserId\" = {userId} FOR UPDATE")
                .AsNoTracking()
                .FirstOrDefaultAsync(ct);
        }
        else if (userMeta.Role == UserRole.Staff)
        {
            var lockedStaff = await db.Set<Staff>()
                .FromSqlInterpolated($"SELECT * FROM \"Staff\" WHERE \"UserId\" = {userId} FOR UPDATE")
                .AsNoTracking()
                .FirstOrDefaultAsync(ct);
            if (lockedStaff is null || lockedStaff.StaffRole is not (StaffRole.Receptionist or StaffRole.SpaStaff))
                throw new BusinessException(ErrorCodes.Forbidden);
        }

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {userId} FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (user is null || !user.IsActive)
            throw new BusinessException(ErrorCodes.Unauthenticated);

        if (user.Role != userMeta.Role || user.Role == UserRole.Manager)
            throw new BusinessException(ErrorCodes.Forbidden);

        // Xác minh mật khẩu cũ TRƯỚC khi kiểm tra trùng mật khẩu.
        if (!await userManager.CheckPasswordAsync(user, currentPassword))
            throw new BusinessException(ErrorCodes.CurrentPasswordInvalid);

        if (string.Equals(currentPassword, newPassword, StringComparison.Ordinal))
            throw new BusinessException(ErrorCodes.PasswordReused);

        var previousVersion = user.SessionVersion;
        var changeResult = await userManager.ChangePasswordAsync(user, currentPassword, newPassword);
        if (!changeResult.Succeeded)
            throw ToIdentityPasswordException(changeResult);

        user.SessionVersion += 1;
        await db.SaveChangesAsync(ct);

        var now = DateTimeOffset.UtcNow;
        await RevokePendingForUserInternalAsync(user.Id, now, ct);
        await RevokeAllRefreshTokensAsync(user.Id, now, ct);

        await transaction.CommitAsync(ct);

        audit.Log(new AccountAuditEntry(
            "PasswordChanged",
            user.Id,
            user.Role.ToString(),
            user.Id,
            $"sv={previousVersion}",
            $"sv={user.SessionVersion}"));
    }

    public async Task<IssuedAccountCode> IssueCustomerResetCodeAsync(
        Guid actorUserId,
        Guid customerId,
        CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer -> AppUser -> AccountChallenge
        var customer = await db.Set<Customer>()
            .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"CustomerId\" = {customerId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        if (customer.UserId is null)
            throw new BusinessException(ErrorCodes.AccountNotLinked);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {customer.UserId.Value} FOR UPDATE")
            .AsNoTracking()
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Customer)
            throw new BusinessException(ErrorCodes.NotFound);

        if (!user.IsActive)
            throw new BusinessException(ErrorCodes.AccountDisabled);

        var normalizedPhone = PhoneNumber.Normalize(customer.Phone);
        if (!PhoneNumber.IsValid(normalizedPhone) || !string.Equals(PhoneNumber.Normalize(user.UserName), normalizedPhone, StringComparison.Ordinal))
            throw new BusinessException(ErrorCodes.ValidationError, "Số điện thoại của hồ sơ không khớp với tên đăng nhập.");

        var now = DateTimeOffset.UtcNow;
        await Challenges
            .Where(c => c.SubjectType == AccountChallengeSubjectType.Customer
                        && c.CustomerId == customer.CustomerId
                        && c.Purpose == AccountChallengePurpose.ResetPassword
                        && c.ConsumedAt == null
                        && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);

        var code = Generate8DigitCode();
        var expiresAt = now.AddMinutes(options.CodeTtlMinutes);

        Challenges.Add(new AccountChallenge
        {
            ChallengeId = Guid.NewGuid(),
            Purpose = AccountChallengePurpose.ResetPassword,
            SubjectType = AccountChallengeSubjectType.Customer,
            CustomerId = customer.CustomerId,
            StaffId = null,
            IssuedByUserId = actorUserId,
            UserId = user.Id,
            SessionVersion = user.SessionVersion,
            PhoneDigest = ComputePhoneDigest(normalizedPhone),
            CodeDigest = ComputeCodeDigest(AccountChallengePurpose.ResetPassword, AccountChallengeSubjectType.Customer, customer.CustomerId, normalizedPhone, code),
            CreatedAt = now,
            ExpiresAt = expiresAt,
            FailedAttempts = 0,
        });

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        audit.Log(new AccountAuditEntry(
            "ResetCodeIssued",
            actorUserId,
            "Customer",
            customer.CustomerId,
            null,
            $"expiresAt={expiresAt:O}"));

        return new IssuedAccountCode(code, expiresAt);
    }

    public async Task<IssuedAccountCode> IssueStaffResetCodeAsync(
        Guid actorUserId,
        Guid staffId,
        CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Staff -> AppUser -> AccountChallenge
        var staff = await db.Set<Staff>()
            .FromSqlInterpolated($"SELECT * FROM \"Staff\" WHERE \"StaffId\" = {staffId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        if (staff.StaffRole is not (StaffRole.Receptionist or StaffRole.SpaStaff))
            throw new BusinessException(ErrorCodes.Forbidden);

        var user = await db.Users
            .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {staff.UserId} FOR UPDATE")
            .AsNoTracking()
            .FirstOrDefaultAsync(ct);

        if (user is null || user.Role != UserRole.Staff)
            throw new BusinessException(ErrorCodes.NotFound);

        if (!user.IsActive)
            throw new BusinessException(ErrorCodes.AccountDisabled);

        var normalizedPhone = PhoneNumber.Normalize(user.UserName);
        if (!PhoneNumber.IsValid(normalizedPhone))
            throw new BusinessException(ErrorCodes.ValidationError, "Số điện thoại đăng nhập của nhân viên không hợp lệ.");

        var now = DateTimeOffset.UtcNow;
        await Challenges
            .Where(c => c.SubjectType == AccountChallengeSubjectType.Staff
                        && c.StaffId == staff.StaffId
                        && c.Purpose == AccountChallengePurpose.ResetPassword
                        && c.ConsumedAt == null
                        && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);

        var code = Generate8DigitCode();
        var expiresAt = now.AddMinutes(options.CodeTtlMinutes);

        Challenges.Add(new AccountChallenge
        {
            ChallengeId = Guid.NewGuid(),
            Purpose = AccountChallengePurpose.ResetPassword,
            SubjectType = AccountChallengeSubjectType.Staff,
            CustomerId = null,
            StaffId = staff.StaffId,
            IssuedByUserId = actorUserId,
            UserId = user.Id,
            SessionVersion = user.SessionVersion,
            PhoneDigest = ComputePhoneDigest(normalizedPhone),
            CodeDigest = ComputeCodeDigest(AccountChallengePurpose.ResetPassword, AccountChallengeSubjectType.Staff, staff.StaffId, normalizedPhone, code),
            CreatedAt = now,
            ExpiresAt = expiresAt,
            FailedAttempts = 0,
        });

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        audit.Log(new AccountAuditEntry(
            "ResetCodeIssued",
            actorUserId,
            "Staff",
            staff.StaffId,
            null,
            $"expiresAt={expiresAt:O}"));

        return new IssuedAccountCode(code, expiresAt);
    }

    public async Task<IssuedAccountCode> IssueCustomerActivationCodeAsync(
        Guid actorUserId,
        Guid customerId,
        CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer -> AccountChallenge
        var customer = await db.Set<Customer>()
            .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"CustomerId\" = {customerId} FOR UPDATE")
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.NotFound);

        if (customer.UserId is not null)
            throw new BusinessException(ErrorCodes.AccountAlreadyLinked);

        var normalizedPhone = PhoneNumber.Normalize(customer.Phone);
        if (!PhoneNumber.IsValid(normalizedPhone))
            throw new BusinessException(ErrorCodes.ValidationError, "Số điện thoại của hồ sơ khách vãng lai không hợp lệ.");

        var normalizedUserName = userManager.NormalizeName(normalizedPhone);
        if (await db.Users.AsNoTracking().AnyAsync(u => u.NormalizedUserName == normalizedUserName, ct))
            throw new BusinessException(ErrorCodes.DuplicateContact);

        var now = DateTimeOffset.UtcNow;
        await Challenges
            .Where(c => c.SubjectType == AccountChallengeSubjectType.Customer
                        && c.CustomerId == customer.CustomerId
                        && c.Purpose == AccountChallengePurpose.Activate
                        && c.ConsumedAt == null
                        && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);

        var code = Generate8DigitCode();
        var expiresAt = now.AddMinutes(options.CodeTtlMinutes);

        Challenges.Add(new AccountChallenge
        {
            ChallengeId = Guid.NewGuid(),
            Purpose = AccountChallengePurpose.Activate,
            SubjectType = AccountChallengeSubjectType.Customer,
            CustomerId = customer.CustomerId,
            StaffId = null,
            IssuedByUserId = actorUserId,
            UserId = null,
            SessionVersion = null,
            PhoneDigest = ComputePhoneDigest(normalizedPhone),
            CodeDigest = ComputeCodeDigest(AccountChallengePurpose.Activate, AccountChallengeSubjectType.Customer, customer.CustomerId, normalizedPhone, code),
            CreatedAt = now,
            ExpiresAt = expiresAt,
            FailedAttempts = 0,
        });

        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);

        audit.Log(new AccountAuditEntry(
            "ActivationCodeIssued",
            actorUserId,
            "Customer",
            customer.CustomerId,
            "WalkIn",
            $"expiresAt={expiresAt:O}"));

        return new IssuedAccountCode(code, expiresAt);
    }

    public async Task CompleteAccountActionAsync(
        string normalizedUserName,
        AccountChallengeSubjectType subjectType,
        AccountChallengePurpose purpose,
        string code,
        string newPassword,
        CancellationToken ct = default)
    {
        var phoneDigest = ComputePhoneDigest(normalizedUserName);
        var now = DateTimeOffset.UtcNow;

        // Đọc metadata challenge mới nhất KHÔNG khóa để biết CustomerId/StaffId/UserId cần khóa trước.
        var candidate = await Challenges.AsNoTracking()
            .Where(c => c.PhoneDigest == phoneDigest
                        && c.SubjectType == subjectType
                        && c.Purpose == purpose
                        && c.ConsumedAt == null
                        && c.RevokedAt == null)
            .OrderByDescending(c => c.CreatedAt)
            .Select(c => new { c.ChallengeId, c.CustomerId, c.StaffId, c.UserId })
            .FirstOrDefaultAsync(ct)
            ?? throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Thứ tự khóa chuẩn: Customer / Staff -> AppUser -> AccountChallenge -> RefreshToken
        Customer? lockedCustomer = null;
        Staff? lockedStaff = null;
        AppUser? lockedUser = null;

        if (subjectType == AccountChallengeSubjectType.Customer)
        {
            if (candidate.CustomerId is null)
                throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);

            lockedCustomer = await db.Set<Customer>()
                .FromSqlInterpolated($"SELECT * FROM \"Customer\" WHERE \"CustomerId\" = {candidate.CustomerId.Value} FOR UPDATE")
                .FirstOrDefaultAsync(ct);
        }
        else
        {
            if (candidate.StaffId is null)
                throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);

            lockedStaff = await db.Set<Staff>()
                .FromSqlInterpolated($"SELECT * FROM \"Staff\" WHERE \"StaffId\" = {candidate.StaffId.Value} FOR UPDATE")
                .FirstOrDefaultAsync(ct);
        }

        if (purpose == AccountChallengePurpose.ResetPassword && candidate.UserId is not null)
        {
            lockedUser = await db.Users
                .FromSqlInterpolated($"SELECT * FROM \"AppUser\" WHERE \"UserId\" = {candidate.UserId.Value} FOR UPDATE")
                .FirstOrDefaultAsync(ct);
        }

        // Sau khi giữ khóa đích theo thứ tự chuẩn, mới khóa đúng dòng AccountChallenge và kiểm tra lại trạng thái.
        var challenge = await Challenges
            .FromSqlInterpolated($@"
                SELECT * FROM ""AccountChallenge""
                WHERE ""ChallengeId"" = {candidate.ChallengeId}
                  AND ""ConsumedAt"" IS NULL
                  AND ""RevokedAt"" IS NULL
                FOR UPDATE")
            .FirstOrDefaultAsync(ct);

        if (challenge is null
            || challenge.PhoneDigest != phoneDigest
            || challenge.SubjectType != subjectType
            || challenge.Purpose != purpose
            || challenge.ExpiresAt <= now
            || challenge.FailedAttempts >= options.MaxFailedAttempts)
        {
            if (challenge is not null && challenge.ExpiresAt <= now && challenge.RevokedAt is null)
            {
                challenge.RevokedAt = now;
                await db.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
        }

        var targetId = challenge.SubjectType == AccountChallengeSubjectType.Customer
            ? challenge.CustomerId!.Value
            : challenge.StaffId!.Value;

        var expectedDigest = ComputeCodeDigest(purpose, subjectType, targetId, normalizedUserName, code);
        if (!FixedTimeEqualsHex(challenge.CodeDigest, expectedDigest))
        {
            challenge.FailedAttempts += 1;
            if (challenge.FailedAttempts >= options.MaxFailedAttempts)
                challenge.RevokedAt = now;

            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
        }

        if (purpose == AccountChallengePurpose.ResetPassword)
        {
            var resetAudit = await CompleteResetPasswordAsync(challenge, lockedCustomer, lockedStaff, lockedUser, normalizedUserName, newPassword, now, ct);
            await transaction.CommitAsync(ct);
            audit.Log(resetAudit);
            return;
        }

        AccountAuditEntry activationAudit;
        try
        {
            activationAudit = await CompleteActivationAsync(challenge, lockedCustomer, normalizedUserName, newPassword, now, ct);
            await transaction.CommitAsync(ct);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            await transaction.RollbackAsync(ct);
            throw new BusinessException(ErrorCodes.DuplicateContact);
        }

        audit.Log(activationAudit);
    }

    public Task RevokePendingForCustomerAsync(Guid customerId, CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        return Challenges
            .Where(c => c.CustomerId == customerId && c.ConsumedAt == null && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);
    }

    public Task RevokePendingForStaffAsync(Guid staffId, CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        return Challenges
            .Where(c => c.StaffId == staffId && c.ConsumedAt == null && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);
    }

    public Task RevokePendingForUserAsync(Guid userId, CancellationToken ct = default) =>
        RevokePendingForUserInternalAsync(userId, DateTimeOffset.UtcNow, ct);

    private async Task<AccountAuditEntry> CompleteResetPasswordAsync(
        AccountChallenge challenge,
        Customer? customer,
        Staff? staff,
        AppUser? user,
        string normalizedUserName,
        string newPassword,
        DateTimeOffset now,
        CancellationToken ct)
    {
        if (challenge.UserId is null
            || challenge.SessionVersion is null
            || user is null
            || !user.IsActive
            || user.Id != challenge.UserId.Value
            || user.SessionVersion != challenge.SessionVersion.Value
            || !string.Equals(PhoneNumber.Normalize(user.UserName), normalizedUserName, StringComparison.Ordinal))
        {
            throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
        }

        if (challenge.SubjectType == AccountChallengeSubjectType.Customer)
        {
            if (customer is null
                || customer.CustomerId != challenge.CustomerId
                || customer.UserId != user.Id
                || user.Role != UserRole.Customer
                || !string.Equals(PhoneNumber.Normalize(customer.Phone), normalizedUserName, StringComparison.Ordinal))
            {
                throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
            }
        }
        else
        {
            if (staff is null
                || staff.StaffId != challenge.StaffId
                || staff.UserId != user.Id
                || user.Role != UserRole.Staff
                || staff.StaffRole is not (StaffRole.Receptionist or StaffRole.SpaStaff))
            {
                throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
            }
        }

        // Sau khi xác minh mã đúng mới kiểm tra mật khẩu trùng; không tiêu thụ mã nếu mật khẩu không đạt.
        if (await userManager.CheckPasswordAsync(user, newPassword))
            throw new BusinessException(ErrorCodes.PasswordReused);

        var resetToken = await userManager.GeneratePasswordResetTokenAsync(user);
        var resetResult = await userManager.ResetPasswordAsync(user, resetToken, newPassword);
        if (!resetResult.Succeeded)
            throw ToIdentityPasswordException(resetResult);

        var previousVersion = user.SessionVersion;
        user.SessionVersion += 1;
        challenge.ConsumedAt = now;
        await db.SaveChangesAsync(ct);

        await RevokePendingForUserInternalAsync(user.Id, now, ct);
        await RevokeAllRefreshTokensAsync(user.Id, now, ct);

        return new AccountAuditEntry(
            "PasswordResetCompleted",
            user.Id,
            challenge.SubjectType.ToString(),
            challenge.CustomerId ?? challenge.StaffId ?? user.Id,
            $"sv={previousVersion}",
            $"sv={user.SessionVersion}");
    }

    private async Task<AccountAuditEntry> CompleteActivationAsync(
        AccountChallenge challenge,
        Customer? customer,
        string normalizedUserName,
        string newPassword,
        DateTimeOffset now,
        CancellationToken ct)
    {
        if (challenge.SubjectType != AccountChallengeSubjectType.Customer
            || challenge.CustomerId is null
            || customer is null
            || customer.CustomerId != challenge.CustomerId.Value
            || customer.UserId is not null
            || !string.Equals(PhoneNumber.Normalize(customer.Phone), normalizedUserName, StringComparison.Ordinal))
        {
            throw new BusinessException(ErrorCodes.CodeInvalidOrExpired);
        }

        var normalizedName = userManager.NormalizeName(normalizedUserName);
        if (await db.Users.AsNoTracking().AnyAsync(u => u.NormalizedUserName == normalizedName, ct))
            throw new BusinessException(ErrorCodes.DuplicateContact);

        var user = new AppUser
        {
            Id = Guid.NewGuid(),
            UserName = normalizedUserName,
            Role = UserRole.Customer,
            IsActive = true,
            SessionVersion = 0,
            CreatedAt = now,
        };

        var createResult = await userManager.CreateAsync(user, newPassword);
        if (!createResult.Succeeded)
        {
            if (createResult.Errors.Any(e => e.Code == "DuplicateUserName"))
                throw new BusinessException(ErrorCodes.DuplicateContact);
            throw ToIdentityPasswordException(createResult);
        }

        customer.UserId = user.Id;
        challenge.ConsumedAt = now;
        await db.SaveChangesAsync(ct);

        return new AccountAuditEntry(
            "WalkInActivated",
            user.Id,
            "Customer",
            customer.CustomerId,
            "WalkIn",
            "Active");
    }

    private Task RevokeAllRefreshTokensAsync(Guid userId, DateTimeOffset now, CancellationToken ct) =>
        RefreshTokens
            .Where(t => t.UserId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, (DateTimeOffset?)now), ct);

    private Task RevokePendingForUserInternalAsync(Guid userId, DateTimeOffset now, CancellationToken ct) =>
        Challenges
            .Where(c => c.UserId == userId && c.ConsumedAt == null && c.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.RevokedAt, (DateTimeOffset?)now), ct);

    private string ComputePhoneDigest(string normalizedPhone) =>
        ComputeHmac($"phone|{normalizedPhone}");

    private string ComputeCodeDigest(
        AccountChallengePurpose purpose,
        AccountChallengeSubjectType subjectType,
        Guid targetId,
        string normalizedPhone,
        string code) =>
        ComputeHmac($"code|{purpose}|{subjectType}|{targetId:D}|{normalizedPhone}|{code}");

    private string ComputeHmac(string payload)
    {
        var key = Encoding.UTF8.GetBytes(options.HmacSecret);
        var data = Encoding.UTF8.GetBytes(payload);
        return Convert.ToHexString(HMACSHA256.HashData(key, data));
    }

    private static string Generate8DigitCode() =>
        RandomNumberGenerator.GetInt32(0, 100_000_000).ToString("D8");

    private static bool FixedTimeEqualsHex(string a, string b)
    {
        var bytesA = Encoding.ASCII.GetBytes(a);
        var bytesB = Encoding.ASCII.GetBytes(b);
        return CryptographicOperations.FixedTimeEquals(bytesA, bytesB);
    }

    private static BusinessException ToIdentityPasswordException(IdentityResult result)
    {
        if (result.Errors.Any(e => e.Code.StartsWith("Password", StringComparison.Ordinal)))
            return new BusinessException(ErrorCodes.ValidationError, PasswordPolicy.RequirementMessage);

        return new BusinessException(ErrorCodes.ValidationError);
    }

    private static bool IsUniqueViolation(DbUpdateException ex) =>
        ex.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation };
}
