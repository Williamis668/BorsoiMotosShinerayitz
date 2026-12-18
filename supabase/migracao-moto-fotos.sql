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
