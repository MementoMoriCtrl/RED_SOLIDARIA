package pe.redsolidaria.modules.dashboard;

import static org.junit.jupiter.api.Assertions.assertEquals;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import pe.redsolidaria.modules.dashboard.application.InventoryMath;

class InventoryMathTest {
    @Test void collectionStockSubtractsHistoricalReservationsAndShippedGoods() {
        assertEquals(new BigDecimal("45.000"), InventoryMath.availableAtCollection(bd("100"),bd("40"),bd("15")));
    }
    @Test void collectionStockNeverGoesBelowZero() {
        assertEquals(BigDecimal.ZERO, InventoryMath.availableAtCollection(bd("10"),bd("8"),bd("5")));
    }
    @Test void independentCentersAndUnitsRemainSeparateKeys() {
        var acopioA = new pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.CollectionStock(1L,"A","Arroz","KG",bd("10"),bd("0"),bd("0"),bd("10"));
        var acopioB = new pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.CollectionStock(2L,"B","Arroz","KG",bd("7"),bd("0"),bd("0"),bd("7"));
        var liters = new pe.redsolidaria.modules.dashboard.api.dto.DashboardDtos.CollectionStock(1L,"A","Agua","L",bd("8"),bd("0"),bd("0"),bd("8"));
        assertEquals(3, java.util.Set.of(acopioA.centerId()+acopioA.resource()+acopioA.unit(),acopioB.centerId()+acopioB.resource()+acopioB.unit(),liters.centerId()+liters.resource()+liters.unit()).size());
    }
    private static BigDecimal bd(String n) { return new BigDecimal(n).setScale(3); }
}
