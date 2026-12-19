-- ============================================================================
-- Walet Hitam — Supabase PostgreSQL Schema, RLS, Storage & Seed Data (Fase 1)
-- Jalankan file ini di Supabase SQL Editor (aman untuk dijalankan ulang).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Helper Functions (updated_at & RBAC anti-rekursi RLS)
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Tabel profiles dibuat terlebih dahulu agar helper RLS dapat merujuknya.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null,
  role text not null default 'student'
    check (role in ('super_admin', 'admin', 'student')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
      and role in ('admin', 'super_admin')
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
      and role = 'super_admin'
  );
$$;

-- Auto-create profile saat user baru dibuat di Supabase Auth.
-- Role default selalu 'student' (tidak pernah mempercayai metadata client).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    'student',
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. Master Tables (Sabuk & Referensi Kelas Berat Badan IPSI)
-- ----------------------------------------------------------------------------

create table if not exists public.belts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  level_order integer not null unique check (level_order > 0),
  color_hex text not null check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  min_months integer not null default 6 check (min_months >= 0),
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.weight_classes (
  id uuid primary key default gen_random_uuid(),
  age_group text not null check (
    age_group in (
      'pra_usia_dini',
      'usia_dini_1',
      'usia_dini_2',
      'pra_remaja',
      'remaja',
      'dewasa',
      'master_1',
      'master_2'
    )
  ),
  gender text not null check (gender in ('putra', 'putri')),
  class_code text not null,
  label text not null,
  min_weight_kg numeric(5,2) not null check (min_weight_kg >= 0),
  max_weight_kg numeric(5,2) not null check (max_weight_kg > min_weight_kg),
  sort_order integer not null default 0,
  unique (age_group, gender, class_code)
);

-- ----------------------------------------------------------------------------
-- 3. Core Tables (Siswa, Riwayat Sabuk, Lomba, Pendaftaran Lomba, Berita/CMS)
-- ----------------------------------------------------------------------------

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  registration_number text not null unique,
  full_name text not null,
  nik char(16) not null check (nik ~ '^[0-9]{16}$'),
  gender text not null check (gender in ('putra', 'putri')),
  birth_place text not null,
  birth_date date not null,
  phone text not null,
  parent_name text not null,
  parent_phone text not null,
  address text not null,
  school_name text not null,
  education_level text not null check (
    education_level in ('paud_tk', 'sd_mi', 'smp_mts', 'sma_smk_ma', 'mahasiswa_umum')
  ),
  current_belt_id uuid not null references public.belts (id) on delete restrict,
  height_cm numeric(5,2) check (height_cm is null or (height_cm >= 50 and height_cm <= 250)),
  weight_kg numeric(5,2) check (weight_kg is null or (weight_kg >= 10 and weight_kg <= 200)),
  -- Path objek di bucket private 'student-documents' (diakses via createSignedUrl)
  photo_url text,
  birth_cert_url text,
  kk_url text,
  health_cert_url text,
  parent_consent_url text,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'inactive', 'rejected')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

