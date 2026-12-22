# LuLu Pets: site, aplicativo e agenda online

Site do pet shop LuLu Pets (Barreiro, Contagem/MG) com agendamento de banho e
tosa e um painel para a dona ver a agenda. O mesmo site pode ser **instalado como
aplicativo** no celular e no computador, de graça e sem loja de aplicativos.

- [Como instalar o aplicativo](#como-instalar-o-aplicativo) (para clientes e para a dona)
- [Como o aplicativo e o site ficam iguais](#como-o-aplicativo-e-o-site-ficam-iguais)
- [Passo a passo para colocar no ar](#passo-a-passo-para-colocar-no-ar) (para quem cuida do código)

## Como instalar o aplicativo

O endereço é **https://lulupets.netlify.app**. A página
**https://lulupets.netlify.app/instalar/** mostra estes mesmos passos com um vídeo
curto, que pode ficar flutuando numa janelinha enquanto a pessoa segue.

Instalar é opcional: pelo site dá para fazer tudo do mesmo jeito.

### Android

[Ver o vídeo](site/video/instalar-android.mp4)

1. **Abra o site no Chrome.** Se você veio do Instagram, toque nos três pontinhos
   e em "Abrir no navegador".
2. **Toque nos três pontinhos**, no canto de cima, à direita. No navegador da
   Samsung, são três risquinhos embaixo.
3. **Toque em "Adicionar à tela inicial".** Em alguns celulares aparece
   "Instalar aplicativo". É a mesma coisa.
4. **Confirme em "Instalar".** Em alguns segundos o ícone da LuLu Pets aparece
   junto dos seus aplicativos.
5. **Abra pelo ícone e entre na sua conta.** É a mesma conta do site.

Em muitos celulares Android o próprio site mostra um botão "Instalar", que faz
os passos 2 a 4 de uma vez.

### iPhone

[Ver o vídeo](site/video/instalar-iphone.mp4)

1. **Abra o site no Safari** (o ícone de bússola). Se você veio do Instagram,
   abra `lulupets.netlify.app` no Safari.
2. **Toque em Compartilhar**, o quadrado com uma seta para cima. Se ele não
   aparecer, toque primeiro nos três pontinhos ao lado do endereço.
3. **Role e toque em "Adicionar à Tela de Início".** Se não encontrar, toque em
   "Ver mais" ou role a lista até o fim.
4. **Toque em "Adicionar".** Se aparecer "Abrir como App da Web", deixe ligado.
5. **Abra pelo ícone e entre na sua conta.** O iPhone pede o login de novo na
   primeira vez. Use o mesmo e-mail e a mesma senha do site.

### Computador

1. **Abra o site no Chrome ou no Edge.** No Safari do Mac, use o menu Arquivo e
   "Adicionar ao Dock".
2. **Clique no ícone de instalar**, no fim da barra de endereço (um monitor com
   uma seta).
3. **Confirme em "Instalar".**

### Ligar as notificações

1. Abra o aplicativo pelo ícone e entre na sua conta.
2. Toque em **Ativar avisos** (cliente: em "Minha conta"; dona: no painel).
3. Quando o celular perguntar, toque em **Permitir**.

No iPhone, as notificações só funcionam com o aplicativo instalado e a partir do
iOS 16.4. Os e-mails continuam chegando para todo mundo, com ou sem notificação.

### Tirar do celular

Segure o dedo no ícone e escolha remover ou desinstalar. A conta e os horários
continuam no site.

## O que cada parte faz

- **Site** (`/`): serviços, preços, fotos, horário e WhatsApp.
- **Entrar** (`/entrar/`): o cliente cria a conta com e-mail e senha (confirma
  pelo link do e-mail), entra ou recupera a senha.
- **Botão da conta** (canto superior direito de todas as páginas): fora da conta,
  Entrar e Cadastre-se; dentro, mostra quem está logado e tem "Sair da conta".
- **Minha conta** (`/conta/`): no primeiro acesso o cliente preenche nome,
  WhatsApp e nome do pet. Depois vê e cancela os próprios horários.
- **Agendar** (`/agendar/`): precisa estar logado. O cliente escolhe cão ou gato,
  o serviço, o dia, um horário livre e a forma de pagamento (crédito, débito,
  dinheiro ou Pix, com a chave para copiar). É só um registro: o site não cobra
  nada. Fica confirmado na hora. Este é o link para mandar no WhatsApp.
- **E-mails para o cliente**: confirmação logo ao agendar e lembrete 5 horas
  antes. Se o lembrete cair entre 21h e 7h, ele sai às 20h da véspera. Quem
  agenda com menos de 5 horas de antecedência recebe só a confirmação.
- **Cancelar** (`/cancelar/?t=...`): link que vai no e-mail de confirmação.
- **Painel** (`/painel/`): só a dona entra. Agenda do dia, avisos, novo
  agendamento, cancelar, horários, folgas, preços e financeiro. Quem é a dona
  entra pelo mesmo "Entrar" do site e cai direto no painel; depois disso o menu
  do site mostra "Painel". Com o aplicativo instalado, o ícone abre direto no painel.
- **Financeiro** (aba do painel): atendimentos feitos e valores por dia, semana
  e mês, gastos anotados, comparação entre o que entrou e saiu e os serviços
  mais feitos. Um atendimento conta sozinho quando o horário termina; "Não
  veio", na agenda, tira ele da conta.
- **Avisos para a dona**: a cada agendamento ou cancelamento feito pelo cliente,
  chega um e-mail, aparece um aviso no painel e, se ela ativou, uma notificação.
- **Avisos para o cliente**: quando a dona cancela um horário pelo painel, o
  cliente recebe um e-mail e, se ativou, uma notificação.
- **Lembrete de 25 dias**: um e-mail com o visual do site (e uma notificação, para
  quem ativou) convida o cliente a voltar 25 dias depois da última visita, de
  qualquer serviço. Se ele não marcar, sai de novo com 50 e com 75 dias e para. Não
  sai para quem já tem horário marcado nem conta visita marcada como "Não veio".
  O cliente desliga em "Minha conta" ou pelo link no fim do e-mail.
- **Excluir conta** (em "Minha conta"): apaga login, cadastro e aparelhos, cancela
  os horários futuros e tira os dados pessoais do histórico. Ficam só serviço, data
  e valor, para o Financeiro não mudar.
- **Privacidade** (`/privacidade/`): quais dados são guardados e para quê.

Custo: zero (planos gratuitos do Netlify e do Supabase, e um Gmail da loja,
que manda até uns 500 e-mails por dia).

## Como as peças se encaixam

```
Cliente ──> site (Netlify) ──> funções /api/* (Netlify) ──> banco (Supabase)
   │  login (Supabase Auth)             └──> e-mails (Gmail da loja)
   └────────────────────────────────────────────────────────> Supabase Auth
Tarefa "lembretes" (Netlify, a cada 15 min) ──> banco ──> e-mails (Gmail)
Tarefa "retornos" (Netlify, das 10h às 13h) ─────> banco ──> e-mails e notificações
Dona ────> /painel/ (login) ─────────────────────────────> banco (Supabase)
```

Os lembretes podem chegar até 15 minutos depois do horário calculado.

### Como o aplicativo e o site ficam iguais

O aplicativo **é** o site, aberto sem a barra do navegador. As páginas, as funções e
o banco são os mesmos, então não existe cópia para sincronizar: o que é marcado,
cancelado ou mudado no painel em um lugar já vale no outro. Ao voltar para uma tela
que ficou aberta, a agenda e a conta buscam os dados de novo.

Sem internet, o aplicativo mostra um aviso em vez de uma agenda velha.

Ao publicar uma versão nova, quem tem o aplicativo instalado recebe sozinho.

O banco é quem garante que dois agendamentos nunca caiam no mesmo horário.

## Pastas

```
site/                  o site em si (HTML, CSS e JavaScript, sem framework)
  index.html           página inicial
  agendar/index.html   página de agendamento
  entrar/index.html    login, criar conta e recuperar senha do cliente
  conta/index.html     cadastro e agendamentos do cliente
  cancelar/index.html  página de cancelamento
  painel/index.html    painel da dona
  instalar/            passo a passo para instalar o aplicativo
  privacidade/         política de privacidade
  parar-lembretes/     página do link "não quero mais receber" do e-mail
  app/ e offline/      abertura do aplicativo e tela "sem internet"
  app.webmanifest      nome, cores e ícones do aplicativo
  sw.js                parte do aplicativo que recebe as notificações
  css/estilos.css      todas as cores e estilos (comece pelo bloco :root)
  js/config.js         WhatsApp, endereço e chaves públicas  <-- edite aqui
  js/menu-conta.js     botão da conta no topo
  js/app.js            guia de instalação (textos dos passos e janelinha do vídeo)
  js/avisos-aparelho.js  botão "Ativar avisos"
  video/               vídeos de instalação
  js/financeiro.js     aba Financeiro (categorias de gasto no começo)
  img/                 logo, fotos, recortes dos pets, ícones e favicon
  fontes/              letras do site
netlify/functions/     a "API": catálogo, horários, agendar, cancelar, conta,
                       aparelhos, avisar-cancelamento, retorno
                       e as tarefas automáticas "lembretes" e "retornos"
netlify/lib/comum.mjs  login e textos dos e-mails e das notificações
netlify/lib/banco.mjs  conversa com o banco
netlify/lib/push.mjs   envio das notificações
netlify/lib/email.mjs  envio de e-mail (Gmail) e dados da loja nos e-mails
supabase/schema.sql    tabelas, regras e dados iniciais do banco
DESIGN.md              cores, fontes e componentes escolhidos
```

## Testar no seu computador (antes de publicar)

1. Faça os passos 1, 2 e 3 abaixo (Supabase, Gmail e `config.js`).
2. Instale o **Node.js** (versão LTS) em https://nodejs.org.
3. Nesta pasta, copie `.env.exemplo` para `.env` e preencha com as chaves.
4. Abra o terminal nesta pasta (no Windows: clique com o botão direito na pasta >
   "Abrir no Terminal") e rode:
   ```
   npm install
   netlify dev
   ```
   O `npm install` só é preciso na primeira vez (e quando o `package.json` mudar).
5. Abra http://localhost:8888 no navegador. O site, o `/agendar/`, o `/painel/`
   e os e-mails funcionam igual ao que vai ficar no ar.
6. As tarefas automáticas não rodam sozinhas no computador. Para testar, num
   segundo terminal rode `netlify functions:invoke lembretes` (ou `retornos`, para o
   lembrete de 25 dias). Atenção: isso usa o banco real e manda e-mails de verdade.

O XAMPP não serve aqui: ele não roda as funções da API (só mostraria as páginas).

## Passo a passo para colocar no ar

### 1. Banco de dados (Supabase)

1. Crie uma conta em https://supabase.com e um projeto novo (região: São Paulo).
2. Abra **SQL Editor**, cole todo o arquivo `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication > Sign In / Providers**, deixe **ligado** o
   **Allow new users to sign up** (os clientes criam conta sozinhos) e ligado o
   **Confirm email**. Ter conta não dá acesso ao painel: só quem está na
   tabela `admins` entra lá.
4. Em **Authentication > Users**, clique em **Add user > Create new user**, use o
   e-mail de quem vai usar o painel e uma senha, e marque **Auto Confirm User**.
5. Copie o **User UID** desse usuário e rode no SQL Editor:
   ```sql
   insert into public.admins (user_id, email) values ('COLE-O-UID-AQUI', 'email@exemplo.com');
   ```
6. Em **Project Settings > API Keys** anote: a **URL do projeto**, a chave
   **publishable** (ou "anon") e a chave **secret** (ou "service_role").
   A secret é como uma senha: nunca coloque no código.

### 2. E-mails (Gmail da loja)

Todos os e-mails saem de um Gmail da LuLu Pets: avisos para a dona,
confirmação e lembrete para o cliente, e os e-mails de login (confirmar conta,
trocar senha).

1. Use (ou crie) um Gmail da loja, por exemplo `lulupets@gmail.com`.
2. Ligue a **verificação em duas etapas** nessa conta Google
   (https://myaccount.google.com/security).
3. Abra https://myaccount.google.com/apppasswords, crie uma senha de app com o
   nome "Site LuLu Pets" e copie as 16 letras. Ela só aparece uma vez.
   Essa senha vai no Netlify e no Supabase, nunca no código.
4. No Supabase, em **Authentication > Emails > SMTP Settings**, ligue
   **Enable Custom SMTP** e preencha:

   | Campo | Valor |
   |---|---|
   | Sender email | o Gmail da loja |
   | Sender name | LuLu Pets |
   | Host | smtp.gmail.com |
   | Port | 465 |
   | Username | o Gmail da loja |
   | Password | a senha de app de 16 letras |

   Sem isso, o Supabase só manda e-mail de login para quem é da equipe do projeto.
5. Em **Authentication > URL Configuration**:
   - **Site URL**: o endereço do site no Netlify (ex.: `https://lulupets.netlify.app`).
   - **Redirect URLs**: adicione `https://lulupets.netlify.app/**` e
     `http://localhost:8888/**`.
6. (Opcional) Em **Authentication > Emails > Templates**, traduza os e-mails:
   - **Confirm signup**: assunto `Confirme sua conta na LuLu Pets`, texto
     `<p>Toque no link para ativar sua conta:</p><p><a href="{{ .ConfirmationURL }}">Ativar minha conta</a></p>`
   - **Reset password**: assunto `Crie uma senha nova`, texto
     `<p>Toque no link para criar uma senha nova:</p><p><a href="{{ .ConfirmationURL }}">Criar senha nova</a></p>`

### 3. Configurar o site

O `site/js/config.js` não vai para o GitHub, porque tem a chave do Supabase. Se
baixou o projeto de lá, copie `site/js/config.exemplo.js` com o nome `config.js`.
Pelo mesmo motivo, ligar o GitHub ao Netlify direto deixaria o site sem esse
arquivo: publique pela pasta do computador (`netlify deploy --prod`).

Em `site/js/config.js` preencha:
- `whatsapp`: 55 + DDD + número, só números.
- `endereco` e `linkMapa` quando tiver o endereço completo.
- `supabaseUrl` e `supabaseChavePublica` (a publishable/anon).

### 4. Publicar (Netlify)

1. Crie uma conta em https://netlify.com.
2. No terminal, nesta pasta, rode `netlify deploy --prod`. O `netlify.toml` já diz
   tudo que o Netlify precisa. (Arrastar a pasta não serve, porque as funções da
   API não sobem assim.)
3. Em **Project configuration > Environment variables**, crie:

   | Variável | Valor |
   |---|---|
   | `SUPABASE_URL` | URL do projeto Supabase |
   | `SUPABASE_SERVICE_KEY` | chave secret do Supabase |
   | `GMAIL_USUARIO` | o Gmail da loja |
   | `GMAIL_SENHA_APP` | a senha de app de 16 letras |
   | `EMAIL_AVISOS` | e-mail que recebe os avisos da dona (pode ser mais de um, separados por vírgula) |
   | `VAPID_PUBLICA` | chave pública das notificações |
   | `VAPID_PRIVADA` | chave privada das notificações (nunca no código) |

   As duas chaves das notificações são criadas uma vez só, com
   `npx web-push generate-vapid-keys`. **Não troque depois**: quem já ativou os avisos
   teria que ativar de novo. Sem elas, tudo funciona, menos as notificações.

   Enquanto o Gmail não estiver configurado, o site tenta o Resend
   (`RESEND_API_KEY`), que sem domínio próprio só entrega para o dono da conta.

4. Faça um novo deploy. Teste: crie uma conta em `/entrar/`, confirme pelo
   e-mail, complete o cadastro, marque um horário, confira o e-mail de
   confirmação e o `/painel/`, e cancele em **Minha conta**.
5. As tarefas aparecem no Netlify em **Logs > Functions**: `lembretes` roda a cada
   15 minutos e `retornos` das 10h às 13h.

O banco de um projeto que já existia recebe as novidades rodando de novo o
`supabase/schema.sql` inteiro no SQL Editor: ele não apaga nada.

## Editar depois

- **Preços, serviços, horário de funcionamento e folgas**: pelo painel, sem mexer em código.
- **Chave Pix**: painel, aba Preços, "Chave Pix".
- **Textos do site**: `site/index.html`.
- **Textos dos e-mails e notificações**: `netlify/lib/comum.mjs` (avisarDona,
  avisarCliente e avisarRetorno).
- **Passos de instalação**: começo de `site/js/app.js` (e este README).
- **Os 25 dias**: função `reservar_retornos` em `supabase/schema.sql`. Se mudar o
  número, mude também os textos em `comum.mjs`, `conta/` e `privacidade/`.
- **Depois de mudar CSS ou JavaScript**: suba a versão (`?v=20261222b`) em todos os
  arquivos de `site/`, incluindo `js/menu-conta.js` e `sw.js`, com localizar e
  substituir por `20261222b`. Sem isso, o navegador pode mostrar a versão antiga.
- **Endereço e WhatsApp nos e-mails**: `netlify/lib/email.mjs` (bloco LOJA),
  além de `site/js/config.js`.
- **Cores e fontes**: bloco `:root` em `site/css/estilos.css` (e anote no `DESIGN.md`).
- **Fotos**: coloque em `site/img/` e troque cada
  `<div class="foto foto--vazia">...</div>` por
  `<div class="foto"><img src="/img/nome.jpg" alt="Descrição"></div>`.

## Pendências

- [ ] Domínio próprio, se quiser um: decidir cedo, porque trocar de endereço obriga
      quem instalou a instalar de novo
- [ ] Número de WhatsApp real em `site/js/config.js` e `netlify/lib/email.mjs`
- [ ] Endereço completo e link do mapa (nos mesmos dois arquivos)
- [ ] Fotos do Instagram em `site/img/`
- [ ] Trocar o e-mail dos avisos para o da dona, depois do teste
