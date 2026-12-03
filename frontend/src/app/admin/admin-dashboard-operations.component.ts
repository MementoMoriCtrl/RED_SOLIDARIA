import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { DashboardResponse } from './dashboard.model';

@Component({
  selector: 'app-admin-dashboard-operations',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './admin-dashboard-operations.component.html',
  styleUrl: './admin-dashboard-operations.component.css',
})
export class AdminDashboardOperationsComponent {
  readonly dashboard = input.required<DashboardResponse>();
}
