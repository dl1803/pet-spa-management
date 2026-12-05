using System.Text.Json;
using FluentValidation;
using PetSpa.Api.Dtos;
using PetSpa.Application.Ports;
using PetSpa.Application.Security;
using PetSpa.Domain.Exceptions;

namespace PetSpa.Api.Middleware;

// Bắt mọi exception từ pipeline:
// - BusinessException: đổi thành HTTP status và error envelope tương ứng mã lỗi
// - ValidationException (từ FluentValidation qua ValidationFilter): đổi thành 400 VALIDATION_ERROR
// - Lỗi khác (kể cả BusinessException với mã lỗi chưa khai báo): 500 kèm log chi tiết, không lộ nội bộ ra response
public sealed class ExceptionHandlingMiddleware(RequestDelegate next, ILogger<ExceptionHandlingMiddleware> logger)
{
    private const int ClientClosedRequestStatusCode = 499;

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        // Client đã đóng/hủy kết nối (ví dụ rời màn hình khi GET đang chờ): không ghi lỗi hệ thống 500.
        catch (Exception exception) when (IsClientAborted(context, exception))
        {
            logger.LogInformation(
                "Yêu cầu bị client hủy tại {Method} {Path} (RequestAborted={RequestAborted})",
                context.Request.Method, context.Request.Path, context.RequestAborted.IsCancellationRequested);

            if (!context.Response.HasStarted)
                context.Response.StatusCode = ClientClosedRequestStatusCode;
        }
        // Response đã bắt đầu gửi thì không thể ghi lại status/body nữa: để lỗi đi tiếp.
        catch (Exception exception) when (!context.Response.HasStarted)
        {
            await WriteErrorAsync(context, exception);
        }
    }

    private async Task WriteErrorAsync(HttpContext context, Exception exception)
    {
        ErrorResponse? error = exception switch
        {
            BusinessException business => ErrorCatalog.Create(business.Code, business.Detail),
            ValidationException validation => ErrorCatalog.Create(ErrorCodes.ValidationError, JoinMessages(validation)),
            BadHttpRequestException { StatusCode: StatusCodes.Status413PayloadTooLarge } =>
                ErrorCatalog.Create(ErrorCodes.ValidationError, "Kích thước yêu cầu hoặc tệp tải lên vượt quá giới hạn cho phép."),
            InvalidDataException invalidData when IsMultipartLimitExceeded(invalidData) =>
                ErrorCatalog.Create(ErrorCodes.ValidationError, "Kích thước yêu cầu hoặc tệp tải lên vượt quá giới hạn cho phép."),
            PhotoStorageUnavailableException storageUnavailable => ErrorCatalog.StorageUnavailable(storageUnavailable.IsConfigurationError),
            _ => null,
        };

        if (error is null)
        {
            // Lỗi không lường trước (hoặc timeout nội bộ khi client chưa hủy): 500, ghi log đầy đủ, không lộ chi tiết ra response.
            logger.LogError(
                exception,
                "Lỗi hệ thống tại {Method} {Path} (RequestAborted={RequestAborted})",
                context.Request.Method, context.Request.Path, context.RequestAborted.IsCancellationRequested);
            error = ErrorCatalog.Internal();
        }
        else if (exception is PhotoStorageUnavailableException)
        {
            logger.LogError(
                exception,
                "Phụ thuộc kho lưu trữ ảnh chưa sẵn sàng tại {Method} {Path}",
                context.Request.Method, context.Request.Path);
        }
        else if (error.Code is ErrorCodes.Unauthenticated or ErrorCodes.Forbidden)
        {
            LogSecurityEvent(context, error);
        }
        else
        {
            logger.LogWarning("Lỗi {ErrorCode} tại {Method} {Path}", error.Code, context.Request.Method, context.Request.Path);
        }

        context.Response.StatusCode = error.Status;
        await context.Response.WriteAsJsonAsync(error, (JsonSerializerOptions?)null, "application/problem+json");
    }

    private void LogSecurityEvent(HttpContext context, ErrorResponse error)
    {
        var userId = context.User.FindFirst(TokenClaims.UserId)?.Value ?? "anonymous";
        var role = context.User.FindFirst(TokenClaims.Role)?.Value ?? "none";
        var clientIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

        logger.LogWarning(
            "Sự kiện bảo mật: request bị từ chối {ErrorCode} tại {Method} {Path}, người dùng {UserId}, vai trò {Role}, IP {ClientIp}",
            error.Code, context.Request.Method, context.Request.Path, userId, role, clientIp);
    }

    // Gộp thông báo của các rule không đạt thành một câu cho trường detail.
    private static string JoinMessages(ValidationException exception) =>
        string.Join(" ", exception.Errors.Select(failure => failure.ErrorMessage).Distinct());

    private static bool IsMultipartLimitExceeded(InvalidDataException exception) =>
        exception.Message.Contains("Multipart", StringComparison.OrdinalIgnoreCase)
        || exception.Message.Contains("length limit", StringComparison.OrdinalIgnoreCase);

    private static bool IsClientAborted(HttpContext context, Exception exception) =>
        context.RequestAborted.IsCancellationRequested && ContainsCancellationException(exception);

    private static bool ContainsCancellationException(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is OperationCanceledException)
                return true;

            if (current is AggregateException aggregate
                && aggregate.Flatten().InnerExceptions.Any(e => e is OperationCanceledException))
                return true;
        }

        return false;
    }
}
