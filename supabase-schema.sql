-- ============================================================
-- Anvi Hospital & Surgical Centre — Supabase schema
-- Chalane ka tarika: Supabase Dashboard > SQL Editor > ye poori
-- file paste karo > Run. Ek hi baar chalana hai.
-- Isme tables, Row Level Security (RLS) aur demo data hai.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text default '',
  role text not null default 'reception'
    check (role in ('admin','doctor','reception','nurse','pharmacy','billing')),
  phone text default '',
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  department text not null default 'General',
  qualification text default '',
  timing text default '',
  fees numeric(10,2),
  is_demo boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  token_no text unique,
  patient_name text not null check (char_length(trim(patient_name)) >= 2),
  age int check (age is null or (age >= 0 and age <= 120)),
  gender text default '',
  phone text not null check (char_length(trim(phone)) >= 10),
  department text not null default 'General',
  doctor_id uuid references public.doctors(id) on delete set null,
  preferred_date date not null default current_date,
  preferred_time text default '',
  problem text default '',
  source text not null default 'website'
    check (source in ('website','instagram','phone','walkin','staff')),
  status text not null default 'pending'
    check (status in ('pending','confirmed','done','cancelled')),
  opd_note text default '',
  followup_date date,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text default '',
  audience text not null default 'staff'
    check (audience in ('staff','patient','all')),
  discount_text text default '',
  starts_on date,
  ends_on date,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wards (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  ward_type text not null default 'General',
  total_beds int not null default 0 check (total_beds >= 0),
  occupied_beds int not null default 0 check (occupied_beds >= 0),
  updated_at timestamptz not null default now(),
  check (occupied_beds <= total_beds)
);

create table if not exists public.pharmacy (
  id uuid primary key default gen_random_uuid(),
  item_name text not null,
  category text default '',
  stock_qty int not null default 0 check (stock_qty >= 0),
  low_stock_at int not null default 10 check (low_stock_at >= 0),
  unit text default 'pcs',
  updated_at timestamptz not null default now()
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  patient_name text not null,
  appointment_id uuid references public.appointments(id) on delete set null,
  amount numeric(12,2) not null default 0 check (amount >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0),
  status text not null default 'pending'
    check (status in ('pending','partial','paid')),
  bill_date date not null default current_date,
  notes text default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text default '',
  actor_role text default '',
  action text not null,
  detail text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_appointments_date on public.appointments(preferred_date);
create index if not exists idx_appointments_status on public.appointments(status);
create index if not exists idx_bills_date on public.bills(bill_date);

-- ---------- Helper functions (role check, RLS recursion se bachne ke liye) ----------
create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role() is not null;
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_role() = 'admin';
$$;

-- Naya Auth user bante hi profile ban jaye, lekin band (is_active=false).
-- Admin use sahi role dekar chalu karega (README me SQL diya hai).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, role, is_active)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.email,''), 'reception', false)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at apne aap
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

