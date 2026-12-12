using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using KEGEstation.Infrastructure.Extensions;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Infrastructure.Repositories;

public class KimRepository(DbContext context) : IKimRepository
{
    public async Task<Kim?> GetByIdAsync(long id, CancellationToken ct = default)
    {
        return await context.Kims.AsNoTracking().FirstOrDefaultAsync(k => k.Id == id, ct);
    }

    public async Task<Kim?> GetByIdWithTasksAsync(long id, CancellationToken ct = default)
    {
        return await context.Kims
            .AsNoTracking()
            .Include(k => k.TasksForKim)
            .ThenInclude(t => t.Task)
            .Include(k => k.Creator)
            .FirstOrDefaultAsync(k => k.Id == id, ct);
    }

    public async Task<List<Kim>> GetAllAsync(CancellationToken ct = default)
    {
        return await context.Kims.AsNoTracking().Include(k => k.Creator).ToListAsync(ct);
    }

    public async Task<List<Kim>> GetByCreatorIdAsync(long creatorId, CancellationToken ct = default)
    {
        return await context.Kims.AsNoTracking().Where(k => k.CreatorId == creatorId).ToListAsync(ct);
    }

    public async Task<Kim> CreateAsync(Kim kim, CancellationToken ct = default)
    {
        context.Kims.Add(kim);
        await context.SaveChangesAsync(ct);
        return kim;
    }

    public async Task LinkTasksToKimAsync(List<KimToTask> kimToTasks, CancellationToken ct = default)
    {
        await context.KimToTasks.AddRangeAsync(kimToTasks, ct);
        await context.SaveChangesAsync(ct);
    }

    public async Task ReplaceTasksAsync(long kimId, IReadOnlyList<long> taskIds, CancellationToken ct = default)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(ct);
        try
        {
            await context.Kims
                .AsNoTracking()
                .Where(kim => kim.Id == kimId)
                .ForUpdate()
                .FirstOrDefaultAsync(ct);
            
            var currentTaskIdsQuery = context.KimToTasks
                .AsNoTracking()
                .Where(link => link.KimId == kimId)
                .OrderBy(link => link.TaskId)
                .Select(link => link.TaskId);

            List<long> currentTaskIds = [];
            var tasksCount = await currentTaskIdsQuery.CountAsync(ct);
            if (tasksCount > 0)
            {
                currentTaskIds = await currentTaskIdsQuery
                    .ForUpdate()
                    .ToListAsync(ct);
            }
            
            var removed = currentTaskIds.Except(taskIds)
                .Select(taskId => new KimToTask { KimId = kimId, TaskId = taskId }).ToArray();
            var added = taskIds.Except(currentTaskIds)
                .Select(taskId => new KimToTask { KimId = kimId, TaskId = taskId }).ToArray();
            if (removed.Length == 0 && added.Length == 0)
                return;

            var updatedAt = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);
            await context.Kims
                .Where(kim => kim.Id == kimId)
                .ExecuteUpdateAsync(setters => 
                    setters.SetProperty(kim => kim.UpdatedAt, updatedAt), ct);

            context.KimToTasks.RemoveRange(removed);
            context.KimToTasks.AddRange(added);
            
            await context.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
        }
        catch 
        {
            await transaction.RollbackAsync(ct);
            throw;
        }
    }

    public async Task<Kim?> UpdateAsync(Kim kim, CancellationToken ct = default)
    {
        var tracked = await context.Kims.FindAsync([kim.Id], ct);
        if (tracked is null)
            return null;

        context.Entry(tracked).CurrentValues.SetValues(kim);
        tracked.UpdatedAt = DateTime.SpecifyKind(DateTime.UtcNow, DateTimeKind.Unspecified);
        await context.SaveChangesAsync(ct);
        return tracked;
    }

    public async Task DeleteAsync(long id, CancellationToken ct = default)
    {
        var kim = await context.Kims.FindAsync([id], ct);
        if (kim != null)
        {
            context.Kims.Remove(kim);
            await context.SaveChangesAsync(ct);
        }
    }
}
