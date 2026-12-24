using System.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using PetSpa.Application.Ports;
using PetSpa.Domain.Entities;
using PetSpa.Infrastructure.Persistence;

namespace PetSpa.Infrastructure.Identity;

// Ghi nhật ký cấu trúc và lưu bền vững vào bảng AccountAuditLog.
// Không bao giờ ghi mã xác minh, mật khẩu hoặc token.
public sealed class AccountAuditLogger(
    ILogger<AccountAuditLogger> logger,
    IServiceScopeFactory scopeFactory,
    IHttpContextAccessor httpContextAccessor) : IAccountAuditLogger
{
    public void Log(AccountAuditEntry entry)
    {
        var now = DateTimeOffset.UtcNow;
        var traceId = ResolveTraceId();

        logger.LogInformation(
            "Sự kiện tài khoản: Action={Action}, ActorUserId={ActorUserId}, TargetType={TargetType}, TargetId={TargetId}, PreviousState={PreviousState}, NewState={NewState}, TraceId={TraceId}, TimestampUtc={TimestampUtc}",
            entry.Action,
            entry.ActorUserId?.ToString() ?? "anonymous",
            entry.TargetType,
            entry.TargetId,
            entry.PreviousState ?? "none",
            entry.NewState ?? "none",
            traceId ?? "none",
            now);

        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            db.Set<AccountAuditLog>().Add(new AccountAuditLog
            {
                AuditLogId = Guid.NewGuid(),
                Action = Truncate(entry.Action, 100)!,
                ActorUserId = entry.ActorUserId,
                TargetType = Truncate(entry.TargetType, 50)!,
                TargetId = entry.TargetId,
                PreviousState = Truncate(entry.PreviousState, 200),
                NewState = Truncate(entry.NewState, 200),
                TraceId = Truncate(traceId, 100),
                CreatedAt = now,
            });
            db.SaveChanges();
        }
        catch (Exception ex)
        {
            // DB audit là best-effort sau khi giao dịch chính đã commit; không làm API trả 500 vì lỗi bảng audit.
            logger.LogError(
                ex,
                "Không thể lưu nhật ký tài khoản vào CSDL: Action={Action}, ActorUserId={ActorUserId}, TargetType={TargetType}, TargetId={TargetId}, TraceId={TraceId}",
                entry.Action,
                entry.ActorUserId?.ToString() ?? "anonymous",
                entry.TargetType,
                entry.TargetId,
                traceId ?? "none");
        }
    }

    private string? ResolveTraceId()
    {
        var traceId = httpContextAccessor.HttpContext?.TraceIdentifier;
        if (!string.IsNullOrWhiteSpace(traceId)) return traceId;
        return Activity.Current?.TraceId.ToString() ?? Activity.Current?.Id;
    }

    private static string? Truncate(string? value, int maxLength) =>
        value is null || value.Length <= maxLength ? value : value[..maxLength];
}
