package pe.redsolidaria.modules.emergencies;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.mockito.ArgumentMatchers.*;
import static pe.redsolidaria.test.SessionWebTestUsers.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import pe.redsolidaria.config.SecurityConfiguration;
import pe.redsolidaria.config.EmergencyAuthorization;
import pe.redsolidaria.modules.access.persistence.UserRepository;
import pe.redsolidaria.modules.emergencies.api.EmergencyManagementController;
import pe.redsolidaria.modules.emergencies.api.dto.EmergencyDtos.EmergencyPageResponse;
import pe.redsolidaria.modules.emergencies.application.EmergencyManagementService;

@WebMvcTest(EmergencyManagementController.class)
@AutoConfigureMockMvc
@Import({SecurityConfiguration.class, EmergencyManagementAuthorizationWebTest.Dependencies.class})
class EmergencyManagementAuthorizationWebTest {
    @Autowired MockMvc mvc;
    @Autowired EmergencyManagementService service;
    @Autowired EmergencyAuthorization authorization;

    @BeforeEach void clearPreviousInvocations() { Mockito.reset(authorization); Mockito.clearInvocations(service); }

    @Test void blocksAnonymousAndAuthenticatedNonAdminFromEmergencyListing() throws Exception {
        mvc.perform(get("/api/admin/emergencias")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/emergencias").with(user("organization").authorities(
                new SimpleGrantedAuthority("DONACION_REGISTRAR")))).andExpect(status().isForbidden());
        verifyNoInteractions(service);
    }

    @Test void allowsAdministratorToListAndCreateEmergency() throws Exception {
        when(authorization.canListEmergencies(any())).thenReturn(true);
        when(service.listForActor(eq("admin"), isNull(), isNull(), eq(0), eq(20), isNull(), isNull()))
                .thenReturn(new EmergencyPageResponse(List.of(), 0, 20, 0, 0, true));
        mvc.perform(get("/api/admin/emergencias").with(user("admin").authorities(
                new SimpleGrantedAuthority("ADMIN_MAESTRO"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content").isArray());
        mvc.perform(post("/api/admin/emergencias").contentType("application/json")
                .content("""
                        {"nombre":"Inundación","tipo":"INUNDACION","fechaInicio":"2026-06-01","estado":"ACTIVA"}
                        """).with(user("admin").authorities(new SimpleGrantedAuthority("ADMIN_MAESTRO"))))
                .andExpect(status().isCreated());
    }

    @Test void blocksEveryMutationForAnonymousAndNonAdministratorUsers() throws Exception {
        var methods = List.of(org.springframework.http.HttpMethod.POST, org.springframework.http.HttpMethod.PUT,
                org.springframework.http.HttpMethod.PATCH, org.springframework.http.HttpMethod.POST,
                org.springframework.http.HttpMethod.PUT);
        var paths = List.of("/api/admin/emergencias", "/api/admin/emergencias/1",
                "/api/admin/emergencias/1/estado", "/api/admin/emergencias/1/zonas",
                "/api/admin/emergencias/1/zonas/9");
        var bodies = List.of(
                "{\"nombre\":\"E\",\"tipo\":\"T\",\"fechaInicio\":\"2026-01-01\",\"estado\":\"ACTIVA\"}",
                "{\"nombre\":\"E\",\"tipo\":\"T\",\"fechaInicio\":\"2026-01-01\"}",
                "{\"estado\":\"CERRADA\"}", "{\"nombre\":\"Zona\"}", "{\"nombre\":\"Zona\"}");
        for (int index = 0; index < paths.size(); index++) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(methods.get(index), paths.get(index))
                    .contentType("application/json").content(bodies.get(index)))
                    .andExpect(status().isUnauthorized());
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request(methods.get(index), paths.get(index))
                    .contentType("application/json").content(bodies.get(index))
                    .with(user("operator").authorities(new SimpleGrantedAuthority("DONACION_REGISTRAR"))))
                    .andExpect(status().isForbidden());
        }
        verifyNoInteractions(service);
    }

    @Test void rejectsInvalidPaginationAndBlankZoneBeforeCallingService() throws Exception {
        when(authorization.canListEmergencies(any())).thenReturn(true);
        when(authorization.canAccessEmergency(any(), anyLong())).thenReturn(true);
        mvc.perform(get("/api/admin/emergencias").param("size", "101")
                .with(user("admin").authorities(new SimpleGrantedAuthority("ADMIN_MAESTRO"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/emergencias/1/zonas").contentType("application/json")
                .content("{\"nombre\":\" \"}")
                .with(user("admin").authorities(new SimpleGrantedAuthority("ADMIN_MAESTRO"))))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }

    @Test void assignmentHistoryIsAvailableOnlyToTheMaster() throws Exception {
        mvc.perform(get("/api/admin/emergencias/4/encargado/historial").with(user("operator").authorities(
                new SimpleGrantedAuthority("EMERGENCIA_GESTIONAR"))))
                .andExpect(status().isForbidden());
        Mockito.verifyNoInteractions(service);
        when(service.managerHistory(4L)).thenReturn(List.of(new pe.redsolidaria.modules.emergencies.api.dto.EmergencyDtos.ManagerAssignmentResponse(
                9L, 4L, 8L, "Ana", "Prueba", "ana@example.test", "SUSPENDIDA", null, null)));
        mvc.perform(get("/api/admin/emergencias/4/encargado/historial").with(user("master").authorities(
                new SimpleGrantedAuthority("ADMIN_MAESTRO"))))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].estado").value("SUSPENDIDA"));
    }

    @TestConfiguration
    static class Dependencies {
        @Bean EmergencyManagementService emergencyManagementService() { return mock(EmergencyManagementService.class); }
        @Bean UserRepository userRepository() { return mock(UserRepository.class); }
        @Bean EmergencyAuthorization emergencyAuthorization() { return mock(EmergencyAuthorization.class); }
    }
}
