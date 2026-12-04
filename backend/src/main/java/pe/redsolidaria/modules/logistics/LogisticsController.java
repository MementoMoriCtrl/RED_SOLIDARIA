package pe.redsolidaria.modules.logistics;

import static pe.redsolidaria.modules.logistics.LogisticsDtos.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/logistica")
public class LogisticsController {
    private final LogisticsService service;
    private final pe.redsolidaria.config.EmergencyAuthorization authorization;
    public LogisticsController(LogisticsService service, pe.redsolidaria.config.EmergencyAuthorization authorization) {
        this.service=service; this.authorization=authorization;
    }
    @GetMapping("/centros-distribucion")
    @PreAuthorize("@emergencyAuthorization.canManageInventory(authentication)")
    public List<Center> centers() { return service.centers(); }
    @PostMapping("/centros-distribucion") @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public void create(@Valid @RequestBody SaveCenter request,Authentication actor) { service.saveCenter(null,request,actor.getName()); }
    @PutMapping("/centros-distribucion/{id}") @PreAuthorize("hasAuthority('ADMIN_MAESTRO')")
    public void update(@PathVariable long id,@Valid @RequestBody SaveCenter request,Authentication actor) { service.saveCenter(id,request,actor.getName()); }
    @GetMapping("/existencias") @PreAuthorize("@emergencyAuthorization.canManageInventory(authentication)")
    public List<Stock> stock(@RequestParam(defaultValue="0") @Min(0) int page, Authentication actor) {
        return service.stock(page, emergencyId(actor));
    }
    @GetMapping("/traslados") @PreAuthorize("@emergencyAuthorization.canManageInventory(authentication)")
    public List<Transfer> history(@RequestParam(defaultValue="0") @Min(0) int page, Authentication actor) {
        return service.history(page, emergencyId(actor));
    }
    @PostMapping("/traslados")
    @PreAuthorize("@emergencyAuthorization.canOperateDonationLine(authentication, #request.detalleDonacionId())")
    public Transfer dispatch(@Valid @RequestBody Dispatch request,Authentication actor) { return service.dispatch(request,actor.getName()); }
    @PostMapping("/traslados/{id}/recepcion")
    @PreAuthorize("@emergencyAuthorization.canOperateTransfer(authentication, #id)")
    public Transfer receive(@PathVariable String id,@Valid @RequestBody Receive request,Authentication actor) { return service.receive(id,request,actor.getName()); }

    private Long emergencyId(Authentication actor) {
        return authorization.isMaster(actor) ? null : authorization.assignedEmergency(actor);
    }
}
