# LuLu Pets — site e agenda online

Site do pet shop LuLu Pets (Barreiro, Contagem/MG) com agendamento de banho e
tosa e um painel para a dona ver a agenda.

- **Site** (`/`): serviços, preços, fotos, horário e WhatsApp.
- **Entrar** (`/entrar/`): o cliente cria a conta com e-mail e senha (confirma
  pelo link do e-mail), entra ou recupera a senha.
- **Botão da conta** (canto superior direito de todas as páginas): fora da conta,
  Entrar e Cadastre-se; dentro, mostra quem está logado e tem "Sair da conta".
- **Minha conta** (`/conta/`): no primeiro acesso o cliente preenche nome,
  WhatsApp e nome do pet. Depois vê e cancela os próprios horários.
- **Agendar** (`/agendar/`): precisa estar logado. O cliente escolhe cão ou gato,
  o serviço, o dia e um horário livre. Fica confirmado na hora. Este é o link
  para mandar no WhatsApp.
- **E-mails para o cliente**: confirmação logo ao agendar e lembrete 5 horas
  antes. Se o lembrete cair entre 21h e 7h, ele sai às 20h da véspera. Quem
  agenda com menos de 5 horas de antecedência recebe só a confirmação.
- **Cancelar** (`/cancelar/?t=...`): link que vai no e-mail de confirmação.
- **Painel** (`/painel/`): só a dona entra. Agenda do dia, avisos, novo
  agendamento, cancelar, horários, folgas, preços e financeiro. Quem é a dona
  entra pelo mesmo "Entrar" do site e cai direto no painel; depois disso o menu
  do site mostra "Painel". No celular dá para criar um ícone na tela inicial.
- **Financeiro** (aba do painel): atendimentos feitos e valores por dia, semana
  e mês, gastos anotados, comparação entre o que entrou e saiu e os serviços
  mais feitos. Um atendimento conta sozinho quando o horário termina; "Não
  veio", na agenda, tira ele da conta.
- **Avisos**: a cada agendamento ou cancelamento feito pelo cliente, chega um
  e-mail para a dona e aparece um aviso no painel.

Custo: zero (planos gratuitos do Netlify e do Supabase, e um Gmail da loja,
que manda até uns 500 e-mails por dia).

## Como as peças se encaixam

```
Cliente ──> site (Netlify) ──> funções /api/* (Netlify) ──> banco (Supabase)
   │  login (Supabase Auth)             └──> e-mails (Gmail da loja)
   └────────────────────────────────────────────────────────> Supabase Auth
Tarefa "lembretes" (Netlify, a cada 15 min) ──> banco ──> e-mails (Gmail)
Dona ────> /painel/ (login) ─────────────────────────────> banco (Supabase)
```

Os lembretes podem chegar até 15 minutos depois do horário calculado.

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
  css/estilos.css      todas as cores e estilos (comece pelo bloco :root)
  js/config.js         WhatsApp, endereço e chaves públicas  <-- edite aqui
  js/menu-conta.js     botão da conta no topo
  js/financeiro.js     aba Financeiro (categorias de gasto no começo)
  img/                 logo, fotos, recortes dos pets, ícones e favicon
  fontes/              letras do site
netlify/functions/     a "API": catálogo, horários, agendar, cancelar, conta
                       e a tarefa automática "lembretes"
netlify/lib/comum.mjs  funções de apoio (banco, login e textos dos e-mails)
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
6. A tarefa de lembretes não roda sozinha no computador. Para testar, num
   segundo terminal rode `netlify functions:invoke lembretes`.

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

   Enquanto o Gmail não estiver configurado, o site tenta o Resend
   (`RESEND_API_KEY`), que sem domínio próprio só entrega para o dono da conta.

4. Faça um novo deploy. Teste: crie uma conta em `/entrar/`, confirme pelo
   e-mail, complete o cadastro, marque um horário, confira o e-mail de
   confirmação e o `/painel/`, e cancele em **Minha conta**.
5. A tarefa de lembretes aparece no Netlify em **Logs > Functions > lembretes**
   e roda sozinha a cada 15 minutos.

## Editar depois

- **Preços, serviços, horário de funcionamento e folgas**: pelo painel, sem mexer em código.
- **Textos do site**: `site/index.html`.
- **Textos dos e-mails**: `netlify/lib/comum.mjs` (avisarDona e avisarCliente).
- **Endereço e WhatsApp nos e-mails**: `netlify/lib/email.mjs` (bloco LOJA),
  além de `site/js/config.js`.
- **Cores e fontes**: bloco `:root` em `site/css/estilos.css` (e anote no `DESIGN.md`).
- **Fotos**: coloque em `site/img/` e troque cada
  `<div class="foto foto--vazia">...</div>` por
  `<div class="foto"><img src="/img/nome.jpg" alt="Descrição"></div>`.

## Pendências

- [ ] Número de WhatsApp real em `site/js/config.js` e `netlify/lib/email.mjs`
- [ ] Endereço completo e link do mapa (nos mesmos dois arquivos)
- [ ] Fotos do Instagram em `site/img/`
- [ ] Trocar o e-mail dos avisos para o da dona, depois do teste
