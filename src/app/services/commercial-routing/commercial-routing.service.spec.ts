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

  it('envia o cookie (withCredentials) e o header CSRF em optimize e recalculate', () => {
    service.optimizeRoute({} as never).subscribe();
    service.recalculateRoute({} as never).subscribe();

    for (const caminho of ['optimize', 'recalculate']) {
      const req = httpMock.expectOne(`${environment.aiUrl}/routing/${caminho}`);
      expect(req.request.withCredentials).toBeTrue();
      expect(req.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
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
    expect(busca.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(reverso.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    busca.flush([]);
    reverso.flush({});
  });

  it('não envia credenciais nem header CSRF ao fallback de terceiros (Photon)', () => {
    service.searchAddress('Rua A').subscribe();
    httpMock
      .expectOne((r) => r.url.startsWith(`${environment.aiUrl}/routing/search-address`))
      .flush(null, { status: 503, statusText: 'Unavailable' });
    const photon = httpMock.expectOne((r) => r.url.startsWith('https://photon.komoot.io'));
    expect(photon.request.withCredentials).toBeFalse();
    expect(photon.request.headers.has('X-Requested-With')).toBeFalse();
    photon.flush({ features: [] });
  });
});
