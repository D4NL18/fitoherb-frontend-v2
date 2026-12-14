# Design Plan: Hub de Serviços (aba "Serviços" do /admin)

> **Localização:** `.agents/docs/design/plans/hub.md` · **Regras:** `business_rules/hub.md` (P-503, P-504)
> **Tokens:** `DESIGN_SYSTEM.md` / `:root` de `src/styles.scss`

## 1. Objetivo
Ser a tela inicial do painel: em um olhar, o usuário vê os sistemas que pode abrir e os atalhos para as abas do painel do seu cargo.

## 2. Estrutura
- Cabeçalho do painel: título "Serviços", subtítulo "Acesse os sistemas e atalhos liberados para o seu cargo".
- Seção **Sistemas** (`h2`): cards externos (`<a>`, nova aba, ícone `fa-arrow-up-right-from-square` + `aria-label` "(abre em nova aba)").
- Seção **Atalhos do painel** (`h2`): cards internos (`<button type="button">`) que trocam de aba.
- Grade `repeat(auto-fill, minmax(240px, 1fr))`: uma coluna no celular, várias no desktop.

## 3. Tokens
| Uso | Token |
|---|---|
| Superfície do card / borda | `--white` / `--gray-200`, `--radius-lg`, padding `--space-6` |
| Hover | borda `--green-400`, fundo `--green-50`, sobe `--space-1` (`--dur-fast`, `--ease-interact`) |
| Foco | `--outline-focus` com offset 2px |
| Ícone | fundo `--green-100`, cor `--green-700`, `--radius-sm` |
| Título / descrição | `--text-strong` 600 / `--text-subtle` 0.875rem; títulos de seção `--font-display` |
| Botão de ação dos estados | `--color-primary` / `--color-primary-hover`, `--radius-pill` |

## 4. Estados
| Estado | Comportamento |
|---|---|
| Carregando | 3 cards skeleton shimmer (`aria-busy="true"`), sem spinner |
| Vazio | ícone `fa-door-closed`, "Nenhum serviço liberado para o seu cargo", botão "Recarregar serviços" |
| Erro | `role="alert"`, "Não foi possível carregar seus serviços", botão "Tentar novamente" |
| Aviso do login (P-504) | modal de resposta existente com "Seu cargo não tem acesso a <serviço>." |
| Movimento reduzido | sem shimmer e sem deslocamento no hover |

## 5. Login com `?voltar=`
Enquanto a sessão é verificada, o formulário é trocado por um skeleton (2 campos + botão), com texto oculto "Verificando sua sessão…" para leitores de tela.
