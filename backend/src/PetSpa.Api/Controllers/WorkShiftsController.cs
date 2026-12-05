using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PetSpa.Api.Dtos;
using PetSpa.Api.Security;
using PetSpa.Application.Services.StaffManagement;

namespace PetSpa.Api.Controllers;

[ApiController]
[Route("api/v1/work-shifts")]
[Authorize(Policy = AuthorizationPolicies.Manager)]
public sealed class WorkShiftsController(WorkShiftService workShifts) : ControllerBase
{
    [HttpGet]
    [EndpointSummary("Xem ca làm của nhân viên spa")]
    [EndpointDescription("Lọc theo staffId, khoảng thời gian from/to (giao cắt ca làm) và phân trang. Mặc định page = 1, pageSize = 20 (tối đa 100).")]
    public async Task<IActionResult> List([FromQuery] ListWorkShiftsQuery query, CancellationToken ct)
    {
        var result = await workShifts.ListAsync(
            query.StaffId, query.From, query.To, query.Page, query.PageSize, ct);
        return Ok(result);
    }

    [HttpPost]
    [EndpointSummary("Thêm ca làm")]
    [EndpointDescription("shiftEnd sau shiftStart; ca của cùng một nhân viên không chồng nhau (409 SHIFT_OVERLAP); chỉ nhân viên spa đang hoạt động (nhân viên đã vô hiệu hóa hoặc là lễ tân trả 400 VALIDATION_ERROR).")]
    public async Task<IActionResult> Create([FromBody] CreateWorkShiftRequest request, CancellationToken ct)
    {
        var shiftId = await workShifts.CreateAsync(
            request.StaffId, request.ShiftStart, request.ShiftEnd, ct);
        return StatusCode(StatusCodes.Status201Created, new CreateWorkShiftResponse(shiftId));
    }

    [HttpPut("{id}")]
    [EndpointSummary("Sửa ca làm")]
    [EndpointDescription("Từ chối nếu chồng ca khác (409 SHIFT_OVERLAP) hoặc còn lịch Confirmed của nhân viên đó trong phần ca bị bỏ (409 SHIFT_HAS_APPOINTMENTS). Không tìm thấy ca trả 404 NOT_FOUND.")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateWorkShiftRequest request, CancellationToken ct)
    {
        await workShifts.UpdateAsync(id, request.ShiftStart, request.ShiftEnd, ct);
        return Ok();
    }

    [HttpDelete("{id}")]
    [EndpointSummary("Xóa ca làm")]
    [EndpointDescription("Từ chối nếu còn lịch Confirmed của nhân viên đó trong ca bị xóa (409 SHIFT_HAS_APPOINTMENTS). Không tìm thấy ca trả 404 NOT_FOUND.")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await workShifts.DeleteAsync(id, ct);
        return NoContent();
    }
}
