package pe.redsolidaria.modules.donations;

import static org.junit.jupiter.api.Assertions.assertNull;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import pe.redsolidaria.modules.access.domain.UserAccount;
import pe.redsolidaria.modules.donations.application.DonationQueryService;
import pe.redsolidaria.modules.donations.domain.Donation;
import pe.redsolidaria.modules.donations.domain.DonationLine;
import pe.redsolidaria.modules.donations.domain.DonationMovement;
import pe.redsolidaria.modules.donations.domain.Donor;
import pe.redsolidaria.modules.donations.persistence.DonationMovementRepository;
import pe.redsolidaria.modules.donations.persistence.DonationRepository;
import pe.redsolidaria.modules.emergencies.domain.Emergency;
import pe.redsolidaria.modules.resources.domain.CollectionCenter;
import pe.redsolidaria.modules.resources.domain.MeasurementUnit;
import pe.redsolidaria.modules.resources.domain.Resource;

class DonationQueryServiceTest {
    private DonationRepository donations;
    private DonationMovementRepository movements;
    private DonationQueryService service;

    @BeforeEach
    void setUp() {
        donations = mock(DonationRepository.class);
        movements = mock(DonationMovementRepository.class);
        var custody = mock(pe.redsolidaria.modules.donations.application.DonationCustodyService.class);
        when(custody.read(org.mockito.ArgumentMatchers.any(),org.mockito.ArgumentMatchers.anyList()))
            .thenReturn(new pe.redsolidaria.modules.donations.api.dto.CustodyDtos.AdministrativeCustody(null,
                new pe.redsolidaria.modules.donations.api.dto.CustodyDtos.PublicCustody("Dirección protegida",null,List.of()),List.of(),List.of()));
        service = new DonationQueryService(donations, movements,custody);
    }

