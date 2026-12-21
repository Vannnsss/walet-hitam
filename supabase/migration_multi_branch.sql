-- ============================================================================
-- Migration: Multi-Branch Management & Branch-Based Access Control (BBAC)
-- Jalankan file ini di Supabase SQL Editor.
-- Aman untuk data existing: membuat cabang default -> backfill -> set NOT NULL.
-- ============================================================================

-- 1. Tabel Master Cabang
create table if not exists public.branches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{2,20}$'),
  name text not null,
  address text not null default '',
  phone text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_branches_updated_at on public.branches;
create trigger trg_branches_updated_at
  before update on public.branches
  for each row execute function public.set_updated_at();

create index if not exists idx_branches_active_name
  on public.branches (is_active, name);

-- 2. Tambah kolom branch_id (nullable dulu agar aman untuk data lama)
alter table public.profiles
  add column if not exists branch_id uuid references public.branches (id) on delete restrict;

alter table public.students
  add column if not exists branch_id uuid references public.branches (id) on delete restrict;

create index if not exists idx_profiles_branch
  on public.profiles (branch_id);

create index if not exists idx_students_branch_status_created
  on public.students (branch_id, status, created_at desc);

-- 3. Seed cabang default & backfill data siswa existing yang belum punya branch_id
insert into public.branches (code, name, address, phone, is_active)
values (
  'LNT',
  'Walet Hitam Cabang Lenteng',
  'Dusun ares tengah desa  Lembung timur. Alamat map walet hitam cabang Lenteng',
  '+62 878-5355-5504',
  true
)
on conflict (code) do nothing;

update public.students
set branch_id = (select id from public.branches where code = 'LNT' limit 1)
where branch_id is null;

-- Backfill akun admin lama yang belum memiliki cabang (super_admin tetap NULL)
update public.profiles
set branch_id = (select id from public.branches where code = 'LNT' limit 1)
where role = 'admin' and branch_id is null;

-- Setelah seluruh data existing terisi, kunci NOT NULL pada students.branch_id
alter table public.students
  alter column branch_id set not null;

-- 4. Helper Functions BBAC (anti-rekursi RLS)
create or replace function public.current_user_branch_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.branch_id
  from public.profiles p
  join public.branches b on b.id = p.branch_id
  where p.id = auth.uid()
    and p.is_active = true
    and b.is_active = true
  limit 1;
$$;

-- Override is_admin():
-- super_admin selalu true (jika is_active),
-- admin hanya true jika punya branch_id & cabang tersebut is_active.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.branches b on b.id = p.branch_id
    where p.id = auth.uid()
      and p.is_active = true
      and (
        p.role = 'super_admin'
        or (p.role = 'admin' and p.branch_id is not null and b.is_active = true)
      )
  );
$$;

create or replace function public.can_access_branch(p_branch_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_super_admin()
    or (
      public.is_admin()
      and p_branch_id is not null
      and p_branch_id = public.current_user_branch_id()
    );
$$;

-- 5. Update RPC promote_student_belt agar cek akses cabang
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
  v_branch_id uuid;
  v_history_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Akses ditolak: hanya admin aktif yang dapat mencatat kenaikan sabuk.';
  end if;

  if not exists (select 1 from public.belts where id = p_to_belt_id) then
    raise exception 'Sabuk tujuan tidak ditemukan.';
  end if;

  select current_belt_id, branch_id
  into v_from_belt_id, v_branch_id
  from public.students
  where id = p_student_id
  for update;

  if not found then
    raise exception 'Data siswa tidak ditemukan.';
  end if;

  if not public.can_access_branch(v_branch_id) then
    raise exception 'Akses ditolak: siswa berasal dari cabang lain.';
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

-- 6. RLS Policies
alter table public.branches enable row level security;

-- branches: publik hanya boleh lihat cabang aktif (untuk dropdown /daftar),
-- admin hanya lihat cabangnya sendiri / super_admin lihat semua, write hanya super_admin.
drop policy if exists "branches_select_public_active_or_admin" on public.branches;
create policy "branches_select_public_active_or_admin" on public.branches
  for select using (
    is_active = true
    or public.is_super_admin()
    or id = public.current_user_branch_id()
  );

drop policy if exists "branches_write_super_admin" on public.branches;
create policy "branches_write_super_admin" on public.branches
  for all using (public.is_super_admin()) with check (public.is_super_admin());

-- students: isolasi per cabang (termasuk DELETE untuk admin cabang sendiri)
drop policy if exists "students_select_admin" on public.students;
create policy "students_select_admin" on public.students
  for select using (public.can_access_branch(branch_id) or user_id = auth.uid());

drop policy if exists "students_insert_admin" on public.students;
create policy "students_insert_admin" on public.students
  for insert with check (public.can_access_branch(branch_id));

drop policy if exists "students_update_admin" on public.students;
create policy "students_update_admin" on public.students
  for update
  using (public.can_access_branch(branch_id))
  with check (public.can_access_branch(branch_id));

drop policy if exists "students_delete_super_admin" on public.students;
drop policy if exists "students_delete_admin" on public.students;
create policy "students_delete_admin" on public.students
  for delete using (public.can_access_branch(branch_id));

-- belt_histories: isolasi lewat siswa.branch_id
drop policy if exists "belt_histories_select_admin_or_owner" on public.belt_histories;
create policy "belt_histories_select_admin_or_owner" on public.belt_histories
  for select using (
    exists (
      select 1 from public.students s
      where s.id = belt_histories.student_id
        and (public.can_access_branch(s.branch_id) or s.user_id = auth.uid())
    )
  );

drop policy if exists "belt_histories_insert_admin" on public.belt_histories;
create policy "belt_histories_insert_admin" on public.belt_histories
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = belt_histories.student_id
        and public.can_access_branch(s.branch_id)
    )
  );

-- competition_registrations: isolasi lewat siswa.branch_id
drop policy if exists "comp_reg_select_admin_or_owner" on public.competition_registrations;
create policy "comp_reg_select_admin_or_owner" on public.competition_registrations
  for select using (
    exists (
      select 1 from public.students s
      where s.id = competition_registrations.student_id
        and (public.can_access_branch(s.branch_id) or s.user_id = auth.uid())
    )
  );

drop policy if exists "comp_reg_insert_admin" on public.competition_registrations;
create policy "comp_reg_insert_admin" on public.competition_registrations
  for insert with check (
    exists (
      select 1 from public.students s
      where s.id = competition_registrations.student_id
        and public.can_access_branch(s.branch_id)
    )
  );

drop policy if exists "comp_reg_update_admin" on public.competition_registrations;
create policy "comp_reg_update_admin" on public.competition_registrations
  for update
  using (
    exists (
      select 1 from public.students s
      where s.id = competition_registrations.student_id
        and public.can_access_branch(s.branch_id)
    )
  )
  with check (
    exists (
      select 1 from public.students s
      where s.id = competition_registrations.student_id
        and public.can_access_branch(s.branch_id)
    )
  );

-- 7. Grants (wajib di Supabase agar PostgREST/RLS bisa mengakses tabel & helper baru)
grant usage on schema public to anon, authenticated;
grant select on public.branches to anon, authenticated;
grant insert, update, delete on public.branches to authenticated;
grant all on public.branches to service_role;

grant execute on function public.current_user_branch_id() to authenticated;
grant execute on function public.is_admin() to authenticated, anon;
grant execute on function public.can_access_branch(uuid) to authenticated;

notify pgrst, 'reload schema';
