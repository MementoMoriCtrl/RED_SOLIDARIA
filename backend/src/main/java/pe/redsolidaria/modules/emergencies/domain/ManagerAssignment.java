package pe.redsolidaria.modules.emergencies.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import pe.redsolidaria.modules.access.domain.UserAccount;

@Entity
@Table(name = "asignacion_encargado")
public class ManagerAssignment {
    public enum State { ACTIVA, SUSPENDIDA, REVOCADA }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id_asignacion", columnDefinition = "BIGINT UNSIGNED")
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_emergencia", nullable = false)
    private Emergency emergencia;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_usuario", nullable = false)
    private UserAccount usuario;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 20)
    private State estado;
    @Column(name = "creada_en", insertable = false, updatable = false)
    private LocalDateTime creadaEn;
    @Column(name = "actualizada_en", insertable = false, updatable = false)
    private LocalDateTime actualizadaEn;
    @Column(name = "usuario_activo_id", insertable = false, updatable = false,
            columnDefinition = "BIGINT UNSIGNED")
    private Long usuarioActivoId;
    @Column(name = "emergencia_activa_id", insertable = false, updatable = false,
            columnDefinition = "BIGINT UNSIGNED")
    private Long emergenciaActivaId;

    protected ManagerAssignment() {}

    public ManagerAssignment(Emergency emergencia, UserAccount usuario) {
        this.emergencia = emergencia;
        this.usuario = usuario;
        this.estado = State.ACTIVA;
    }

    public void cambiarEstado(State estado) { this.estado = estado; }
    public Long getId() { return id; }
    public Emergency getEmergencia() { return emergencia; }
    public UserAccount getUsuario() { return usuario; }
    public State getEstado() { return estado; }
    public LocalDateTime getCreadaEn() { return creadaEn; }
    public LocalDateTime getActualizadaEn() { return actualizadaEn; }
}
