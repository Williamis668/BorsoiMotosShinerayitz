-- =====================================================================
-- Borsoi Motos Shineray · banco do site (Supabase / Postgres)
-- Rode este arquivo inteiro no SQL Editor do Supabase, uma vez.
-- Depois rode o seed.sql (gerado com `npm run seed`).
-- =====================================================================

-- ---------- ADMINISTRADORES ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text,
  criado_em timestamptz not null default now()
);

-- Função usada pelas regras de acesso (RLS). security definer para ler admins sem expor a tabela.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------- CONTEÚDO DO SITE (substitui a planilha) ----------
create table if not exists public.motos (
  id text primary key check (id ~ '^[a-z0-9-]{2,60}$'),
  ativo boolean not null default true,
  nome text not null check (char_length(nome) between 2 and 80),
  marca text not null default 'Shineray' check (char_length(marca) <= 40),
  categoria text not null check (char_length(categoria) <= 40),
  preco integer check (preco is null or preco between 1000 and 500000),
  selo text not null default '' check (char_length(selo) <= 40),
  disp text not null default 'Imediata' check (disp in ('Imediata','Sob encomenda')),
  ranking smallint check (ranking is null or ranking between 1 and 10),
  ordem smallint not null default 99,
  curta text not null default '' check (char_length(curta) <= 200),
  descricao text not null default '' check (char_length(descricao) <= 2000),
  capa text check (capa is null or capa ~ '^img/[a-z0-9/_.-]+\.(webp|jpg|png)$'),
  itens jsonb not null default '[]'::jsonb,
  ficha jsonb not null default '{}'::jsonb,
  cores jsonb not null default '[]'::jsonb,   -- nomes das cores, usados no estoque
  atualizado_em timestamptz not null default now()
);

-- Atualização de quem rodou a versão anterior: banners antigos (sem id) são recriados; cores entram nas motos
alter table public.motos add column if not exists cores jsonb not null default '[]'::jsonb;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='banners' and column_name='ordem')
     and not exists (select 1 from information_schema.columns where table_schema='public' and table_name='banners' and column_name='id') then
    drop table public.banners cascade;
  end if;
end $$;

-- Banners do topo: criar, apagar, ligar/desligar, ordenar e trocar a foto pelo painel
create table if not exists public.banners (
  id bigint generated always as identity primary key,
  ordem smallint not null default 1 check (ordem between 1 and 99),
  ativo boolean not null default true,
  imagem text check (imagem is null or imagem ~ '^(img/[a-z0-9/_.-]+\.(webp|jpg|png)|https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/site/banners/[a-z0-9-]+\.(webp|jpg|png))$'),
  imagem_pos text not null default 'center center' check (imagem_pos ~ '^[a-z0-9% ]{1,30}$'),
  moto text references public.motos(id) on delete set null,
  titulo text not null default '' check (char_length(titulo) <= 140),
  sub text not null default '' check (char_length(sub) <= 240),
  botao text not null default '' check (char_length(botao) <= 30),
  link text not null default '#motos' check (link ~ '^(#[a-z0-9-]+|https://[^\s"''<>]+)$'),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.unidades (
  cidade text primary key check (char_length(cidade) <= 60),
  nome text not null check (char_length(nome) <= 80),
  endereco text not null check (char_length(endereco) <= 200),
  telefone text not null check (char_length(telefone) <= 30),
  atualizado_em timestamptz not null default now()
);

-- Avisos: só chaves conhecidas, para ninguém criar campo novo pelo painel.
create table if not exists public.avisos (
  chave text primary key check (chave in (
    'link_whatsapp','balao_whatsapp','instagram_seguidores','instagram_posts',
    'google_nota','google_total','atualizado_em','google_analytics_id')),
  valor text not null default '' check (char_length(valor) <= 300),
  atualizado_em timestamptz not null default now()
);

-- Estoque por moto, loja e cor
create table if not exists public.estoque (
  moto text not null references public.motos(id) on delete cascade,
  cidade text not null references public.unidades(cidade) on update cascade on delete cascade,
  cor text not null check (char_length(cor) between 1 and 40),
  quantidade smallint not null default 0 check (quantidade between 0 and 999),
  atualizado_em timestamptz not null default now(),
  primary key (moto, cidade, cor)
);

-- Textos do site editáveis pelo painel (só as chaves que o site conhece)
create table if not exists public.textos (
  chave text primary key check (chave ~ '^[a-z0-9_]{2,60}$'),
  grupo text not null default 'Geral',
  rotulo text not null default '',
  padrao text not null default '',
  valor text not null default '' check (char_length(valor) <= 600),
  ordem smallint not null default 99,
  atualizado_em timestamptz not null default now()
);

-- ---------- LEADS DO FORMULÁRIO ----------
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  criado_em timestamptz not null default now(),
  nome text not null check (char_length(nome) between 2 and 80),
  telefone text not null check (telefone ~ '^[0-9]{10,13}$'),
  email text check (email is null or char_length(email) <= 120),
  cidade text check (cidade is null or char_length(cidade) <= 80),
  modelo text check (modelo is null or char_length(modelo) <= 60),
  pagamento text check (pagamento is null or char_length(pagamento) <= 60),
  mensagem text check (mensagem is null or char_length(mensagem) <= 1000),
  origem text not null default 'site',
  consentimento boolean not null check (consentimento = true),
  ip_hash text not null,
  status text not null default 'novo' check (status in ('novo','em_atendimento','vendido','perdido')),
  apagar_em timestamptz not null default (now() + interval '12 months')
);
create index if not exists leads_ip_idx on public.leads (ip_hash, criado_em desc);
create index if not exists leads_tel_idx on public.leads (telefone, criado_em desc);
create index if not exists leads_criado_idx on public.leads (criado_em desc);

