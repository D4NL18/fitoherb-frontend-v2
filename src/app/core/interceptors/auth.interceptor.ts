import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject, catchError, filter, switchMap, take, throwError } from 'rxjs';
import { AuthService } from '../../services/auth/auth.service';
import { environment } from '../../../environments/environment';

let isRefreshing = false;
const refreshTokenSubject = new BehaviorSubject<string | null>(null);

/**
 * Só o backend-v2 exige o header CSRF (contrato auth-hub, seção 5). A IA e terceiros
 * não recebem o header, para não quebrar o CORS/preflight deles.
 */
function ehApiBackend(url: string): boolean {
  return url.startsWith(environment.apiUrl);
}

/**
 * P-500: a sessão vive em cookies HttpOnly. O interceptor só envia credenciais
 * (`withCredentials`) e, só para o backend-v2, o header `X-Requested-With`; nunca
 * adiciona `Authorization: Bearer`. Em 401, tenta `POST /auth/refresh` uma vez.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  let authReq: HttpRequest<unknown> = req.clone({ withCredentials: true });
  if (ehApiBackend(req.url)) {
    authReq = authReq.clone({ setHeaders: { 'X-Requested-With': 'XMLHttpRequest' } });
  }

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
