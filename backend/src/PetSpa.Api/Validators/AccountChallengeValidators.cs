using FluentValidation;
using PetSpa.Api.Dtos;
using PetSpa.Application.Common;
using PetSpa.Application.Services.Auth;
using PetSpa.Domain.Enums;

namespace PetSpa.Api.Validators;

public sealed class ChangePasswordRequestValidator : AbstractValidator<ChangePasswordRequest>
{
    public ChangePasswordRequestValidator()
    {
        RuleFor(x => x.CurrentPassword)
            .NotEmpty().WithMessage("Vui lòng nhập mật khẩu hiện tại.");

        RuleFor(x => x.NewPassword)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập mật khẩu mới.")
            .Must(PasswordPolicy.IsValid).WithMessage(PasswordPolicy.RequirementMessage);

        RuleFor(x => x.ConfirmPassword)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập lại mật khẩu mới.")
            .Equal(x => x.NewPassword).WithMessage("Mật khẩu xác nhận không khớp.");
    }
}

public sealed class IssueCodeRequestValidator : AbstractValidator<IssueCodeRequest>
{
    public IssueCodeRequestValidator()
    {
        RuleFor(x => x.IdentityVerified)
            .Equal(true).WithMessage("Cần xác minh danh tính trực tiếp trước khi cấp mã.");
    }
}

public sealed class CompleteAccountActionRequestValidator : AbstractValidator<CompleteAccountActionRequest>
{
    public CompleteAccountActionRequestValidator()
    {
        RuleFor(x => x.UserName)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập số điện thoại.")
            .Must(PhoneNumber.IsValid).WithMessage("Số điện thoại không đúng định dạng.");

        RuleFor(x => x.SubjectType)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng chọn loại tài khoản.")
            .Must(v => Enum.TryParse<AccountChallengeSubjectType>(v, ignoreCase: false, out _))
            .WithMessage("Loại tài khoản không hợp lệ (Customer hoặc Staff).");

        RuleFor(x => x.Purpose)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng chọn mục đích.")
            .Must(v => Enum.TryParse<AccountChallengePurpose>(v, ignoreCase: false, out _))
            .WithMessage("Mục đích không hợp lệ (ResetPassword hoặc Activate).");

        RuleFor(x => x)
            .Must(x => !(x.SubjectType == nameof(AccountChallengeSubjectType.Staff)
                         && x.Purpose == nameof(AccountChallengePurpose.Activate)))
            .WithMessage("Chỉ hỗ trợ kích hoạt hồ sơ khách hàng vãng lai.");

        RuleFor(x => x.Code)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập mã xác minh.")
            .Must(AccountChallengeService.IsValidCode).WithMessage("Mã xác minh phải gồm đúng 8 chữ số.");

        RuleFor(x => x.NewPassword)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập mật khẩu mới.")
            .Must(PasswordPolicy.IsValid).WithMessage(PasswordPolicy.RequirementMessage);

        RuleFor(x => x.ConfirmPassword)
            .Cascade(CascadeMode.Stop)
            .NotEmpty().WithMessage("Vui lòng nhập lại mật khẩu mới.")
            .Equal(x => x.NewPassword).WithMessage("Mật khẩu xác nhận không khớp.");
    }
}

