import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { LoginComponent } from './login.component';
import { AuthService } from '../../services/auth/auth.service';
import { SessionService } from '../../services/session/session.service';
import { NavegadorExterno } from '../../core/navegacao/navegador-externo.service';
import { AuthError } from '../../types/auth/AuthError.interface';
import { SessaoRes, ServicoId } from '../../types/auth/SessaoRes.interface';
import { environment } from '../../../environments/environment';
import { CHAVE_RETORNO_RECENTE } from '../../core/auth/anti-loop-retorno';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let sessionSpy: jasmine.SpyObj<SessionService>;
  let routerSpy: jasmine.SpyObj<Router>;
  let navegadorSpy: jasmine.SpyObj<NavegadorExterno>;

  const origem = environment.retorno.retornosPermitidos[0];
  const sessao = (servicos: ServicoId[]): SessaoRes => ({
    name: 'Teste',
    email: 't@fitoherb.com.br',
    role: 'USUARIO',
    codVendedor: null,
    servicos
  });

  const montar = async (voltar: string | null, sessaoInicial: SessaoRes | null = null) => {
    authServiceSpy = jasmine.createSpyObj('AuthService', ['login']);
    sessionSpy = jasmine.createSpyObj('SessionService', ['carregar']);
    sessionSpy.carregar.and.returnValue(of(sessaoInicial));
    routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    routerSpy.navigate.and.returnValue(Promise.resolve(true));
    navegadorSpy = jasmine.createSpyObj('NavegadorExterno', ['irPara']);

    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authServiceSpy },
        { provide: SessionService, useValue: sessionSpy },
        { provide: Router, useValue: routerSpy },
        { provide: NavegadorExterno, useValue: navegadorSpy },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(voltar === null ? {} : { voltar }) } }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  const entrar = () => {
    authServiceSpy.login.and.returnValue(of({}));
    component.email = 'test@example.com';
    component.password = '123456';
    component.rememberMe = false;
    component.onSubmit();
  };

  describe('sem ?voltar=', () => {
    beforeEach(() => montar(null));

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should validate empty fields on submit', () => {
      component.email = '';
      component.password = '';
      component.onSubmit();

      expect(component.errorStatus()).toBe(400);
      expect(component.modalResponseOpen()).toBeTrue();
      expect(authServiceSpy.login).not.toHaveBeenCalled();
    });

    it('should redirect to admin on successful login', () => {
      entrar();
      expect(authServiceSpy.login).toHaveBeenCalledWith({ email: 'test@example.com', password: '123456', rememberMe: false });
      expect(sessionSpy.carregar).toHaveBeenCalledWith(true);
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
      expect(navegadorSpy.irPara).not.toHaveBeenCalled();
    });

    it('não loga no console os erros de campo devolvidos pelo backend (F-04, LGPD)', () => {
      const log = spyOn(console, 'log');
      authServiceSpy.login.and.returnValue(
        throwError(() => ({ status: 400, error: { message: 'x', errors: { email: 'fulano@fitoherb.com.br' } } }))
      );
      component.email = 'fulano@fitoherb.com.br';
      component.password = 'x';
      component.onSubmit();
      expect(log).not.toHaveBeenCalled();
    });

    it('should show error on login failure', () => {
      const errorResponse = { status: 401, error: { message: 'Unauthorized' } as AuthError };
      authServiceSpy.login.and.returnValue(throwError(() => errorResponse));
      component.email = 'test@example.com';
      component.password = 'wrong';
      component.onSubmit();

      expect(component.errorStatus()).toBe(401);
      expect(component.modalResponseOpen()).toBeTrue();
      expect(component.isLoading()).toBeFalse();
    });
  });

  describe('com ?voltar= (P-504)', () => {
    const destino = `${origem.origem}/financeiro?mes=2026-11`;

    beforeEach(() => sessionStorage.removeItem(CHAVE_RETORNO_RECENTE));
    afterEach(() => sessionStorage.removeItem(CHAVE_RETORNO_RECENTE));

    it('anti-loop (F-03): o mesmo voltar em menos de 30 s vai ao hub com aviso em vez de redirecionar', async () => {
      sessionStorage.setItem(CHAVE_RETORNO_RECENTE, JSON.stringify({ voltar: destino, ts: Date.now() - 5_000 }));
      await montar(destino, sessao([origem.servico]));

      expect(navegadorSpy.irPara).not.toHaveBeenCalled();
      const [comandos, extras] = routerSpy.navigate.calls.mostRecent().args;
      expect(comandos).toEqual(['/admin']);
      expect(extras?.state?.['aviso']).toMatch(/^Não foi possível abrir .+\. Tente novamente\.$/);
    });

    it('anti-loop (F-03): registro antigo (> 30 s) não impede o redirect e é renovado', async () => {
      sessionStorage.setItem(CHAVE_RETORNO_RECENTE, JSON.stringify({ voltar: destino, ts: Date.now() - 31_000 }));
      await montar(destino, sessao([origem.servico]));

      expect(navegadorSpy.irPara).toHaveBeenCalledWith(destino);
      const registro = JSON.parse(sessionStorage.getItem(CHAVE_RETORNO_RECENTE)!);
      expect(Object.keys(registro).sort()).toEqual(['ts', 'voltar']);
      expect(registro.voltar).toBe(destino);
    });

    it('após o login, volta ao serviço na mesma aba quando o cargo tem acesso', async () => {
      await montar(destino);
      sessionSpy.carregar.and.returnValue(of(sessao([origem.servico])));
      entrar();
      expect(navegadorSpy.irPara).toHaveBeenCalledWith(destino);
      expect(routerSpy.navigate).not.toHaveBeenCalled();
    });

    it('já logado ao abrir /login?voltar=, redireciona direto sem mostrar o formulário', async () => {
      await montar(destino, sessao([origem.servico]));
      expect(navegadorSpy.irPara).toHaveBeenCalledWith(destino);
      expect(authServiceSpy.login).not.toHaveBeenCalled();
    });

    it('cargo sem acesso ao serviço vai ao hub com aviso', async () => {
      await montar(destino);
      sessionSpy.carregar.and.returnValue(of(sessao(['ALTERAR_SENHA'])));
      entrar();
      expect(navegadorSpy.irPara).not.toHaveBeenCalled();
      const [comandos, extras] = routerSpy.navigate.calls.mostRecent().args;
      expect(comandos).toEqual(['/admin']);
      expect(extras?.state?.['aviso']).toMatch(/^Seu cargo não tem acesso a .+/);
    });

    it('voltar inválido é ignorado e o login segue para /admin', async () => {
      await montar('https://dashboard.fitoherb.com.br.evil.com/');
      sessionSpy.carregar.and.returnValue(of(sessao(['DASHBOARD', 'CATALOGO', 'VENDEDOR'])));
      entrar();
      expect(navegadorSpy.irPara).not.toHaveBeenCalled();
      expect(routerSpy.navigate).toHaveBeenCalledWith(['/admin']);
    });

    it('sem sessão, conclui a verificação e mostra o formulário', async () => {
      await montar(destino);
      expect(component.verificandoSessao()).toBeFalse();
      expect(fixture.nativeElement.querySelector('form')).toBeTruthy();
    });
  });
});