do $$
declare t text;
begin
  foreach t in array array['doctors','appointments','offers','wards','pharmacy','bills'] loop
    execute format('drop trigger if exists trg_touch on public.%I', t);
    execute format('create trigger trg_touch before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
alter table public.profiles    enable row level security;
alter table public.departments enable row level security;
alter table public.doctors     enable row level security;
alter table public.appointments enable row level security;
alter table public.offers      enable row level security;
alter table public.wards       enable row level security;
alter table public.pharmacy    enable row level security;
alter table public.bills       enable row level security;
alter table public.activity_log enable row level security;

-- profiles: apna profile dekho, admin sab dekhe/badle
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for all
  using (public.is_admin()) with check (public.is_admin());

-- departments + doctors: public sirf active dekhe, badlav sirf admin
drop policy if exists departments_public_read on public.departments;
create policy departments_public_read on public.departments for select
  using (is_active = true or public.is_staff());
drop policy if exists departments_admin_write on public.departments;
create policy departments_admin_write on public.departments for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists doctors_public_read on public.doctors;
create policy doctors_public_read on public.doctors for select
  using (is_active = true or public.is_staff());
drop policy if exists doctors_admin_write on public.doctors;
create policy doctors_admin_write on public.doctors for all
  using (public.is_admin()) with check (public.is_admin());

-- appointments: public (bina login) sirf nayi booking JOD sakta hai,
-- dekh/badla nahi sakta. Staff login ke baad dekhta hai.
drop policy if exists appointments_public_insert on public.appointments;
create policy appointments_public_insert on public.appointments for insert
  with check (status = 'pending' and source in ('website','instagram','phone'));
drop policy if exists appointments_staff_insert on public.appointments;
create policy appointments_staff_insert on public.appointments for insert
  with check (public.current_role() in ('admin','reception','doctor'));
drop policy if exists appointments_staff_read on public.appointments;
create policy appointments_staff_read on public.appointments for select
  using (public.is_staff());
drop policy if exists appointments_staff_update on public.appointments;
create policy appointments_staff_update on public.appointments for update
  using (public.current_role() in ('admin','reception','doctor','nurse'))
  with check (public.current_role() in ('admin','reception','doctor','nurse'));
drop policy if exists appointments_admin_delete on public.appointments;
create policy appointments_admin_delete on public.appointments for delete
  using (public.is_admin());

-- offers: public ko BILKUL nahi. Sirf staff dekhe, admin badle.
drop policy if exists offers_staff_read on public.offers;
create policy offers_staff_read on public.offers for select
  using (public.is_staff());
drop policy if exists offers_admin_write on public.offers;
create policy offers_admin_write on public.offers for all
  using (public.is_admin()) with check (public.is_admin());

-- wards: staff dekhe, nurse/admin badle
drop policy if exists wards_staff_read on public.wards;
create policy wards_staff_read on public.wards for select using (public.is_staff());
drop policy if exists wards_write on public.wards;
create policy wards_write on public.wards for all
  using (public.current_role() in ('admin','nurse'))
  with check (public.current_role() in ('admin','nurse'));

-- pharmacy: staff dekhe, pharmacy/admin badle
drop policy if exists pharmacy_staff_read on public.pharmacy;
create policy pharmacy_staff_read on public.pharmacy for select using (public.is_staff());
drop policy if exists pharmacy_write on public.pharmacy;
create policy pharmacy_write on public.pharmacy for all
  using (public.current_role() in ('admin','pharmacy'))
  with check (public.current_role() in ('admin','pharmacy'));

-- bills: admin/billing dekhe-badle, reception sirf dekhe
drop policy if exists bills_read on public.bills;
create policy bills_read on public.bills for select
  using (public.current_role() in ('admin','billing','reception'));
drop policy if exists bills_write on public.bills;
create policy bills_write on public.bills for all
  using (public.current_role() in ('admin','billing'))
  with check (public.current_role() in ('admin','billing'));

-- activity_log: staff apni entry jode, admin sab dekhe
drop policy if exists activity_insert on public.activity_log;
create policy activity_insert on public.activity_log for insert
  with check (public.is_staff() and actor_id = auth.uid());
drop policy if exists activity_admin_read on public.activity_log;
create policy activity_admin_read on public.activity_log for select
  using (public.is_admin());

-- ---------- Demo / shuruaati data (asal jaankari Admin se badlo) ----------
insert into public.departments (name) values
  ('Surgery'), ('General'), ('Mahila (Gynecology)'), ('Bachche (Pediatrics)')
on conflict (name) do nothing;

insert into public.doctors (name, department, timing, is_demo, sort_order) values
  ('Dr. Pawan Kumar Yadav', 'Surgery', '', false, 1),
  ('DEMO Doctor — General', 'General', '', true, 2),
  ('DEMO Doctor — Mahila', 'Mahila (Gynecology)', '', true, 3),
  ('DEMO Doctor — Bachche', 'Bachche (Pediatrics)', '', true, 4)
on conflict do nothing;

insert into public.wards (name, ward_type, total_beds, occupied_beds) values
  ('General Ward', 'General', 20, 0),
  ('ICU', 'ICU', 5, 0),
  ('Emergency', 'Emergency', 4, 0)
on conflict (name) do nothing;

insert into public.offers (title, description, audience, discount_text, is_demo) values
  ('DEMO Offer — Staff Health Check', 'Ye sample offer hai, Admin se asal offer banao.', 'staff', '', true)
on conflict do nothing;

-- ============================================================
-- Pehla ADMIN banane ke liye (schema chalane ke BAAD):
-- 1) Supabase Dashboard > Authentication > Users > Add user
--    (email + password daalo, Auto Confirm chalu rakho)
-- 2) Fir SQL Editor me ye chalao, email apna wala rakho:
--
-- update public.profiles
-- set role = 'admin', is_active = true, full_name = 'Dr. Pawan Kumar Yadav'
-- where id = (select id from auth.users where email = 'APKA-EMAIL@example.com');
--
-- Baaki staff ke liye bhi aise hi user banao aur role badlo:
-- role = 'doctor' / 'reception' / 'nurse' / 'pharmacy' / 'billing'
-- ============================================================

