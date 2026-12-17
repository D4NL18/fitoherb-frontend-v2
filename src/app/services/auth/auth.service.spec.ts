import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from './auth.service';
import { TokenService } from '../token/token.service';
import { SessionService } from '../session/session.service';
import { environment } from '../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let tokenServiceSpy: jasmine.SpyObj<TokenService>;
  let sessionSpy: jasmine.SpyObj<SessionService>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TokenService, useValue: jasmine.createSpyObj('TokenService', ['limparCookiesLegados']) },
        { provide: SessionService, useValue: jasmine.createSpyObj('SessionService', ['limpar']) }
      ]
    });
    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    tokenServiceSpy = TestBed.inject(TokenService) as jasmine.SpyObj<TokenService>;
    sessionSpy = TestBed.inject(SessionService) as jasmine.SpyObj<SessionService>;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('faz login sem guardar o token em JS e limpa resquícios legados', () => {
    const loginData = { email: 'test@test.com', password: 'password123', rememberMe: true };

    service.login(loginData).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(loginData);
    req.flush({ token: 'depreciado' });

    expect(tokenServiceSpy.limparCookiesLegados).toHaveBeenCalled();
    expect(sessionSpy.limpar).toHaveBeenCalled();
    expect(document.cookie).not.toContain('depreciado');
  });

  it('should call register API', () => {
    const registerData = { name: 'Test', email: 'test@test.com', role: 'VENDEDOR' as const, codVendedor: '0042' };

    service.register(registerData).subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/register`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(registerData);
    req.flush({});
  });

  it('chama POST /auth/refresh (cookie HttpOnly enviado pelo navegador)', () => {
    service.refreshToken().subscribe();

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(req.request.method).toBe('POST');
    req.flush(null);
  });

  it('limpa o estado local no logout, mesmo com falha do backend', () => {
    service.logout();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(req.request.method).toBe('POST');
    req.flush(null, { status: 500, statusText: 'Server Error' });

    expect(sessionSpy.limpar).toHaveBeenCalled();
    expect(tokenServiceSpy.limparCookiesLegados).toHaveBeenCalled();
  });
});
