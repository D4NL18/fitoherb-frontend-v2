import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, provideRouter, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';

import { authGuard } from './auth.guard';
import { SessionService } from '../../services/session/session.service';
import { SessaoRes } from '../../types/auth/SessaoRes.interface';

describe('authGuard', () => {
  let carregar: jasmine.Spy<() => Observable<SessaoRes | null>>;

  const executar = () =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    ) as Observable<boolean | UrlTree>;

  beforeEach(() => {
    carregar = jasmine.createSpy('carregar');
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: SessionService, useValue: { carregar } }]
    });
  });

  it('libera quando /auth/me devolve sessão', () => {
    carregar.and.returnValue(of({ name: 'A', email: 'a@x', role: 'ADMIN', codVendedor: null, servicos: [] }));
    let r: boolean | UrlTree | undefined;
    executar().subscribe((v) => (r = v));
    expect(r).toBeTrue();
  });

  it('manda para /login sem sessão', () => {
    carregar.and.returnValue(of(null));
    let r: boolean | UrlTree | undefined;
    executar().subscribe((v) => (r = v));
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/login');
  });
});
