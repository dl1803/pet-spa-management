using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using PetSpa.Application.Security;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Api.Security;

public static class RateLimitPolicies
{
    public const string Auth = "Auth";
    public const string Refresh = "Refresh";
    public const string Booking = "Booking";
    public const string PasswordChange = "PasswordChange";
    public const string IssueChallenge = "IssueChallenge";
    public const string CompleteAccountAction = "CompleteAccountAction";

    public static IServiceCollection AddPetSpaRateLimiting(this IServiceCollection services, IConfiguration config)
    {
        var limits = config.GetSection("RateLimit").Get<RateLimitOptions>() ?? new RateLimitOptions();
        if (limits.AuthPermitPerMinute <= 0
            || limits.RefreshPermitPerMinute <= 0
            || limits.BookingPermitPerMinute <= 0
            || limits.PasswordChangePermitPer15Minutes <= 0
            || limits.IssueChallengePermitPer15Minutes <= 0
            || limits.CompleteAccountActionPermitPer15Minutes <= 0)
            throw new InvalidOperationException("Các cấu hình giới hạn tần suất (RateLimit__*) phải lớn hơn 0.");

        services.AddRateLimiter(options =>
        {
            options.OnRejected = (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    var seconds = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds));
                    context.HttpContext.Response.Headers.RetryAfter = seconds.ToString(System.Globalization.CultureInfo.InvariantCulture);
                }

                throw new BusinessException(ErrorCodes.RateLimited);
            };

            options.AddPolicy(Auth, context => RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(context),
                _ => FixedWindow(limits.AuthPermitPerMinute, TimeSpan.FromMinutes(1))));

            options.AddPolicy(Refresh, context => RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(context),
                _ => FixedWindow(limits.RefreshPermitPerMinute, TimeSpan.FromMinutes(1))));

            options.AddPolicy(Booking, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirst(TokenClaims.UserId)?.Value ?? GetClientIp(context),
                _ => FixedWindow(limits.BookingPermitPerMinute, TimeSpan.FromMinutes(1))));

            options.AddPolicy(PasswordChange, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirst(TokenClaims.UserId)?.Value ?? GetClientIp(context),
                _ => FixedWindow(limits.PasswordChangePermitPer15Minutes, TimeSpan.FromMinutes(15))));

            options.AddPolicy(IssueChallenge, context =>
                RateLimitPartition.GetFixedWindowLimiter(
                    BuildIssueChallengePartitionKey(context),
                    _ => FixedWindow(limits.IssueChallengePermitPer15Minutes, TimeSpan.FromMinutes(15))));

            options.AddPolicy(CompleteAccountAction, context => RateLimitPartition.GetFixedWindowLimiter(
                GetClientIp(context),
                _ => FixedWindow(limits.CompleteAccountActionPermitPer15Minutes, TimeSpan.FromMinutes(15))));
        });

        return services;
    }

    private static FixedWindowRateLimiterOptions FixedWindow(int permitLimit, TimeSpan window) => new()
    {
        PermitLimit = permitLimit,
        Window = window,
        QueueLimit = 0,
    };

    // Chuẩn hóa key bằng controller/action ổn định và GUID dạng canonical ("N")
    // để chặn bypass giới hạn tần suất qua trailing slash hoặc khác định dạng Guid (D/N/B/P/X).
    public static string BuildIssueChallengePartitionKey(HttpContext context)
    {
        var controller = context.Request.RouteValues["controller"]?.ToString()?.ToLowerInvariant() ?? "unknown";
        var action = context.Request.RouteValues["action"]?.ToString()?.ToLowerInvariant() ?? "unknown";
        var targetId = Guid.TryParse(context.Request.RouteValues["id"]?.ToString(), out var guid)
            ? guid.ToString("N")
            : "unknown";
        return $"{controller}:{action}:{targetId}";
    }

    private static string GetClientIp(HttpContext context) =>
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
}
