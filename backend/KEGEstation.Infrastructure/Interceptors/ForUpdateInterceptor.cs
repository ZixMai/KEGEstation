using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace KEGEstation.Infrastructure.Interceptors;

public sealed class ForUpdateInterceptor : DbCommandInterceptor
{
    public const string ForUpdateTag = "ForUpdate";
    public const string ForUpdateSkipLockedTag = "ForUpdateSkipLocked";

    public override DbCommand CommandInitialized(CommandEndEventData eventData, DbCommand result)
    {
        using var reader = new StringReader(result.CommandText);
        string? clause = null;
        while (reader.ReadLine() is { } line && line.StartsWith("--", StringComparison.Ordinal))
        {
            switch (line[2..].Trim())
            {
                case ForUpdateSkipLockedTag:
                    clause = " FOR UPDATE SKIP LOCKED";
                    break;
                case ForUpdateTag:
                    clause ??= " FOR UPDATE";
                    break;
            }
        }

        if (clause is not null)
            result.CommandText = result.CommandText.TrimEnd().TrimEnd(';') + clause;

        return base.CommandInitialized(eventData, result);
    }
}
