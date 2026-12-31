# Design system e responsividade

O painel é **mobile-first**: escreva as classes base para ~360px e acrescente `sm:` (640), `md:` (768) e `lg:` (1024) para telas maiores. A sidebar fixa só aparece a partir de `lg`.

## Cores e temas

Aqui está a implementação. O porquê de cada cor, o logo e as regras da marca estão no [branding da organização](https://github.com/Coletare-Sust/.github-private/blob/main/docs/branding/README.md) (só para membros). Mudou uma cor aqui, mude lá também.

O painel tem modo claro (padrão) e escuro. A pessoa escolhe em **Menu da conta > Tema**, em um seletor deslizante (`molecules/ThemeSlider`): Claro, Escuro ou Igual ao sistema. A escolha fica no navegador (`coletapp-tema`, `next-themes`).

Nas telas, use as cores **por função**. Elas trocam de valor sozinhas (`src/app/globals.css`), então não é preciso escrever `dark:`:

| Classe | Claro | Escuro | Uso |
| --- | --- | --- | --- |
| `bg-background` | `#F9F7F9` | `#00262B` | Fundo da página |
| `bg-card` / `bg-popover` | `#FAF7FA` / `#FFFFFF` | `#003740` / `#004A55` | Cartões e campos / menus e modais |
| `text-heading` | `#004A55` | `#FAF7FA` | Títulos, ícones e texto em destaque |
| `text-foreground` / `text-muted-foreground` | `#232B22` / `#4D534C` | `#FAF7FA` / `#C4E7E8` | Texto / texto de apoio |
| `bg-primary` + `text-primary-foreground` | `#004A55` | `#00ADB4` | Ação principal |
| `bg-accent` / `bg-muted` | `#C4E7E8` / `#E8F1F1` | `#316C75` / `#00414B` | Item ativo / fundo suave e hover |
| `text-subtle-foreground` | `#777C76` | `#C4D3D5` | Dica em campo vazio, rótulo secundário |
| `bg-primary-hover` / `bg-accent-strong` | `#316C75` / `#93D8DB` | `#31BBC1` / `#3B767F` | Hover do botão principal / do item ativo |
| `border-border` / `border-input` / `border-divider` | `#93B1B5` / `#316C75` / `#C4D3D5` | `#316C75` / `#628E95` / `#1D5C67` | Cartões / campos / linhas |
| `bg-destructive`, `text-destructive` | `#ED3030` | `#FFB4A6` | Erro e exclusão |

- No escuro, a base é o petróleo da marca em camadas: quanto mais alto o elemento, mais claro (fundo, cartão, menu ou modal). Aqua fica só na ação principal e nos destaques; excluir é contorno salmão, para não competir com ela.
- A paleta da marca (`brand-*`, `greenAqua`, `greenBlue`...) é igual nos dois temas. Use só no que não muda com o tema, como o login, ou com um par `dark:`.
- Gráficos usam `useChartColors()`. Mapas usam `molecules/AppMap` (ver [Mapas](#mapas)).
- Ícone escuro em arquivo (`<Image>`): `dark:invert`, ou `dark:brightness-0 dark:invert` se for colorido.
- `e2e/temaEscuro.spec.ts` mede o contraste do texto de todas as telas no escuro (mínimo 4,5, ou 3 para texto grande).
- Evite hex solto e as paletas padrão do Tailwind (`slate`, `teal`, `emerald`, `gray`).

## Tipografia

- Títulos e números de destaque: `font-display` (Unbounded). O átomo `Title` já usa.
- Corpo: Work Sans (padrão do `body`).

## Estrutura de página

- O layout autenticado (`src/app/(authenticated)/layout.tsx`) usa `h-dvh`, sidebar fixa em `lg+` e **gaveta** (`MobileSidebar`, baseada em `ui/sheet`) abaixo de `lg`. O header é sticky, com breadcrumb e menu da conta.
- O menu lateral é dividido em grupos (Indicadores, Logística, Frota e equipe, Administração), definidos em `navigationSections` (`molecules/MainHeader/constants.tsx`). Tela nova entra no grupo certo; cada pessoa vê só os itens que pode acessar, e grupo vazio some. Recolhida, a sidebar troca o título por uma linha. Para criar subitens, dê `children` ao item: ele passa a só abrir e fechar (ou mostrar um menu ao lado, com a sidebar recolhida), e a `url` dele só o identifica. Nenhuma tela usa subitens hoje.
- O `<main>` já aplica o espaçamento lateral (`p-4 sm:p-6 lg:px-8`). Páginas novas devem usar `PageContainer` + `PageHeader` (`src/components/molecules`) em vez do `wrapper` inline.
- Páginas de mapa em tela cheia: inclua a rota em `fullScreenMaps`, no layout autenticado (tira margens e rodapé, para a página não rolar), e use o contêiner `absolute inset-0`. Todas têm a sidebar.

## Componentes

- `MapPanel`: painel sobre mapa. No desktop é flutuante; no celular fica acoplado à base do mapa e pode ser recolhido para liberar toques no mapa.
- `InfoTable`/`InfoRow` e os cartões expansíveis (`atoms/Accordion`): colunas só em `xl+`, empilhados abaixo disso. Em 1024 px a sidebar aberta deixa pouco espaço para colunas.
- `e2e/responsivo.spec.ts` abre todas as telas de 320 a 1440 px, com textos longos, e falha se algo passar da borda, for cortado ou tiver alvo de toque pequeno. Tela nova entra em `e2e/support/screens.ts`.
- `ui/*` (shadcn): `sheet`, `table`, `tabs`, `select`, `tooltip`, `avatar`, `breadcrumb`, `skeleton`, `separator`. `ui/dialog` rola quando o conteúdo é alto.
- `atoms/Button` tem `variant`: `primary` (ação principal da tela/formulário), `secondary` (ação de apoio, ex.: calcular, ativar/desativar), `outline` (cancelar, copiar, editar, rotacionar), `destructive` (excluir, revogar, suspender) e `ghost`. Use uma só `primary` por grupo de ações. `ConfirmationModal` aceita `destructive` para pintar o botão de confirmar de vermelho.
- Notificações: `successToast` e `errorToast` (`src/hooks/useAppToast.tsx`), sobre o `ui/sonner` do shadcn. Cartão sem borda; a cor (aqua no sucesso, vermelho no erro) fica só no ícone. A barra na base mostra o tempo até fechar e pausa com o mouse em cima.
- `molecules/ScreenMessage`: aviso no lugar da tela (acesso restrito, acesso pausado). Aceita figura, linha de apoio e ação.
- Alvos de toque com no mínimo 44px (`min-h-11`); efeitos de hover com `scale` só em `lg:`.

## Mapas

Todas as telas usam `molecules/AppMap`, o único lugar que cria mapa (o ESLint barra o `GoogleMap`). Visual, controles e temas ficam em `AppMap/mapStyles.ts`: mudou ali, mudou em todas.

- `PlannedRoute`: rota planejada, tracejada em aqua. O trajeto já percorrido é contínuo, petróleo no claro e menta no escuro.
- `MapOverlay`: elemento HTML que se move no mapa, como o caminhão. O `OverlayViewF` da biblioteca recria o elemento a cada posição e perde cliques.
- Para linhas, `PolylineF`; a `Polyline` de classe deixa linhas para trás em desenvolvimento.

**Cada chamada ao Google custa.** O `AppMap` guarda o mapa ao sair da tela e o entrega à próxima, e troca de tema sem criar outro. Endereço a partir de um ponto só por `utils/reverseGeocode.ts`, que não pergunta o mesmo ponto duas vezes. Nunca chame rota ou endereço em um `useEffect` que dependa do que a própria resposta altera: já gerou uma cobrança alta. `e2e/custoMapa.spec.ts` protege esses limites.

## Animações

Keyframes `login-*` em `globals.css` (gota, ondulação, pulso "ao vivo") e `paused-*` (caminhão estacionado do aviso "Acesso pausado", `organisms/PausedTruckScene`). Toda animação nova deve respeitar `prefers-reduced-motion`.
