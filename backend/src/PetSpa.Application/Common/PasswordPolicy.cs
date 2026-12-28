namespace PetSpa.Application.Common;

// Quy tắc mật khẩu mới áp dụng cho A1 (đổi mật khẩu) và A5 (đặt lại / kích hoạt).
// Không trim chuỗi mật khẩu; khoảng trắng không được tính là ký tự đặc biệt.
public static class PasswordPolicy
{
    public const int MinLength = 8;
    public const int MaxLength = 128;

    public const string RequirementMessage =
        "Mật khẩu mới phải dài từ 8 đến 128 ký tự, gồm chữ hoa, chữ thường, chữ số và ít nhất một ký tự đặc biệt (không tính khoảng trắng).";

    public static bool IsValid(string? password)
    {
        if (password is null || password.Length < MinLength || password.Length > MaxLength)
            return false;

        var hasUpper = false;
        var hasLower = false;
        var hasDigit = false;
        var hasSymbol = false;

        foreach (var ch in password)
        {
            if (char.IsAsciiLetterUpper(ch)) hasUpper = true;
            else if (char.IsAsciiLetterLower(ch)) hasLower = true;
            else if (char.IsAsciiDigit(ch)) hasDigit = true;
            else if (ch > 0x20 && ch <= 0x7E) hasSymbol = true;
        }

        return hasUpper && hasLower && hasDigit && hasSymbol;
    }
}

