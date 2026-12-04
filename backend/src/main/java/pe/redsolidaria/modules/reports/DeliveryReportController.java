package pe.redsolidaria.modules.reports;

import java.time.LocalDate;
import java.util.List;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

@RestController
@RequestMapping("/api/admin/reportes/entregas")
public class DeliveryReportController {
    private final DeliveryReportRepository reports;
    private final pe.redsolidaria.config.EmergencyAuthorization authorization;
    public DeliveryReportController(DeliveryReportRepository reports, pe.redsolidaria.config.EmergencyAuthorization authorization) {
        this.reports = reports; this.authorization = authorization;
    }

    public record DeliveryPage(List<DeliveryReportItem> content, int page, int size,
            long totalElements, int totalPages, boolean last) {}

    @GetMapping
    @PreAuthorize("@emergencyAuthorization.canReadReport(authentication)")
    @Transactional(readOnly = true)
    public DeliveryPage list(@RequestParam(required = false) LocalDate fechaDesde,
            @RequestParam(required = false) LocalDate fechaHasta,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size, Authentication actor) {
        ReportDates.validate(fechaDesde, fechaHasta);
        var desde = fechaDesde == null ? null : fechaDesde.atStartOfDay();
        var hasta = fechaHasta == null ? null : fechaHasta.plusDays(1).atStartOfDay();
        var pageable = PageRequest.of(page, size);
        var result = authorization.isMaster(actor) ? reports.findDeliveries(desde, hasta, pageable)
                : reports.findDeliveriesForEmergency(desde, hasta, authorization.assignedEmergency(actor), pageable);
        return new DeliveryPage(result.getContent(), result.getNumber(), result.getSize(),
                result.getTotalElements(), result.getTotalPages(), result.isLast());
    }
}
