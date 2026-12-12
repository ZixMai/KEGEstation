using KEGEstation.Infrastructure.Interceptors;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Infrastructure.Extensions;

public static class QueryableExtensions
{
    public static IQueryable<TEntity> ForUpdate<TEntity>(this IQueryable<TEntity> query, bool skipLocked = false)
        => query.TagWith(skipLocked ? ForUpdateInterceptor.ForUpdateSkipLockedTag : ForUpdateInterceptor.ForUpdateTag);
}
