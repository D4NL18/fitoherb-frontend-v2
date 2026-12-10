import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { SessionService } from '../../services/session/session.service';

/** P-500: só entra quem tem sessão válida em `GET /auth/me` (cookie HttpOnly). */
export const authGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);

  return session.carregar().pipe(map((sessao) => (sessao ? true : router.createUrlTree(['/login']))));
};
