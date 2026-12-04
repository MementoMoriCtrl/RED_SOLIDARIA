package pe.redsolidaria.config;

import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import pe.redsolidaria.modules.access.domain.UserAccount;
import pe.redsolidaria.modules.access.persistence.UserRepository;
import pe.redsolidaria.modules.donations.persistence.DonationRepository;
import pe.redsolidaria.modules.emergencies.persistence.EmergencyRepository;

/** Central account, permission, and emergency-scope checks used by method security. */
@Component("emergencyAuthorization")
public class EmergencyAuthorization {
    public static final String MASTER = "ADMIN_MAESTRO";
    public static final String MANAGE_EMERGENCY = "EMERGENCIA_GESTIONAR";
    private final UserRepository users;
    private final EmergencyRepository emergencies;
    private final DonationRepository donations;
    private final JdbcClient jdbc;

    public EmergencyAuthorization(UserRepository users, EmergencyRepository emergencies,
            DonationRepository donations, JdbcClient jdbc) {
        this.users = users;
        this.emergencies = emergencies;
        this.donations = donations;
        this.jdbc = jdbc;
    }

    public boolean isMaster(Authentication authentication) {
        UserAccount actor = actor(authentication);
        return actor != null && actor.esAdministradorMaestro();
    }

    public boolean canListEmergencies(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, MANAGE_EMERGENCY)
                && assignedEmergency(authentication) != null;
    }

    public boolean canAccessEmergency(Authentication authentication, Long emergencyId) {
        if (emergencyId == null || emergencyId <= 0) return false;
        return isMaster(authentication) || hasPermission(authentication, MANAGE_EMERGENCY)
                && assignedTo(authentication, emergencyId);
    }

    public boolean canRegisterDonation(Authentication authentication, Long emergencyId) {
        if (isMaster(authentication)) return true;
        if (!hasPermission(authentication, "DONACION_REGISTRAR") || emergencyId == null) return false;
        return assignedTo(authentication, emergencyId);
    }

    public boolean canAccessDonation(Authentication authentication, Long donationId) {
        if (isMaster(authentication)) return true;
        if (donationId == null || !hasPermission(authentication, "DONACION_CONSULTAR")) return false;
        var donation = donations.findAdministrativeById(donationId);
        return donation.isPresent() && donation.get().getEmergencia() != null
                && assignedTo(authentication, donation.get().getEmergencia().getId());
    }

    public boolean canListDonations(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, "DONACION_CONSULTAR")
                && assignedEmergency(authentication) != null;
    }

    public boolean canOperateDonation(Authentication authentication, Long donationId) {
        if (isMaster(authentication)) return true;
        if (donationId == null || !hasPermission(authentication, "DONACION_CONSULTAR")
                || !hasPermission(authentication, MANAGE_EMERGENCY)) return false;
        var donation = donations.findAdministrativeById(donationId);
        return donation.isPresent() && donation.get().getEmergencia() != null
                && assignedTo(authentication, donation.get().getEmergencia().getId());
    }

    public boolean canReceiveDonation(Authentication authentication, Long donationId) {
        return isMaster(authentication) || hasPermission(authentication, "DONACION_REGISTRAR")
                && hasPermission(authentication, MANAGE_EMERGENCY)
                && donationAssigned(authentication, donationId);
    }

    private boolean donationAssigned(Authentication authentication, Long donationId) {
        if (donationId == null) return false;
        var donation = donations.findAdministrativeById(donationId);
        return donation.isPresent() && donation.get().getEmergencia() != null
                && assignedTo(authentication, donation.get().getEmergencia().getId());
    }

    public boolean canOperateNeed(Authentication authentication, Long needId) {
        if (isMaster(authentication)) return true;
        if (needId == null || !hasPermission(authentication, MANAGE_EMERGENCY)) return false;
        Long emergencyId = jdbc.sql("""
                select z.id_emergencia from necesidad n
                join zona_afectada z on z.id_zona_afectada=n.id_zona_afectada
                where n.id_necesidad=:needId
                """).param("needId", needId).query(Long.class).optional().orElse(null);
        return emergencyId != null && assignedTo(authentication, emergencyId);
    }

    public boolean canOperateNeedAndDonation(Authentication authentication, Long needId, Long donationLineId) {
        if (isMaster(authentication)) return true;
        if (!canOperateNeed(authentication, needId) || donationLineId == null) return false;
        return jdbc.sql("""
                select count(*) from necesidad n
                join zona_afectada z on z.id_zona_afectada=n.id_zona_afectada
                join detalle_donacion dd on dd.id_detalle_donacion=:lineId
                join donacion d on d.id_donacion=dd.id_donacion
                where n.id_necesidad=:needId and d.id_emergencia=z.id_emergencia
                  and n.id_recurso=dd.id_recurso
                """).param("lineId", donationLineId).param("needId", needId)
                .query(Long.class).single() > 0;
    }

    public boolean canOperateDonationLine(Authentication authentication, Long donationLineId) {
        if (isMaster(authentication)) return true;
        if (donationLineId == null || !hasPermission(authentication, MANAGE_EMERGENCY)) return false;
        Long emergencyId = jdbc.sql("""
                select d.id_emergencia from detalle_donacion dd
                join donacion d on d.id_donacion=dd.id_donacion
                where dd.id_detalle_donacion=:lineId
                """).param("lineId", donationLineId).query(Long.class).optional().orElse(null);
        return emergencyId != null && assignedTo(authentication, emergencyId);
    }

    public boolean canOperateTransfer(Authentication authentication, String transferId) {
        if (isMaster(authentication)) return true;
        if (transferId == null || !hasPermission(authentication, MANAGE_EMERGENCY)) return false;
        Long emergencyId = jdbc.sql("""
                select d.id_emergencia from traslado_recurso t
                join detalle_donacion dd on dd.id_detalle_donacion=t.id_detalle_donacion
                join donacion d on d.id_donacion=dd.id_donacion
                where t.operacion_id=:transferId
                """).param("transferId", transferId).query(Long.class).optional().orElse(null);
        return emergencyId != null && assignedTo(authentication, emergencyId);
    }

    public boolean canManageInventory(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, MANAGE_EMERGENCY)
                && assignedEmergency(authentication) != null;
    }

    public boolean canReadResources(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, "RECURSO_CONSULTAR");
    }

    public boolean canReadDashboard(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, "DASHBOARD_CONSULTAR");
    }

    public boolean canReadReport(Authentication authentication) {
        return isMaster(authentication) || hasPermission(authentication, "REPORTE_ENTREGAS_CONSULTAR")
                && assignedEmergency(authentication) != null;
    }

    public Long assignedEmergency(Authentication authentication) {
        UserAccount actor = actor(authentication);
        if (actor == null || !"ACTIVO".equalsIgnoreCase(actor.getEstado())) return null;
        return emergencies.findAssignedEmergencyId(actor.getCorreo(),
                pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State.ACTIVA).orElse(null);
    }

    public boolean hasPermission(Authentication authentication, String permission) {
        UserAccount actor = actor(authentication);
        return actor != null && "ACTIVO".equalsIgnoreCase(actor.getEstado())
                && actor.permisosEfectivos().contains(permission);
    }

    private boolean assignedTo(Authentication authentication, Long emergencyId) {
        UserAccount actor = actor(authentication);
        return actor != null && "ACTIVO".equalsIgnoreCase(actor.getEstado())
                && emergencies.existsByIdAndActiveManager(emergencyId, actor.getId(),
                        pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State.ACTIVA);
    }

    private UserAccount actor(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || authentication.getName() == null) return null;
        return users.findByCorreo(authentication.getName().trim().toLowerCase(Locale.ROOT)).orElse(null);
    }
}
