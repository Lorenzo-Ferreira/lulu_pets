-- =====================================================================
-- LuLu Pets — banco de dados da agenda (Supabase / PostgreSQL)
-- Cole este arquivo inteiro no "SQL Editor" do Supabase e clique em Run.
-- Pode rodar de novo sem perder dados: ele só cria o que ainda não existe
-- e recria as funções.
-- =====================================================================

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------
-- Quem pode entrar no painel (a dona). Preencha depois de criar o usuário
-- em Authentication > Users (veja o README).
-- ---------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key,
  email   text not null
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- Serviços e preços (editáveis no painel)
-- ---------------------------------------------------------------------
create table if not exists public.servicos (
  id          text primary key,                       -- ex.: cao_banho
  especie     text not null check (especie in ('cao','gato')),
  nome        text not null,
  descricao   text not null default '',
  preco       numeric(8,2) not null check (preco >= 0),
  duracao_min int  not null check (duracao_min between 15 and 480),
  ativo       boolean not null default true,
  ordem       int  not null default 0
);

create table if not exists public.adicionais (
  id          text primary key,                       -- ex.: cao_combo
  especie     text not null check (especie in ('cao','gato')),
  nome        text not null,
  descricao   text not null default '',
  preco       numeric(8,2) not null check (preco >= 0),
  duracao_min int  not null default 0 check (duracao_min between 0 and 240),
  servicos    text[],                                 -- em quais serviços vale (vazio = todos da espécie)
  ativo       boolean not null default true
);
alter table public.adicionais add column if not exists servicos text[];

-- ---------------------------------------------------------------------
-- Horário de funcionamento: uma linha por dia da semana
-- (0 = domingo, 1 = segunda ... 6 = sábado)
-- ---------------------------------------------------------------------
create table if not exists public.horario_funcionamento (
  dia_semana smallint primary key check (dia_semana between 0 and 6),
  aberto     boolean not null default false,
  abre       time not null default '08:00',
  fecha      time not null default '18:30',
  check (fecha > abre)
);

-- Dias ou trechos bloqueados (feriado, folga, almoço de um dia específico).
-- inicio/fim vazios = o dia inteiro.
create table if not exists public.bloqueios (
  id      bigint generated always as identity primary key,
  data    date not null,
  inicio  time,
  fim     time,
  motivo  text not null default '',
  check ((inicio is null and fim is null) or (inicio is not null and fim is not null and fim > inicio))
);
create index if not exists bloqueios_data_idx on public.bloqueios (data);

-- Ajustes gerais
create table if not exists public.configuracoes (
  id                    int primary key default 1 check (id = 1),
  intervalo_min         int not null default 30  check (intervalo_min in (15,20,30,60)),
  antecedencia_min      int not null default 60  check (antecedencia_min between 0 and 2880),
  dias_a_frente         int not null default 30  check (dias_a_frente between 1 and 120),
  atendimentos_simultaneos int not null default 1 check (atendimentos_simultaneos = 1)
);

-- ---------------------------------------------------------------------
-- Agendamentos
-- ---------------------------------------------------------------------
create table if not exists public.agendamentos (
  id             uuid primary key default gen_random_uuid(),
  servico_id     text not null references public.servicos(id),
  adicional_id   text references public.adicionais(id),
  servico_nome   text not null,           -- cópia, para o histórico não mudar
  adicional_nome text,
  preco_total    numeric(8,2) not null,
  nome_cliente   text not null check (char_length(nome_cliente) between 2 and 80),
  nome_pet       text not null check (char_length(nome_pet) between 1 and 60),
  telefone       text not null check (telefone ~ '^[0-9]{10,13}$'),
  observacao     text not null default '' check (char_length(observacao) <= 500),
  inicio         timestamptz not null,
  fim            timestamptz not null,
  status         text not null default 'confirmado' check (status in ('confirmado','cancelado')),
  origem         text not null default 'site' check (origem in ('site','painel')),
  token_cancelamento uuid not null default gen_random_uuid() unique,
  criado_em      timestamptz not null default now(),
  cancelado_em   timestamptz,
  check (fim > inicio)
);

