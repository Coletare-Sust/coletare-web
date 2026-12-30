# Documentação do Coletare Web

Painel web da prefeitura do Coletapp (Next.js 16). Orientações para agentes de IA: [`CLAUDE.md`](../CLAUDE.md).

| Documento | Conteúdo |
| --- | --- |
| [architecture.md](architecture.md) | Estrutura do código, sessão, controle de acesso, cache, mapa em tempo real, rotas de servidor |
| [Componentes](c4/componentes.md) e [fluxos](c4/fluxos.md) | Diagramas C4: camadas, rotas de servidor, abertura de tela e mapa ao vivo |
| [backend-integration.md](backend-integration.md) | Mapa tela -> serviço -> endpoint do backend e pendências da migração do Firebase |
| [development.md](development.md) | Setup, variáveis de ambiente, build/deploy, fluxo de branches |
| [design-system.md](design-system.md) | Tokens de cor, tipografia, estrutura mobile-first e componentes de layout |
| [deploy.md](deploy.md) | Deploy (Docker e App Hosting), variáveis de build/runtime, verificação e rollback |

## Ecossistema e branches

| Repositório | Papel | Branch de trabalho |
| --- | --- | --- |
| `coletapp-backend` | API REST + WebSocket (Spring Boot 4, MongoDB) | `main` é a padrão; integração em `development` |
| `coletare-web` (este) | Painel da prefeitura | **`main`** |
| `coletare-mobile` | App do cidadão e do veículo | **`main`** |

A documentação do backend (`coletapp-backend/docs`) é a referência para endpoints, permissões e WebSocket. Contexto, containers, implantação, branding e glossário do projeto estão na [documentação da organização](https://github.com/Coletare-Sust/.github-private/blob/main/docs/README.md) (só para membros).
