package pe.redsolidaria.modules.dashboard.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import pe.redsolidaria.modules.dashboard.application.DashboardQueryService;
import pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.DashboardResponse;

@RestController
@RequestMapping("/api/admin/dashboard")
public class DashboardController {
    private final DashboardQueryService dashboard;
    public DashboardController(DashboardQueryService dashboard) { this.dashboard = dashboard; }
    @GetMapping public DashboardResponse get() { return dashboard.read(); }
}
