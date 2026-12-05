import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { DashboardResponse } from './dashboard.model';

interface EmergencyChartSegment {
  state: string;
  count: number;
  color: string;
  dasharray: string;
  dashoffset: string;
}

interface NeedChartRow {
  resource: string;
  unit: string;
  required: number | null;
  delivered: number | null;
  requiredWidth: number;
  deliveredWidth: number;
  deliveredExceedsRequired: boolean;
}

interface NeedChartGroup { unit: string; rows: NeedChartRow[]; }

@Component({
  selector: 'app-admin-dashboard-analytics',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './admin-dashboard-analytics.component.html',
  styleUrl: './admin-dashboard-analytics.component.css',
})
export class AdminDashboardAnalyticsComponent {
  readonly dashboard = input.required<DashboardResponse>();
  readonly emergencyTotal = computed(() => this.dashboard().emergencies.total);
  readonly emergencySegments = computed(() => {
    const states = this.dashboard().emergencies.byState;
    const circumference = 2 * Math.PI * 48;
    const sum = states.reduce((total, entry) => total + entry.count, 0);
    let consumed = 0;
    return states.map((entry, index): EmergencyChartSegment => {
      const length = sum > 0 ? (entry.count / sum) * circumference : 0;
      const segment: EmergencyChartSegment = {
        state: entry.state,
        count: entry.count,
        color: `hsl(${(index * 137.508 + 218) % 360} 62% 38%)`,
        dasharray: `${length} ${circumference - length}`,
        dashoffset: `${-consumed}`,
      };
      consumed += length;
      return segment;
    });
  });
  readonly needChartGroups = computed(() => this.buildNeedChartGroups(this.dashboard()));

  private buildNeedChartGroups(data: DashboardResponse): NeedChartGroup[] {
    const keyFor = (resource: string, unit: string): string => JSON.stringify([resource, unit]);
    type QuantityAggregate = { resource: string; unit: string; quantity: number | null };
    const aggregate = (items: DashboardResponse['needs']['required']): Map<string, QuantityAggregate> => {
      const result = new Map<string, QuantityAggregate>();
      for (const item of items) {
        const key = keyFor(item.resource, item.unit);
        const quantity = this.finiteQuantity(item.quantity);
        const previous = result.get(key);
        if (!previous) {
          result.set(key, { resource: item.resource, unit: item.unit, quantity });
          continue;
        }
        const sum = previous.quantity === null || quantity === null ? null : previous.quantity + quantity;
        previous.quantity = sum !== null && Number.isFinite(sum) ? sum : null;
      }
      return result;
    };
    const required = aggregate(data.needs.required);
    const delivered = aggregate(data.needs.delivered);

    const rowsByUnit = new Map<string, NeedChartRow[]>();
    for (const key of new Set([...required.keys(), ...delivered.keys()])) {
      const requested = required.get(key);
      const fulfilled = delivered.get(key);
      const resource = requested?.resource ?? fulfilled?.resource ?? '';
      const unit = requested?.unit ?? fulfilled?.unit ?? '';
      const row: NeedChartRow = {
        resource,
        unit,
        required: requested?.quantity ?? null,
        // Required rows without a delivered aggregate are confirmed zeroes. A
        // delivered-only row has no matching requirement, so keep it unknown.
        delivered: fulfilled ? fulfilled.quantity : requested ? 0 : null,
        requiredWidth: this.requiredPercentage(requested?.quantity ?? null),
        deliveredWidth: this.deliveredPercentage(fulfilled ? fulfilled.quantity : requested ? 0 : null, requested?.quantity ?? null),
        deliveredExceedsRequired: this.exceedsRequired(fulfilled ? fulfilled.quantity : requested ? 0 : null, requested?.quantity ?? null),
      };
      const rows = rowsByUnit.get(unit) ?? [];
      rows.push(row);
      rowsByUnit.set(unit, rows);
    }

    return Array.from(rowsByUnit, ([unit, rows]) => ({ unit, rows }));
  }

  private finiteQuantity(value: unknown): number | null {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
  }

  private requiredPercentage(required: number | null): number {
    return required !== null && required > 0 ? 100 : 0;
  }

  private deliveredPercentage(delivered: number | null, required: number | null): number {
    if (delivered === null || required === null || required <= 0 || delivered <= 0) return 0;
    if (delivered >= required) return 100;
    return (delivered / required) * 100;
  }

  private exceedsRequired(delivered: number | null, required: number | null): boolean {
    return delivered !== null && required !== null && delivered > Math.max(0, required);
  }
}
