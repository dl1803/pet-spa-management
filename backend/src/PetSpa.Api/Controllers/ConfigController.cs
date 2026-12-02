using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Services.Config;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/config")]
public sealed class ConfigController(SystemConfigService configService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Xem tham số cấu hình, bảng mốc kích cỡ và dung sai")]
    [EndpointDescription("Chỉ quản lý. Trả về ba phần: settings (các tham số SystemConfig và Hotel.LateFeePerBlock chỉ đọc), sizeRules (mốc phân nhóm kích cỡ theo loài) và weightTolerances (ngưỡng dung sai cân nặng).")]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var snapshot = await configService.GetAsync(ct);
        return Ok(ConfigResponse.From(snapshot));
    }

    [HttpPut]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Cập nhật tham số cấu hình")]
    [EndpointDescription("Chỉ quản lý. Gửi phần nào cập nhật phần đó (settings, sizeRules, weightTolerances). Kiểm tra khoảng giá trị hợp lệ, mốc giờ HH:mm tăng dần, ngưỡng kích cỡ tăng dần và dung sai >= 0; ngoài khoảng trả 400 VALIDATION_ERROR. Hotel.LateFeePerBlock không chỉnh tại đây (chỉnh tại PUT /hotel/pricing). Có hiệu lực ngay cho các thao tác sau.")]
    public async Task<IActionResult> Update([FromBody] UpdateConfigRequest? request, CancellationToken ct)
    {
        if (request is null)
            throw new BusinessException(ErrorCodes.ValidationError, "Dữ liệu yêu cầu không được để trống.");

        await configService.UpdateAsync(request.ToUpdateInput(), ct);
        return Ok();
    }
}