-- Audit fix (2026-12-22): table permissions (GRANT) zaroori hain,
-- warna website data padh nahi paati. RLS uske upar suraksha deta hai.
grant usage on schema public to anon, authenticated;
grant select on public.departments, public.doctors to anon;
grant insert on public.appointments to anon;
grant select, insert, update, delete on public.profiles, public.departments,
  public.doctors, public.appointments, public.offers, public.wards,
  public.pharmacy, public.bills, public.activity_log to authenticated;
grant execute on function public.current_role(), public.is_staff(), public.is_admin()
  to anon, authenticated;


-- ============================================================
-- UPDATE (22 Dec 2026): profiles me email column — Admin ko
-- Staff page par har staff ki login ID (email) dikhane ke liye.
-- Purane project par ye hissa SQL Editor me alag se chalao:
-- ============================================================
alter table public.profiles add column if not exists email text default '';
update public.profiles p set email = u.email
  from auth.users u where u.id = p.id and (p.email is null or p.email = '');

-- ============================================================
-- UPDATE (22 Dec 2026): Professional Billing
-- Purane project par ye hissa SQL Editor me ek baar chalao.
-- Bill number format: YYYYMMDD + A + us din ka kram
-- jaise 20261222A01, 20261222A02 — har din 01 se shuru.
-- ============================================================
alter table public.bills add column if not exists bill_no text;
alter table public.bills add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.bills add column if not exists payments jsonb not null default '[]'::jsonb;
alter table public.bills add column if not exists discount numeric(12,2) not null default 0;
alter table public.bills add column if not exists patient_age int;
alter table public.bills add column if not exists patient_gender text default '';
alter table public.bills add column if not exists patient_phone text default '';
alter table public.bills add column if not exists doctor_name text default '';
alter table public.bills add column if not exists opd_ipd_no text default '';
alter table public.bills add column if not exists is_cancelled boolean not null default false;
alter table public.bills add column if not exists cancel_reason text default '';
alter table public.bills add column if not exists refund_amount numeric(12,2) not null default 0;
alter table public.bills add column if not exists cancelled_at timestamptz;

alter table public.bills drop constraint if exists bills_status_check;
alter table public.bills add constraint bills_status_check
  check (status in ('pending','partial','paid','cancelled'));

-- Purane bills ko bhi kramvaar number do (din ke hisaab se)
with numbered as (
  select id,
    to_char(bill_date, 'YYYYMMDD') || 'A' ||
    lpad(row_number() over (partition by bill_date order by created_at, id)::text, 2, '0') as no
  from public.bills where bill_no is null or bill_no = ''
)
update public.bills b set bill_no = n.no from numbered n where b.id = n.id;

create unique index if not exists idx_bills_bill_no on public.bills(bill_no);

-- Naya bill bante hi number apne aap mile (us din ka agla kram)
create or replace function public.assign_bill_no()
returns trigger language plpgsql as $$
declare seq int;
begin
  if new.bill_no is null or new.bill_no = '' then
    select coalesce(max(substring(bill_no from 10)::int), 0) + 1 into seq
    from public.bills
    where bill_date = new.bill_date and bill_no ~ ('^' || to_char(new.bill_date, 'YYYYMMDD') || 'A[0-9]+$');
    new.bill_no := to_char(new.bill_date, 'YYYYMMDD') || 'A' || lpad(seq::text, 2, '0');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_assign_bill_no on public.bills;
create trigger trg_assign_bill_no before insert on public.bills
  for each row execute function public.assign_bill_no();

-- Purane bills ka mila paisa payment history me badlo
update public.bills
set payments = jsonb_build_array(jsonb_build_object(
  'date', bill_date, 'amount', paid_amount, 'method', '', 'by', ''))
where (payments is null or payments = '[]'::jsonb) and paid_amount > 0;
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
