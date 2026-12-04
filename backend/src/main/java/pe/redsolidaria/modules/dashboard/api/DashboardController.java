package pe.redsolidaria.modules.dashboard.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import pe.redsolidaria.modules.dashboard.application.DashboardQueryService;
import pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.DashboardResponse;

@RestController
@RequestMapping("/api/admin/dashboard")
public class DashboardController {
    private final DashboardQueryService dashboard;
    public DashboardController(DashboardQueryService dashboard) { this.dashboard = dashboard; }
    @GetMapping
    @PreAuthorize("@emergencyAuthorization.canReadDashboard(authentication)")
    public DashboardResponse get(Authentication actor) {
        return dashboard.readForActor(actor.getAuthorities().stream()
                .anyMatch(a -> "ADMIN_MAESTRO".equals(a.getAuthority())));
    }
}
