package pe.redsolidaria.modules.emergencies;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import pe.redsolidaria.config.EmergencyAuthorization;
import pe.redsolidaria.modules.access.domain.Permission;
import pe.redsolidaria.modules.access.domain.Role;
import pe.redsolidaria.modules.access.domain.UserAccount;
import pe.redsolidaria.modules.access.persistence.UserRepository;
import pe.redsolidaria.modules.donations.persistence.DonationRepository;
import pe.redsolidaria.modules.emergencies.domain.ManagerAssignment;
import pe.redsolidaria.modules.emergencies.persistence.EmergencyRepository;

class EmergencyAuthorizationTest {
    private final UserRepository users = mock(UserRepository.class);
    private final EmergencyRepository emergencies = mock(EmergencyRepository.class);
    private final EmergencyAuthorization authorization = new EmergencyAuthorization(users, emergencies,
            mock(DonationRepository.class), mock(org.springframework.jdbc.core.simple.JdbcClient.class));

    @Test
    void activeManagerCanAccessOnlyItsAssignedEmergency() {
        Role role = new Role("ENCARGADO_EMERGENCIA", "Encargado", null);
        role.asignar(new Permission(EmergencyAuthorization.MANAGE_EMERGENCY, null));
        UserAccount manager = new UserAccount(role, "Ana", "Test", "manager@example.test", "hash", "ACTIVO");
        ReflectionTestUtils.setField(manager, "id", 31L);
        when(users.findByCorreo("manager@example.test")).thenReturn(Optional.of(manager));
        when(emergencies.existsByIdAndActiveManager(7L, 31L, ManagerAssignment.State.ACTIVA)).thenReturn(true);
        when(emergencies.existsByIdAndActiveManager(8L, 31L, ManagerAssignment.State.ACTIVA)).thenReturn(false);
        when(emergencies.findAssignedEmergencyId("manager@example.test", ManagerAssignment.State.ACTIVA))
                .thenReturn(Optional.of(7L));
        var authentication = UsernamePasswordAuthenticationToken.authenticated("manager@example.test", "n/a",
                java.util.List.of(new SimpleGrantedAuthority(EmergencyAuthorization.MANAGE_EMERGENCY)));

        assertTrue(authorization.canManageInventory(authentication));
        assertTrue(authorization.canAccessEmergency(authentication, 7L));
        assertFalse(authorization.canAccessEmergency(authentication, 8L));
        verify(emergencies).existsByIdAndActiveManager(7L, 31L, ManagerAssignment.State.ACTIVA);
        verify(emergencies).existsByIdAndActiveManager(8L, 31L, ManagerAssignment.State.ACTIVA);
    }

    @Test
    void managerWithoutActiveAssignmentCannotManageInventory() {
        Role role = new Role("ENCARGADO_EMERGENCIA", "Encargado", null);
        role.asignar(new Permission(EmergencyAuthorization.MANAGE_EMERGENCY, null));
        UserAccount manager = new UserAccount(role, "Ana", "Test", "manager@example.test", "hash", "ACTIVO");
        when(users.findByCorreo("manager@example.test")).thenReturn(Optional.of(manager));
        when(emergencies.findAssignedEmergencyId("manager@example.test", ManagerAssignment.State.ACTIVA))
                .thenReturn(Optional.empty());
        var authentication = UsernamePasswordAuthenticationToken.authenticated("manager@example.test", "n/a",
                java.util.List.of(new SimpleGrantedAuthority(EmergencyAuthorization.MANAGE_EMERGENCY)));

        assertFalse(authorization.canManageInventory(authentication));
    }

    @Test
    void masterRetainsGlobalEmergencyAccessWithoutAnAssignment() {
        Role role = new Role("ADMIN", "Admin", null);
        role.asignar(new Permission("ACCESO_ADMINISTRAR", null));
        role.asignar(new Permission("DONACION_REGISTRAR", null));
        UserAccount master = new UserAccount(role, "Master", "Test", "master@example.test", "hash", "ACTIVO");
        ReflectionTestUtils.setField(master, "adminMaestro", true);
        when(users.findByCorreo("master@example.test")).thenReturn(Optional.of(master));
        var authentication = UsernamePasswordAuthenticationToken.authenticated("master@example.test", "n/a",
                java.util.List.of(new SimpleGrantedAuthority("ACCESO_ADMINISTRAR")));

        assertTrue(authorization.isMaster(authentication));
        assertTrue(authorization.canManageInventory(authentication));
        assertTrue(authorization.canListEmergencies(authentication));
        assertTrue(authorization.canAccessEmergency(authentication, 7L));
        assertTrue(authorization.canAccessEmergency(authentication, 8L));
    }
}
