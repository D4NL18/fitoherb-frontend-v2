import { Cargo } from '../auth/SessaoRes.interface';

export interface UserReq {
  name: string;
  role: Cargo;
  /** Obrigatório quando `role = VENDEDOR`; `null` para os demais cargos (P-502). */
  codVendedor?: string | null;
}
