using Microsoft.Extensions.Logging;
using PetSpa.Application.Ports;

namespace PetSpa.Infrastructure.Identity;

// Ghi nhật ký cấu trúc cho các sự kiện tài khoản. Không bao giờ ghi mã xác minh, mật khẩu hoặc token.
public sealed class AccountAuditLogger(ILogger<AccountAuditLogger> logger) : IAccountAuditLogger
{
    public void Log(AccountAuditEntry entry)
    {
        logger.LogInformation(
            "Sự kiện tài khoản: Action={Action}, ActorUserId={ActorUserId}, TargetType={TargetType}, TargetId={TargetId}, PreviousState={PreviousState}, NewState={NewState}, TimestampUtc={TimestampUtc}",
            entry.Action,
            entry.ActorUserId?.ToString() ?? "anonymous",
            entry.TargetType,
            entry.TargetId,
            entry.PreviousState ?? "none",
            entry.NewState ?? "none",
            DateTimeOffset.UtcNow);
    }
}