create table if not exists public.belt_histories (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  from_belt_id uuid references public.belts (id) on delete restrict,
  to_belt_id uuid not null references public.belts (id) on delete restrict,
  promoted_at date not null default current_date,
  examiner_name text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  location text not null,
  start_date date not null,
  end_date date not null,
  registration_deadline date not null,
  registration_fee integer not null default 0 check (registration_fee >= 0),
  description text,
  poster_url text,
  status text not null default 'draft'
    check (status in ('draft', 'open', 'closed', 'finished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

drop trigger if exists trg_competitions_updated_at on public.competitions;
create trigger trg_competitions_updated_at
  before update on public.competitions
  for each row execute function public.set_updated_at();

create table if not exists public.competition_registrations (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  age_group text not null check (
    age_group in (
      'pra_usia_dini',
      'usia_dini_1',
      'usia_dini_2',
      'pra_remaja',
      'remaja',
      'dewasa',
      'master_1',
      'master_2'
    )
  ),
  category text not null check (
    category in ('tanding', 'tunggal', 'ganda', 'regu', 'solo_kreatif')
  ),
  sub_category text,
  weight_class text,
  recorded_weight_kg numeric(5,2) check (recorded_weight_kg is null or (recorded_weight_kg >= 10 and recorded_weight_kg <= 200)),
  health_cert_url text,
  parent_consent_url text,
  payment_proof_url text,
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'revision', 'rejected')),
  medal text not null default 'none'
    check (medal in ('none', 'gold', 'silver', 'bronze')),
  notes text,
  created_at timestamptz not null default now(),
  unique (competition_id, student_id, category)
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null check (category in ('pengumuman', 'berita', 'jadwal', 'kejuaraan')),
  excerpt text,
  content text not null,
  cover_image_url text,
  is_pinned boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published')),
  author_id uuid references public.profiles (id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_posts_updated_at on public.posts;
create trigger trg_posts_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Indexes
-- ----------------------------------------------------------------------------

create index if not exists idx_students_status_created on public.students (status, created_at desc);
create index if not exists idx_students_belt on public.students (current_belt_id);
create index if not exists idx_students_nik on public.students (nik);
create index if not exists idx_belt_histories_student on public.belt_histories (student_id, promoted_at desc);
create index if not exists idx_competitions_status_start on public.competitions (status, start_date asc);
create index if not exists idx_comp_reg_comp_filters on public.competition_registrations (competition_id, verification_status, age_group, category);
create index if not exists idx_comp_reg_student on public.competition_registrations (student_id);
create index if not exists idx_posts_public_feed on public.posts (status, is_pinned desc, published_at desc);
create index if not exists idx_posts_category on public.posts (category, status);
create index if not exists idx_weight_classes_lookup on public.weight_classes (age_group, gender, sort_order);

-- ----------------------------------------------------------------------------
-- 5. RPC Atomik: Kenaikan Sabuk / UKT
-- ----------------------------------------------------------------------------

create or replace function public.promote_student_belt(
  p_student_id uuid,
  p_to_belt_id uuid,
  p_promoted_at date,
  p_examiner_name text,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from_belt_id uuid;
  v_history_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak: hanya admin yang dapat mencatat kenaikan sabuk.';
  end if;

  if not exists (select 1 from public.belts where id = p_to_belt_id) then
    raise exception 'Sabuk tujuan tidak ditemukan.';
  end if;

  select current_belt_id
  into v_from_belt_id
  from public.students
  where id = p_student_id
  for update;

  if not found then
    raise exception 'Data siswa tidak ditemukan.';
  end if;

  if v_from_belt_id = p_to_belt_id then
    raise exception 'Sabuk tujuan sama dengan sabuk saat ini.';
  end if;

  update public.students
  set current_belt_id = p_to_belt_id
  where id = p_student_id;

  insert into public.belt_histories (student_id, from_belt_id, to_belt_id, promoted_at, examiner_name, notes)
  values (p_student_id, v_from_belt_id, p_to_belt_id, coalesce(p_promoted_at, current_date), p_examiner_name, p_notes)
  returning id into v_history_id;

  return v_history_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.belts enable row level security;
alter table public.weight_classes enable row level security;
alter table public.students enable row level security;
alter table public.belt_histories enable row level security;
alter table public.competitions enable row level security;
alter table public.competition_registrations enable row level security;
alter table public.posts enable row level security;

-- profiles
drop policy if exists "profiles_select_own_or_super_admin" on public.profiles;
create policy "profiles_select_own_or_super_admin" on public.profiles
  for select using (id = auth.uid() or public.is_super_admin());

drop policy if exists "profiles_update_super_admin" on public.profiles;
create policy "profiles_update_super_admin" on public.profiles
  for update using (public.is_super_admin()) with check (public.is_super_admin());

drop policy if exists "profiles_delete_super_admin" on public.profiles;
create policy "profiles_delete_super_admin" on public.profiles
  for delete using (public.is_super_admin());

-- belts
drop policy if exists "belts_select_public" on public.belts;
create policy "belts_select_public" on public.belts
  for select using (true);

drop policy if exists "belts_write_super_admin" on public.belts;
create policy "belts_write_super_admin" on public.belts
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- weight_classes
drop policy if exists "weight_classes_select_public" on public.weight_classes;
create policy "weight_classes_select_public" on public.weight_classes
  for select using (true);

drop policy if exists "weight_classes_write_super_admin" on public.weight_classes;
create policy "weight_classes_write_super_admin" on public.weight_classes
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- students
-- Catatan keamanan: publik TIDAK diberi akses SELECT/INSERT langsung via anon key
-- agar NIK & berkas anak terlindungi dan status tidak bisa dispoof.
-- Pendaftaran publik melalui Next.js Server Action tervalidasi (service role).
drop policy if exists "students_select_admin" on public.students;
create policy "students_select_admin" on public.students
  for select using (public.is_admin() or user_id = auth.uid());

drop policy if exists "students_insert_admin" on public.students;
create policy "students_insert_admin" on public.students
  for insert with check (public.is_admin());

drop policy if exists "students_update_admin" on public.students;
create policy "students_update_admin" on public.students
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "students_delete_super_admin" on public.students;
create policy "students_delete_super_admin" on public.students
  for delete using (public.is_super_admin());

-- belt_histories
drop policy if exists "belt_histories_select_admin_or_owner" on public.belt_histories;
create policy "belt_histories_select_admin_or_owner" on public.belt_histories
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.students s
      where s.id = belt_histories.student_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "belt_histories_insert_admin" on public.belt_histories;
create policy "belt_histories_insert_admin" on public.belt_histories
  for insert with check (public.is_admin());

drop policy if exists "belt_histories_delete_super_admin" on public.belt_histories;
create policy "belt_histories_delete_super_admin" on public.belt_histories
  for delete using (public.is_super_admin());

-- competitions
drop policy if exists "competitions_select_public_or_admin" on public.competitions;
create policy "competitions_select_public_or_admin" on public.competitions
  for select using (status in ('open', 'closed', 'finished') or public.is_admin());

drop policy if exists "competitions_write_admin" on public.competitions;
create policy "competitions_write_admin" on public.competitions
  for insert with check (public.is_admin());

drop policy if exists "competitions_update_admin" on public.competitions;
create policy "competitions_update_admin" on public.competitions
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "competitions_delete_super_admin" on public.competitions;
create policy "competitions_delete_super_admin" on public.competitions
  for delete using (public.is_super_admin());

-- competition_registrations
drop policy if exists "comp_reg_select_admin_or_owner" on public.competition_registrations;
create policy "comp_reg_select_admin_or_owner" on public.competition_registrations
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.students s
      where s.id = competition_registrations.student_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "comp_reg_insert_admin" on public.competition_registrations;
create policy "comp_reg_insert_admin" on public.competition_registrations
  for insert with check (public.is_admin());

drop policy if exists "comp_reg_update_admin" on public.competition_registrations;
create policy "comp_reg_update_admin" on public.competition_registrations
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "comp_reg_delete_super_admin" on public.competition_registrations;
create policy "comp_reg_delete_super_admin" on public.competition_registrations
  for delete using (public.is_super_admin());

-- posts
drop policy if exists "posts_select_published_or_admin" on public.posts;
create policy "posts_select_published_or_admin" on public.posts
  for select using (status = 'published' or public.is_admin());

drop policy if exists "posts_insert_admin" on public.posts;
create policy "posts_insert_admin" on public.posts
  for insert with check (public.is_admin());

drop policy if exists "posts_update_admin" on public.posts;
create policy "posts_update_admin" on public.posts
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "posts_delete_admin" on public.posts;
create policy "posts_delete_admin" on public.posts
  for delete using (public.is_admin());

-- Catatan: PostgREST memerlukan GRANT level tabel selain RLS policy.
-- RLS di atas tetap membatasi baris yang dapat diakses oleh tiap role.
grant usage on schema public to anon, authenticated, service_role;

grant select on public.belts, public.weight_classes, public.posts, public.competitions to anon, authenticated;
grant insert, update, delete on public.belts, public.weight_classes, public.posts, public.competitions to authenticated;

grant select, insert, update, delete on public.profiles, public.students, public.belt_histories, public.competition_registrations to authenticated;

-- service_role digunakan oleh Next.js Server Action tervalidasi (server-only)
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.is_super_admin() to authenticated, service_role;
grant execute on function public.promote_student_belt(uuid, uuid, date, text, text) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 7. Storage Buckets & Policies
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'public-media',
    'public-media',
    true,
    2097152, -- 2 MB
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'student-documents',
    'student-documents',
    false,
    2097152, -- 2 MB
    array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- public-media: publik read, admin write/update/delete
drop policy if exists "public_media_read" on storage.objects;
create policy "public_media_read" on storage.objects
  for select using (bucket_id = 'public-media');

drop policy if exists "public_media_admin_write" on storage.objects;
create policy "public_media_admin_write" on storage.objects
  for insert with check (bucket_id = 'public-media' and public.is_admin());

drop policy if exists "public_media_admin_update" on storage.objects;
create policy "public_media_admin_update" on storage.objects
  for update using (bucket_id = 'public-media' and public.is_admin());

drop policy if exists "public_media_admin_delete" on storage.objects;
create policy "public_media_admin_delete" on storage.objects
  for delete using (bucket_id = 'public-media' and public.is_admin());

-- student-documents: PRIVATE, hanya admin yang boleh read/write/delete
-- Upload pendaftaran publik dilakukan via Server Action (service role).
drop policy if exists "student_docs_admin_read" on storage.objects;
create policy "student_docs_admin_read" on storage.objects
  for select using (bucket_id = 'student-documents' and public.is_admin());

drop policy if exists "student_docs_admin_write" on storage.objects;
create policy "student_docs_admin_write" on storage.objects
  for insert with check (bucket_id = 'student-documents' and public.is_admin());

drop policy if exists "student_docs_admin_delete" on storage.objects;
create policy "student_docs_admin_delete" on storage.objects
  for delete using (bucket_id = 'student-documents' and public.is_super_admin());

-- ----------------------------------------------------------------------------
-- 8. Seed Data: Master Sabuk & Kelas Berat Badan IPSI
-- ----------------------------------------------------------------------------

insert into public.belts (name, level_order, color_hex, min_months, description)
values
  ('Putih',  1, '#E2E8F0', 0,  'Tingkat dasar / pemula'),
  ('Kuning', 2, '#EAB308', 6,  'Penguasaan sikap dasar & langkah'),
  ('Hijau',  3, '#16A34A', 6,  'Penguasaan jurus dasar & belaan'),
  ('Biru',   4, '#2563EB', 8,  'Pengembangan teknik serang & tanding'),
  ('Coklat', 5, '#92400E', 10, 'Pemantapan teknik & persiapan pelatih'),
  ('Merah',  6, '#DC2626', 12, 'Tingkat mahir / asisten pelatih'),
  ('Hitam',  7, '#0F172A', 12, 'Pendekar / pelatih utama')
on conflict (level_order) do nothing;

-- Usia Dini 2 (Putra & Putri): kelas A s/d Open
insert into public.weight_classes (age_group, gender, class_code, label, min_weight_kg, max_weight_kg, sort_order)
select 'usia_dini_2', g.gender, c.class_code, c.label, c.min_w, c.max_w, c.ord
from (values ('putra'), ('putri')) as g(gender)
cross join (values
  ('UNDER', 'Under (< 26 kg)', 0.00, 26.00, 1),
  ('A',     'Kelas A (26 - 28 kg)', 26.00, 28.00, 2),
  ('B',     'Kelas B (28 - 30 kg)', 28.00, 30.00, 3),
  ('C',     'Kelas C (30 - 32 kg)', 30.00, 32.00, 4),
  ('D',     'Kelas D (32 - 34 kg)', 32.00, 34.00, 5),
  ('E',     'Kelas E (34 - 36 kg)', 34.00, 36.00, 6),
  ('F',     'Kelas F (36 - 38 kg)', 36.00, 38.00, 7),
  ('G',     'Kelas G (38 - 40 kg)', 38.00, 40.00, 8),
  ('H',     'Kelas H (40 - 42 kg)', 40.00, 42.00, 9),
  ('I',     'Kelas I (42 - 44 kg)', 42.00, 44.00, 10),
  ('J',     'Kelas J (44 - 46 kg)', 44.00, 46.00, 11),
  ('OPEN',  'Open (46 - 68 kg)',    46.00, 68.00, 12)
) as c(class_code, label, min_w, max_w, ord)
on conflict (age_group, gender, class_code) do nothing;

-- Pra Remaja (Putra & Putri): kelas A s/d Open
insert into public.weight_classes (age_group, gender, class_code, label, min_weight_kg, max_weight_kg, sort_order)
select 'pra_remaja', g.gender, c.class_code, c.label, c.min_w, c.max_w, c.ord
from (values ('putra'), ('putri')) as g(gender)
cross join (values
  ('UNDER', 'Under (< 30 kg)', 0.00, 30.00, 1),
  ('A',     'Kelas A (30 - 33 kg)', 30.00, 33.00, 2),
  ('B',     'Kelas B (33 - 36 kg)', 33.00, 36.00, 3),
  ('C',     'Kelas C (36 - 39 kg)', 36.00, 39.00, 4),
  ('D',     'Kelas D (39 - 42 kg)', 39.00, 42.00, 5),
  ('E',     'Kelas E (42 - 45 kg)', 42.00, 45.00, 6),
  ('F',     'Kelas F (45 - 48 kg)', 45.00, 48.00, 7),
  ('G',     'Kelas G (48 - 51 kg)', 48.00, 51.00, 8),
  ('H',     'Kelas H (51 - 54 kg)', 51.00, 54.00, 9),
  ('I',     'Kelas I (54 - 57 kg)', 54.00, 57.00, 10),
  ('J',     'Kelas J (57 - 60 kg)', 57.00, 60.00, 11),
  ('K',     'Kelas K (60 - 63 kg)', 60.00, 63.00, 12),
  ('L',     'Kelas L (63 - 66 kg)', 63.00, 66.00, 13),
  ('M',     'Kelas M (66 - 69 kg)', 66.00, 69.00, 14),
  ('N',     'Kelas N (69 - 72 kg)', 69.00, 72.00, 15),
  ('O',     'Kelas O (72 - 75 kg)', 72.00, 75.00, 16),
  ('P',     'Kelas P (75 - 78 kg)', 75.00, 78.00, 17),
  ('OPEN',  'Open (78 - 84 kg)',    78.00, 84.00, 18)
) as c(class_code, label, min_w, max_w, ord)
on conflict (age_group, gender, class_code) do nothing;

-- Remaja (Putra & Putri): Under <39 kg s/d Open
insert into public.weight_classes (age_group, gender, class_code, label, min_weight_kg, max_weight_kg, sort_order)
select 'remaja', g.gender, c.class_code, c.label, c.min_w, c.max_w, c.ord
from (values ('putra'), ('putri')) as g(gender)
cross join (values
  ('UNDER', 'Under (< 39 kg)', 0.00, 39.00, 1),
  ('A',     'Kelas A (39 - 43 kg)', 39.00, 43.00, 2),
  ('B',     'Kelas B (43 - 47 kg)', 43.00, 47.00, 3),
  ('C',     'Kelas C (47 - 51 kg)', 47.00, 51.00, 4),
  ('D',     'Kelas D (51 - 55 kg)', 51.00, 55.00, 5),
  ('E',     'Kelas E (55 - 59 kg)', 55.00, 59.00, 6),
  ('F',     'Kelas F (59 - 63 kg)', 59.00, 63.00, 7),
  ('G',     'Kelas G (63 - 67 kg)', 63.00, 67.00, 8),
  ('H',     'Kelas H (67 - 71 kg)', 67.00, 71.00, 9),
  ('I',     'Kelas I (71 - 75 kg)', 71.00, 75.00, 10),
  ('J',     'Kelas J (75 - 79 kg)', 75.00, 79.00, 11),
  ('OPEN',  'Open (> 79 kg)',       79.00, 150.00, 12)
) as c(class_code, label, min_w, max_w, ord)
on conflict (age_group, gender, class_code) do nothing;

-- Dewasa (Putra & Putri): standar IPSI
insert into public.weight_classes (age_group, gender, class_code, label, min_weight_kg, max_weight_kg, sort_order)
select 'dewasa', g.gender, c.class_code, c.label, c.min_w, c.max_w, c.ord
from (values ('putra'), ('putri')) as g(gender)
cross join (values
  ('UNDER', 'Under (< 45 kg)', 0.00, 45.00, 1),
  ('A',     'Kelas A (45 - 50 kg)', 45.00, 50.00, 2),
  ('B',     'Kelas B (50 - 55 kg)', 50.00, 55.00, 3),
  ('C',     'Kelas C (55 - 60 kg)', 55.00, 60.00, 4),
  ('D',     'Kelas D (60 - 65 kg)', 60.00, 65.00, 5),
  ('E',     'Kelas E (65 - 70 kg)', 65.00, 70.00, 6),
  ('F',     'Kelas F (70 - 75 kg)', 70.00, 75.00, 7),
  ('G',     'Kelas G (75 - 80 kg)', 75.00, 80.00, 8),
  ('H',     'Kelas H (80 - 85 kg)', 80.00, 85.00, 9),
  ('I',     'Kelas I (85 - 90 kg)', 85.00, 90.00, 10),
  ('J',     'Kelas J (90 - 95 kg)', 90.00, 95.00, 11),
  ('OPEN',  'Open (> 95 kg)',       95.00, 150.00, 12)
) as c(class_code, label, min_w, max_w, ord)
on conflict (age_group, gender, class_code) do nothing;

-- Catatan promosi Super Admin pertama:
-- Setelah mendaftar/membuat user pertama di Supabase Auth (Authentication -> Users),
-- jalankan query berikut satu kali di SQL Editor:
--
-- update public.profiles
-- set role = 'super_admin', is_active = true
-- where email = 'admin@perguruan-anda.id';
