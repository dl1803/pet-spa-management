namespace PetSpa.Application.Ports;

// Nhật ký sự kiện bảo mật/quản trị dùng chung giữa nhóm A (Khôi) và nhóm B (Vương).
// Tuyệt đối không truyền mã xác minh, mật khẩu hoặc token vào trước/sau trạng thái.
public sealed record AccountAuditEntry(
    string Action,
    Guid? ActorUserId,
    string TargetType,
    Guid TargetId,
    string? PreviousState,
    string? NewState);

public interface IAccountAuditLogger
{
    void Log(AccountAuditEntry entry);
}

