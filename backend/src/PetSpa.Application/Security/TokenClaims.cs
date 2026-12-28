namespace PetSpa.Application.Security;

// Tên claim trong access token. Token chỉ chứa UserId, Role và SessionVersion.
public static class TokenClaims
{
    public const string UserId = "sub";
    public const string Role = "role";
    public const string SessionVersion = "sv";
}

