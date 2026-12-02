using FluentValidation;
using PetSpa.Api.Dtos;

namespace PetSpa.Api.Validators;

public sealed class CreateWorkShiftRequestValidator : AbstractValidator<CreateWorkShiftRequest>
{
    public CreateWorkShiftRequestValidator()
    {
        RuleFor(x => x.StaffId)
            .NotEmpty().WithMessage("Vui lòng chọn nhân viên spa.");

        RuleFor(x => x.ShiftStart)
            .NotEmpty().WithMessage("Vui lòng nhập giờ bắt đầu ca.");

        RuleFor(x => x.ShiftEnd)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập giờ kết thúc ca.")
            .GreaterThan(x => x.ShiftStart).WithMessage("Giờ kết thúc phải sau giờ bắt đầu.");
    }
}

public sealed class UpdateWorkShiftRequestValidator : AbstractValidator<UpdateWorkShiftRequest>
{
    public UpdateWorkShiftRequestValidator()
    {
        RuleFor(x => x.ShiftStart)
            .NotEmpty().WithMessage("Vui lòng nhập giờ bắt đầu ca.");

        RuleFor(x => x.ShiftEnd)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập giờ kết thúc ca.")
            .GreaterThan(x => x.ShiftStart).WithMessage("Giờ kết thúc phải sau giờ bắt đầu.");
    }
}

public sealed class ListWorkShiftsQueryValidator : AbstractValidator<ListWorkShiftsQuery>
{
    public ListWorkShiftsQueryValidator()
    {
        RuleFor(x => x.Page)
            .InclusiveBetween(1, 1_000_000).WithMessage("page phải từ 1 đến 1.000.000.");

        RuleFor(x => x.PageSize)
            .InclusiveBetween(1, 100).WithMessage("pageSize phải từ 1 đến 100.");

        RuleFor(x => x.To)
            .GreaterThan(x => x.From!.Value)
            .When(x => x.From.HasValue && x.To.HasValue)
            .WithMessage("to phải sau from.");
    }
}
