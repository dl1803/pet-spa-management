using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Application.Services.Auth;

// UC-02 / SD-01: đăng nhập, làm mới token, đăng xuất qua port danh tính và token.
public sealed class AuthService(IIdentityTokenService identity)
{
    // Không tồn tại, IsActive = false hoặc sai mật khẩu đều trả cùng một lỗi, không nêu trường sai.
    // Log đăng nhập thất bại do ExceptionHandlingMiddleware ghi (ID 59), không ghi mật khẩu.
    public async Task<TokenPair> LoginAsync(string userName, string password, CancellationToken ct = default) =>
        await identity.AuthenticateAndIssueAsync(PhoneNumber.Normalize(userName), password, ct)
        ?? throw new BusinessException(ErrorCodes.Unauthenticated, "Thông tin đăng nhập không đúng.");

    // Token đã thu hồi/hết hạn/tài khoản vô hiệu hóa: RotateAsync trả null -> 401.
    public async Task<TokenPair> RefreshAsync(string refreshToken, CancellationToken ct = default) =>
        await identity.RotateAsync(refreshToken, ct) ?? throw new BusinessException(ErrorCodes.Unauthenticated);

    public Task LogoutAsync(string refreshToken, CancellationToken ct = default) =>
        identity.RevokeAsync(refreshToken, ct);
}
