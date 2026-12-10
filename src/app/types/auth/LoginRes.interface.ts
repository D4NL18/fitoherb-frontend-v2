export interface LoginRes {
  /**
   * @deprecated O backend mantém o token no corpo só por um release (contrato auth-hub, seção 4).
   * O frontend não lê nem guarda este valor: a sessão vive no cookie HttpOnly `fh_access`.
   */
  token?: string;
}
