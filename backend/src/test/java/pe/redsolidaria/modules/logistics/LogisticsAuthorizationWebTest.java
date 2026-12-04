package pe.redsolidaria.modules.logistics;
import static org.mockito.Mockito.*;
import static pe.redsolidaria.test.SessionWebTestUsers.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import pe.redsolidaria.config.SecurityConfiguration;
import pe.redsolidaria.config.EmergencyAuthorization;
import pe.redsolidaria.modules.access.persistence.UserRepository;
@WebMvcTest(LogisticsController.class)
@Import({SecurityConfiguration.class,LogisticsAuthorizationWebTest.Dependencies.class})
class LogisticsAuthorizationWebTest {
    @Autowired MockMvc mvc;
    @Autowired LogisticsService service;
    @Autowired EmergencyAuthorization authorization;
    @Test void protectsAllLogisticsOperationsOnBackend() throws Exception {
        for(String path : new String[]{"/existencias","/traslados","/centros-distribucion"}) {
            mvc.perform(get("/api/admin/logistica"+path)).andExpect(status().isUnauthorized());
            mvc.perform(get("/api/admin/logistica"+path).with(user("registrar").authorities(() -> "DONACION_REGISTRAR"))).andExpect(status().isForbidden());
            mvc.perform(get("/api/admin/logistica"+path).with(user("manager").authorities(() -> "EMERGENCIA_GESTIONAR"))).andExpect(status().isForbidden());
        }
        when(authorization.canManageInventory(argThat(actor -> "master".equals(actor.getName())))).thenReturn(true);
        when(authorization.isMaster(argThat(actor -> "master".equals(actor.getName())))).thenReturn(true);
        for(String path : new String[]{"/existencias","/traslados","/centros-distribucion"})
            mvc.perform(get("/api/admin/logistica"+path).with(user("master").authorities(() -> "ADMIN_MAESTRO"))).andExpect(status().isOk());
        mvc.perform(post("/api/admin/logistica/traslados").with(user("registrar").authorities(() -> "DONACION_REGISTRAR"))
                .contentType("application/json").content("{\"operacionId\":\"42f5dc0e-ec90-48aa-8ba8-b130b2aec489\",\"detalleDonacionId\":1,\"centroDistribucionId\":2,\"cantidad\":1}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/logistica/traslados/test/recepcion").with(user("registrar").authorities(() -> "DONACION_REGISTRAR"))
                .contentType("application/json").content("{\"operacionId\":\"42f5dc0e-ec90-48aa-8ba8-b130b2aec489\",\"cantidad\":1}"))
                .andExpect(status().isForbidden());
    }
    @Test void validatesUuidQuantitiesAndDispatchContract() throws Exception {
        String body="{\"operacionId\":\"42f5dc0e-ec90-48aa-8ba8-b130b2aec489\",\"detalleDonacionId\":1,\"centroDistribucionId\":2,\"cantidad\":10}";
        when(authorization.canOperateDonationLine(argThat(actor -> "master".equals(actor.getName())), anyLong())).thenReturn(true);
        when(authorization.canOperateTransfer(argThat(actor -> "master".equals(actor.getName())), anyString())).thenReturn(true);
        mvc.perform(post("/api/admin/logistica/traslados").with(user("master").authorities(() -> "ADMIN_MAESTRO")).contentType("application/json").content(body)).andExpect(status().isOk());
        verify(service).dispatch(any(),eq("master"));
        mvc.perform(post("/api/admin/logistica/traslados").with(user("master").authorities(() -> "ADMIN_MAESTRO")).contentType("application/json").content(body.replace("10}","0}"))).andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/logistica/traslados/x/recepcion").with(user("master").authorities(() -> "ADMIN_MAESTRO")).contentType("application/json").content("{\"cantidad\":1}")).andExpect(status().isBadRequest());
    }
    @TestConfiguration static class Dependencies {
        @Bean LogisticsService service() { return mock(LogisticsService.class); }
        @Bean UserRepository users() { return mock(UserRepository.class); }
        @Bean EmergencyAuthorization emergencyAuthorization() { return mock(EmergencyAuthorization.class); }
    }
}
