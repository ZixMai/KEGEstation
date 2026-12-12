using FastEndpoints;
using FluentValidation;
using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using KEGEstation.Domain.Utils;
using KEGEstation.Presentation.Groups;
using Microsoft.EntityFrameworkCore;

namespace KEGEstation.Presentation.Endpoints.Features.Kim;

public class UpdateEndpoint(IKimRepository kims, IKimTaskRepository tasks)
    : Endpoint<UpdateKimRequest>
{
    public override void Configure()
    {
        Put("/update/{kimId:long}");
        Group<KimGroup>();
        Roles(nameof(Role.ADMIN), nameof(Role.TEACHER));

        Description(b => b.WithName("UpdateKim").Produces(StatusCodes.Status404NotFound));
    }

    internal sealed class Validator : Validator<UpdateKimRequest>
    {
        public Validator()
        {
            RuleFor(x => x.KimId).GreaterThan(0).WithMessage("Некорректный ID КИМа.");
            RuleFor(x => x.Name).NotEmpty().WithMessage("Укажите название КИМа.");
            RuleFor(x => x.TaskIds)
                .Cascade(CascadeMode.Stop)
                .NotNull().WithMessage("Передайте массив ID заданий.")
                .Must(ids => ids!.Count == ids.Distinct().Count())
                .WithMessage("ID заданий не должны повторяться.");
            RuleForEach(x => x.TaskIds).GreaterThan(0).WithMessage("Некорректный ID задания.");
        }
    }

    public override async Task HandleAsync(UpdateKimRequest req, CancellationToken ct)
    {
        var (userId, role) = User.GetIdAndRole();
        var kim = await kims.GetByIdAsync(req.KimId, ct);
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

        var taskIds = req.TaskIds!;
        var existingTaskIds = await tasks.GetExistingIdsAsync(taskIds, ct);
        var missingTaskIds = taskIds.Except(existingTaskIds).Order().ToArray();
        if (missingTaskIds.Length > 0)
        {
            AddError(x => x.TaskIds, $"Задания не найдены: {string.Join(", ", missingTaskIds)}.");
            await Send.ErrorsAsync(cancellation: ct);
            return;
        }

        try
        {
            if (!await kims.UpdateWithTasksAsync(kim.Id, req.Name!, req.Description, taskIds, ct))
            {
                await Send.NotFoundAsync(ct);
                return;
            }
            await Send.NoContentAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            await Send.NotFoundAsync(ct);
        }
    }
}

public sealed class UpdateKimRequest
{
    [RouteParam]
    public long KimId { get; set; }

    public string? Name { get; set; }

    public string? Description { get; set; }

    public List<long>? TaskIds { get; set; }
}
