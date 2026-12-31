# Guia de desenvolvimento (web)

## Pré-requisitos
Node 24 (o mesmo do Dockerfile e do campo `engines`, que a Vercel usa), Yarn, Git. Backend rodando localmente (`coletapp-backend/docs/development.md`) ou apontando `NEXT_PUBLIC_API_URL` para um ambiente existente.

## Setup
```bash
yarn install
# crie .env.local (nunca versionar) com as variáveis abaixo
yarn dev            # http://localhost:3000
```

| Variável | Onde | Uso |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | cliente (build) | URL do backend (padrão: `http://localhost:8080` em dev, `https://api.coletapp.com` no build de produção; vazio conta como não definido) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | cliente (build) | Mapas (restrinja a chave por referrer) |
| `NEXT_PUBLIC_LOGIN_URL`, `NEXT_PUBLIC_API_ECOTOOLS_URL` | cliente | Presentes no `.env`; confirme o uso antes de mexer |
| `NODEMAILER_USER`, `NODEMAILER_PASS` | servidor | Envio de e-mail em `/api/email` (o código ainda aceita as versões `NEXT_PUBLIC_*`, que não devem carregar credenciais) |
| `EXPO_ACCESS_TOKEN` | servidor | Push em `/api/notifications` |
| `NEXT_PUBLIC_BUILD_ID` | cliente (build, opcional) | Versão do cache persistido do React Query; se ausente, `next.config.js` usa o horário do build |

`NEXT_PUBLIC_*` vai para o bundle do navegador **no momento do build**: nunca coloque segredo nessas variáveis, e mudar o valor exige um novo build. A conta de serviço do Firebase Admin não deve estar no repositório.

## Scripts
`yarn dev`, `yarn build`, `yarn start`, `yarn lint`. Não há testes unitários; use `yarn build` para checar tipos e `yarn test:e2e` para os testes de tela. `load_tests/coletapp_test.js` é um teste de carga k6 contra o backend.

## Testes de tela (Playwright)
`yarn test:e2e` compila o painel, sobe o backend real com um banco descartável e roda os testes de `e2e/` no Chromium. Precisa de Java 25, Maven e do repositório `coletapp-backend` na pasta ao lado, em um branch que tenha `PanelE2eServer` (ou `COLETAPP_BACKEND_DIR` apontando para ele). Na primeira vez: `npx playwright install chromium`.

Nada sai da máquina: Google Maps é simulado, os e-mails viram arquivos e as demais requisições externas são bloqueadas. As portas 3100 e 18080 precisam estar livres.

`comportamentoAtual.spec.ts` compara telas e chamadas à API com snapshots gravados. Se ele falhar, algo mudou para quem já usa o painel: só atualize com `--update-snapshots` se a mudança for intencional.

## Build e deploy
- `Dockerfile` multi-stage (Node 24 alpine, saída `standalone`, porta 3000). As `NEXT_PUBLIC_*` entram como build args:
  ```bash
  docker build \
    --build-arg NEXT_PUBLIC_API_URL=https://api.exemplo \
    --build-arg NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=... \
    -t coletare-web .
  ```
  As variáveis de servidor (`NODEMAILER_*`, `EXPO_ACCESS_TOKEN`) são passadas no `docker run` (`-e`/`--env-file`), nunca no build. O `.dockerignore` exclui `.env*`, contas de serviço do Firebase, `node_modules` e `.next` do contexto.
- `apphosting.yaml` configura Firebase App Hosting / Cloud Run (instâncias, memória e variáveis de ambiente).
- O README original cita deploy automático pela Vercel a partir da branch de produção e um ambiente de testes no Cloud Run. Confirme qual está ativo antes de mexer na configuração.

## Fluxo de Git
- A branch padrão e de trabalho é **`main`**. Crie branches de feature/fix a partir dela e faça merge de volta nela; não use `development` como base.
- Um assunto por branch, commits atômicos em *conventional commits* (`feat(...)`, `fix(security): ...`, `chore: ...`). Sem trailer de co-autor. Sem push/PR sem pedir.
- O backend usa `main` (padrão) e `development` (integração). Mudanças que dependem de endpoints novos precisam do backend primeiro.

## Convenções
- Textos de interface em português; identificadores em inglês.
- Prettier (`trailingComma: none`) + ESLint 9 (`yarn lint`, regras em `eslint.config.mjs`). Avisos não barram; erros barram o `yarn build`.
- Componentes seguem atomic design (atoms -> molecules -> organisms -> templates).
- Dados sempre via `store/services` + `hooks/queries`; nunca `fetch` direto em componentes.
