# Componentes do painel

C4 nível 3. Contexto e containers do projeto estão na [documentação da organização](https://github.com/Coletare-Sust/.github-private/blob/main/docs/arquitetura/02-containers.md).

## Visão geral

```mermaid
flowchart TB
  pessoa(["<b>Prefeitura e Pegasus</b>"])

  subgraph navegador["No navegador"]
    telas["<b>app e components</b><br/>Telas e componentes"]
    guarda["<b>FetchAuth e accessControl</b><br/>Sessão e telas permitidas"]
    hooks["<b>hooks/queries</b><br/>React Query"]
    services["<b>store/services e apiFetch</b><br/>Um arquivo por recurso"]
    vivo["<b>livePlayback e liveTrack</b><br/>Mapa em tempo real"]
    cache[("<b>localStorage</b><br/>Cache e tema")]
  end

  subgraph servidor["No servidor Next.js"]
    email["<b>/api/email</b>"]
    push["<b>/api/notifications</b>"]
    sessao["<b>serverSession</b><br/>Valida quem chamou"]
  end

  api["<b>API do Coletapp</b>"]
  maps["<b>Google Maps</b>"]
  smtp["<b>SMTP</b>"]
  expo["<b>Expo Push</b>"]
  app["<b>App do veículo</b>"]

  pessoa --> telas
  guarda -->|libera| telas
  telas --> hooks --> services -->|"REST, cookie"| api
  hooks --> cache
  telas --> vivo -->|"STOMP em /ws"| api
  telas --> maps
  services --> email
  app --> push
  email --> sessao
  push --> sessao
  sessao -->|"GET /auth/me"| api
  email --> smtp
  push --> expo

  classDef pessoa fill:#004A55,stroke:#004A55,color:#FAF7FA
  classDef nosso fill:#00ADB4,stroke:#004A55,color:#00262B
  classDef dado fill:#C4E7E8,stroke:#316C75,color:#00262B
  classDef externo fill:#CBCDCB,stroke:#777C76,color:#232B22
  class pessoa pessoa
  class telas,guarda,hooks,services,vivo,email,push,sessao nosso
  class cache dado
  class api,maps,smtp,expo,app externo
```

- O painel **esconde** o que a pessoa não pode usar, mas quem **autoriza** é a API.
- O JavaScript nunca vê o token: ele fica em um cookie HttpOnly.
- As rotas `/api` existem para o que precisa de segredo no servidor. O resto vai direto para a API.

## Componentes de tela

Seguem o atomic design: cada nível usa só os níveis à esquerda.

```mermaid
flowchart LR
  ui["<b>ui</b><br/>shadcn e Radix"] --> atoms["<b>atoms</b><br/>Button, Title, ThemedMap"]
  atoms --> molecules["<b>molecules</b><br/>PageHeader, ThemeSlider"]
  molecules --> organisms["<b>organisms</b><br/>ChartsSection, WarningForm"]
  organisms --> paginas["<b>páginas</b><br/>app/(authenticated)"]

  classDef pessoa fill:#004A55,stroke:#004A55,color:#FAF7FA
  classDef nosso fill:#00ADB4,stroke:#004A55,color:#00262B
  classDef dado fill:#C4E7E8,stroke:#316C75,color:#00262B
  classDef externo fill:#CBCDCB,stroke:#777C76,color:#232B22
  class ui,atoms,molecules,organisms,paginas nosso
```

`templates` envolve as páginas com sessão e bloqueio de usuário inativo. Cores e regras de uso em [Design system](../design-system.md).
