import { Injectable } from '@angular/core';

/**
 * Cookies que versões antigas do frontend gravavam via JavaScript (JWT e cargo legíveis).
 * Desde P-500 o JWT vive só em cookie HttpOnly emitido pela API; o frontend apenas
 * remove estes resquícios no login e no logout.
 */
export const COOKIES_LEGADOS = [
  'fitoherb_jwt',
  'fitoherb_token',
  'fitoherb_user_email',
  'fitoherb_user_role',
  'fitoherb_remember'
] as const;

@Injectable({
  providedIn: 'root'
})
export class TokenService {
  /** Apaga os cookies legados gravados por JS. O frontend não lê nem grava mais tokens. */
  limparCookiesLegados(): void {
    if (typeof document === 'undefined') return;
    for (const nome of COOKIES_LEGADOS) {
      document.cookie = `${nome}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Strict`;
    }
  }
}
