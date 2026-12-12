using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Infrastructure.Repositories;

public class KimTaskRepository(DbContext context) : IKimTaskRepository
{
    public async Task<KimTask?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        return await context.KimTasks
            .AsNoTracking()
            .Include(k => k.KimsForTask)
            .Include(k => k.Creator)
            .FirstOrDefaultAsync(t => t.Id == id, ct);
    }
    
    public async Task<List<KimTask>> GetAllAsync(CancellationToken ct = default)
    {
        return await context.KimTasks.AsNoTracking().ToListAsync(ct);
    }

    public Task<long[]> GetExistingIdsAsync(IReadOnlyList<long> ids, CancellationToken ct = default)
    {
        return context.KimTasks
            .AsNoTracking()
            .Where(task => ids.Contains(task.Id))
            .Select(task => task.Id).ToArrayAsync(ct);
    }

    public async Task<KimTask> CreateAsync(KimTask task, CancellationToken ct = default)
    {
        context.KimTasks.Add(task);
        await context.SaveChangesAsync(ct);
        return task;
    }

    public async Task<KimTask?> UpdateAsync(KimTask task, CancellationToken ct = default)
    {
        var tracked = await context.KimTasks.FindAsync([task.Id], ct);
        if (tracked is null)
            return null;

        context.Entry(tracked).CurrentValues.SetValues(task);
        await context.SaveChangesAsync(ct);
        return tracked;
    }

    public async Task DeleteAsync(long id, CancellationToken ct = default)
    {
        var task = await context.KimTasks.FindAsync([id], ct);
        if (task != null)
        {
            context.KimTasks.Remove(task);
            await context.SaveChangesAsync(ct);
        }
    }
}
