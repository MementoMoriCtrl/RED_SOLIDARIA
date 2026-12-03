package pe.redsolidaria.modules.dashboard;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static pe.redsolidaria.test.SessionWebTestUsers.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import pe.redsolidaria.config.SecurityConfiguration;
import pe.redsolidaria.modules.access.persistence.UserRepository;
import pe.redsolidaria.modules.dashboard.api.DashboardController;
import pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.*;
import pe.redsolidaria.modules.dashboard.application.DashboardQueryService;

@WebMvcTest(DashboardController.class)
@AutoConfigureMockMvc
@Import({SecurityConfiguration.class, DashboardAuthorizationWebTest.MockDependencies.class})
class DashboardAuthorizationWebTest {
    @Autowired MockMvc mvc;
    @Autowired DashboardQueryService dashboard;

    @Test void anonymousIsUnauthorized() throws Exception {
        mvc.perform(get("/api/admin/dashboard")).andExpect(status().isUnauthorized());
    }

    @Test void authenticatedWithoutAdminAuthorityIsForbidden() throws Exception {
        mvc.perform(get("/api/admin/dashboard").with(user("reader").authorities(new SimpleGrantedAuthority("DONACION_REGISTRAR"))))
                .andExpect(status().isForbidden());
    }

    @Test void administratorCanReadDashboard() throws Exception {
        when(dashboard.read()).thenReturn(empty());
        mvc.perform(get("/api/admin/dashboard").with(user("admin").authorities(new SimpleGrantedAuthority("ACCESO_ADMINISTRAR"))))
                .andExpect(status().isOk());
        verify(dashboard).read();
    }

    private static DashboardResponse empty() {
        return new DashboardResponse(new General(0,0,0,0,0),new Emergencies(0,List.of()),new Zones(0,List.of()),
                new Needs(0,0,0,0,List.of(),List.of(),List.of()),new Donations(0,0,0,0,0),
                new Inventory(List.of(),List.of(),List.of()),new Transfers(0,0,0,List.of()),
                new Deliveries(0,0,0,java.math.BigDecimal.ZERO,java.math.BigDecimal.ZERO,0,List.of()));
    }

    @TestConfiguration static class MockDependencies {
        @Bean DashboardQueryService dashboardQueryService() { return mock(DashboardQueryService.class); }
        @Bean UserRepository userRepository() { return mock(UserRepository.class); }
    }
}
