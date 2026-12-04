package pe.redsolidaria.modules.emergencies.persistence;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import pe.redsolidaria.modules.emergencies.domain.ManagerAssignment;
import pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State;

public interface ManagerAssignmentRepository extends JpaRepository<ManagerAssignment, Long> {
    Optional<ManagerAssignment> findByEmergencia_IdAndEstado(Long emergenciaId, State estado);
    Optional<ManagerAssignment> findByUsuario_IdAndEstado(Long usuarioId, State estado);
    List<ManagerAssignment> findAllByEmergencia_IdOrderByCreadaEnDescIdDesc(Long emergenciaId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ManagerAssignment a where a.usuario.id = :usuarioId and a.estado = :estado")
    Optional<ManagerAssignment> findActiveByUserForUpdate(@Param("usuarioId") Long usuarioId,
            @Param("estado") State estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from ManagerAssignment a where a.emergencia.id = :emergenciaId and a.estado = :estado")
    Optional<ManagerAssignment> findActiveByEmergencyForUpdate(@Param("emergenciaId") Long emergenciaId,
            @Param("estado") State estado);

}
