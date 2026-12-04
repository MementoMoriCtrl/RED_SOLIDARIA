package pe.redsolidaria.modules.emergencies.api;

import static pe.redsolidaria.modules.emergencies.api.dto.EmergencyDtos.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pe.redsolidaria.modules.emergencies.application.EmergencyManagementService;

@RestController
@RequestMapping("/api/admin/emergencias")
public class EmergencyManagementController {
    private final EmergencyManagementService service;

    public EmergencyManagementController(EmergencyManagementService service) { this.service = service; }

    @GetMapping
    @PreAuthorize("@emergencyAuthorization.canListEmergencies(authentication)")
    public EmergencyPageResponse list(@RequestParam(required = false) @Size(max = 150) String texto,
            @RequestParam(required = false) @Size(max = 30) String estado,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(required = false) java.time.LocalDate fechaDesde,
            @RequestParam(required = false) java.time.LocalDate fechaHasta, Authentication authentication) {
        return service.listForActor(authentication.getName(), texto, estado, page, size, fechaDesde, fechaHasta);
    }

    @GetMapping("/{id}")
    @PreAuthorize("@emergencyAuthorization.canAccessEmergency(authentication, #id)")
    public EmergencyDetailResponse findById(@PathVariable long id) { return service.findById(id); }

    @PostMapping
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    @ResponseStatus(HttpStatus.CREATED)
    public EmergencyDetailResponse create(@Valid @RequestBody CreateEmergencyRequest request, Authentication authentication) {
        return service.create(authentication.getName(), request);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public EmergencyDetailResponse update(@PathVariable long id, @Valid @RequestBody SaveEmergencyRequest request,
            Authentication authentication) {
        return service.update(id, authentication.getName(), request);
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public EmergencyDetailResponse changeState(@PathVariable long id,
            @Valid @RequestBody ChangeEmergencyStateRequest request, Authentication authentication) {
        return service.changeState(id, authentication.getName(), request);
    }

    @PostMapping("/{id}/zonas")
    @PreAuthorize("@emergencyAuthorization.canAccessEmergency(authentication, #id)")
    @ResponseStatus(HttpStatus.CREATED)
    public AffectedZoneResponse createZone(@PathVariable long id, @Valid @RequestBody SaveAffectedZoneRequest request,
            Authentication authentication) {
        return service.createZone(id, authentication.getName(), request);
    }

    @PutMapping("/{id}/zonas/{zoneId}")
    @PreAuthorize("@emergencyAuthorization.canAccessEmergency(authentication, #id)")
    public AffectedZoneResponse updateZone(@PathVariable long id, @PathVariable long zoneId,
            @Valid @RequestBody SaveAffectedZoneRequest request, Authentication authentication) {
        return service.updateZone(id, zoneId, authentication.getName(), request);
    }

    @GetMapping("/{id}/encargado")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public EmergencyManagerResponse manager(@PathVariable long id) { return service.manager(id); }

    @GetMapping("/{id}/encargado/historial")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public java.util.List<ManagerAssignmentResponse> managerHistory(@PathVariable long id) {
        return service.managerHistory(id);
    }

    @PutMapping("/{id}/encargado")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public EmergencyManagerResponse assignManager(@PathVariable long id,
            @Valid @RequestBody AssignEmergencyManagerRequest request, Authentication authentication) {
        return service.assignManager(id, request.usuarioId(), authentication.getName());
    }

    @DeleteMapping("/{id}/encargado")
    @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public EmergencyManagerResponse revokeManager(@PathVariable long id, Authentication authentication) {
        return service.assignManager(id, null, authentication.getName());
    }
}
