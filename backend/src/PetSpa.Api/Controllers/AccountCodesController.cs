using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Services.Auth;

namespace PetSpa.Api.Controllers;

// Controller riêng cho A2, A3, A4 để tránh xung đột với CustomersController và StaffController (nhóm B/C).
[ApiController]
[Route("api/v1")]
[Authorize(Policy = AuthorizationPolicies.Manager)]
public sealed class AccountCodesController(AccountChallengeService challengeService) : ControllerBase
{
    [HttpPost("customers/{id:guid}/password-reset-code")]
    [EnableRateLimiting(RateLimitPolicies.IssueChallenge)]
    [EndpointSummary("Quản lý cấp mã đặt lại mật khẩu cho khách hàng")]
    [EndpointDescription("Chỉ Manager sau khi xác minh danh tính trực tiếp tại quầy. Mã 8 chữ số dùng một lần, hết hạn sau 15 phút và chỉ hiển thị một lần.")]
    public async Task<IActionResult> IssueCustomerResetCode(
        Guid id, [FromBody] IssueCodeRequest request, CancellationToken ct)
    {
        var issued = await challengeService.IssueCustomerResetCodeAsync(
            User.ToCurrentUser(), id, request.IdentityVerified, ct);
        Response.Headers.CacheControl = "no-store";
        return Ok(new IssueCodeResponse(issued.Code, issued.ExpiresAt));
    }

    [HttpPost("staff/{id:guid}/password-reset-code")]
    [EnableRateLimiting(RateLimitPolicies.IssueChallenge)]
    [EndpointSummary("Quản lý cấp mã đặt lại mật khẩu cho nhân viên")]
    [EndpointDescription("Chỉ Manager sau khi xác minh trực tiếp tại quầy. Áp dụng cho Receptionist và SpaStaff đang hoạt động.")]
    public async Task<IActionResult> IssueStaffResetCode(
        Guid id, [FromBody] IssueCodeRequest request, CancellationToken ct)
    {
        var issued = await challengeService.IssueStaffResetCodeAsync(
            User.ToCurrentUser(), id, request.IdentityVerified, ct);
        Response.Headers.CacheControl = "no-store";
        return Ok(new IssueCodeResponse(issued.Code, issued.ExpiresAt));
    }

    [HttpPost("customers/{id:guid}/activation-code")]
    [EnableRateLimiting(RateLimitPolicies.IssueChallenge)]
    [EndpointSummary("Quản lý cấp mã kích hoạt cho hồ sơ khách hàng vãng lai")]
    [EndpointDescription("Chỉ Manager sau khi xác minh trực tiếp tại quầy. Chỉ áp dụng cho hồ sơ chưa liên kết AppUser; chưa tạo tài khoản khi phát mã.")]
    public async Task<IActionResult> IssueCustomerActivationCode(
        Guid id, [FromBody] IssueCodeRequest request, CancellationToken ct)
    {
        var issued = await challengeService.IssueCustomerActivationCodeAsync(
            User.ToCurrentUser(), id, request.IdentityVerified, ct);
        Response.Headers.CacheControl = "no-store";
        return Ok(new IssueCodeResponse(issued.Code, issued.ExpiresAt));
    }
}

