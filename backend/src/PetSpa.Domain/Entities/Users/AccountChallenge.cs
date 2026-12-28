using PetSpa.Domain.Enums;

namespace PetSpa.Domain.Entities;

// Mã xác minh dùng một lần (8 chữ số) cho đặt lại mật khẩu và kích hoạt hồ sơ vãng lai.
// Chỉ lưu HMAC (CodeDigest), không bao giờ lưu mã thô.
public class AccountChallenge
{
    public Guid ChallengeId { get; set; }
    public AccountChallengePurpose Purpose { get; set; }
    public AccountChallengeSubjectType SubjectType { get; set; }
    public Guid? CustomerId { get; set; }
    public Guid? StaffId { get; set; }
    public Guid IssuedByUserId { get; set; }
    public Guid? UserId { get; set; }
    public int? SessionVersion { get; set; }
    public string PhoneDigest { get; set; } = string.Empty;
    public string CodeDigest { get; set; } = string.Empty;
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public int FailedAttempts { get; set; }
    public DateTimeOffset? ConsumedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}

