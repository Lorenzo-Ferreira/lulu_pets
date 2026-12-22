# DESIGN.md — LuLu Pets

Direção: **colorido, divertido e com cara de bicho** (pedido do Lorenzo em 21/12/2026,
a partir de duas referências de sites de pet shop). Substitui o visual azul de 16/12.
Ideia central: **banho de espuma**. O cachorro da abertura sai da espuma, bolhas sobem,
e cada serviço é um cartão de cor viva com um pet recortado escapando por cima.

Os valores vivem no bloco `:root` de `site/css/estilos.css`.

## Logo

"LuLu" com as duas letras "u" desenhadas como bichos: a primeira é um cachorro, a
segunda um gato (as hastes do "u" são as orelhas). Embaixo, patinhas andando até "pets".

- `site/img/logo.svg`: sobre fundo claro. `site/img/logo-clara.svg`: sobre roxo ou escuro.
- `site/img/favicon.svg` e `icone-180.png`: só o cachorro. `compartilhar.jpg`: imagem do link no WhatsApp.

## Cor

| Token | Valor | Papel |
|---|---|---|
| `--roxo` | `#5B2BD0` | principal: abertura, botões, links |
| `--laranja` | `#FF8A1F` | cartões, número 1, detalhes |
| `--amarelo` | `#FFC42E` | galeria, botão sobre roxo, destaque |
| `--turquesa` | `#2AD3C5` | cartão de gatos, chamada final, balão |
| `--rosa` | `#FF7BAC` | cartões, detalhes |
| `--tinta` | `#24104F` | texto e rodapé |
| `--fundo-suave` | `#F3EDFF` | faixas lilás e fundos das páginas internas |

Regra de leitura: sobre laranja, amarelo, turquesa e rosa o texto é sempre `--tinta`.
Texto branco só sobre roxo ou `--tinta`.

## Letras

- Títulos: **Bagel Fat One** (só peso 400, já é gordinha).
- Texto, preços, dias e horas: **Rubik** 400 a 800.
- Os arquivos ficam em `site/fontes/`, sem depender do Google.

## Forma

Raios 16 / 28 / 40px, botões em pílula de 54px (mínimo de toque 44px). Bordas entre
faixas: espuma (`espuma.svg`) e babadinho amarelo na galeria. Estampa de patas e ossos
(`estampa.svg`) só em fundo lilás.

## Imagens

- Recortes sem fundo em `site/img/recortes/` (.webp), ligados aos serviços em `RECORTES`,
  no `site/js/inicio.js`.
- Fotos reais dos clientes ficam só no carrossel, em `site/img/fotos/pet-*.jpg`.
- Serviço novo criado no painel: usa `site/img/fotos/ID.jpg` se existir; senão, um recorte da espécie.

## Movimento

Bolhas subindo na abertura e o pet que balança no cartão com o mouse. Tudo desligado
para quem pede menos movimento no aparelho.

## Celular

Primeira tela mostra título, botões e o cachorro. O botão Agendar fica sempre
à mão no topo fixo. No painel, as abas sobem para o selo do Netlify não cobrir.

## Gráficos do painel

Roxo é sempre "entrou", laranja é sempre "gastou" e turquesa é contagem de atendimentos.
Valor sempre escrito ao lado da barra: laranja e turquesa sozinhos têm pouco contraste no branco.

## Aplicativo, vídeo e e-mail

- O aplicativo é o próprio site instalado: mesmo visual, barra de status roxa, ícone do cachorro.
- `img/icones-app.svg`: ícones do guia de instalação e dos avisos. `img/icone-aviso.png`: patinha branca
  que o Android mostra na barra de notificações (só o contorno conta).
- Vídeos de instalação: roxo de fundo, um passo por vez, legenda na tela e sem som.
- E-mail de 25 dias: topo com logo, cachorro e espuma (`img/email/topo.png`), botão amarelo e
  texto escuro. Usa fonte comum do sistema, porque leitores de e-mail não carregam as do site.
