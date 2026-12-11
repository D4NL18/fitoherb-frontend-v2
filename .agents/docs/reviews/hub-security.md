# Auditoria de Segurança (Etapa 4) — Hub por cargo, Fase 2 (fitoherb-frontend-v2)

- Escopo: `git diff origin/master..HEAD`, branch `feat/hub-por-cargo` (45 arquivos).
- Referências: contrato `auth-hub.md` (seções 3, 5 e 6), plano `hub-fitoherb.md` (seção 3.1), `security-anti-patterns.md`.
- Data: 2026-12-11. Sem alteração de código de produção e sem commit.

## Veredito: APROVADO com ressalvas (nenhuma vulnerabilidade Crítica, Alta ou Média)

## 1. Testes ofensivos (fora do repositório)

Pasta: `C:\Users\danie\AppData\Local\Temp\claude\s\649076314409\scratchpad\redteam-frontend\`

- `redteam.mts`: roda contra uma cópia gerada por `sed` de `src/app/core/auth/validar-retorno.ts`, sem alterar a lógica. São 56 casos, com **0 falhas**.
- `interceptor-escopo.mjs`: reproduz a decisão de escopo do `auth.interceptor.ts`.

Bloqueados (`null`):

| Categoria | Payloads |
|---|---|
| Sufixo enganoso | `dashboard.fitoherb.com.br.evil.com`, ponto final (`...com.br.`), `evildashboard.`, `dashboard-fitoherb.com.br`, domínio raiz, subdomínio `x.dashboard.` |
| IDN e punycode | `о` cirílico, `xn--...`, ponto fullwidth `U+FF0E` |
| Barra invertida | `https://evil.com\@dashboard...`, `https:\\evil.com`, `/\evil.com`, `https:/\evil.com` |
| Codificação | `evil.com%2f.dashboard...`, `dashboard...%2f@evil.com`, `https%3A%2F%2Fevil.com` e codificação dupla `%253A` |
| Userinfo | `dashboard...@evil.com`, `user:pw@dashboard...` |
| Porta | `:8443` em prod; `localhost:4209`, `localhost` sem porta, `127.0.0.1:4201` e `localhost:4201.evil.com` em dev |
| Esquema | `http:` em prod, `//evil.com`, `///evil.com`, `https:evil.com`, `https:/host`, `javascript:` (inclusive em maiúsculas e minúsculas misturadas), `data:` |
| Controle e espaço | `\n`, `\t`, `\r\n`, espaço inicial, `\u0000` |
| Relativa | `/admin`, `admin`, `../../etc/passwd` |
| Outros | mais de 2048 caracteres, IPv6, IP decimal, allowlist vazia (QA) e tipos não string |

Aceitos, todos na mesma origem:

- maiúsculas (`HTTPS://DASHBOARD...`, normalizado);
- `:443` (porta padrão);
- `https://@dashboard...` (userinfo vazio é inofensivo);
- `https://dashboard...//evil.com`, que continua absoluta no host permitido;
- `#fragmento`, que é descartado.

Leitura duplicada do `voltar`: `queryParamMap.get` devolve o primeiro valor, e o valor validado é o mesmo que será usado (`login.component.ts:42` e `:57`). Não há divergência entre o valor checado e o usado.

## 2. Itens verificados sem achado

- **JWT e cargo inacessíveis por JS.** No código de produção, `localStorage` não aparece e `sessionStorage` só guarda o histórico do chat (`chat.service.ts`, preexistente, sem token). O único `document.cookie` restante é de escrita, só para apagar os cookies legados (`token.service.ts:23`). Não sobrou `getToken`/`Authorization: Bearer`, e `LoginRes.token` está marcado como depreciado e não é lido. O cargo vem de `GET /auth/me` e fica em memória (signal), com validação na borda em `normalizarSessao`.
- **Redirect de quem já está logado.** Só ocorre com `voltar` válido **e** o serviço presente em `servicos[]`. Sem acesso, vai para `/admin` com o aviso via `history.state`, que não pode ser injetado pela URL e é renderizado por interpolação. O `voltar` não é logado. O único dado que vai no Referer é a própria URL do serviço.
- **Loop no SPA.** Não há loop: o `limpar()` invalida o cache da sessão, o login não tem guard e a falha do refresh só navega a partir de `/admin`.
- **Cards externos.** Usam `target="_blank" rel="noopener noreferrer"` (`hub-servicos.component.html:37-38`), e as URLs vêm de `environment` com IDs fixos, sem dado do servidor.
- **XSS.** Os templates novos não usam `innerHTML` nem `bypassSecurityTrust*`; tudo passa por interpolação ou binding com sanitização.
- **`roleGuard`.** Serve só à experiência de uso e está documentado assim (`role.guard.ts:10`); a autorização real fica no backend.
- **Environments.** Prod usa allowlist `https` exata dos 3 hosts. QA usa allowlist vazia, então o `voltar` é ignorado (correto até a confirmação dos hosts). Dev aceita `http://localhost` só nas portas 4201-4203, e os `fileReplacements` estão corretos.
- **`codVendedor`.** Validado com regex no formulário. A validação no backend continua obrigatória.

