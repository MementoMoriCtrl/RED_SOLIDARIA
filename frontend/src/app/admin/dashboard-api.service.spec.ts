import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DashboardApiService } from './dashboard-api.service';

describe('DashboardApiService', () => {
  let service: DashboardApiService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DashboardApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('requests the typed administrative dashboard endpoint', () => {
    let result: unknown;
    service.getDashboard().subscribe(value => { result = value; });
    const request = http.expectOne('/api/admin/dashboard');
    expect(request.request.method).toBe('GET');
    request.flush({ general: { emergencies: 2, needs: 4, donations: 3, transfers: 1, deliveries: 1 } });
    expect(result).toEqual({ general: { emergencies: 2, needs: 4, donations: 3, transfers: 1, deliveries: 1 } });
  });
});
