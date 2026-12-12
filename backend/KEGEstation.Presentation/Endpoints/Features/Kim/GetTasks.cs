using FastEndpoints;
using FluentValidation;
using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using KEGEstation.Domain.Utils;
using KEGEstation.Presentation.Groups;
using File = KEGEstation.Domain.File;

namespace KEGEstation.Presentation.Endpoints.Features.Kim;

public class GetTasksEndpoint(IKimRepository kimRepository) : Endpoint<GetKimTasksRequest, GetKimTasksResponse>
{
    public override void Configure()
    {
        Get("/getTasks");
        Group<KimGroup>();
        Roles(nameof(Role.ADMIN), nameof(Role.TEACHER));

        Description(b => b.WithName("GetKimTasks")
            .Produces<GetKimTasksResponse>()
            .Produces(StatusCodes.Status404NotFound));
    }

    internal sealed class Validator : Validator<GetKimTasksRequest>
    {
        public Validator()
        {
            RuleFor(x => x.KimId).GreaterThan(0).WithMessage("Некорректный ID КИМа.");
        }
    }

    public override async Task HandleAsync(GetKimTasksRequest req, CancellationToken ct)
    {
        var (userId, role) = User.GetIdAndRole();
        var kim = await kimRepository.GetByIdAsync(req.KimId, ct);
        if (kim is null)
        {
            await Send.NotFoundAsync(ct);
            return;
        }

        if (role != Role.ADMIN && (role != Role.TEACHER || kim.CreatorId != userId))
        {
            await Send.ForbiddenAsync(ct);
            return;
        }

        var tasks = await kimRepository.GetTasksByKimIdAsync(kim.Id, ct);
        var response = tasks
            .Select(task => new GetKimTaskResponse(
                Id: task.Id,
                CreatorId: task.CreatorId,
                Number: task.Number,
                Key: task.Key,
                Table: task is { AnswerRowsSize: 1, AnswerColumnsSize: 1 }
                    ? null
                    : new Table(Rows: task.AnswerRowsSize, Columns: task.AnswerColumnsSize),
                Text: task.Text,
                EditorJson: task.EditorJson,
                FileS3Keys: JsonConverter.MapJsonToCollection<File>(task.FileS3Keys)))
            .ToList();

        await Send.OkAsync(new GetKimTasksResponse(response), ct);
    }
}

public sealed class GetKimTasksRequest
{
    [QueryParam]
    public long KimId { get; set; }
}

public sealed record GetKimTasksResponse(List<GetKimTaskResponse> Tasks);
