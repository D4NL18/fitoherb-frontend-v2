import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../services/auth/auth.service';
import { SessionService } from '../../services/session/session.service';
import { NavegadorExterno } from '../../core/navegacao/navegador-externo.service';
import { validarRetorno } from '../../core/auth/validar-retorno';
import { detectarLoopDeRetorno } from '../../core/auth/anti-loop-retorno';
import { NOMES_SERVICOS_EXTERNOS } from '../admin/components/hub-servicos/hub-servicos.model';
import { SessaoRes } from '../../types/auth/SessaoRes.interface';
import { environment } from '../../../environments/environment';
import { AuthError } from '../../types/auth/AuthError.interface';
import { InputComponent } from '../../shared/input/input.component';
import { ButtonComponent } from '../../shared/button/button.component';
import { ModalResponseComponent } from '../../shared/modal-response/modal-response.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    FormsModule,
    InputComponent,
    ButtonComponent,
    ModalResponseComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  private authService = inject(AuthService);
  private session = inject(SessionService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private navegador = inject(NavegadorExterno);

  /** `?voltar=` bruto; validado só no momento do redirect e nunca logado (P-504). */
  private voltar: string | null = null;

  /** Verificando se já existe sessão (válida ou renovável) antes de mostrar o formulário. */
  verificandoSessao = signal(true);

  ngOnInit() {
    this.voltar = this.route.snapshot.queryParamMap.get('voltar');
    this.session.carregar().subscribe((sessao) => {
      if (sessao) {
        this.seguirAposLogin(sessao);
        return;
      }
      this.verificandoSessao.set(false);
    });
  }

  /**
   * P-504: volta ao serviço de origem na mesma aba quando o `voltar` é válido e o cargo
   * tem o serviço em `servicos[]`; sem acesso, vai ao hub com aviso; inválido, vai ao hub.
   */
  private seguirAposLogin(sessao: SessaoRes | null): void {
    const destino = this.voltar ? validarRetorno(this.voltar, environment.retorno) : null;
    if (destino && sessao) {
      const nomeServico = NOMES_SERVICOS_EXTERNOS[destino.servico];
      if (!sessao.servicos.includes(destino.servico)) {
        this.irParaPainel(`Seu cargo não tem acesso a ${nomeServico}.`);
        return;
      }
      // F-03: o serviço devolveu para o login de novo em menos de 30 s → não insiste.
      if (detectarLoopDeRetorno(this.armazenamentoDaSessao(), destino.url, Date.now())) {
        this.irParaPainel(`Não foi possível abrir ${nomeServico}. Tente novamente.`);
        return;
      }
      this.navegador.irPara(destino.url);
      return;
    }
    this.irParaPainel();
  }

  private armazenamentoDaSessao(): Storage | null {
    try {
      return typeof sessionStorage === 'undefined' ? null : sessionStorage;
    } catch {
      return null;
    }
  }

  private irParaPainel(aviso?: string): void {
    const navegacao = aviso
      ? this.router.navigate(['/admin'], { state: { aviso } })
      : this.router.navigate(['/admin']);
    navegacao.then((success) => {
      if (!success) {
        this.verificandoSessao.set(false);
        this.isLoading.set(false);
        this.errorMessage.set('Falha ao redirecionar para o painel.');
        this.modalResponseOpen.set(true);
      }
    });
  }

  email = '';
  password = '';
  rememberMe = false;
  isLoading = signal(false);
  errorMessage = signal<string>('');
  errorStatus = signal<number>(0);

  modalResponseOpen = signal(false);

  onSubmit() {
    if (!this.email || !this.password) {
      this.errorMessage.set('Preencha todos os campos corretamente.');
      this.errorStatus.set(400);
      this.modalResponseOpen.set(true);
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService
      .login({ email: this.email, password: this.password, rememberMe: this.rememberMe })
      .subscribe({
        next: () => {
          this.session.carregar(true).subscribe((sessao) => this.seguirAposLogin(sessao));
        },
        error: (err) => {
          this.isLoading.set(false);
          const backendError = err.error as AuthError;
          const status = err.status;
          
          if (status === 0) {
            this.errorMessage.set('Não foi possível conectar ao servidor. Verifique sua conexão.');
            this.errorStatus.set(0);
          } else if (status === 401 || status === 403 || status === 400) {
            this.errorMessage.set('Usuário ou senha incorretos.');
            this.errorStatus.set(status);
          } else if (backendError && backendError.message) {
            this.errorMessage.set(backendError.message);
            this.errorStatus.set(status);
          } else {
            this.errorMessage.set('Erro inesperado no servidor.');
            this.errorStatus.set(status || 500);
          }

          if (backendError?.errors) {
            console.log('Campos com erro:', backendError.errors);
          }
          this.modalResponseOpen.set(true);
        },
      });
  }

  onCloseModalResponse() {
    this.modalResponseOpen.set(false);
    this.errorMessage.set('');
    this.errorStatus.set(0);
  }
}
