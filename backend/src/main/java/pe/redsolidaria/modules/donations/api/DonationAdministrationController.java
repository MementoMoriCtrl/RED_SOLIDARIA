package pe.redsolidaria.modules.donations.api;

import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.validation.annotation.Validated;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pe.redsolidaria.modules.donations.api.dto.DonationDtos.AdministrativeDonationListItem;
import pe.redsolidaria.modules.donations.api.dto.DonationDtos.DonationTraceResponse;
import pe.redsolidaria.modules.donations.application.DonationQueryService;

@Validated
@RestController
@RequestMapping("/api/donaciones/administracion")
public class DonationAdministrationController {
    private final DonationQueryService service;
    private final pe.redsolidaria.config.EmergencyAuthorization authorization;

    public DonationAdministrationController(DonationQueryService service, pe.redsolidaria.config.EmergencyAuthorization authorization) {
        this.service = service; this.authorization = authorization;
    }

    @GetMapping("/listado")
    @PreAuthorize("@emergencyAuthorization.canListDonations(authentication)")
    public List<AdministrativeDonationListItem> list(
            @RequestParam(required = false) @Size(max = 100) String codigo,
            @RequestParam(required = false) @Size(max = 30) String estado,
            @RequestParam(required = false) java.time.LocalDate fechaDesde,
            @RequestParam(required = false) java.time.LocalDate fechaHasta, Authentication actor) {
        Long scope = authorization.isMaster(actor) ? null : authorization.assignedEmergency(actor);
        return service.listAdministrativeForScope(codigo, estado, fechaDesde, fechaHasta, scope);
    }

    @GetMapping("/{id}")
    @PreAuthorize("@emergencyAuthorization.canAccessDonation(authentication, #id)")
    public DonationTraceResponse findById(@PathVariable Long id) {
        return service.findAdministrativeById(id);
    }
}
