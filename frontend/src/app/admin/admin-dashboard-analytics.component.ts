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
    const required = new Map<string, { resource: string; unit: string; quantity: number }>();
    const delivered = new Map<string, { resource: string; unit: string; quantity: number }>();
    for (const item of data.needs.required) {
      const key = keyFor(item.resource, item.unit);
      const previous = required.get(key);
      required.set(key, { resource: item.resource, unit: item.unit, quantity: (previous?.quantity ?? 0) + item.quantity });
    }
    for (const item of data.needs.delivered) {
      const key = keyFor(item.resource, item.unit);
      const previous = delivered.get(key);
      delivered.set(key, { resource: item.resource, unit: item.unit, quantity: (previous?.quantity ?? 0) + item.quantity });
    }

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
        delivered: fulfilled?.quantity ?? (requested ? 0 : null),
        requiredWidth: 0,
        deliveredWidth: 0,
      };
      const rows = rowsByUnit.get(unit) ?? [];
      rows.push(row);
      rowsByUnit.set(unit, rows);
    }

    return Array.from(rowsByUnit, ([unit, rows]) => {
      const max = Math.max(0, ...rows.flatMap(row => [row.required ?? 0, row.delivered ?? 0]));
      for (const row of rows) {
        row.requiredWidth = max > 0 && row.required !== null ? (row.required / max) * 100 : 0;
        row.deliveredWidth = max > 0 && row.delivered !== null ? (row.delivered / max) * 100 : 0;
      }
      return { unit, rows };
    });
  }
}
