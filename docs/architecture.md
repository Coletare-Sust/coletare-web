# Arquitetura do web

## Stack
Next.js 16 (App Router, Turbopack, `output: "standalone"`), React 19, TypeScript 5.9, Tailwind 3.4 + Radix, TanStack Query v4 (cache persistido em `localStorage`), react-hook-form + zod, `@react-google-maps/api`, Chart.js, `@stomp/stompjs` + `sockjs-client`, nodemailer e `expo-server-sdk` nas rotas de servidor. Gerenciador: yarn.

## Estrutura de pastas

```
src/
  app/
    layout.tsx, page.tsx                 login / recuperação de senha
    (authenticated)/                     área logada (layout com FetchAuth + guarda de permissão)
      dashboard/ (+ inserir-dados)       métricas e lançamento de dados de coleta/cálculo
      rotas/, rota/, criar-rota/         lista, detalhe e criação de rotas
      rotas-andamento/                   mapa em tempo real (WebSocket)
      ecopontos/, avisos/, solicitacoes-retirada/
      veiculos/, colaboradores/, veiculos-colaboradores/, cadastrar-veiculo/, cadastrar-colaborador/
      municipios/ (+ cadastrar)          somente a Pegasus (CITY_CREATE)
      permissoes/                        gestão de permissões por usuário (RBAC)
    api/email, api/notifications         rotas de servidor (exigem sessão no backend)
  common/        accessControl, constants, dtos, entities, mappers, validation
  components/    atoms, molecules, organisms, templates, ui
  config/        api.ts (URL da API)
  hooks/         useAuth, useAppToast, queries/* (React Query)
  store/         providers (Auth, QueryClientApp, Theme) e services (HTTP por recurso)
  utils/         apiFetch, serverSession, polyline, datas, coordenadas
  validations/   schemas zod dos formulários
```

Aliases em `tsconfig.json`: `@/*`, `@atoms/*`, `@molecules/*`, `@organisms/*`, `@templates/*`, `@store/*`, `@providers/*`, `@common/*`, `@entities/*`, `@constants/*`.

## Camadas de dados
`page/component` -> `hooks/queries/*` (React Query) -> `store/services/*` -> `utils/apiFetch` -> backend. Os services convertem DTOs do backend em entidades do front (mapeamentos de enums em `common/mappers/backendEnums.ts`).

`apiFetch`: `credentials: "include"` (cookie), `Content-Type` JSON (ou multipart automático para `FormData`), erros lançam `Error(message)`. HTTP 401 em rota não pública dispara o evento `coletare:authorization-expired`; o provider de Auth limpa cache e vai para `/`.

URL da API (`config/api.ts`): `NEXT_PUBLIC_API_URL`; sem ela, `http://localhost:8080` em desenvolvimento e `https://api.coletapp.com` no build de produção.

## Sessão e controle de acesso
- Login: `POST /auth/login`; o backend define o cookie HttpOnly `jwt`. Não há token em JavaScript nem `onAuthStateChanged`.
- `FetchAuth` sincroniza a sessão via `/auth/me` e carrega o perfil; `Authenticated` redireciona para `/` quando não há usuário.
- Município inativo: o layout autenticado mostra um aviso no lugar da tela (`isCityInactive`), sem montá-la; menu e logout continuam. O bloqueio real é do backend. Se a inativação acontece com o painel aberto, o 403 `CITY_INACTIVE` faz o `apiFetch` disparar `coletare:city-inactive`, e o provider de Auth relê o perfil. Enquanto inativo, o cache é descartado, para que os pedidos recusados não virem listas vazias depois da reativação.
- Permissões: `/auth/me` devolve o usuário com suas permissões (as mesmas do enum `Permission` do backend). `common/accessControl/routes.ts` mapeia cada rota a permissões exigidas (regra aninhada `[A, B]` = qualquer uma) e `permissions.ts` oferece `hasPermission`/`canAccessAll`. A UI esconde o que o usuário não pode fazer, mas **a autorização real é do backend**.
- Resquício: alguns componentes (ex.: `templates/Administrator`) ainda checam `user.role`; a direção é migrar tudo para permissões.

