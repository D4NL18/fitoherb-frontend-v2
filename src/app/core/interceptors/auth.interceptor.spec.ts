import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    document.cookie = 'fitoherb_token=legado; path=/';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    });
    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    document.cookie = 'fitoherb_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/';
  });

  it('envia withCredentials e o header CSRF para a API, sem Bearer', () => {
    http.post(`${environment.apiUrl}/products`, {}).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/products`);

    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('não envia o header CSRF para terceiros (evita preflight quebrado)', () => {
    http.get('https://nominatim.openstreetmap.org/search?q=x').subscribe();
    const req = httpMock.expectOne((r) => r.url.startsWith('https://nominatim.openstreetmap.org'));
    expect(req.request.headers.has('X-Requested-With')).toBeFalse();
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush([]);
  });

  it('não injeta o header CSRF em chamadas genéricas à IA (chat público inalterado; /routing/* envia por conta própria)', () => {
    http.post(`${environment.aiUrl}/chat`, {}).subscribe();
    const req = httpMock.expectOne(`${environment.aiUrl}/chat`);
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.has('X-Requested-With')).toBeFalse();
    req.flush({});
  });

  it('em 401 chama POST /auth/refresh e repete a requisição', () => {
    let resposta: unknown;
    http.get(`${environment.apiUrl}/users`).subscribe((r) => (resposta = r));

    httpMock.expectOne(`${environment.apiUrl}/users`).flush(null, { status: 401, statusText: 'Unauthorized' });
    const refresh = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.headers.has('Authorization')).toBeFalse();
    refresh.flush(null);

    httpMock.expectOne(`${environment.apiUrl}/users`).flush({ ok: true });
    expect(resposta).toEqual({ ok: true });
  });
});
