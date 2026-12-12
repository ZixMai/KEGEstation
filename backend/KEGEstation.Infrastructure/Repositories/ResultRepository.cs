using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Infrastructure.Repositories;

public class ResultRepository(DbContext context) : IResultRepository
{
    public async Task<Result?> GetByIdAsync(long kimId, long userId, CancellationToken ct = default)
    {
        return await context.Results.AsNoTracking().FirstOrDefaultAsync(r => r.KimId == kimId && r.UserId == userId, ct);
    }

    public async Task<List<Result>> GetByKimIdAsync(long kimId, CancellationToken ct = default)
    {
        return await context.Results.AsNoTracking().Where(r => r.KimId == kimId).ToListAsync(ct);
    }

    public Task<List<KimResultSummary>> GetKimResultsAsync(long kimId, CancellationToken ct = default)
    {
        return context.Results
            .AsNoTracking()
            .Where(r => r.KimId == kimId)
            .OrderByDescending(r => r.CreatedAt)
            .ThenByDescending(r => r.UserId)
            .Select(r => new KimResultSummary(
                r.UserId,
                r.User.LastName,
                r.User.Name,
                r.User.Patronymic,
                r.User.School,
                r.User.SchoolClassName,
                r.User.Locality,
                r.ResultValue,
                r.Metadata,
                r.CreatedAt))
            .ToListAsync(ct);
    }

    public async Task<List<Result>> GetByUserIdAsync(long userId, CancellationToken ct = default)
    {
        return await context.Results.AsNoTracking().Where(r => r.UserId == userId).ToListAsync(ct);
    }

    public async Task<Result> CreateAsync(Result result, CancellationToken ct = default)
    {
        context.Results.Add(result);
        await context.SaveChangesAsync(ct);
        return result;
    }

    public async Task<Result?> UpdateAsync(Result result, CancellationToken ct = default)
    {
        var tracked = await context.Results.FindAsync([result.KimId, result.UserId], ct);
        if (tracked is null)
            return null;

        context.Entry(tracked).CurrentValues.SetValues(result);
        tracked.UpdatedAt = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);
        await context.SaveChangesAsync(ct);
        return tracked;
    }

    public async Task DeleteAsync(long kimId, long userId, CancellationToken ct = default)
    {
        var result = await context.Results.FindAsync([kimId, userId], ct);
        if (result != null)
        {
            context.Results.Remove(result);
            await context.SaveChangesAsync(ct);
        }
    }
}
