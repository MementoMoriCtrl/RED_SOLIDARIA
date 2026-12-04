package pe.redsolidaria.modules.dashboard.application;

import static pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.*;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardQueryService {
    private final JdbcClient jdbc;
    public DashboardQueryService(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional(readOnly = true)
    public DashboardResponse read() {
        var e = counts("SELECT estado,COUNT(*) total FROM emergencia GROUP BY estado");
        var n = counts("SELECT estado,COUNT(*) total FROM necesidad GROUP BY estado");
        var d = counts("SELECT estado,COUNT(*) total FROM donacion GROUP BY estado");
        var t = counts("SELECT estado,COUNT(*) total FROM traslado_recurso GROUP BY estado");
        long needsTotal = n.values().stream().mapToLong(Long::longValue).sum();
        long donationsTotal = d.values().stream().mapToLong(Long::longValue).sum();
        long transfersTotal = scalar("SELECT COUNT(DISTINCT operacion_id) FROM traslado_recurso");
        String projectedComplete = "(n.estado='CERRADA' OR (n.estado='PENDIENTE' AND COALESCE((SELECT SUM(x.cantidad_asignada) FROM detalle_entrega x WHERE x.id_necesidad=n.id_necesidad),0)>=n.cantidad_requerida AND COALESCE((SELECT SUM(x.cantidad_entregada) FROM detalle_entrega x WHERE x.id_necesidad=n.id_necesidad),0)>=n.cantidad_requerida AND NOT EXISTS (SELECT 1 FROM detalle_entrega x WHERE x.id_necesidad=n.id_necesidad GROUP BY x.id_detalle_donacion HAVING SUM(x.cantidad_asignada)>SUM(x.cantidad_entregada))))";
        long deliveredNeeds = scalar("SELECT COUNT(*) FROM necesidad n WHERE " + projectedComplete);
        long pendingNeeds = scalar("SELECT COUNT(*) FROM necesidad n WHERE n.estado='PENDIENTE' AND NOT " + projectedComplete);
        var needQuantities = quantities("SELECT r.nombre resource,u.codigo unit,SUM(n.cantidad_requerida) quantity FROM necesidad n JOIN recurso r ON r.id_recurso=n.id_recurso JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida GROUP BY r.id_recurso,r.nombre,u.codigo");
        var deliveredQuantities = quantities("SELECT r.nombre resource,u.codigo unit,SUM(de.cantidad_entregada) quantity FROM detalle_entrega de JOIN necesidad n ON n.id_necesidad=de.id_necesidad JOIN recurso r ON r.id_recurso=n.id_recurso JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida GROUP BY r.id_recurso,r.nombre,u.codigo");
        var invCollection = jdbc.sql("""
            SELECT c.id_centro_acopio centerId,c.nombre center,r.nombre resource,u.codigo unit,
              SUM(l.cantidad_recibida_acopio) grossReceived,SUM(COALESCE(t.sent,0)) movedOut,
              SUM(COALESCE(a.historical,0)) historicalReserved
            FROM detalle_donacion l JOIN donacion d ON d.id_donacion=l.id_donacion
            JOIN centro_acopio c ON c.id_centro_acopio=d.id_centro_acopio
            JOIN recurso r ON r.id_recurso=l.id_recurso JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida
            LEFT JOIN (SELECT id_detalle_donacion,SUM(cantidad_enviada) sent,
                SUM(CASE WHEN estado='EN_TRANSITO' THEN cantidad_enviada ELSE 0 END) transit
                FROM traslado_recurso GROUP BY id_detalle_donacion) t ON t.id_detalle_donacion=l.id_detalle_donacion
            LEFT JOIN (SELECT id_detalle_donacion,
                SUM(CASE WHEN origen_distribucion=0 THEN cantidad_asignada ELSE 0 END) historical,
                SUM(CASE WHEN origen_distribucion=0 THEN cantidad_asignada ELSE 0 END) reserved
                FROM detalle_entrega GROUP BY id_detalle_donacion) a ON a.id_detalle_donacion=l.id_detalle_donacion
            WHERE r.estado='ACTIVO' AND d.estado IN ('REGISTRADA','RECIBIDA','ALMACENADA','CLASIFICADA')
            GROUP BY c.id_centro_acopio,c.nombre,r.id_recurso,r.nombre,u.codigo
            """).query((rs,i) -> {
                var gross=rs.getBigDecimal("grossReceived"); var moved=rs.getBigDecimal("movedOut");
                var reserved=rs.getBigDecimal("historicalReserved");
                return new CollectionStock(rs.getLong("centerId"),rs.getString("center"),rs.getString("resource"),rs.getString("unit"),gross,moved,reserved,InventoryMath.availableAtCollection(gross,moved,reserved));
            }).list();
        var invDistribution = jdbc.sql("""
            SELECT cd.id_centro_distribucion centerId,cd.nombre center,r.nombre resource,u.codigo unit,
              SUM(COALESCE(t.received,0)) grossReceived,SUM(COALESCE(t.transit,0)) inTransit
            FROM (SELECT id_detalle_donacion,id_centro_distribucion,SUM(cantidad_recibida) received,
                    SUM(CASE WHEN estado='EN_TRANSITO' THEN cantidad_enviada ELSE 0 END) transit
                  FROM traslado_recurso GROUP BY id_detalle_donacion,id_centro_distribucion) t
            JOIN detalle_donacion l ON l.id_detalle_donacion=t.id_detalle_donacion
            JOIN donacion d ON d.id_donacion=l.id_donacion JOIN recurso r ON r.id_recurso=l.id_recurso
            JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida
            JOIN centro_distribucion cd ON cd.id_centro_distribucion=t.id_centro_distribucion
            WHERE r.estado='ACTIVO' AND d.estado IN ('REGISTRADA','RECIBIDA','ALMACENADA','CLASIFICADA')
            GROUP BY cd.id_centro_distribucion,cd.nombre,r.id_recurso,r.nombre,u.codigo
            """).query((rs,i) -> new DistributionStock(rs.getLong("centerId"),rs.getString("center"),rs.getString("resource"),rs.getString("unit"),rs.getBigDecimal("grossReceived"),rs.getBigDecimal("inTransit"))).list();
        var allocations = jdbc.sql("""
            SELECT r.nombre resource,u.codigo unit,de.origen_distribucion historical,
              SUM(de.cantidad_asignada) assigned,SUM(de.cantidad_entregada) delivered,
              SUM(GREATEST(0,de.cantidad_asignada-de.cantidad_entregada)) reserved
            FROM detalle_entrega de JOIN necesidad n ON n.id_necesidad=de.id_necesidad
            JOIN recurso r ON r.id_recurso=n.id_recurso JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida
            GROUP BY r.id_recurso,r.nombre,u.codigo,de.origen_distribucion
            """).query((rs,i) -> new AllocationBalance(rs.getString("resource"),rs.getString("unit"),rs.getBoolean("historical"),rs.getBigDecimal("assigned"),rs.getBigDecimal("delivered"),rs.getBigDecimal("reserved"))).list();
        long deliv = scalar("SELECT COUNT(DISTINCT de.id_entrega) FROM detalle_entrega de WHERE de.cantidad_entregada>0");
        var emergencyStates = jdbc.sql("SELECT estado,COUNT(*) total FROM emergencia GROUP BY estado ORDER BY estado").query((rs,i)->new StateCount(rs.getString(1),rs.getLong(2))).list();
        var assigned = decimal("SELECT COALESCE(SUM(cantidad_asignada),0) FROM detalle_entrega");
        var delivered = decimal("SELECT COALESCE(SUM(cantidad_entregada),0) FROM detalle_entrega");
        var receiptDonations = scalar("SELECT COUNT(DISTINCT id_donacion) FROM movimiento_donacion WHERE tipo_evento IN ('RECEPCION_DONACION','RECEPCION_ACOPIO')");
        var inTransitDonations = scalar("SELECT COUNT(DISTINCT l.id_donacion) FROM traslado_recurso tr JOIN detalle_donacion l ON l.id_detalle_donacion=tr.id_detalle_donacion WHERE tr.estado='EN_TRANSITO'");
        var populationDonations = scalar("SELECT COUNT(DISTINCT id_donacion) FROM movimiento_donacion WHERE tipo_evento='ENTREGA_POBLACION'");
        var transfersByResource = quantities("SELECT r.nombre resource,u.codigo unit,SUM(tr.cantidad_enviada) quantity FROM traslado_recurso tr JOIN detalle_donacion l ON l.id_detalle_donacion=tr.id_detalle_donacion JOIN recurso r ON r.id_recurso=l.id_recurso JOIN unidad_medida u ON u.id_unidad_medida=r.id_unidad_medida GROUP BY r.id_recurso,r.nombre,u.codigo");
        return new DashboardResponse(new General(sum(e),needsTotal,donationsTotal,transfersTotal,deliv),
            new Emergencies(sum(e), emergencyStates),
            new Zones(scalar("SELECT COUNT(*) FROM zona_afectada"), jdbc.sql("SELECT e.nombre emergency,COUNT(z.id_zona_afectada) total FROM emergencia e LEFT JOIN zona_afectada z ON z.id_emergencia=e.id_emergencia GROUP BY e.id_emergencia,e.nombre").query().listOfRows()),
            new Needs(needsTotal,pendingNeeds,deliveredNeeds,get(n,"CANCELADA"),jdbc.sql("SELECT prioridad name,COUNT(*) total FROM necesidad GROUP BY prioridad").query().listOfRows(),needQuantities,deliveredQuantities),
            new Donations(donationsTotal,get(d,"REGISTRADA"),receiptDonations,inTransitDonations,populationDonations),
            new Inventory(invCollection,invDistribution,allocations),new Transfers(transfersTotal,get(t,"EN_TRANSITO"),get(t,"RECIBIDO")+get(t,"RECIBIDO_CON_DIFERENCIA"),transfersByResource),
            new Deliveries(scalar("SELECT COUNT(DISTINCT id_entrega) FROM detalle_entrega"),scalar("SELECT COUNT(DISTINCT id_entrega) FROM detalle_entrega WHERE cantidad_asignada>0"),deliv,assigned,delivered,populationDonations,deliveredQuantities));
    }

    /** Managers receive only global aggregate totals; all identifying breakdowns stay master-only. */
    @Transactional(readOnly = true)
    public DashboardResponse readForActor(boolean master) {
        DashboardResponse full = read();
        if (master) return full;
        return new DashboardResponse(full.general(), full.emergencies(),
                new Zones(full.zones().total(), List.of()),
                new Needs(full.needs().total(), full.needs().pending(), full.needs().completed(),
                        full.needs().cancelled(), List.of(), List.of(), List.of()),
                full.donations(), new Inventory(List.of(), List.of(), List.of()),
                new Transfers(full.transfers().total(), full.transfers().inTransit(), full.transfers().received(), List.of()),
                new Deliveries(full.deliveries().operations(), full.deliveries().operationsWithAssignment(),
                        full.deliveries().operationsWithDelivery(), full.deliveries().assigned(), full.deliveries().delivered(),
                        full.deliveries().donationsWithPopulationEvent(), List.of()));
    }
    private Map<String,Long> counts(String sql) { return jdbc.sql(sql).query((rs,i)->Map.entry(rs.getString(1),rs.getLong(2))).list().stream().collect(java.util.stream.Collectors.toMap(Map.Entry::getKey,Map.Entry::getValue)); }
    private List<Quantity> quantities(String sql) { return jdbc.sql(sql).query((rs,i)->new Quantity(rs.getString("resource"),rs.getString("unit"),rs.getBigDecimal("quantity"))).list(); }
    private long scalar(String sql) { Long value=jdbc.sql(sql).query(Long.class).single(); return value==null?0:value; }
    private BigDecimal decimal(String sql) { BigDecimal value=jdbc.sql(sql).query(BigDecimal.class).single(); return value==null?BigDecimal.ZERO:value; }
    private static long get(Map<String,Long> values,String key) { return values.getOrDefault(key,0L); }
    private static long sum(Map<String,Long> values) { return values.values().stream().mapToLong(Long::longValue).sum(); }
}