-- Regra de ouro: dois agendamentos confirmados nunca se sobrepõem.
-- O próprio banco recusa, mesmo que duas pessoas cliquem ao mesmo tempo.
do $$ begin
  alter table public.agendamentos
    add constraint agendamentos_sem_sobreposicao
    exclude using gist (tstzrange(inicio, fim, '[)') with &&)
    where (status = 'confirmado');
exception when duplicate_object or duplicate_table then null; end $$;

create index if not exists agendamentos_inicio_idx on public.agendamentos (inicio);

-- Conta do cliente, e-mails de confirmação e lembrete (17/12/2026).
alter table public.agendamentos add column if not exists cliente_id uuid references auth.users(id) on delete set null;
alter table public.agendamentos add column if not exists email text
  check (email is null or email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$');
alter table public.agendamentos add column if not exists lembrete_em            timestamptz; -- quando mandar o lembrete
alter table public.agendamentos add column if not exists lembrete_enviado_em    timestamptz;
alter table public.agendamentos add column if not exists confirmacao_enviada_em timestamptz;
-- Como o cliente vai pagar, na loja (22/12/2026). É só um registro: nada é
-- cobrado pelo site. Vazio = agendamento antigo ou feito pelo painel sem informar.
alter table public.agendamentos add column if not exists forma_pagamento text
  check (forma_pagamento in ('credito','debito','dinheiro','pix'));
-- Chave Pix mostrada ao cliente. A dona troca no painel, em Preços.
alter table public.configuracoes add column if not exists chave_pix text not null default '(31) 92007-7134'
  check (char_length(chave_pix) <= 100);
create index if not exists agendamentos_cliente_idx on public.agendamentos (cliente_id, inicio desc);
create index if not exists agendamentos_lembrete_idx on public.agendamentos (lembrete_em)
  where status = 'confirmado' and lembrete_enviado_em is null;

-- ---------------------------------------------------------------------
-- Clientes: o perfil que a pessoa preenche no primeiro acesso.
-- O e-mail fica na própria conta (auth.users), não é repetido aqui.
-- ---------------------------------------------------------------------
create table if not exists public.clientes (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  nome          text not null check (char_length(nome) between 2 and 80),
  telefone      text not null check (telefone ~ '^[0-9]{10,13}$'),
  nome_pet      text not null default '' check (char_length(nome_pet) <= 60),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Avisos para o painel (novo agendamento / cancelamento)
-- ---------------------------------------------------------------------
create table if not exists public.avisos (
  id             bigint generated always as identity primary key,
  tipo           text not null check (tipo in ('novo','cancelado')),
  agendamento_id uuid not null references public.agendamentos(id) on delete cascade,
  criado_em      timestamptz not null default now(),
  lido           boolean not null default false
);
create index if not exists avisos_nao_lidos_idx on public.avisos (lido, criado_em desc);

-- ---------------------------------------------------------------------
-- Dados iniciais (só entram se ainda não existirem)
-- ---------------------------------------------------------------------
insert into public.configuracoes (id) values (1) on conflict do nothing;

insert into public.horario_funcionamento (dia_semana, aberto, abre, fecha) values
  (0, false, '08:00', '18:30'),
  (1, true,  '08:00', '18:30'),
  (2, true,  '08:00', '18:30'),
  (3, true,  '08:00', '18:30'),
  (4, true,  '08:00', '18:30'),
  (5, true,  '08:00', '18:30'),
  (6, false, '08:00', '18:30')
on conflict do nothing;

insert into public.servicos (id, especie, nome, descricao, preco, duracao_min, ordem) values
  ('cao_banho',      'cao',  'Banho',         'Raças pequenas.', 50.00,  60, 1),
  ('cao_banho_tosa', 'cao',  'Banho e tosa',  'Raças pequenas. Inclui tosa higiênica, limpeza de ouvido e corte das unhas.', 100.00, 150, 2),
  ('gato_banho',     'gato', 'Banho',         'Raças pequenas.', 70.00,  60, 3)
on conflict do nothing;

insert into public.adicionais (id, especie, nome, descricao, preco, duracao_min, servicos) values
  ('cao_combo',  'cao',  'Combo adicional', 'Corte das unhas.', 20.00, 0, '{cao_banho}'),
  ('gato_combo', 'gato', 'Combo adicional', 'Tosa higiênica, limpeza de ouvido e corte das unhas.', 20.00, 0, '{gato_banho}')
on conflict do nothing;

-- =====================================================================
-- Funções da agenda
-- Todos os horários são do fuso de Contagem (America/Sao_Paulo).
-- =====================================================================

-- Inícios livres para um serviço (+ adicional opcional) em uma data.
create or replace function public.horarios_livres(
  p_servico   text,
  p_data      date,
  p_adicional text default null
)
returns table (hora time)
language plpgsql stable security definer set search_path = public
as $$
declare
  v_dur   int;
  v_cfg   public.configuracoes;
  v_hf    public.horario_funcionamento;
  v_hoje  date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select s.duracao_min + coalesce(a.duracao_min, 0) into v_dur
    from public.servicos s
    left join public.adicionais a
      on a.id = p_adicional and a.ativo and a.especie = s.especie
     and (a.servicos is null or s.id = any (a.servicos))
   where s.id = p_servico and s.ativo
     and (p_adicional is null or a.id is not null);
  if v_dur is null then return; end if;

  select * into v_cfg from public.configuracoes where id = 1;
  if p_data < v_hoje or p_data > v_hoje + v_cfg.dias_a_frente then return; end if;

  select * into v_hf from public.horario_funcionamento
   where dia_semana = extract(dow from p_data)::smallint;
  if not found or not v_hf.aberto then return; end if;

  return query
  with slots as (
    select g as ini,
           g + make_interval(mins => v_dur) as fim
      from generate_series(
             (p_data + v_hf.abre) at time zone 'America/Sao_Paulo',
             ((p_data + v_hf.fecha) at time zone 'America/Sao_Paulo') - make_interval(mins => v_dur),
             make_interval(mins => v_cfg.intervalo_min)
           ) g
  )
  select (s.ini at time zone 'America/Sao_Paulo')::time
    from slots s
   where s.ini >= now() + make_interval(mins => v_cfg.antecedencia_min)
     and not exists (
           select 1 from public.agendamentos ag
            where ag.status = 'confirmado'
              and tstzrange(ag.inicio, ag.fim, '[)') && tstzrange(s.ini, s.fim, '[)'))
     and not exists (
           select 1 from public.bloqueios b
            where b.data = p_data
              and (b.inicio is null
                   or tstzrange((p_data + b.inicio) at time zone 'America/Sao_Paulo',
                                (p_data + b.fim)    at time zone 'America/Sao_Paulo', '[)')
                      && tstzrange(s.ini, s.fim, '[)')))
   order by 1;
end;
$$;

-- Quando o lembrete sai: 5 horas antes. Se isso cair entre 21h e 7h,
-- ele sai às 20h da noite anterior (ninguém recebe e-mail de madrugada).
create or replace function public.lembrete_para(p_inicio timestamptz)
returns timestamptz
language sql stable set search_path = public
as $$
  select case
           when l::time >= time '21:00' then (l::date + time '20:00') at time zone 'America/Sao_Paulo'
           when l::time <  time '07:00' then (l::date - 1 + time '20:00') at time zone 'America/Sao_Paulo'
           else p_inicio - interval '5 hours'
         end
    from (select (p_inicio - interval '5 hours') at time zone 'America/Sao_Paulo' as l) t;
$$;

-- Versões antigas, substituídas pela de baixo. A primeira não tinha e-mail.
drop function if exists public.criar_agendamento(text, date, time, text, text, text, text, text, text);
-- Versão sem forma de pagamento.
drop function if exists public.criar_agendamento(text, date, time, text, text, text, text, text, text, text, uuid);

-- Cria um agendamento. Usada pelo site (via função do Netlify) e pelo painel.
create or replace function public.criar_agendamento(
  p_servico    text,
  p_data       date,
  p_hora       time,
  p_nome       text,
  p_pet        text,
  p_telefone   text,
  p_adicional  text default null,
  p_observacao text default '',
  p_origem     text default 'site',
  p_email      text default null,
  p_cliente    uuid default null,
  p_pagamento  text default null
)
returns public.agendamentos
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_s   public.servicos;
  v_a   public.adicionais;
  v_ini timestamptz;
  v_row public.agendamentos;
  v_tel text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_lembrete timestamptz;
begin
  -- O painel só pode ser usado pela dona; o site passa pelo servidor (service_role).
  if coalesce(auth.role(), '') <> 'service_role' and not public.is_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;
  if p_origem not in ('site', 'painel') then
    raise exception 'origem_invalida' using errcode = '22023';
  end if;

  select * into v_s from public.servicos where id = p_servico and ativo;
  if not found then raise exception 'servico_invalido' using errcode = '22023'; end if;

  if p_adicional is not null and p_adicional <> '' then
    select * into v_a from public.adicionais
     where id = p_adicional and ativo and especie = v_s.especie
       and (servicos is null or v_s.id = any (servicos));
    if not found then raise exception 'adicional_invalido' using errcode = '22023'; end if;
  end if;

  -- O site só pode marcar horários que aparecem como livres.
  -- O painel pode encaixar fora da grade (ex.: 8h15), mas nunca sobrepor.
  if p_origem = 'site' and not exists (
       select 1 from public.horarios_livres(p_servico, p_data, nullif(p_adicional, '')) h
        where h.hora = p_hora) then
    raise exception 'horario_indisponivel' using errcode = 'P0001';
  end if;

  v_ini := (p_data + p_hora) at time zone 'America/Sao_Paulo';
  -- Agendou em cima da hora? A confirmação já serve de lembrete.
  v_lembrete := public.lembrete_para(v_ini);
  if v_lembrete <= now() then v_lembrete := null; end if;
  -- Só o servidor do site pode ligar o agendamento a uma conta de cliente.
  if coalesce(auth.role(), '') <> 'service_role' then p_cliente := null; end if;

  begin
    insert into public.agendamentos
      (servico_id, adicional_id, servico_nome, adicional_nome, preco_total,
       nome_cliente, nome_pet, telefone, observacao, inicio, fim, origem,
       email, cliente_id, lembrete_em, forma_pagamento)
    values
      (v_s.id, v_a.id,
       (case v_s.especie when 'cao' then 'Cão' else 'Gato' end) || ' · ' || v_s.nome,
       v_a.nome,
       v_s.preco + coalesce(v_a.preco, 0),
       btrim(p_nome), btrim(p_pet), v_tel, btrim(coalesce(p_observacao, '')),
       v_ini,
       v_ini + make_interval(mins => v_s.duracao_min + coalesce(v_a.duracao_min, 0)),
       p_origem,
       v_email, p_cliente, v_lembrete, nullif(p_pagamento, ''))
    returning * into v_row;
  exception when exclusion_violation then
    raise exception 'horario_indisponivel' using errcode = 'P0001';
  end;

  insert into public.avisos (tipo, agendamento_id) values ('novo', v_row.id);
  return v_row;
end;
$$;

-- Cancelamento pelo cliente, com o link que ele recebe ao agendar.
create or replace function public.cancelar_por_token(p_token uuid)
returns public.agendamentos
language plpgsql volatile security definer set search_path = public
as $$
declare v_row public.agendamentos;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;

  update public.agendamentos
     set status = 'cancelado', cancelado_em = now()
   where token_cancelamento = p_token
     and status = 'confirmado'
     and inicio > now()
  returning * into v_row;

  if not found then raise exception 'nao_cancelavel' using errcode = 'P0001'; end if;

  insert into public.avisos (tipo, agendamento_id) values ('cancelado', v_row.id);
  return v_row;
end;
$$;

-- Cancelamento pela dona, no painel.
create or replace function public.cancelar_pelo_painel(p_id uuid)
returns public.agendamentos
language plpgsql volatile security definer set search_path = public
as $$
declare v_row public.agendamentos;
begin
  if not public.is_admin() then
    raise exception 'sem_permissao' using errcode = '42501';
  end if;

  update public.agendamentos
     set status = 'cancelado', cancelado_em = now(),
         cancelado_pelo_painel = true   -- o servidor avisa o cliente em seguida
   where id = p_id and status = 'confirmado'
  returning * into v_row;

  if not found then raise exception 'nao_cancelavel' using errcode = 'P0001'; end if;
  return v_row;
end;
$$;

-- =====================================================================
-- Permissões (Row Level Security)
-- Visitantes do site NÃO leem nada direto do banco: o site fala com as
-- funções do Netlify, que usam a chave secreta (service_role).
-- A dona, logada, lê e edita tudo pelo painel.
-- =====================================================================
alter table public.admins                enable row level security;
alter table public.servicos              enable row level security;
alter table public.adicionais            enable row level security;
alter table public.horario_funcionamento enable row level security;
alter table public.bloqueios             enable row level security;
alter table public.configuracoes         enable row level security;
alter table public.agendamentos          enable row level security;
alter table public.avisos                enable row level security;
alter table public.clientes              enable row level security;

do $$
declare t text;
begin
  foreach t in array array['servicos','adicionais','horario_funcionamento','bloqueios',
                           'configuracoes','agendamentos','avisos','clientes']
  loop
    execute format('drop policy if exists dona_tudo on public.%I', t);
    execute format('create policy dona_tudo on public.%I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
  drop policy if exists dona_le_admins on public.admins;
  create policy dona_le_admins on public.admins for select to authenticated
    using (user_id = auth.uid());
end $$;

-- Permissões básicas (o RLS acima ainda decide o que cada um vê).
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke all on all tables in schema public from anon;

-- A dona não cria nem apaga agendamentos direto na tabela: usa as funções
-- acima, que checam conflito e geram aviso. Ela pode atualizar observação.
revoke insert, delete on public.agendamentos from authenticated;
revoke update on public.agendamentos from authenticated;
grant  update (observacao) on public.agendamentos to authenticated;

revoke all on function public.horarios_livres(text, date, text)       from public, anon;
revoke all on function public.criar_agendamento(text, date, time, text, text, text, text, text, text, text, uuid, text) from public, anon;
revoke all on function public.cancelar_por_token(uuid)                  from public, anon, authenticated;
revoke all on function public.cancelar_pelo_painel(uuid)                from public, anon;
grant execute on function public.horarios_livres(text, date, text)       to authenticated, service_role;
grant execute on function public.criar_agendamento(text, date, time, text, text, text, text, text, text, text, uuid, text) to authenticated, service_role;
grant execute on function public.cancelar_por_token(uuid)                  to service_role;
grant execute on function public.cancelar_pelo_painel(uuid)                to authenticated;

-- =====================================================================
-- Financeiro (21/12/2026): gastos da loja, faltas e resumos do painel
-- =====================================================================

-- Um atendimento conta como feito sozinho, quando o horário termina.
-- Se o cliente não apareceu, a dona marca "Não veio" e ele sai da conta.
alter table public.agendamentos add column if not exists faltou boolean not null default false;
grant update (faltou) on public.agendamentos to authenticated;

create table if not exists public.gastos (
  id         bigint generated always as identity primary key,
  data       date not null,
  categoria  text not null check (categoria in ('shampoo','condicionador','perfume','escovas','secador',
                                                'maquinas','cortador_unhas','outro_equipamento','outros')),
  descricao  text not null default '' check (char_length(descricao) <= 120),
  valor      numeric(10,2) not null check (valor > 0),
  criado_em  timestamptz not null default now()
);
create index if not exists gastos_data_idx on public.gastos (data desc);

alter table public.gastos enable row level security;
drop policy if exists dona_tudo on public.gastos;
create policy dona_tudo on public.gastos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
revoke all on public.gastos from anon;
grant select, insert, update, delete on public.gastos to authenticated, service_role;

-- Totais de um período (as duas datas entram na conta).
-- Roda com as permissões de quem chama: quem não é a dona recebe tudo zerado.
create or replace function public.resumo_financeiro(p_de date, p_ate date)
returns json
language sql stable security invoker set search_path = public
as $$
  with ag as (
    select a.servico_id, a.servico_nome, a.preco_total, a.faltou, a.fim <= now() as passou
      from public.agendamentos a
     where a.status = 'confirmado'
       and a.inicio >= p_de::timestamp at time zone 'America/Sao_Paulo'
       and a.inicio <  (p_ate + 1)::timestamp at time zone 'America/Sao_Paulo'
  ),
  feitos as (select * from ag where passou and not faltou),
  g as (select categoria, valor from public.gastos where data between p_de and p_ate)
  select json_build_object(
    'atendimentos',  (select count(*) from feitos),
    'entrou',        (select coalesce(sum(preco_total), 0) from feitos),
    'gastou',        (select coalesce(sum(valor), 0) from g),
    'faltas',        (select count(*) from ag where faltou),
    'marcados',      (select count(*) from ag where not passou and not faltou),
    'marcados_valor',(select coalesce(sum(preco_total), 0) from ag where not passou and not faltou),
    'servicos',      (select coalesce(json_agg(t order by t.qtd desc, t.valor desc), '[]') from (
                        -- usa o nome atual do serviço, para um nome editado não virar dois
                        select coalesce((case s.especie when 'cao' then 'Cão' else 'Gato' end) || ' · ' || s.nome,
                                        max(f.servico_nome)) as nome,
                               count(*) as qtd, sum(f.preco_total) as valor
                          from feitos f left join public.servicos s on s.id = f.servico_id
                         group by f.servico_id, s.especie, s.nome) t),
    'categorias',    (select coalesce(json_agg(t order by t.valor desc), '[]') from (
                        select categoria, sum(valor) as valor from g group by categoria) t)
  );
$$;

-- Entrou x gastou, mês a mês, terminando no mês de p_ate.
create or replace function public.financeiro_por_mes(p_ate date, p_meses int default 6)
returns table (mes date, atendimentos bigint, entrou numeric, gastou numeric)
language sql stable security invoker set search_path = public
as $$
  select m::date, a.qtd, a.total, g.total
    from generate_series(date_trunc('month', p_ate::timestamp) - make_interval(months => least(greatest(p_meses, 1), 24) - 1),
                         date_trunc('month', p_ate::timestamp), interval '1 month') m
    cross join lateral (
      select count(*) as qtd, coalesce(sum(preco_total), 0) as total
        from public.agendamentos
       where status = 'confirmado' and not faltou and fim <= now()
         and inicio >= m at time zone 'America/Sao_Paulo'
         and inicio <  (m + interval '1 month') at time zone 'America/Sao_Paulo') a
    cross join lateral (
      select coalesce(sum(valor), 0) as total from public.gastos
       where data >= m::date and data < (m + interval '1 month')::date) g
   order by 1;
$$;

revoke all on function public.resumo_financeiro(date, date) from public, anon;
revoke all on function public.financeiro_por_mes(date, int) from public, anon;
grant execute on function public.resumo_financeiro(date, date) to authenticated, service_role;
grant execute on function public.financeiro_por_mes(date, int) to authenticated, service_role;

-- =====================================================================
-- Aplicativo (21/12/2026): notificações, exclusão de conta e o lembrete
-- de 25 dias. O app usa as MESMAS tabelas do site.
-- =====================================================================

-- Celulares e computadores que aceitaram receber notificações.
-- Só o servidor lê e escreve aqui (nem a dona vê pelo painel).
create table if not exists public.aparelhos (
  id        bigint generated always as identity primary key,
  user_id   uuid not null references auth.users(id) on delete cascade,
  endpoint  text not null unique check (char_length(endpoint) between 20 and 1000),
  p256dh    text not null check (char_length(p256dh) between 20 and 200),
  auth      text not null check (char_length(auth) between 8 and 100),
  criado_em timestamptz not null default now()
);
create index if not exists aparelhos_user_idx on public.aparelhos (user_id);

-- E-mails que pediram para não receber o lembrete de 25 dias.
create table if not exists public.retorno_recusado (
  email     text primary key check (email = lower(email)),
  criado_em timestamptz not null default now()
);

alter table public.aparelhos        enable row level security;
alter table public.retorno_recusado enable row level security;
revoke all on public.aparelhos, public.retorno_recusado from anon, authenticated;
grant select, insert, update, delete on public.aparelhos, public.retorno_recusado to service_role;

alter table public.agendamentos add column if not exists cancelado_pelo_painel   boolean not null default false;
alter table public.agendamentos add column if not exists cancelamento_avisado_em timestamptz;
alter table public.agendamentos add column if not exists retorno_avisos          smallint not null default 0;
alter table public.agendamentos add column if not exists retorno_avisado_em      timestamptz;
create index if not exists agendamentos_aviso_cancelamento_idx on public.agendamentos (inicio)
  where cancelado_pelo_painel and cancelamento_avisado_em is null;
create index if not exists agendamentos_email_idx on public.agendamentos (email, fim desc)
  where email is not null;

-- Lembrete de 25 dias: escolhe quem deve receber hoje e já marca como
-- enviado (assim duas execuções nunca mandam o mesmo aviso).
-- Regras: conta a partir da última visita feita (sem "Não veio"); sai com
-- 25, 50 e 75 dias; para se a pessoa já tem horário marcado ou pediu para
-- não receber. Voltou ao pet shop? A contagem recomeça sozinha.
create or replace function public.reservar_retornos(p_limite int default 15)
returns setof public.agendamentos
language sql volatile security definer set search_path = public
as $$
  with ultimas as (
    select distinct on (email) id, email, telefone, fim, retorno_avisos, retorno_avisado_em
      from public.agendamentos
     where status = 'confirmado' and not faltou and email is not null and fim <= now()
     order by email, fim desc
  ),
  devidas as (
    select u.id, u.retorno_avisos
      from ultimas u
     where u.retorno_avisos < 3
       and (u.fim at time zone 'America/Sao_Paulo')::date + 25 * (u.retorno_avisos + 1)
           <= (now() at time zone 'America/Sao_Paulo')::date
       and (u.retorno_avisado_em is null or u.retorno_avisado_em < now() - interval '24 days')
       and not exists (select 1 from public.retorno_recusado r where r.email = u.email)
       and not exists (select 1 from public.agendamentos f
                        where f.status = 'confirmado' and f.fim > now()
                          and (f.email = u.email or f.telefone = u.telefone))
     order by u.fim
     limit least(greatest(p_limite, 1), 50)
  )
  update public.agendamentos a
     set retorno_avisos = a.retorno_avisos + 1, retorno_avisado_em = now()
    from devidas d
   where a.id = d.id and a.retorno_avisos = d.retorno_avisos
  returning a.*;
$$;

-- Exclusão de conta: apaga o login, o cadastro e os aparelhos, cancela os
-- horários futuros e tira nome, telefone, e-mail, pet e observação do
-- histórico. Ficam só serviço, data e valor, para o financeiro não mudar.
-- Devolve os horários futuros que foram liberados.
create or replace function public.excluir_conta(p_user uuid)
returns setof public.agendamentos
language plpgsql volatile security definer set search_path = public
as $$
declare
  v_email text;
  v_ids   uuid[];
begin
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'conta_da_loja' using errcode = '42501';
  end if;
  select lower(email) into v_email from auth.users where id = p_user;
  if not found then raise exception 'conta_inexistente' using errcode = 'P0001'; end if;

  with c as (
    update public.agendamentos
       set status = 'cancelado', cancelado_em = now()
     where (cliente_id = p_user or email = v_email) and status = 'confirmado' and inicio > now()
    returning id
  ) select coalesce(array_agg(id), '{}') into v_ids from c;
  insert into public.avisos (tipo, agendamento_id) select 'cancelado', unnest(v_ids);

  update public.agendamentos
     set nome_cliente = 'Conta excluída', nome_pet = 'Pet', telefone = '0000000000',
         observacao = '', email = null, lembrete_em = null,
         token_cancelamento = gen_random_uuid()
   where cliente_id = p_user or email = v_email;

  delete from public.retorno_recusado where email = v_email;
  delete from auth.users where id = p_user;   -- leva junto clientes e aparelhos

  return query select * from public.agendamentos where id = any (v_ids);
end;
$$;

revoke all on function public.reservar_retornos(int) from public, anon, authenticated;
revoke all on function public.excluir_conta(uuid)    from public, anon, authenticated;
grant execute on function public.reservar_retornos(int) to service_role;
grant execute on function public.excluir_conta(uuid)    to service_role;
