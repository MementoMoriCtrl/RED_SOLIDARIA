package pe.redsolidaria.modules.emergencies.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;
import org.springframework.data.repository.query.Param;
import pe.redsolidaria.modules.emergencies.domain.Emergency;

public interface EmergencyRepository extends JpaRepository<Emergency, Long> {
    @Query("select (count(a) > 0) from ManagerAssignment a where a.emergencia.id = :id and a.usuario.id = :encargadoId and a.estado = :estado")
    boolean existsByIdAndActiveManager(@Param("id") Long id, @Param("encargadoId") Long encargadoId,
            @Param("estado") pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State estado);

    @Query("select a.emergencia.id from ManagerAssignment a where a.usuario.correo = :correo and a.estado = :estado")
    java.util.Optional<Long> findAssignedEmergencyId(@Param("correo") String correo,
            @Param("estado") pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State estado);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Emergency e where e.id = :id")
    java.util.Optional<Emergency> findByIdForUpdate(@Param("id") Long id);

    @Query(value = """
            select e from Emergency e join ManagerAssignment a on a.emergencia = e where a.usuario.id = :userId and a.estado = :assignmentState
              and (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
            """, countQuery = """
            select count(e) from Emergency e join ManagerAssignment a on a.emergencia = e where a.usuario.id = :userId and a.estado = :assignmentState
              and (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
            """)
    Page<Emergency> searchAssigned(@Param("userId") Long userId, @Param("texto") String texto,
            @Param("estado") String estado, @Param("assignmentState") pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State assignmentState, Pageable pageable);

    @Query("""
            select e from Emergency e join ManagerAssignment a on a.emergencia = e where a.usuario.id = :userId and a.estado = :assignmentState
              and (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
              and (:desde is null or e.fechaInicio >= :desde)
              and (:hasta is null or e.fechaInicio <= :hasta)
            """)
    Page<Emergency> searchAssignedByDate(@Param("userId") Long userId, @Param("texto") String texto,
            @Param("estado") String estado, @Param("desde") java.time.LocalDate desde,
            @Param("hasta") java.time.LocalDate hasta, @Param("assignmentState") pe.redsolidaria.modules.emergencies.domain.ManagerAssignment.State assignmentState, Pageable pageable);
    @Query(value = """
            select e from Emergency e
            where (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
            """,
            countQuery = """
            select count(e) from Emergency e
            where (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
            """)
    Page<Emergency> search(@Param("texto") String texto, @Param("estado") String estado, Pageable pageable);

    @Query("""
            select e from Emergency e where (:estado is null or upper(e.estado) = upper(:estado))
              and (:texto is null or lower(e.nombre) like lower(concat('%', :texto, '%'))
                   or lower(e.tipo) like lower(concat('%', :texto, '%')))
              and (:desde is null or e.fechaInicio >= :desde)
              and (:hasta is null or e.fechaInicio <= :hasta)
            """)
    Page<Emergency> searchByDate(@Param("texto") String texto, @Param("estado") String estado,
            @Param("desde") java.time.LocalDate desde, @Param("hasta") java.time.LocalDate hasta, Pageable pageable);
}