## Cache
`store/providers/queryClient.ts` persiste o cache do React Query no `localStorage` via `createSyncStoragePersister`, com `maxAge` de 24 h e `buster` igual ao `NEXT_PUBLIC_BUILD_ID` (gerado em `next.config.js` a cada build), para que um deploy descarte dados no formato antigo. Atenção: dados de negócio ficam legíveis no navegador enquanto o cache existir. Ao fazer logout ou receber 401, o cache e o persister são limpos (`clearQueryCache` via `clearClientSession`) para não vazar dados entre usuários.

## Tempo real (`rotas-andamento`)
1. Conecta em `${apiUrl}/ws` com `@stomp/stompjs` e `SockJS` (nova instância a cada reconexão, `reconnectDelay` 3 s).
2. Assina `/topic/locations/{cityId}` (o backend só permite a cidade do usuário).
3. Cada mensagem (`LiveLocationPayload`: `collectId, vehicleId, vehicleName, carPlate, routeId, latitude, longitude, routePath[], points[], hasEnded, timestamp, recordedAt`) traz em `points[]` os pontos novos do lote enviado pelo app (ou só `latitude`/`longitude`, no backend antigo). Os pontos entram numa fila de reprodução e o marcador os percorre no ritmo em que foram medidos, 5 s atrás do tempo real (`utils/livePlayback.ts`, `hooks/usePlaybackFrame.ts`): com a rede do celular irregular, o caminhão anda contínuo em vez de parar e saltar. A diferença entre o relógio do celular e o do navegador é estimada pela menor diferença entre chegada e horário do ponto nas últimas mensagens. O trajeto anterior vem do `routePath[]` completo (backend antigo) ou de `GET /collect/{id}/track`, quando o backend manda só os pontos novos. Sem mensagem há 30 s, a lista mostra "Sem sinal há X s". `hasEnded=true` remove o veículo e mostra um toast.
4. A tela abre com todos os caminhões enquadrados, cada um com rota planejada (tracejada) e trajeto. Clicar em um, na lista ou no mapa, mostra só ele; se a coleta dele terminar, volta para todos. O enquadramento se refaz quando um caminhão entra ou sai, mas não depois que a pessoa mexe no mapa (`rotas-andamento/camera.ts`).

## Rotas de servidor (`src/app/api`)
- `POST /api/email`: envia e-mail via nodemailer; exige papel ADMIN/PLATFORM_ADMIN validado no backend (`serverSession.requireRole`).
- `POST /api/notifications`: envia push via Expo para os tokens dos usuários; exige sessão. É usado também pelo mobile (`NOTIFICATIONS_API_URL`), por isso `serverSession` aceita cookie **ou** `Authorization: Bearer`.
- `serverSession` repassa cookie/Bearer do chamador para `GET {API}/auth/me`.

## Segurança do front
Cabeçalhos em `next.config.js`: CSP em modo **Report-Only**, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` (geolocalização só `self`), HSTS. O `connect-src` inclui a origem da API e o `ws(s)` correspondente. Ao mudar de domínio da API, o `next.config.js` acompanha `NEXT_PUBLIC_API_URL`.

### Pendente: tirar do navegador as chamadas ao Google Maps
O cálculo de rota já é do backend. Ainda saem direto do navegador:
- endereço a partir de um ponto (`utils/reverseGeocode.ts`), em criar/editar rota, ecoponto e destino. O backend já tem `GoogleMapsGateway.reverseGeocode`; faltam endpoint, permissão e cache. Guardar o endereço de cada parada junto da rota evitaria buscá-los ao editar;
- busca de endereço digitado (`AdressInput` e `EcopontoAddressInput`, com `SearchBox`).

Desenhar o mapa sempre exige uma chave visível no navegador (`NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`). Ela deve ser diferente da chave do backend, restrita aos domínios do painel e às APIs em uso, com cota diária e alerta de orçamento no Google Cloud. Também falta remover de `api/email/route.ts` a reserva `NEXT_PUBLIC_NODEMAILER_*`: segredo não deve ter nome de variável pública.

A conta de serviço do Firebase Admin **não é versionada** (`chore/untrack-firebase-adminsdk`).
