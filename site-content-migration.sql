-- ============================================================
-- Anvi Hospital — Website Content (Admin edit) migration
-- Supabase Dashboard > SQL Editor me poori file EK BAAR chalao.
-- Iske baad Admin dashboard ke "Website Content" page se
-- address, stats note, suvidhayein aur patient stories
-- badle ja sakenge. File dobara chalane par nuksan nahi hai.
-- ============================================================

create table if not exists public.site_content (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

-- Visitor sirf padh sakta hai
drop policy if exists site_content_public_read on public.site_content;
create policy site_content_public_read on public.site_content
  for select to anon, authenticated
  using (true);

-- Badlav sirf Admin
drop policy if exists site_content_admin_write on public.site_content;
create policy site_content_admin_write on public.site_content
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
