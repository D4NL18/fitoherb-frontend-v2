import { Cargo } from './SessaoRes.interface';

/**
 * Formato aceito para o código do vendedor no ERP (P-502).
 * Alinhar com a regex do backend-v2 (`RegisterReq`/`UserReq`) se ela divergir.
 */
export const COD_VENDEDOR_REGEX = /^\s*[A-Za-z0-9-]{1,20}\s*$/;

export interface RegisterReq {
  email: string;
  name: string;
  role: Cargo;
  /** Obrigatório quando `role = SELLER`; `null`/ausente para os demais cargos. */
  codVendedor?: string | null;
}
