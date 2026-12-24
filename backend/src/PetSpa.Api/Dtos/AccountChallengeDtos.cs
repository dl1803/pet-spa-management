namespace PetSpa.Api.Dtos;

// A1: đổi mật khẩu của tài khoản đang đăng nhập.
public sealed record ChangePasswordRequest(
    string CurrentPassword,
    string NewPassword,
    string ConfirmPassword);

// A2, A3, A4: quản lý cấp mã sau khi xác minh trực tiếp tại quầy.
public sealed record IssueCodeRequest(bool IdentityVerified);

public sealed record IssueCodeResponse(string Code, DateTimeOffset ExpiresAt);

// A5: hoàn tất đặt lại mật khẩu hoặc kích hoạt hồ sơ vãng lai bằng mã 8 chữ số.
public sealed record CompleteAccountActionRequest(
    string UserName,
    string SubjectType,
    string Purpose,
    string Code,
    string NewPassword,
    string ConfirmPassword);

