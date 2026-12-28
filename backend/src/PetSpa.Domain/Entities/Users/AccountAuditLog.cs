namespace PetSpa.Domain.Entities;

// Nhật ký sự kiện bảo mật và quản trị tài khoản. Tuyệt đối không lưu mã xác minh, mật khẩu hoặc token.
public class AccountAuditLog
{
    public Guid AuditLogId { get; set; }
    public string Action { get; set; } = string.Empty;
    public Guid? ActorUserId { get; set; }
    public string TargetType { get; set; } = string.Empty;
    public Guid TargetId { get; set; }
    public string? PreviousState { get; set; }
    public string? NewState { get; set; }
    public string? TraceId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
