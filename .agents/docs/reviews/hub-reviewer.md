# Parecer do Reviewer: Hub por cargo, Fase 2 (fitoherb-frontend-v2)

> **Escopo:** `git diff origin/master..HEAD` na branch `feat/hub-por-cargo`, 11 commits (`2d30696` a `fe42810`), 45 arquivos.
> **Referências:** `api_contracts/auth-hub.md`, `tasks/hub-fitoherb.md` (Fase 2 e 3.1), `business_rules/hub.md` (P-500 a P-506), `C:/Users/danie/.claude/rules/`.
> **Data:** 2026-12-11

## Veredito: APROVADO (sem achados bloqueantes; 10 não bloqueantes)

## 1. Validação executada
| Verificação | Resultado |
|---|---|
| `npm run build` (production) | ok. Só os avisos de CommonJS (canvg/html2canvas), que já existiam |
| `ng test --watch=false --browsers=ChromeHeadless` | **240/240 SUCCESS** (166 no master) |

## 2. Paridade com `origin/master` por cargo (regra do usuário)
| Item | ADMIN | USER | SELLER | Situação |
|---|---|---|---|---|
| Abas do menu | as 7 de hoje + "Serviços" no início | as 5 de hoje + "Serviços" | Rotas e Alterar Senha + "Serviços" | igual ao master, só com "Serviços" a mais (coberto em `admin-nav.component.spec.ts`) |
| Aba inicial | Produtos → **Serviços** | Produtos → **Serviços** | Rotas → **Serviços** | é a única mudança aceita |
| Travas de `onTabChange`/`loadData` | iguais | iguais (Usuários e Rotas bloqueados) | iguais (só Rotas e Alterar Senha); "Serviços" incluída | ok |
| CRUDs, tabelas, filtros, curadoria | iguais (os dados carregam ao abrir a aba, como já acontecia na troca de abas) | iguais | sem carga, como hoje | ok |
| Modal de entidade | condição `!isTabSemTabela()`, equivalente à antiga, agora incluindo "Serviços" | ok | ok | ok |
| Aba Rotas / `SellerRoutesComponent` | sem mudança visual; `/routing/*` envia `withCredentials` e `X-Requested-With` (P-506), e o fallback para Photon/Nominatim continua igual | n/a | igual | ok |
| Alterar Senha | e-mail vem do `SessionService` em vez do cookie legível | igual | igual | ok |
| Cadastro de usuário | `SELLER` já existia no select; agora exige "Código do vendedor (ERP)" | n/a | n/a | mudança prevista no item 3 do plano (P-502) |

`withCredentials` em todas as requisições já existia no master, então não há regressão de CORS para terceiros.

## 3. Achados bloqueantes
Nenhum.

## 4. Achados não bloqueantes (débito técnico)
1. `src/app/views/admin/admin.component.ts:167,507,569`: ainda comparam `'Alterar Senha' || 'Rotas'` direto, em vez de usar `isTabSemTabela()` (linha 440). "Serviços" só funciona aí porque cai no `sourceMap`/`cols` vazio. Use `isTabSemTabela()` nos três pontos (DRY).
2. `src/app/views/admin/components/hub-servicos/hub-servicos.component.html:2`: o `aria-label` está num `div` genérico, sem papel, e por isso não é anunciado. Adicione `role="status"`, ou troque o rótulo por um texto `visually-hidden`, como já é feito no login.
3. `src/app/core/auth/validar-retorno.ts:1` e `src/app/views/login/login.component.ts`: `core/` e `login` importam `ServicoExternoId`/`NOMES_SERVICOS_EXTERNOS` de `views/admin/components/hub-servicos/hub-servicos.model.ts`, o que inverte a dependência. Mova esses tipos e nomes para `src/app/types/auth/`.
4. `src/app/types/auth/RegisterReq.interface.ts`: a constante de runtime `COD_VENDEDOR_REGEX` está num arquivo de tipos. Mova para um módulo de validação. A regex continua pendente de alinhamento com o backend-v2.
5. Editar um SELLER legado sem `codVendedor` passa a exigir o campo (`modal-entity.component.ts:322`). Isso é intencional pela P-502, mas confirme com o backend que os vendedores existentes recebem código (seed ou migração) antes do deploy.
6. `.agents/docs/business_rules/user_roles_permissions.md:50`: a P-108 continua sem indicação de que foi substituída pela P-500. Acrescente "Substituída por P-500 (business_rules/hub.md)".
7. `src/app/views/login/login.component.html:12-62`: o conteúdo dentro do `@else` não foi reindentado.
8. `src/environments/environment.qa.ts`: em QA, os cards apontam para produção e a allowlist do `?voltar=` está vazia. Já está registrado como pendência e precisa ser resolvido antes de liberar o hub em QA.
9. `src/app/views/admin/admin.component.ts:258`: o aviso do login depende de `Router.getCurrentNavigation()` no construtor. Funciona no Angular 18, mas `history.state` é mais robusto a mudanças no ciclo de navegação.
10. Commit `080dea2 feat(config)!` não referencia `P-XXX`, ao contrário dos demais. O formato Conventional Commits e o rodapé `BREAKING CHANGE` estão corretos.

## 5. Conformidade
- **Segurança (`security-anti-patterns`):** o JWT saiu de JS (sem `Authorization: Bearer`, sem cookie legível), o `?voltar=` usa allowlist exata e tem 30 casos de teste, os links externos usam `rel="noopener noreferrer"` e o `voltar` não é logado. Não há log de objetos com PII no diff.
- **Angular:** standalone, `input()`/`output()`/`computed()`, `OnPush` no hub, control flow `@if/@for`.
- **Design tokens:** todos os `var(--*)` usados existem em `src/styles.scss`; não há cores hardcoded no diff. `prefers-reduced-motion` é respeitado.
- **Acessibilidade da aba Serviços:** `section` com `aria-labelledby`, cards externos como `<a>` com o rótulo "(abre em nova aba)", internos como `<button type="button">`, `focus-visible` com `--outline-focus`, ícones com `aria-hidden` e erro com `role="alert"`. Ressalva no item 2.
- **Testes exigidos pelo plano (item 7):** `SessionService` (cache, concorrência, 401, erro, normalização), hub por cargo (ADMIN/USER/SELLER), `validarRetorno` (válidos com caminho e query; outro host, sufixo enganoso, `//host`, `javascript:`, userinfo, `http:` em produção, URL longa), `roleGuard`, `authGuard`, interceptor, login com `?voltar=` e o cadastro com SELLER. Todos cobertos.
- **Documentação:** só em `.agents/docs/` (`business_rules/hub.md`, `design/plans/hub.md`), sem arquivos na raiz.
- **Commits:** 11 commits atômicos em Conventional Commits, com `!` e rodapé `BREAKING CHANGE` nas mudanças que quebram compatibilidade.
