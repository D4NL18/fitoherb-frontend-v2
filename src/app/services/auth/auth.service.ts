import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { finalize, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

import { TokenService } from '../token/token.service';
import { SessionService } from '../session/session.service';
import { LoginRes } from '../../types/auth/LoginRes.interface';
import { LoginReq } from '../../types/auth/LoginReq.interface';
import { RegisterReq } from '../../types/auth/RegisterReq.interface';

/**
 * Autenticação por cookie HttpOnly (P-500): o backend seta `fh_access`/`fh_refresh`;
 * o frontend nunca lê nem grava o JWT.
 */
@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private tokenService = inject(TokenService);
  private session = inject(SessionService);
  private readonly apiUrl = environment.apiUrl;

  login(loginData: LoginReq): Observable<LoginRes> {
    return this.http.post<LoginRes>(`${this.apiUrl}/auth/login`, loginData).pipe(
      tap(() => {
        this.tokenService.limparCookiesLegados();
        this.session.limpar();
      })
    );
  }

  register(registerData: RegisterReq): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/register`, registerData);
  }

  /** Rotaciona os cookies usando o `fh_refresh` HttpOnly (enviado pelo navegador). */
  refreshToken(): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/auth/refresh`, {});
  }

  /** Limpa o estado local da sessão (memória e cookies legados), sem chamar a API. */
  encerrarSessaoLocal(): void {
    this.session.limpar();
    this.tokenService.limparCookiesLegados();
  }

  logout(): void {
    this.http
      .post(`${this.apiUrl}/auth/logout`, {})
      .pipe(finalize(() => this.encerrarSessaoLocal()))
      .subscribe({
        // Mesmo se o backend falhar, o estado local já foi limpo no finalize.
        error: () => undefined
      });
  }
}
