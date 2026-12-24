using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Common;
using PetSpa.Application.Ports;
using PetSpa.Application.Services.Auth;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/customers")]
public sealed class CustomersController(AccountService accountService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = AuthorizationPolicies.ReceptionistOrManager)]
    [EndpointSummary("Lễ tân tìm khách hàng; quản lý xem khách bị khóa tự đặt lịch")]
    [EndpointDescription("search là số điện thoại (khớp một phần). Lễ tân nhận mọi khách; quản lý chỉ nhận khách đang bị khóa tự đặt lịch (search vẫn áp dụng). Mặc định page = 1, pageSize = 20 (tối đa 100).")]
    public async Task<IActionResult> Search([FromQuery] ListCustomersQuery query, CancellationToken ct)
    {
        var result = await accountService.SearchCustomersAsync(
            User.ToCurrentUser(), query.Search, query.Page, query.PageSize, ct);
        return Ok(result);
    }

    [HttpGet("directory")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý xem danh bạ khách hàng")]
    [EndpointDescription("Chỉ quản lý. Lọc theo search (tên không phân biệt hoa thường hoặc một phần số điện thoại chuẩn hóa), accountStatus (WalkIn, Active, Disabled), isBookingLocked (true/false). Kết hợp bộ lọc bằng AND. Sắp xếp createdAt giảm dần, customerId tăng dần. Mặc định page = 1, pageSize = 20 (tối đa 100).")]
    public async Task<IActionResult> Directory([FromQuery] ListCustomerDirectoryQuery query, CancellationToken ct)
    {
        var result = await accountService.GetCustomerDirectoryAsync(
            User.ToCurrentUser(),
            query.Search,
            query.AccountStatus,
            query.IsBookingLocked,
            query.Page,
            query.PageSize,
            ct);

        var items = result.Items.Select(ToDetailResponse).ToList();
        return Ok(new PagedResult<CustomerDetailResponse>(items, result.Page, result.PageSize, result.Total));
    }

    [HttpGet("{id:guid}")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý xem chi tiết hồ sơ khách hàng")]
    [EndpointDescription("Chỉ quản lý. Không tìm thấy trả 404 NOT_FOUND. Không trả mã xác minh, mật khẩu băm hoặc thông tin phiên.")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var detail = await accountService.GetCustomerDetailAsync(User.ToCurrentUser(), id, ct);
        return Ok(ToDetailResponse(detail));
    }

    [HttpPost("walk-in")]
    [Authorize(Policy = AuthorizationPolicies.Receptionist)]
    [EndpointSummary("Lễ tân ghi nhận khách vãng lai")]
    [EndpointDescription("Tạo khách hàng không có tài khoản đăng nhập. Trùng thông tin liên hệ trả 409 DUPLICATE_CONTACT, lễ tân chọn khách hiện có.")]
    public async Task<IActionResult> CreateWalkIn([FromBody] WalkInRequest request, CancellationToken ct)
    {
        var customerId = await accountService.CreateWalkInAsync(request.FullName, request.Phone, ct);
        return StatusCode(StatusCodes.Status201Created, new WalkInResponse(customerId));
    }

    [HttpPost("{id:guid}/deactivate")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý vô hiệu hóa đăng nhập của khách hàng")]
    [EndpointDescription("Chỉ quản lý. Đặt IsActive = false, tăng SessionVersion, hủy mã đang chờ và thu hồi mọi refresh token. Không thay đổi IsBookingLocked, lịch hẹn hay thanh toán. Hồ sơ vãng lai trả 409 ACCOUNT_NOT_LINKED; không tìm thấy trả 404 NOT_FOUND. Lặp lệnh trả 204 không tạo thêm tác dụng phụ.")]
    public async Task<IActionResult> Deactivate(Guid id, CancellationToken ct)
    {
        await accountService.DeactivateCustomerAsync(User.ToCurrentUser(), id, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/activate")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý mở lại đăng nhập của khách hàng")]
    [EndpointDescription("Chỉ quản lý. Đặt IsActive = true; không giảm SessionVersion, không cấp lại token cũ, giữ nguyên IsBookingLocked. Hồ sơ vãng lai trả 409 ACCOUNT_NOT_LINKED; không tìm thấy trả 404 NOT_FOUND. Lặp lệnh trả 204 không tạo thêm tác dụng phụ.")]
    public async Task<IActionResult> Activate(Guid id, CancellationToken ct)
    {
        await accountService.ActivateCustomerAsync(User.ToCurrentUser(), id, ct);
        return NoContent();
    }

    [HttpPost("{id}/unlock-booking")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý gỡ khóa quyền tự đặt lịch của khách hàng")]
    [EndpointDescription("Chỉ quản lý. Đặt IsBookingLocked = false để khách hàng tự đặt lịch trở lại ngay; không xóa lịch sử vắng mặt đã ghi nhận. Không tìm thấy khách hàng trả 404 NOT_FOUND; khách hàng không bị khóa trả 409 CUSTOMER_NOT_LOCKED. Thành công trả 204.")]
    public async Task<IActionResult> UnlockBooking(Guid id, CancellationToken ct)
    {
        await accountService.UnlockBookingAsync(User.ToCurrentUser(), id, ct);
        return NoContent();
    }

    private static CustomerDetailResponse ToDetailResponse(CustomerDetail detail) =>
        new(
            detail.CustomerId,
            detail.FullName,
            detail.Phone,
            detail.Email,
            detail.AccountStatus,
            detail.IsBookingLocked,
            detail.CreatedAt);
}
