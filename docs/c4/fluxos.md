# Fluxos do painel

O que acontece dentro do painel. A visão com o app e a API está na [documentação da organização](https://github.com/Coletare-Sust/.github-private/blob/main/docs/arquitetura/04-fluxos.md).

## Abrir uma tela

```mermaid
sequenceDiagram
  autonumber
  participant P as Página
  participant F as FetchAuth
  participant R as accessControl/routes
  participant A as API

  P->>F: abre a área logada
  F->>A: GET /auth/me (cookie)
  alt sem sessão
    A-->>F: 401
    F-->>P: limpa o cache e volta ao login
  else com sessão
    A-->>F: usuário e permissões
    F->>R: pode ver esta rota?
    alt pode
      R-->>P: mostra a tela
    else não pode e é o dashboard
      R-->>P: vai para a primeira tela do menu
    else não pode
      R-->>P: mostra "Acesso restrito"
    end
  end
```

## Rotas em andamento

```mermaid
sequenceDiagram
  autonumber
  participant T as Tela do mapa
  participant S as Cliente STOMP
  participant A as API
  participant L as livePlayback

  T->>S: conecta em /ws
  S->>A: assina /topic/locations/{cityId}
  loop a cada lote do app
    A-->>S: pontos novos
    S->>L: entram na fila de reprodução
    L-->>T: marcador anda 5 s atrás do real
  end
  Note over T: 30 s sem mensagem: "Sem sinal há X s"
  A-->>S: hasEnded = true
  S-->>T: remove o veículo e avisa
```

O atraso de 5 segundos é proposital: a rede do celular entrega os pontos em blocos, e sem ele o caminhão pararia e saltaria no mapa.

## Tema

Em **Menu da conta > Tema**, a pessoa vai de qualquer opção para qualquer outra: claro (padrão), escuro ou igual ao sistema. A escolha fica no navegador (`coletapp-tema`) e vale antes de a tela aparecer, sem piscar.
