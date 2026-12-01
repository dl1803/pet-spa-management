using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Services.Assignment;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/internal/jobs")]
public sealed class JobsController(
    AutoCancellationService autoCancellation,
    JobsOptions options,
    ILogger<JobsController> logger) : ControllerBase
{
    public const string SecretHeader = "X-Job-Secret";

    [HttpPost("run")]
    [AllowAnonymous]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [EndpointSummary("Kích hoạt tác vụ nền")]
    [EndpointDescription("Dành cho cron-job.org gọi mỗi 5 phút. Không dùng JWT, không nhận dữ liệu; xác minh header X-Job-Secret với biến môi trường Jobs__Secret. Chạy tự hủy vắng mặt (kèm khóa tự đặt lịch khi khách vắng quá ngưỡng) rồi hủy yêu cầu xác nhận chi phí quá hạn; xử lý idempotent. Trả { processed } là tổng số lịch hẹn đã hủy trong lần gọi. Thiếu hoặc sai secret, hoặc chưa cấu hình Jobs__Secret, trả 401 UNAUTHENTICATED và không chạy gì.")]
    public async Task<IActionResult> Run([FromHeader(Name = SecretHeader)] string? jobSecret, CancellationToken ct)
    {
        if (!IsValidSecret(jobSecret))
            throw new BusinessException(ErrorCodes.Unauthenticated);

        var processed = await autoCancellation.CancelNoShowsAsync(ct);
        processed += await autoCancellation.CancelOverdueCostConfirmationsAsync(ct);

        return Ok(new JobsResultResponse(processed));
    }

    private bool IsValidSecret(string? provided)
    {
        if (string.IsNullOrEmpty(options.Secret))
        {
            logger.LogWarning("Thiếu cấu hình Jobs__Secret: mọi lời gọi tác vụ nền đều bị từ chối.");
            return false;
        }

        if (string.IsNullOrEmpty(provided))
            return false;

        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(options.Secret), Encoding.UTF8.GetBytes(provided));
    }
}
