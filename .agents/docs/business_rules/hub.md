# Regras de Negócio: Hub de Serviços por Cargo (frontend-v2)

> **Localização:** `.agents/docs/business_rules/hub.md`
> **Plano:** `hub-por-cargo/.agents/docs/tasks/hub-fitoherb.md` (Fase 2, seções 3 e 3.1)
> **Contrato:** `hub-por-cargo/.agents/docs/api_contracts/auth-hub.md`
> **Substitui:** `P-108` de `user_roles_permissions.md` (o frontend não decodifica mais o JWT nem grava o cargo em cookie legível).

---

## 1. Contexto e Objetivo
- **Objetivo:** após o login, o painel `/admin` mostra uma aba "Serviços" com os sistemas e atalhos liberados para o cargo (ADMIN, USER, SELLER), sem alterar as abas existentes. Os serviços em subdomínios (`dashboard.`, `catalogo.`, `vendedor.`) usam o mesmo login, voltando à página pedida.
- **Atores:** Administrador (ADMIN), Usuário interno (USER), Vendedor (SELLER), serviços externos da Fitoherb.

---

## 2. Catálogo de Regras

### `P-500`: Sessão só por cookie HttpOnly
- **Declaração:** o frontend NÃO DEVE ler, gravar nem decodificar o JWT. A sessão vive nos cookies HttpOnly `fh_access`/`fh_refresh` emitidos pela API; cargo, e-mail e serviços vêm de `GET /auth/me` (`SessionService`, Signals).
- **Ativação:** carregamento do painel, login, refresh e logout.
- **Resultado:** o interceptor envia `withCredentials` e nunca `Authorization: Bearer`; ao backend-v2 envia `X-Requested-With: XMLHttpRequest` (CSRF). Em 401, um único `POST /auth/refresh`; se falhar, a sessão local é limpa e o usuário vai ao `/login`. Login e logout apagam os cookies legados (`fitoherb_token`, `fitoherb_user_email`, `fitoherb_user_role`, `fitoherb_remember`).
- **Exceção:** sem sessão válida, as rotas protegidas redirecionam para `/login`.

### `P-501`: Consumo defensivo de `/auth/me`
- **Declaração:** o corpo de `/auth/me` DEVE ser validado na borda: cargo fora de `ADMIN|USER|SELLER`, ou `name`/`email` ausentes, invalidam a sessão; IDs de serviço desconhecidos ou duplicados são descartados; `codVendedor` é zerado fora de SELLER.

### `P-502`: Cadastro com cargo SELLER e código do vendedor
- **Declaração:** o cadastro/edição de usuário DEVE aceitar `ADMIN`, `USER` e `SELLER`. O campo "Código do vendedor (ERP)" aparece e é obrigatório só para SELLER (letras, números ou hífen, até 20 caracteres, aparado).
- **Resultado:** payload com `codVendedor` para SELLER e `codVendedor: null` para os demais.
- **Mensagem:** `"Informe o código do vendedor no ERP (letras, números ou hífen, até 20 caracteres)."`
- **Pendência:** alinhar a regex com a do backend-v2 se divergir.

### `P-503`: Aba "Serviços" (hub)
- **Declaração:** a aba "Serviços" DEVE ser a primeira do menu e a aba inicial após o login, para os três cargos, com cards gerados de `servicos[]`.
- **Externos:** `DASHBOARD`, `CATALOGO` e `VENDEDOR` abrem em nova aba (`target="_blank"`, `rel="noopener noreferrer"`), com URLs de `environment.servicosExternos`.
- **Internos:** `PRODUTOS`, `CATEGORIAS`, `FORNECEDORES`, `BANNERS`, `USUARIOS`, `ROTAS` e `ALTERAR_SENHA` selecionam a aba existente, passando pelas mesmas travas de cargo de hoje. `CATALOGO_ADMIN` não gera card (é permissão dentro do catálogo).
- **Estados:** skeleton durante o carregamento; vazio ("Nenhum serviço liberado para o seu cargo") e erro, ambos com ação para recarregar.
- **Restrição:** nenhuma aba, CRUD ou tabela existente é removida ou alterada.

### `P-504`: Retorno ao serviço de origem (`/login?voltar=`)
- **Declaração:** `validarRetorno()` (função pura) DEVE aceitar só URL absoluta cuja origem esteja **exatamente** na allowlist do environment: `https:` em produção/QA, `http://localhost:<porta listada>` em dev; sem userinfo, sem espaços/controle/barra invertida, até 2.048 caracteres; preserva caminho e query e descarta o fragmento.
- **Ativação:** após o login, ou ao abrir `/login?voltar=` já com sessão (o formulário não aparece).
- **Resultado:** serviço presente em `servicos[]` → `window.location.assign(voltar)` na mesma aba; serviço ausente → `/admin` com o aviso `"Seu cargo não tem acesso a <serviço>."`; `voltar` inválido → `/admin`.
- **Segurança:** o `voltar` nunca é logado. Em QA a allowlist fica vazia até os hosts de QA serem confirmados.

### `P-505`: `roleGuard`
- **Declaração:** rotas com `data.cargos` só abrem para os cargos listados (sessão de `/auth/me`). Sem sessão → `/login`; cargo fora da lista → `/`. Em `/admin`: `ADMIN`, `USER` e `SELLER` (comportamento atual). A autorização efetiva continua no backend.

### `P-506`: Chamadas `/routing/*` à IA com sessão
- **Declaração:** as chamadas do navegador a `/routing/*` da fitoherb-ai DEVEM enviar `withCredentials: true` e `X-Requested-With: XMLHttpRequest` (a IA valida `fh_access` com `AUTH_ENFORCED=true`). O fallback para terceiros (Photon/Nominatim) e o chat público não recebem o header.

---

## 3. Enquadramento LGPD
| Dado | Classificação | Base legal | Finalidade |
|---|---|---|---|
| `codVendedor` | identificador interno (não sensível) | execução de contrato (Art. 7º, V) | filtrar os dados do próprio vendedor |
| e-mail e nome (`/auth/me`) | dado pessoal comum | execução de contrato (Art. 7º, V) | identificar a sessão; mantidos só em memória, nunca logados |