    @Test
    void returnsDonationDetailsAndChronologicalMovementHistoryWithoutUserSecrets() {
        LocalDateTime registeredAt = LocalDateTime.parse("2026-04-02T10:00:00");
        LocalDateTime movedAt = LocalDateTime.parse("2026-04-02T10:05:00");
        Donation donation = mock(Donation.class);
        Donor donor = mock(Donor.class);
        CollectionCenter center = mock(CollectionCenter.class);
        Emergency emergency = mock(Emergency.class);
        DonationLine line = mock(DonationLine.class);
        Resource resource = mock(Resource.class);
        MeasurementUnit unit = mock(MeasurementUnit.class);
        DonationMovement movement = mock(DonationMovement.class);
        DonationMovement laterMovement = mock(DonationMovement.class);
        UserAccount responsible = mock(UserAccount.class);

        when(donations.findByCodigoTrazabilidad("RS-TRACE-1")).thenReturn(Optional.of(donation));
        when(donations.findAdministrativeById(31L)).thenReturn(Optional.of(donation));
        when(donation.getId()).thenReturn(31L);
        when(donation.getCodigoTrazabilidad()).thenReturn("RS-TRACE-1");
        when(donation.getFechaRegistro()).thenReturn(registeredAt);
        when(donation.getFechaIngreso()).thenReturn(registeredAt);
        when(donation.getEstado()).thenReturn("REGISTRADA");
        when(donation.getObservaciones()).thenReturn("RecepciÃ³n inicial");
        when(donation.getDonante()).thenReturn(donor);
        when(donor.getId()).thenReturn(8L);
        when(donor.getNombre()).thenReturn("Donante de prueba");
        when(donation.getCentroAcopio()).thenReturn(center);
        when(center.getId()).thenReturn(5L);
        when(center.getNombre()).thenReturn("Centro principal");
        when(center.getUbicacion()).thenReturn("Miraflores");
        when(donation.getEmergencia()).thenReturn(emergency);
        when(emergency.getId()).thenReturn(4L);
        when(emergency.getNombre()).thenReturn("Emergencia norte");
        when(donation.getDetalles()).thenReturn(List.of(line));
        when(line.getRecurso()).thenReturn(resource);
        when(resource.getId()).thenReturn(12L);
        when(resource.getNombre()).thenReturn("Agua");
        when(resource.getUnidadMedida()).thenReturn(unit);
        when(unit.getCodigo()).thenReturn("L");
        when(unit.getNombre()).thenReturn("Litro");
        when(unit.getSimbolo()).thenReturn("L");
        when(line.getCantidadDonada()).thenReturn(new BigDecimal("20.000"));
        when(line.getCantidadRecibidaAcopio()).thenReturn(new BigDecimal("18.000"));
        when(movements.findAllByDonacion_IdOrderByFechaHoraAscIdAsc(31L))
                .thenReturn(List.of(movement, laterMovement));
        when(movement.getEstadoAnterior()).thenReturn(null);
        when(movement.getEstadoNuevo()).thenReturn("REGISTRADA");
        when(movement.getFechaHora()).thenReturn(movedAt);
        when(movement.getUbicacion()).thenReturn("Miraflores");
        when(movement.getObservaciones()).thenReturn("RecepciÃ³n inicial");
        when(movement.getResponsable()).thenReturn(responsible);
        when(responsible.getNombre()).thenReturn("Ana");
        when(responsible.getApellido()).thenReturn("PÃ©rez");
        when(laterMovement.getEstadoAnterior()).thenReturn("REGISTRADA");
        when(laterMovement.getEstadoNuevo()).thenReturn("RECIBIDA");
        when(laterMovement.getFechaHora()).thenReturn(movedAt.plusMinutes(10));
        when(laterMovement.getResponsable()).thenReturn(responsible);

        var response = service.findByTrackingCode(" RS-TRACE-1 ");

        assertEquals("RS-TRACE-1", response.codigoTrazabilidad());
        assertEquals("Donante de prueba", response.donante().nombre());
        assertEquals("Centro principal", response.centroAcopio().nombre());
        assertEquals("Emergencia norte", response.emergenciaNombre());
        assertEquals(new BigDecimal("20.000"), response.detalles().getFirst().cantidadDonada());
        assertEquals("Litro", response.detalles().getFirst().unidadNombre());
        assertEquals("REGISTRADA", response.movimientos().getFirst().estadoNuevo());
        assertEquals(movedAt, response.movimientos().getFirst().fechaHora());
        assertEquals("RECIBIDA", response.movimientos().get(1).estadoNuevo());
        assertEquals("Ana PÃ©rez", response.movimientos().getFirst().responsableNombre());
        verify(movements).findAllByDonacion_IdOrderByFechaHoraAscIdAsc(31L);

        when(movement.getTipoEvento()).thenReturn("RECEPCION_DONACION");
        var publicResponse = service.findPublicByTrackingCode("RS-TRACE-1");
        assertEquals("RECIBIDA",publicResponse.estado());
        assertEquals("RS-TRACE-1", publicResponse.codigoTrazabilidad());
        assertEquals("Agua", publicResponse.detalles().getFirst().recursoNombre());
        assertEquals(new BigDecimal("20.000"), publicResponse.detalles().getFirst().cantidadDonada());
        assertTrue(publicResponse.movimientos().stream().anyMatch(m -> "Verificación física confirmada".equals(m.descripcion())));
        assertTrue(publicResponse.trazabilidad().recursos().isEmpty());
        assertFalse(publicResponse.toString().contains("Donante de prueba"));
        assertFalse(publicResponse.toString().contains("Ana"));
        assertFalse(publicResponse.toString().contains("observaciones"));

        var adminResponse = service.findAdministrativeById(31L);
        assertEquals(31L, adminResponse.id());
        assertEquals("Donante de prueba", adminResponse.donante().nombre());
        assertEquals("Emergencia norte", adminResponse.emergenciaNombre());
        assertEquals(donation.getObservaciones(), adminResponse.observaciones());
        assertTrue(adminResponse.movimientos().getFirst().responsableNombre().startsWith("Ana"));
    }

    @Test
    void returnsNotFoundWhenTrackingCodeDoesNotExist() {
        when(donations.findByCodigoTrazabilidad("RS-MISSING")).thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.findByTrackingCode("RS-MISSING"));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());
    }

    @Test
    void appliesAdministrativeCodeAndStateFiltersAndRejectsUnknownStates() {
        when(donations.findAdministrativeList("RS-TRACE", "REGISTRADA")).thenReturn(List.of());
        assertEquals(List.of(), service.listAdministrative(" RS-TRACE ", " registrada "));
        verify(donations).findAdministrativeList("RS-TRACE", "REGISTRADA");

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.listAdministrative(null, "DESCONOCIDO"));
        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
    }

    @Test
    void validatesAdministrativeIdentifierAndReturnsNotFoundForMissingDonation() {
        ResponseStatusException invalid = assertThrows(ResponseStatusException.class,
                () -> service.findAdministrativeById(0L));
        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatusCode());

        when(donations.findAdministrativeById(404L)).thenReturn(Optional.empty());
        ResponseStatusException missing = assertThrows(ResponseStatusException.class,
                () -> service.findAdministrativeById(404L));
        assertEquals(HttpStatus.NOT_FOUND, missing.getStatusCode());
    }
}
