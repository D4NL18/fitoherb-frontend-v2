import { Cargo } from './SessaoRes.interface';

/**
 * Formato do código do vendedor no ERP (P-502): idêntico a
 * `ValidationConstants.COD_VENDEDOR_REGEX` do backend-v2.
 */
export const COD_VENDEDOR_REGEX = /^[A-Za-z0-9]{1,20}$/;

export interface RegisterReq {
  email: string;
  name: string;
  role: Cargo;
  /** Obrigatório quando `role = VENDEDOR`; `null`/ausente para os demais cargos. */
  codVendedor?: string | null;
}
