# DESIGN.md — LuLu Pets

Direção: **moderno, claro e azul** (pedido do Lorenzo em 16/12/2026). Fundo branco,
faixas em azul bem claro, um azul forte para ações, amarelo só como detalhe, fotos
reais dos pets em destaque e tipografia sem serifa com personalidade.

> Direção escolhida sem sites de referência (a biblioteca UXKIN não estava
> conectada). Os valores vivem no bloco `:root` de `site/css/estilos.css`.

## Cor

| Token | Valor | Papel |
|---|---|---|
| `--fundo` | `#FFFFFF` | fundo da página |
| `--fundo-azul` | `#EEF3FD` | faixas de seção, chips, etiquetas, fundo do agendamento e painel |
| `--superficie` | `#FFFFFF` | cartões e formulários |
| `--borda` | `#DCE3F0` | bordas e divisórias |
| `--texto` | `#0E1A33` | texto principal |
| `--texto-suave` | `#4F5D78` | texto secundário (6,6:1 no branco) |
| `--primaria` | `#1D4ED8` | botões, links, seleção (6,7:1 com branco) |
| `--primaria-escura` | `#1639A3` | hover |
| `--primaria-clara` | `#DCE7FF` | fundos de destaque leves |
| `--marinho` | `#0B1A3A` | faixa de chamada final |
| `--destaque` | `#FFC23D` | anel de foco, sinal de "+" dos adicionais |
| `--sucesso` / `--aviso` / `--erro` | `#15803D` / `#A16207` / `#C0262D` | estados |

## Tipografia

- Títulos: **Bricolage Grotesque** 700–800, letras um pouco juntas (-0,03em).
- Texto e interface: **Figtree** 400–800.
- Títulos grandes com `clamp` (h1 até 72px); corpo 17px, altura de linha 1,6.

## Espaço

Escala de 4px: 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96. Seções usam 64–96px
na vertical. Largura de conteúdo: 1120px; textos longos 640px.

## Forma e profundidade

- Raio: 12px (inputs, chips), 20px (cartões), 32px (foto de capa, faixa final), 999px (botões).
- Uma sombra só, levemente azulada: `0 1px 2px rgb(14 26 51 / .05), 0 12px 32px -8px rgb(29 78 216 / .14)`.

## Componentes

- **Botões** em pílula, 52px: primário azul; secundário branco com borda; discreto só texto.
- **Cartão de serviço**: foto 4:3 no topo, etiqueta da espécie, preço grande e botão "Agendar" que já abre o serviço escolhido.
- **Chips de escolha** (pet, serviço, dia, horário): selecionado = azul com texto branco.
- **Cartões flutuantes** na foto de capa: próximo horário livre (real, vindo da agenda) e menor preço.

## Imagens e ícones

- Fotos reais dos pets atendidos (Instagram @lulupetsbalhoetosa) em `site/img/fotos/`:
  `capa.jpg`, `cao_banho.jpg`, `cao_banho_tosa.jpg`, `gato_banho.jpg`, `galeria-1.jpg` a `galeria-6.jpg`.
  Arquivo que falta mostra um marcador azul no lugar.
- Ícones: traço de 2px, cantos redondos (estilo Lucide), desenhados em SVG no
  próprio HTML. Nada de emoji como ícone.