-- ---------- HISTÓRICO DE ALTERAÇÕES (quem mudou o quê) ----------
create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  quando timestamptz not null default now(),
  usuario uuid,
  tabela text not null,
  acao text not null,
  registro text,
  antes jsonb,
  depois jsonb
);

create or replace function public.registrar_auditoria()
returns trigger language plpgsql security definer set search_path = public as $$
declare chave text;
begin
  chave := coalesce(
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'id',
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'chave',
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'cidade',
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'moto',
    (case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end) ->> 'ordem');
  insert into public.audit_log (usuario, tabela, acao, registro, antes, depois)
  values (auth.uid(), tg_table_name, tg_op, chave,
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create or replace function public.tocar_atualizado()
returns trigger language plpgsql as $$
begin new.atualizado_em := now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['motos','banners','unidades','avisos','estoque','textos'] loop
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.registrar_auditoria()', t);
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.tocar_atualizado()', t);
  end loop;
end $$;

drop trigger if exists trg_audit on public.leads;
create trigger trg_audit after update or delete on public.leads
  for each row execute function public.registrar_auditoria();

-- ---------- PERMISSÕES BÁSICAS (as regras RLS abaixo decidem linha a linha) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.motos, public.banners, public.unidades, public.avisos, public.estoque, public.textos to anon, authenticated;
grant insert, update, delete on public.motos, public.banners, public.unidades, public.avisos, public.estoque, public.textos to authenticated;
grant select, delete on public.leads to authenticated;
grant select on public.audit_log, public.admins to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------- REGRAS DE ACESSO (RLS) ----------
alter table public.admins    enable row level security;
alter table public.motos     enable row level security;
alter table public.banners   enable row level security;
alter table public.estoque   enable row level security;
alter table public.textos    enable row level security;
alter table public.unidades  enable row level security;
alter table public.avisos    enable row level security;
alter table public.leads     enable row level security;
alter table public.audit_log enable row level security;

-- Visitante lê o conteúdo público. Só admin escreve.
do $$
declare t text;
begin
  foreach t in array array['motos','banners','unidades','avisos','estoque','textos'] loop
    execute format('drop policy if exists "leitura publica" on public.%I', t);
    execute format('create policy "leitura publica" on public.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "admin escreve" on public.%I', t);
    execute format('create policy "admin escreve" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- O ID do Analytics fica público (vai pro navegador). Nada sensível em avisos.

-- Admin vê o próprio cadastro.
drop policy if exists "admin ve a si" on public.admins;
create policy "admin ve a si" on public.admins for select to authenticated using (user_id = auth.uid());

-- Leads: visitante NÃO lê nem grava direto. Só admin lê e muda status.
drop policy if exists "admin le leads" on public.leads;
create policy "admin le leads" on public.leads for select to authenticated using (public.is_admin());
drop policy if exists "admin atualiza leads" on public.leads;
create policy "admin atualiza leads" on public.leads for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admin apaga leads" on public.leads;
create policy "admin apaga leads" on public.leads for delete to authenticated using (public.is_admin());

drop policy if exists "admin le historico" on public.audit_log;
create policy "admin le historico" on public.audit_log for select to authenticated using (public.is_admin());

revoke insert, update, delete on public.leads, public.audit_log, public.admins from anon;
revoke insert, update on public.leads from authenticated;
grant update (status) on public.leads to authenticated;  -- admin só muda o status do lead
revoke insert, update, delete on public.audit_log, public.admins from authenticated;

-- ---------- ENTRADA DE LEAD COM LIMITE ANTI-SPAM ----------
-- Chamada só pelo servidor do site (service_role). Limites:
--   3 envios por IP em 10 min · 2 envios por telefone em 1 h · 120 envios no site todo por hora
create or replace function public.registrar_lead(
  p_nome text, p_telefone text, p_email text, p_cidade text, p_modelo text,
  p_pagamento text, p_mensagem text, p_ip_hash text
) returns uuid
language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  if (select count(*) from leads where ip_hash = p_ip_hash and criado_em > now() - interval '10 minutes') >= 3
     or (select count(*) from leads where telefone = p_telefone and criado_em > now() - interval '1 hour') >= 2
     or (select count(*) from leads where criado_em > now() - interval '1 hour') >= 120 then
    raise exception 'limite' using errcode = 'P0429';
  end if;
  insert into leads (nome, telefone, email, cidade, modelo, pagamento, mensagem, consentimento, ip_hash)
  values (p_nome, p_telefone, nullif(p_email,''), nullif(p_cidade,''), nullif(p_modelo,''),
          nullif(p_pagamento,''), nullif(p_mensagem,''), true, p_ip_hash)
  returning id into novo;
  return novo;
end $$;

revoke all on function public.registrar_lead(text,text,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.registrar_lead(text,text,text,text,text,text,text,text) to service_role;

-- ---------- LGPD: apagar leads vencidos (12 meses) ----------
create or replace function public.apagar_leads_vencidos()
returns integer language sql security definer set search_path = public as $$
  with x as (delete from leads where apagar_em < now() returning 1) select count(*)::int from x
$$;
revoke all on function public.apagar_leads_vencidos() from public, anon, authenticated;

-- Agendamento diário (precisa da extensão pg_cron ativa em Database > Extensions):
-- select cron.schedule('apagar-leads', '15 3 * * *', 'select public.apagar_leads_vencidos()');

-- ---------- FOTOS DOS BANNERS (Storage) ----------
-- Pasta pública "site": qualquer um vê a foto, só admin sobe, troca ou apaga.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site', 'site', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "admin sobe fotos do site" on storage.objects;
create policy "admin sobe fotos do site" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.is_admin() and (storage.foldername(name))[1] in ('banners','instagram'));
drop policy if exists "admin troca fotos do site" on storage.objects;
create policy "admin troca fotos do site" on storage.objects for update to authenticated
  using (bucket_id = 'site' and public.is_admin()) with check (bucket_id = 'site' and public.is_admin());
drop policy if exists "admin apaga fotos do site" on storage.objects;
create policy "admin apaga fotos do site" on storage.objects for delete to authenticated
  using (bucket_id = 'site' and public.is_admin());


-- Carrossel do Instagram: fotos de cada perfil + dados do perfil. Pode rodar mais de uma vez.
create table if not exists public.ig_perfis (
  perfil text primary key check (perfil in ('itz','acailandia','grajau','domeliseu')),
  avatar text check (avatar is null or avatar ~ '^(img/[a-z0-9/_.-]+\.(webp|jpg|png)|https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/site/instagram/[a-z0-9-]+\.(webp|jpg|png))$'),
  posts text not null default '' check (char_length(posts) <= 12),
  seguidores text not null default '' check (char_length(seguidores) <= 12),
  seguindo text not null default '' check (char_length(seguindo) <= 12),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.ig_posts (
  id bigint generated always as identity primary key,
  perfil text not null check (perfil in ('itz','acailandia','grajau','domeliseu')),
  ordem smallint not null default 1 check (ordem between 1 and 99),
  ativo boolean not null default true,
  imagem text not null check (imagem ~ '^(img/[a-z0-9/_.-]+\.(webp|jpg|png)|https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/site/instagram/[a-z0-9-]+\.(webp|jpg|png))$'),
  link text check (link is null or link ~ '^https://(www\.)?instagram\.com/[A-Za-z0-9_./?=&%-]{1,200}$'),
  legenda text not null default '' check (char_length(legenda) <= 200),
  curtidas integer check (curtidas is null or curtidas between 0 and 99999999),
  atualizado_em timestamptz not null default now()
);
create index if not exists ig_posts_perfil_ordem on public.ig_posts (perfil, ordem, id);

do $$
declare t text;
begin
  foreach t in array array['ig_perfis','ig_posts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "leitura publica" on public.%I', t);
    execute format('create policy "leitura publica" on public.%I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "admin escreve" on public.%I', t);
    execute format('create policy "admin escreve" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('drop trigger if exists trg_audit on public.%I', t);
    execute format('create trigger trg_audit after insert or update or delete on public.%I for each row execute function public.registrar_auditoria()', t);
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.tocar_atualizado()', t);
  end loop;
end $$;

grant select on public.ig_perfis, public.ig_posts to anon, authenticated;
grant insert, update, delete on public.ig_perfis, public.ig_posts to authenticated;
grant all on public.ig_perfis, public.ig_posts to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Storage: o admin também pode subir fotos na pasta instagram/
drop policy if exists "admin sobe fotos do site" on storage.objects;
create policy "admin sobe fotos do site" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.is_admin() and (storage.foldername(name))[1] in ('banners','instagram'));
-- Fotos das motos (capa do card e galeria da página da moto). Idempotente.
create table if not exists public.moto_fotos (
  id bigint generated always as identity primary key,
  moto text not null references public.motos(id) on delete cascade,
  ordem int not null default 1 check (ordem between 1 and 99),
  ativo boolean not null default true,
  capa boolean not null default false,
  galeria boolean not null default true,
  imagem text not null check (imagem ~ '^img/[a-z0-9/_.-]+\.(webp|jpg|png)$' or imagem ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/site/motos/[a-z0-9-]+\.(webp|jpg|png)$'),
  atualizado_em timestamptz not null default now()
);
create index if not exists moto_fotos_moto_ordem on public.moto_fotos (moto, ordem, id);
alter table public.moto_fotos enable row level security;
drop policy if exists "leitura publica" on public.moto_fotos;
create policy "leitura publica" on public.moto_fotos for select to anon, authenticated using (true);
drop policy if exists "admin escreve" on public.moto_fotos;
create policy "admin escreve" on public.moto_fotos for all to authenticated using (public.is_admin()) with check (public.is_admin());
grant select on public.moto_fotos to anon, authenticated;
grant insert, update, delete on public.moto_fotos to authenticated;
drop trigger if exists trg_audit on public.moto_fotos;
create trigger trg_audit after insert or update or delete on public.moto_fotos for each row execute function public.registrar_auditoria();
drop trigger if exists trg_touch on public.moto_fotos;
create trigger trg_touch before update on public.moto_fotos for each row execute function public.tocar_atualizado();
grant all on public.moto_fotos to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Storage: libera tambem a pasta motos/
drop policy if exists "admin sobe fotos do site" on storage.objects;
create policy "admin sobe fotos do site" on storage.objects for insert to authenticated
  with check (bucket_id = 'site' and public.is_admin() and (storage.foldername(name))[1] in ('banners','instagram','motos'));
