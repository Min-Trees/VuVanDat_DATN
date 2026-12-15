using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace VDBus.Api.Hubs;

[Authorize]
public class TelematicsHub : Hub
{
    public async Task JoinTenantFleet(string tenantId)
    {
        var claimTenant = Context.User?.FindFirst("tenant_id")?.Value;
        var targetTenant = !string.IsNullOrWhiteSpace(claimTenant) ? claimTenant : tenantId;
        await Groups.AddToGroupAsync(Context.ConnectionId, $"tenant_{targetTenant}");
    }

    public async Task LeaveTenantFleet(string tenantId)
    {
        var claimTenant = Context.User?.FindFirst("tenant_id")?.Value;
        var targetTenant = !string.IsNullOrWhiteSpace(claimTenant) ? claimTenant : tenantId;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"tenant_{targetTenant}");
    }

    public async Task TrackVehicle(string vehiclePlate)
    {
        await Groups.AddToGroupAsync(Context.ConnectionId, $"vehicle_{vehiclePlate.ToUpperInvariant()}");
    }

    public async Task UntrackVehicle(string vehiclePlate)
    {
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"vehicle_{vehiclePlate.ToUpperInvariant()}");
    }
}
