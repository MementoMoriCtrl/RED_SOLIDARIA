package pe.redsolidaria.modules.dashboard.application;

import java.math.BigDecimal;

/** Pure stock formulas matching the dashboard's pre-aggregated inventory rows. */
public final class InventoryMath {
    private InventoryMath() {}
    public static BigDecimal availableAtCollection(BigDecimal received, BigDecimal sent, BigDecimal historicalReserved) {
        return nonNegative(received.subtract(sent).subtract(historicalReserved));
    }
    private static BigDecimal nonNegative(BigDecimal amount) { return amount.max(BigDecimal.ZERO); }
}
