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
