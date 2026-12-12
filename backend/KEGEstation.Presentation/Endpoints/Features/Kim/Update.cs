using System.Data;
using System.Security.Claims;
using FastEndpoints;
using FluentValidation;
using KEGEstation.Application.Abstractions;
using KEGEstation.Domain;
using KEGEstation.Domain.Utils;
using KEGEstation.Presentation.Groups;
using Microsoft.EntityFrameworkCore;
using DbContext = KEGEstation.Infrastructure.DbContext;

namespace KEGEstation.Presentation.Endpoints.Features.Kim;

public class UpdateEndpoint(DbContext db, IKimRepository kims, IKimTaskRepository tasks)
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
        
        if (role != Role.ADMIN && (kim?.CreatorId != userId || role == Role.STUDENT || role == Role.TEACHER))
        {
            await Send.ForbiddenAsync(ct);
            return;
        }

        try
        {
            await kims.ReplaceTasksAsync(req.KimId, req.TaskIds ?? [], ct);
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

    [FromBody]
    public List<long>? TaskIds { get; set; }
}