## 3. Achados

### F-01 (Baixa, preexistente): credenciais enviadas a terceiros
- **Onde:** `src/app/core/interceptors/auth.interceptor.ts:28` (com o retry em 401 nas linhas 35-60).
- **Problema:** `withCredentials: true` é aplicado a **todas** as requisições, inclusive Photon (`commercial-routing.service.ts:42`), Nominatim (`:85`, `:100`) e o chat da IA. O `X-Requested-With` está corretamente restrito ao backend.
- **Impacto:** o navegador envia apenas os cookies do domínio de destino, então `fh_access` e `fh_refresh` **não** vazam. Mesmo assim, o item "sem credenciais para terceiros" não é atendido e há dois efeitos:
  - com `Access-Control-Allow-Origin: *`, o CORS falha e o fallback direto para Photon/Nominatim fica quebrado;
  - um 401 vindo de um terceiro dispara `POST /auth/refresh` e um novo envio da requisição.
- **Correção:** aplicar `withCredentials` (e o tratamento de 401 e refresh) só quando a **origem exata** for permitida, ou seja, quando `new URL(req.url, location.href).origin` estiver em `[origem(apiUrl), origem(aiUrl)]`. Repassar as demais requisições sem alteração.

### F-02 (Baixa): comparação por prefixo no CSRF
- **Onde:** `auth.interceptor.ts:15-17`.
- **Problema:** `url.startsWith(environment.apiUrl)` também casa com `https://api.fitoherb.com.br.evil.com`.
- **Impacto:** baixo, porque o header não é segredo e as URLs são montadas pelo app.
- **Correção:** comparar `new URL(url).origin === new URL(environment.apiUrl).origin`, reaproveitando a função da F-01.

### F-03 (Baixa): sem proteção contra loop entre login e serviço
- **Onde:** `login.component.ts:43-46` e `:56-61`.
- **Problema:** se o serviço recusar um cookie que a API aceita (divergência de JWKS ou relógio, nome de cookie errado em QA, `Domain` errado), o fluxo serviço → `/login?voltar=` → serviço vira um loop infinito de navegação. É um problema de disponibilidade, sem vazamento de dados.
- **Correção:** marcar em `sessionStorage` um valor não sensível, por exemplo `{voltar, ts}`, no redirect automático. Se o mesmo `voltar` voltar em menos de ~30 s, mostrar o hub com o aviso "Não foi possível abrir <serviço>" em vez de redirecionar de novo. Opcionalmente, o serviço pode mandar `&tentativa=1`.

### F-04 (Informativa, preexistente): log no console do login
- **Onde:** `login.component.ts:129`.
- **Problema:** `console.log('Campos com erro:', backendError.errors)` pode ecoar o e-mail digitado, que é dado pessoal sob a LGPD.
- **Correção:** remover ou restringir a `!environment.production` e logar só os nomes dos campos.

### F-05 (Informativa): cookie legado fora da lista
- **Onde:** `token.service.ts:8-13`.
- **Problema:** `COOKIES_LEGADOS` não inclui `fitoherb_jwt`, que está listado no contrato (seção 3).
- **Correção:** confirmar que esse cookie é HttpOnly (nesse caso, só o `/auth/logout` do backend consegue apagá-lo, o que o contrato já prevê) ou incluí-lo na lista.

## 4. Condição de liberação

Nada bloqueia a release. Recomenda-se corrigir a F-01 e a F-02 (mesma mudança, no interceptor) e a F-03 antes de ativar a allowlist de QA, com os testes unitários correspondentes.
