import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { CommercialRoutingService } from './commercial-routing.service';
import { environment } from '../../../environments/environment';

describe('CommercialRoutingService (IA /routing/*)', () => {
  let service: CommercialRoutingService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    // Sem interceptor: garante que as credenciais saem do próprio serviço.
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CommercialRoutingService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('envia o cookie (withCredentials) e nenhum header CSRF em optimize e recalculate', () => {
    service.optimizeRoute({} as never).subscribe();
    service.recalculateRoute({} as never).subscribe();

    for (const caminho of ['optimize', 'recalculate']) {
      const req = httpMock.expectOne(`${environment.aiUrl}/routing/${caminho}`);
      expect(req.request.withCredentials).toBeTrue();
      expect(req.request.headers.has('X-Requested-With')).toBeFalse();
      req.flush({});
    }
  });

  it('envia o cookie na busca e no reverse-geocode da IA', () => {
    service.searchAddress('Rua A').subscribe();
    service.reverseGeocode(-23.5, -46.6).subscribe();

    const busca = httpMock.expectOne((r) => r.url.startsWith(`${environment.aiUrl}/routing/search-address`));
    const reverso = httpMock.expectOne((r) => r.url.startsWith(`${environment.aiUrl}/routing/reverse-geocode`));
    expect(busca.request.withCredentials).toBeTrue();
    expect(reverso.request.withCredentials).toBeTrue();
    busca.flush([]);
    reverso.flush({});
  });
});
