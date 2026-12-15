import { Cargo } from '../auth/SessaoRes.interface';

export interface UserRes {
  name: string;
  email: string;
  role: Cargo;
  /** Presente só para SELLER (P-502). */
  codVendedor?: string | null;
  createdAt: string;
}
