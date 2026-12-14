import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../../services/auth/auth.service';
import { environment } from '../../../environments/environment';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

/**
 * Marca chamadas públicas a uma origem própria (ex.: chat do site na IA): seguem sem
 * credenciais, sem header CSRF e sem refresh em 401.
 */
export const CHAMADA_PUBLICA = new HttpContextToken<boolean>(() => false);

function origemDe(url: string): string | null {
  try {
    const base = typeof location !== 'undefined' ? location.href : undefined;
    return new URL(url, base).origin;
  } catch {
    return null;
  }
}

/** Origens exatas (esquema + host + porta) que recebem sessão: backend-v2 e IA. */
const ORIGENS_COM_SESSAO = new Set(
  [environment.apiUrl, environment.aiUrl].map(origemDe).filter((o): o is string => !!o)
);

function ehOrigemComSessao(url: string): boolean {
  const origem = origemDe(url);
  return origem !== null && ORIGENS_COM_SESSAO.has(origem);
}

/**
 * P-500 / P-506: a sessão vive em cookies HttpOnly. Só para a origem exata da API ou
 * da IA (comparando `URL.origin`, nunca prefixo) o interceptor envia `withCredentials`
 * e `X-Requested-With`, e trata 401 com um único `POST /auth/refresh`. Terceiros e
 * chamadas marcadas com `CHAMADA_PUBLICA` passam sem alteração. Nunca envia Bearer.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(CHAMADA_PUBLICA) || !ehOrigemComSessao(req.url)) {
    return next(req);
  }

  const authService = inject(AuthService);
  const router = inject(Router);

  const authReq = req.clone({
    withCredentials: true,
    setHeaders: { 'X-Requested-With': 'XMLHttpRequest' }
  });

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 401 && !req.url.includes('/refresh') && !req.url.includes('/login')) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshTokenSubject.next(null);

          return authService.refreshToken().pipe(
            switchMap(() => {
              isRefreshing = false;
              refreshTokenSubject.next('refreshed');
              // Os cookies novos já foram gravados pelo navegador.
              return next(authReq);
            }),
            catchError((refreshErr) => {
              isRefreshing = false;
              authService.encerrarSessaoLocal();
              if (router.url.startsWith('/admin')) {
                router.navigate(['/login']);
              }
              return throwError(() => refreshErr);
            })
          );
        }
        return refreshTokenSubject.pipe(
          filter((status) => status !== null),
          take(1),
          switchMap(() => next(authReq))
        );
      }

      return throwError(() => error);
    })
  );
};
