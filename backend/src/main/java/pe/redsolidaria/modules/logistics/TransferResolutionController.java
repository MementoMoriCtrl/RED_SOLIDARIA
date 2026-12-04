package pe.redsolidaria.modules.logistics;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/logistica")
public class TransferResolutionController {
    private final TransferResolutionService service;
    private final pe.redsolidaria.config.EmergencyAuthorization authorization;
    public TransferResolutionController(TransferResolutionService service, pe.redsolidaria.config.EmergencyAuthorization authorization) {
        this.service=service; this.authorization=authorization;
    }
    @GetMapping("/resoluciones")
    @PreAuthorize("@emergencyAuthorization.canManageInventory(authentication)")
    public java.util.List<ResolutionDtos.Resolution> history(@RequestParam(defaultValue="0") @Min(0) int page, Authentication actor) {
        return service.history(page, authorization.isMaster(actor) ? null : authorization.assignedEmergency(actor));
    }
    @PostMapping("/traslados/{id}/resolucion")
    @PreAuthorize("@emergencyAuthorization.canOperateTransfer(authentication, #id)")
    public ResolutionDtos.Resolution resolve(@PathVariable String id,
            @Valid @RequestBody ResolutionDtos.Request request, Authentication actor) { return service.resolve(id,request,actor.getName()); }
}
