import { ServicoId } from '../../../../types/auth/SessaoRes.interface';
import { AdminTab } from '../admin-nav/admin-nav.component';

export type ServicoExternoId = 'DASHBOARD' | 'CATALOGO' | 'VENDEDOR';
export type UrlsServicosExternos = Record<ServicoExternoId, string>;

/** Nome amigável dos serviços externos (cards e aviso "Seu cargo não tem acesso a <serviço>"). */
export const NOMES_SERVICOS_EXTERNOS: Record<ServicoExternoId, string> = {
  DASHBOARD: 'Dashboard de Vendas',
  CATALOGO: 'Catálogo de Promoções',
  VENDEDOR: 'Área do Vendedor'
};

interface BaseCard {
  id: ServicoId;
  titulo: string;
  descricao: string;
  icone: string;
}

export interface CardExterno extends BaseCard {
  tipo: 'externo';
  url: string;
}

export interface CardInterno extends BaseCard {
  tipo: 'interno';
  aba: AdminTab;
}

export type CardHub = CardExterno | CardInterno;

/** Cards externos. `LISTA_PRECOS` não tem URL própria: é uma rota do Catálogo (`/menu/lista-precos`). */
const EXTERNOS: { id: ServicoExternoId | 'LISTA_PRECOS'; descricao: string; icone: string }[] = [
  { id: 'DASHBOARD', descricao: 'Previsões e indicadores de vendas de todos os vendedores.', icone: 'fa-solid fa-chart-line' },
  { id: 'CATALOGO', descricao: 'Edição do mês das promoções para as farmácias.', icone: 'fa-solid fa-book-open' },
  { id: 'LISTA_PRECOS', descricao: 'Lista de preços do mês com os destaques de alteração.', icone: 'fa-solid fa-file-invoice-dollar' },
  { id: 'VENDEDOR', descricao: 'Suas vendas, clientes e rotas.', icone: 'fa-solid fa-briefcase' }
];

const INTERNOS: { id: ServicoId; aba: AdminTab; descricao: string; icone: string }[] = [
  { id: 'PRODUTOS', aba: 'Produtos', descricao: 'Cadastro e curadoria de produtos.', icone: 'fa-solid fa-box' },
  { id: 'CATEGORIAS', aba: 'Categorias de Produtos', descricao: 'Categorias exibidas no site.', icone: 'fa-solid fa-tags' },
  { id: 'FORNECEDORES', aba: 'Fornecedores', descricao: 'Marcas e fornecedores parceiros.', icone: 'fa-solid fa-truck-fast' },
  { id: 'BANNERS', aba: 'Banners', descricao: 'Banners da página inicial.', icone: 'fa-solid fa-image' },
  { id: 'USUARIOS', aba: 'Usuários', descricao: 'Contas e cargos de acesso.', icone: 'fa-solid fa-users' },
  { id: 'ALTERAR_SENHA', aba: 'Alterar Senha', descricao: 'Atualize sua senha de acesso.', icone: 'fa-solid fa-lock' }
];

/**
 * P-503: monta os cards do hub a partir de `servicos[]` de `GET /auth/me`.
 * Externos primeiro (nova aba), depois os atalhos das abas internas. IDs sem card
 * (ex.: CATALOGO_ADMIN, que é permissão dentro do catálogo, e ROTAS, migrado para a Área do Vendedor) são ignorados.
 */
export function montarCardsDoHub(
  servicos: readonly ServicoId[],
  urls: UrlsServicosExternos,
  cargo?: string | null
): CardHub[] {
  const permitidos = new Set(servicos);
  const ordenados =
    cargo === 'VENDEDOR' || cargo === 'GERENTE'
      ? [...EXTERNOS].sort((a, b) => (a.id === 'VENDEDOR' ? -1 : b.id === 'VENDEDOR' ? 1 : 0))
      : EXTERNOS;
  const externos: CardHub[] = ordenados.filter((e) => permitidos.has(e.id)).map((e) => ({
    tipo: 'externo',
    id: e.id,
    titulo: e.id === 'LISTA_PRECOS' ? 'Lista de Preços' : NOMES_SERVICOS_EXTERNOS[e.id],
    descricao: e.descricao,
    icone: e.icone,
    url:
      e.id === 'LISTA_PRECOS'
        ? `${urls.CATALOGO.replace(/\/+$/, '')}/menu/lista-precos`
        : e.id === 'CATALOGO' && (permitidos.has('CATALOGO_ADMIN') || cargo === 'GERENTE')
          ? `${urls.CATALOGO.replace(/\/+$/, '')}/menu`
          : urls[e.id]
  }));
  const internos: CardHub[] = INTERNOS.filter((i) => permitidos.has(i.id)).map((i) => ({
    tipo: 'interno',
    id: i.id,
    titulo: i.aba,
    descricao: i.descricao,
    icone: i.icone,
    aba: i.aba
  }));
  return [...externos, ...internos];
}
