using System.Text.Json;

namespace KEGEstation.Domain;

public sealed record KimResultSummary(
    long UserId,
    string LastName,
    string Name,
    string Patronymic,
    string School,
    string SchoolClassName,
    string Locality,
    short Result,
    JsonElement? Metadata,
    DateTime CreatedAt);
