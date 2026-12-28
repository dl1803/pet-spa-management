using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Services.Auth;
using PetSpa.Domain.Enums;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(
    AccountService accountService,
    AuthService authService,
    AccountChallengeService challengeService) : ControllerBase
{
    [HttpPost("register")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [EndpointSummary("Đăng ký tài khoản khách hàng")]
    [EndpointDescription("Role luôn là Customer; userName là số điện thoại, được chuẩn hóa trước khi lưu. Trùng thông tin liên hệ trả 409 DUPLICATE_CONTACT.")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request, CancellationToken ct)
    {
        var userId = await accountService.RegisterAsync(
            request.UserName, request.FullName, request.Password, request.Email, ct);
        return StatusCode(StatusCodes.Status201Created, new RegisterResponse(userId));
    }

    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [EndpointSummary("Đăng nhập")]
    [EndpointDescription("userName là số điện thoại. Sai thông tin hoặc tài khoản bị vô hiệu hóa đều trả 401 UNAUTHENTICATED.")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request, CancellationToken ct)
    {
        var tokens = await authService.LoginAsync(request.UserName, request.Password, ct);
        return Ok(tokens);
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Refresh)]
    [EndpointSummary("Làm mới token")]
    [EndpointDescription("Thu hồi refresh token cũ và cấp cặp token mới. Refresh token đã thu hồi bị gửi lại thì thu hồi mọi token của tài khoản.")]
    public async Task<IActionResult> Refresh([FromBody] RefreshRequest request, CancellationToken ct)
    {
        var tokens = await authService.RefreshAsync(request.RefreshToken, ct);
        return Ok(tokens);
    }

    [HttpPost("logout")]
    [Authorize]
    [EndpointSummary("Đăng xuất")]
    [EndpointDescription("Thu hồi refresh token được gửi lên.")]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest request, CancellationToken ct)
    {
        await authService.LogoutAsync(request.RefreshToken, ct);
        return NoContent();
    }

    [HttpPost("change-password")]
    [Authorize(Policy = AuthorizationPolicies.CustomerOrReceptionistOrSpaStaff)]
    [EnableRateLimiting(RateLimitPolicies.PasswordChange)]
    [EndpointSummary("Đổi mật khẩu tài khoản hiện tại")]
    [EndpointDescription("Áp dụng cho Customer, Receptionist và SpaStaff. Xác minh mật khẩu hiện tại, tăng SessionVersion, hủy mã chờ và thu hồi toàn bộ refresh token. Sai mật khẩu cũ trả 400 CURRENT_PASSWORD_INVALID.")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequest request, CancellationToken ct)
    {
        await challengeService.ChangePasswordAsync(
            User.ToCurrentUser(),
            request.CurrentPassword,
            request.NewPassword,
            request.ConfirmPassword,
            ct);
        return NoContent();
    }

    [HttpPost("complete-account-action")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.CompleteAccountAction)]
    [EndpointSummary("Hoàn tất đặt lại mật khẩu hoặc kích hoạt hồ sơ vãng lai bằng mã 8 chữ số")]
    [EndpointDescription("Công khai, yêu cầu mã xác minh một lần do quản lý cấp tại quầy (hiệu lực 15 phút, tối đa 5 lần sai). Trả 204 khi thành công, không tự đăng nhập.")]
    public async Task<IActionResult> CompleteAccountAction(
        [FromBody] CompleteAccountActionRequest request, CancellationToken ct)
    {
        var subjectType = Enum.Parse<AccountChallengeSubjectType>(request.SubjectType, ignoreCase: false);
        var purpose = Enum.Parse<AccountChallengePurpose>(request.Purpose, ignoreCase: false);

        await challengeService.CompleteAccountActionAsync(
            request.UserName,
            subjectType,
            purpose,
            request.Code,
            request.NewPassword,
            request.ConfirmPassword,
            ct);
        return NoContent();
    }
}
