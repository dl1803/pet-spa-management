using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Ports;
using PetSpa.Application.Services.Auth;
using PetSpa.Domain.Enums;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/customers")]
public sealed class CustomersController(AccountService accountService) : ControllerBase
{
    [HttpGet]
    [Authorize(Policy = AuthorizationPolicies.ReceptionistOrManager)]
    [EndpointSummary("Lễ tân tìm khách hàng; quản lý xem, tìm kiếm và lọc danh sách khách hàng")]
    [EndpointDescription("Lễ tân: tìm theo một phần số điện thoại (các tham số accountStatus, bookingLocked, sort bị bỏ qua), không trả counts. Quản lý: xem toàn bộ khách hàng có phân trang; tìm theo họ tên, số điện thoại hoặc email qua search; lọc theo accountStatus (Active, Locked, NoAccount) và bookingLocked; sắp xếp theo sort (CreatedAtDesc, NameAsc, LastAppointmentDesc); trả thêm số liệu tổng hợp và counts. Mặc định page = 1, pageSize = 20 (tối đa 100); tham số không hợp lệ trả 400 VALIDATION_ERROR.")]
    public async Task<IActionResult> Search([FromQuery] ListCustomersQuery query, CancellationToken ct)
    {
        var currentUser = User.ToCurrentUser();
        if (currentUser.Role == UserRole.Manager)
        {
            var filter = new CustomerListFilter(
                query.Search,
                query.AccountStatus,
                query.BookingLocked,
                query.Sort ?? CustomerSort.CreatedAtDesc,
                query.Page,
                query.PageSize);
            return Ok(await accountService.ListCustomersForManagerAsync(currentUser, filter, ct));
        }

        var result = await accountService.SearchCustomersAsync(
            currentUser, query.Search, query.Page, query.PageSize, ct);
        return Ok(result);
    }

    [HttpGet("{id}")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý xem thông tin chi tiết một khách hàng")]
    [EndpointDescription("Chỉ quản lý. Trả thông tin liên hệ, tình trạng tài khoản, trạng thái khóa tự đặt lịch, số lần vắng mặt trong cửa sổ theo dõi, số liệu lịch hẹn và tổng tiền đã thanh toán, danh sách thú cưng (kể cả đã gỡ) và 10 lịch hẹn gần nhất. Không tìm thấy khách hàng trả 404 NOT_FOUND; vai trò khác trả 403 FORBIDDEN.")]
    public async Task<IActionResult> GetById(Guid id, CancellationToken ct)
    {
        var detail = await accountService.GetCustomerDetailAsync(User.ToCurrentUser(), id, ct);
        return Ok(detail);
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

    [HttpPost("{id}/unlock-booking")]
    [Authorize(Policy = AuthorizationPolicies.Manager)]
    [EndpointSummary("Quản lý gỡ khóa quyền tự đặt lịch của khách hàng")]
    [EndpointDescription("Chỉ quản lý. Đặt IsBookingLocked = false để khách hàng tự đặt lịch trở lại ngay; không xóa lịch sử vắng mặt đã ghi nhận. Không tìm thấy khách hàng trả 404 NOT_FOUND; khách hàng không bị khóa trả 409 CUSTOMER_NOT_LOCKED. Thành công trả 204.")]
    public async Task<IActionResult> UnlockBooking(Guid id, CancellationToken ct)
    {
        await accountService.UnlockBookingAsync(User.ToCurrentUser(), id, ct);
        return NoContent();
    }
}
