using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using FastEndpoints;
using FluentValidation;
using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using KEGEstation.Presentation.Groups;

namespace KEGEstation.Presentation.Endpoints.Features.Kim;

public class GetResultsEndpoint(IKimRepository kimRepository, IResultRepository resultRepository)
    : Endpoint<GetKimResultsRequest, GetKimResultsResponse>
{
    public override void Configure()
    {
        Get("/getResults");
        Group<KimGroup>();
        Roles(nameof(Role.ADMIN), nameof(Role.TEACHER));

        Description(b => b.WithName("GetKimResults")
            .Produces<GetKimResultsResponse>()
            .Produces(StatusCodes.Status404NotFound));
    }

    internal sealed class Validator : Validator<GetKimResultsRequest>
    {
        public Validator()
        {
            RuleFor(x => x.KimId).GreaterThan(0).WithMessage("Некорректный ID КИМа.");
        }
    }

    public override async Task HandleAsync(GetKimResultsRequest req, CancellationToken ct)
    {
        var kim = await kimRepository.GetByIdAsync(req.KimId, ct);
        if (kim is null)
        {
            await Send.NotFoundAsync(ct);
            return;
        }

        if (!User.IsInRole(nameof(Role.ADMIN)) &&
            (!long.TryParse(User.FindFirstValue("UserId"), out var userId) || kim.CreatorId != userId))
        {
            await Send.ForbiddenAsync(ct);
            return;
        }

        var results = await resultRepository.GetKimResultsAsync(kim.Id, ct);
        await Send.OkAsync(
            new GetKimResultsResponse(
                results.Select(result => new KimResultResponse(
                    result.UserId,
                    result.LastName,
                    result.Name,
                    result.Patronymic,
                    result.School, 
                    result.SchoolClassName,
                    result.Locality,
                    result.Result,
                    result.CreatedAt,
                    KimResultMetadataDto.FromJson(result.Metadata))).ToList()
                ), ct);
    }
}

public sealed class GetKimResultsRequest
{
    [QueryParam]
    public long KimId { get; set; }
}

public sealed record GetKimResultsResponse(List<KimResultResponse> Results);

public sealed record KimResultResponse(
    long UserId,
    string LastName,
    string Name,
    string Patronymic,
    string School,
    string SchoolClassName,
    string Locality,
    short Result,
    DateTime CreatedAt,
    KimResultMetadataDto? Metadata);

public sealed record KimResultMetadataDto(decimal? PrimaryScore, decimal? SecondaryScore, List<KimResultTaskDto>? Tasks)
{
    private static readonly JsonSerializerOptions MetadataOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    [JsonExtensionData]
    public Dictionary<string, JsonElement>? AdditionalFields { get; init; }

    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public JsonElement? LegacyValue { get; init; }

    internal static KimResultMetadataDto? FromJson(JsonElement? metadata)
    {
        if (metadata is not { } json || json.ValueKind is JsonValueKind.Null or JsonValueKind.Undefined)
            return null;

        try
        {
            return json.Deserialize<KimResultMetadataDto>(MetadataOptions);
        }
        catch (JsonException)
        {
            return new KimResultMetadataDto(null, null, null) { LegacyValue = json };
        }
    }
}

public sealed record KimResultTaskDto(long? Id, short? Number, string? Answer, decimal? Score, string? Key)
{
    [JsonExtensionData]
    public Dictionary<string, JsonElement>? AdditionalFields { get; init; }
}
