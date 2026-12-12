using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Infrastructure.Repositories;

public class UserRepository(DbContext context) : IUserRepository
{
    public async Task<User?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        return await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == id && !u.IsDeleted, ct);
    }

    public async Task<User?> GetByLoginAsync(string login, CancellationToken ct = default)
    {
        return await context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Login == login && !u.IsDeleted, ct);
    }

    public async Task<List<User>> GetAllAsync(CancellationToken ct = default)
    {
        return await context.Users.AsNoTracking().Where(u => !u.IsDeleted).ToListAsync(ct);
    }

    public async Task<User> CreateAsync(User user, CancellationToken ct = default)
    {
        context.Users.Add(user);
        await context.SaveChangesAsync(ct);
        return user;
    }

    public async Task<User?> UpdateAsync(User user, CancellationToken ct = default)
    {
        var tracked = await context.Users.FindAsync([user.Id], ct);
        if (tracked is null)
            return null;

        context.Entry(tracked).CurrentValues.SetValues(user);
        tracked.UpdatedAt = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);
        await context.SaveChangesAsync(ct);
        return tracked;
    }

    public async Task DeleteAsync(long id, CancellationToken ct = default)
    {
        var user = await context.Users.FirstOrDefaultAsync(u => u.Id == id && !u.IsDeleted, ct);
        if (user != null)
        {
            user.IsDeleted = true;
            user.UpdatedAt = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);
            await context.SaveChangesAsync(ct);
        }
    }
}
