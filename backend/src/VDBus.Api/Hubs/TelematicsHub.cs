using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace VDBus.Api.Hubs;

[Authorize]
public class TelematicsHub : Hub
{
    private string RequireTenantClaim()
    {
        var claimTenant = Context.User?.FindFirst("tenant_id")?.Value;
        if (string.IsNullOrWhiteSpace(claimTenant))
            throw new HubException("Không xác định được tenant_id từ phiên đăng nhập.");
        return claimTenant;
    }

    public async Task JoinTenantFleet(string tenantId)
    {
        var claimTenant = RequireTenantClaim();
        if (!string.IsNullOrWhiteSpace(tenantId) && !string.Equals(claimTenant, tenantId, System.StringComparison.OrdinalIgnoreCase))
            throw new HubException("Không có quyền theo dõi đội xe của công ty khác.");
        await Groups.AddToGroupAsync(Context.ConnectionId, $"tenant_{claimTenant}");
    }

    public async Task LeaveTenantFleet(string tenantId)
    {
        var claimTenant = RequireTenantClaim();
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"tenant_{claimTenant}");
    }

    public async Task TrackVehicle(string vehiclePlate)
    {
        var claimTenant = RequireTenantClaim();
        await Groups.AddToGroupAsync(Context.ConnectionId, $"tenant_{claimTenant}_vehicle_{vehiclePlate.ToUpperInvariant()}");
    }

    public async Task UntrackVehicle(string vehiclePlate)
    {
        var claimTenant = RequireTenantClaim();
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"tenant_{claimTenant}_vehicle_{vehiclePlate.ToUpperInvariant()}");
    }
}
