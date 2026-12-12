using System.Security.Claims;
using KEGEstation.Domain;

namespace KEGEstation.Domain.Utils;

public static class ClaimsPrincipalExtensions
{
    public static (long, Role?) GetIdAndRole(this ClaimsPrincipal user)
    {
        var roleStr = user.FindFirst(ClaimTypes.Role)?.Value;
        Role? role = Enum.TryParse<Role>(roleStr, true, out var parsed) && Enum.IsDefined(parsed)
            ? parsed
            : null;

        return (long.Parse(user.FindFirst("UserId")!.Value), role);
    } 
}