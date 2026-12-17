import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';

import { roleGuard } from './role.guard';
import { SessionService } from '../../services/session/session.service';
import { Cargo, SessaoRes } from '../../types/auth/SessaoRes.interface';
import { routes } from '../../app.routes';

describe('roleGuard (P-505)', () => {
  let carregar: jasmine.Spy<() => Observable<SessaoRes | null>>;

  const sessao = (role: Cargo): SessaoRes => ({ name: 'X', email: 'x@fitoherb.com.br', role, codVendedor: null, servicos: [] });

  const executar = (cargos?: Cargo[]) => {
    let resultado: boolean | UrlTree | undefined;
    const rota = { data: cargos ? { cargos } : {} } as unknown as ActivatedRouteSnapshot;
    (TestBed.runInInjectionContext(() => roleGuard(rota, {} as RouterStateSnapshot)) as Observable<boolean | UrlTree>)
      .subscribe((v) => (resultado = v));
    return resultado;
  };
  const caminho = (r: boolean | UrlTree | undefined) => TestBed.inject(Router).serializeUrl(r as UrlTree);

  beforeEach(() => {
    carregar = jasmine.createSpy('carregar');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: { carregar } }]
    });
  });

  it('libera cargo presente em data.cargos', () => {
    carregar.and.returnValue(of(sessao('VENDEDOR')));
    expect(executar(['ADMIN', 'VENDEDOR'])).toBeTrue();
  });

  it('nega cargo fora da lista, mandando à página inicial', () => {
    carregar.and.returnValue(of(sessao('USUARIO')));
    expect(caminho(executar(['ADMIN']))).toBe('/');
  });

  it('sem sessão manda para /login', () => {
    carregar.and.returnValue(of(null));
    expect(caminho(executar(['ADMIN']))).toBe('/login');
  });

  it('rota sem data.cargos exige apenas sessão', () => {
    carregar.and.returnValue(of(sessao('USUARIO')));
    expect(executar()).toBeTrue();
  });

  it('/admin aceita ADMIN, USUARIO, VENDEDOR e GERENTE', () => {
    const admin = routes.find((r) => r.path === 'admin');
    expect(admin?.canActivate).toContain(roleGuard);
    expect(admin?.data?.['cargos']).toEqual(['ADMIN', 'USUARIO', 'VENDEDOR', 'GERENTE']);
  });
});
