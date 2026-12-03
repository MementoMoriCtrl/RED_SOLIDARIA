package pe.redsolidaria.modules.dashboard.api.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

public final class DashboardDtos {
    private DashboardDtos() {}
    public record DashboardResponse(General general, Emergencies emergencies, Zones zones, Needs needs,
            Donations donations, Inventory inventory, Transfers transfers, Deliveries deliveries) {}
    public record General(long emergencies, long needs, long donations, long transfers, long deliveries) {}
    public record Emergencies(long total, List<StateCount> byState) {}
    public record StateCount(String state, long count) {}
    public record Zones(long total, List<Map<String,Object>> byEmergency) {}
    public record Needs(long total, long pending, long completed, long cancelled, List<Map<String,Object>> byPriority,
            List<Quantity> required, List<Quantity> delivered) {}
    public record Donations(long total, long registered, long collectionReceived, long inTransit, long populationDelivered) {}
    public record Inventory(List<CollectionStock> collection, List<DistributionStock> distribution,
            List<AllocationBalance> allocations) {}
    /** Acopio balance: gross is confirmed receipt; available deducts sent goods and historical reservations. */
    public record CollectionStock(Long centerId, String center, String resource, String unit,
            BigDecimal grossReceived, BigDecimal movedOut, BigDecimal historicalReserved, BigDecimal available) {}
    /** Distribution balance reports only physically confirmed receipts; no center-level assignment link exists. */
    public record DistributionStock(Long centerId, String center, String resource, String unit,
            BigDecimal grossReceived, BigDecimal inTransit) {}
    /** Allocation is global per resource and unit because delivery rows do not reference a distribution center. */
    public record AllocationBalance(String resource, String unit, boolean historical,
            BigDecimal assigned, BigDecimal delivered, BigDecimal reserved) {}
    public record Transfers(long total, long inTransit, long received, List<Quantity> quantities) {}
    public record Deliveries(long operations, long operationsWithAssignment, long operationsWithDelivery,
            BigDecimal assigned, BigDecimal delivered, long donationsWithPopulationEvent, List<Quantity> quantities) {}
    public record Quantity(String resource, String unit, BigDecimal quantity) {}
}
