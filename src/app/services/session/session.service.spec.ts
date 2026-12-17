import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { SessionService, normalizarSessao } from './session.service';
import { environment } from '../../../environments/environment';

describe('SessionService', () => {
  let service: SessionService;
  let httpMock: HttpTestingController;
  const meUrl = `${environment.apiUrl}/auth/me`;

  const sessaoSeller = {
    name: 'Vendedor Teste',
    email: 'vendedor@fitoherb.com.br',
    role: 'VENDEDOR',
    codVendedor: '0042',
    servicos: ['ROTAS', 'ALTERAR_SENHA', 'CATALOGO', 'VENDEDOR']
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SessionService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('começa sem sessão', () => {
    expect(service.autenticado()).toBeFalse();
    expect(service.cargo()).toBeNull();
    expect(service.servicos()).toEqual([]);
    expect(service.status()).toBe('nao-carregada');
  });

  it('carrega a sessão de GET /auth/me e expõe cargo, e-mail e serviços como signals', () => {
    let emitida: unknown;
    service.carregar().subscribe((s) => (emitida = s));

    expect(service.carregando()).toBeTrue();
    const req = httpMock.expectOne(meUrl);
    expect(req.request.method).toBe('GET');
    req.flush(sessaoSeller);

    expect(emitida).toEqual(sessaoSeller);
    expect(service.autenticado()).toBeTrue();
    expect(service.cargo()).toBe('VENDEDOR');
    expect(service.email()).toBe('vendedor@fitoherb.com.br');
    expect(service.codVendedor()).toBe('0042');
    expect(service.servicos()).toEqual(['ROTAS', 'ALTERAR_SENHA', 'CATALOGO', 'VENDEDOR']);
    expect(service.possuiServico('VENDEDOR')).toBeTrue();
    expect(service.possuiServico('DASHBOARD')).toBeFalse();
    expect(service.status()).toBe('pronta');
  });

  it('reaproveita a sessão já carregada sem nova chamada, salvo quando forçado', () => {
    service.carregar().subscribe();
    httpMock.expectOne(meUrl).flush(sessaoSeller);

    service.carregar().subscribe();
    httpMock.expectNone(meUrl);

    service.carregar(true).subscribe();
    httpMock.expectOne(meUrl).flush({ ...sessaoSeller, role: 'ADMIN', codVendedor: null });
    expect(service.cargo()).toBe('ADMIN');
  });

  it('compartilha uma única requisição entre chamadas simultâneas', () => {
    service.carregar().subscribe();
    service.carregar().subscribe();
    httpMock.expectOne(meUrl).flush(sessaoSeller);
    expect(service.cargo()).toBe('VENDEDOR');
  });

  it('fica anônima quando /auth/me responde 401', () => {
    let emitida: unknown = 'nada';
    service.carregar().subscribe((s) => (emitida = s));
    httpMock.expectOne(meUrl).flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });

    expect(emitida).toBeNull();
    expect(service.autenticado()).toBeFalse();
    expect(service.status()).toBe('anonima');
  });

  it('marca erro quando o servidor falha', () => {
    service.carregar().subscribe();
    httpMock.expectOne(meUrl).flush(null, { status: 500, statusText: 'Server Error' });
    expect(service.autenticado()).toBeFalse();
    expect(service.status()).toBe('erro');
  });

  it('limpar() descarta a sessão em memória', () => {
    service.carregar().subscribe();
    httpMock.expectOne(meUrl).flush(sessaoSeller);
    service.limpar();
    expect(service.autenticado()).toBeFalse();
    expect(service.servicos()).toEqual([]);
  });

  describe('normalizarSessao (consumo defensivo)', () => {
    it('rejeita cargo desconhecido ou corpo inválido', () => {
      expect(normalizarSessao(null)).toBeNull();
      expect(normalizarSessao({ ...sessaoSeller, role: 'ROOT' })).toBeNull();
      expect(normalizarSessao({ ...sessaoSeller, email: 42 })).toBeNull();
    });

    it('descarta IDs de serviço desconhecidos e duplicados', () => {
      const s = normalizarSessao({ ...sessaoSeller, servicos: ['CATALOGO', 'XPTO', 'CATALOGO', 7] });
      expect(s?.servicos).toEqual(['CATALOGO']);
    });

    it('zera codVendedor fora de VENDEDOR e aceita GERENTE', () => {
      const s = normalizarSessao({ ...sessaoSeller, role: 'USUARIO', codVendedor: '0042' });
      expect(s?.codVendedor).toBeNull();

      const g = normalizarSessao({ ...sessaoSeller, role: 'GERENTE', codVendedor: '0042', servicos: [] });
      expect(g?.role).toBe('GERENTE');
      expect(g?.codVendedor).toBeNull();
    });
  });
});
