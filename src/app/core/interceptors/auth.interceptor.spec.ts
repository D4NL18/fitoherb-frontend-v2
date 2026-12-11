import { TestBed } from '@angular/core/testing';
import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { CHAMADA_PUBLICA, authInterceptor } from './auth.interceptor';
import { environment } from '../../../environments/environment';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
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

  afterEach(() => httpMock.verify());

  const semAlteracao = (url: string) => {
    const req = httpMock.expectOne(url);
    expect(req.request.withCredentials).toBeFalse();
    expect(req.request.headers.has('X-Requested-With')).toBeFalse();
    expect(req.request.headers.has('Authorization')).toBeFalse();
    return req;
  };

  it('envia withCredentials e o header CSRF para a API, sem Bearer', () => {
    http.post(`${environment.apiUrl}/products`, {}).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/products`);

    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('envia withCredentials e o header CSRF para a origem exata da IA', () => {
    http.post(`${environment.aiUrl}/routing/optimize`, {}).subscribe();
    const req = httpMock.expectOne(`${environment.aiUrl}/routing/optimize`);
    expect(req.request.withCredentials).toBeTrue();
    expect(req.request.headers.get('X-Requested-With')).toBe('XMLHttpRequest');
    req.flush({});
  });

  it('não toca em terceiros (Photon/Nominatim): sem credenciais e sem header', () => {
    const url = 'https://nominatim.openstreetmap.org/search?q=x';
    http.get(url).subscribe();
    semAlteracao(url).flush([]);
  });

  for (const enganosa of [
    'https://api.fitoherb.com.br.evil.com/products',
    'https://ai.fitoherb.com.br.evil.com/api/v1/routing/optimize',
    'https://api.fitoherb.com.br@evil.com/products',
    'https://api.fitoherb.com.br:8443/products'
  ]) {
    it(`compara a origem exata, não o prefixo: ${enganosa}`, () => {
      http.post(enganosa, {}).subscribe();
      semAlteracao(enganosa).flush({});
    });
  }

  it('chamada marcada como pública (chat) segue sem credenciais, mesmo na origem da IA', () => {
    const url = `${environment.aiUrl}/chat/messages`;
    http.post(url, {}, { context: new HttpContext().set(CHAMADA_PUBLICA, true) }).subscribe();
    semAlteracao(url).flush({});
  });

  it('em 401 da API chama POST /auth/refresh e repete a requisição', () => {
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

  it('401 de terceiro ou de chamada pública não dispara refresh', () => {
    const terceiro = 'https://photon.komoot.io/api/?q=x';
    http.get(terceiro).subscribe({ error: () => undefined });
    httpMock.expectOne(terceiro).flush(null, { status: 401, statusText: 'Unauthorized' });

    const chat = `${environment.aiUrl}/chat/messages`;
    http.post(chat, {}, { context: new HttpContext().set(CHAMADA_PUBLICA, true) }).subscribe({ error: () => undefined });
    httpMock.expectOne(chat).flush(null, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectNone(`${environment.apiUrl}/auth/refresh`);
  });
});
