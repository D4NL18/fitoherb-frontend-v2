import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { SessionService } from '../../services/session/session.service';
import { Cargo } from '../../types/auth/SessaoRes.interface';

/**
 * P-505: autoriza a rota pelo cargo da sessão (`GET /auth/me`), lido de `data.cargos`.
 * Sem sessão → `/login`; cargo fora da lista → página inicial. Sem `data.cargos`,
 * exige apenas sessão. A autorização real continua no backend.
 */
export const roleGuard: CanActivateFn = (route) => {
  const session = inject(SessionService);
  const router = inject(Router);
  const cargos = route.data?.['cargos'] as readonly Cargo[] | undefined;

  return session.carregar().pipe(
    map((sessao) => {
      if (!sessao) return router.createUrlTree(['/login']);
      if (!cargos || cargos.includes(sessao.role)) return true;
      return router.createUrlTree(['/']);
    })
  );
};
