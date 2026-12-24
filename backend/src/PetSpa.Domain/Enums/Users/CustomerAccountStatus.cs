namespace PetSpa.Domain.Enums;

// Trạng thái tài khoản đăng nhập của hồ sơ khách hàng (dẫn xuất từ Customer.UserId và AppUser.IsActive).
public enum CustomerAccountStatus
{
    WalkIn,
    Active,
    Disabled,
}
