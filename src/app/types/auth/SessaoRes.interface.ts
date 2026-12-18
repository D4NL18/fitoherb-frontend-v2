/** Cargos aceitos pelo backend (claim `role`). Autorização sempre pelo cargo, nunca por authority herdada. */
export type Cargo = 'ADMIN' | 'USUARIO' | 'VENDEDOR' | 'GERENTE';

export const CARGOS: readonly Cargo[] = ['ADMIN', 'USUARIO', 'VENDEDOR', 'GERENTE'];

/** IDs estáveis de `servicos[]` devolvidos por `GET /auth/me` (contrato auth-hub, seção 4). */
export type ServicoId =
  | 'PRODUTOS'
  | 'CATEGORIAS'
  | 'FORNECEDORES'
  | 'BANNERS'
  | 'USUARIOS'
  | 'ROTAS'
  | 'ALTERAR_SENHA'
  | 'DASHBOARD'
  | 'CATALOGO'
  | 'CATALOGO_ADMIN'
  | 'LISTA_PRECOS'
  | 'VENDEDOR';

export const SERVICO_IDS: readonly ServicoId[] = [
  'PRODUTOS',
  'CATEGORIAS',
  'FORNECEDORES',
  'BANNERS',
  'USUARIOS',
  'ROTAS',
  'ALTERAR_SENHA',
  'DASHBOARD',
  'CATALOGO',
  'CATALOGO_ADMIN',
  'LISTA_PRECOS',
  'VENDEDOR'
];

/** Resposta de `GET /auth/me`. `codVendedor` é `null` fora de VENDEDOR. */
export interface SessaoRes {
  name: string;
  email: string;
  role: Cargo;
  codVendedor: string | null;
  servicos: ServicoId[];
}
