-- AGU StudyHub: initial database schema (Supabase / PostgreSQL)
-- Hierarchy: department -> course -> week -> material  (docs/requirements.md, section D)
--
-- Applied with the Supabase CLI: npx supabase db push (see docs/architecture.md).
-- Never edit a migration that has already been pushed; add a new file in
-- supabase/migrations/ for every later change.
--
-- Enum values use underscores here ('agu_only'); lib/types.ts uses hyphens
-- ('agu-only'). lib/data.ts converts between them.

create type sharing_mode as enum ('full', 'agu_only', 'syllabus_only');
create type material_visibility as enum ('public', 'agu_only', 'hidden');
create type material_section as enum ('instructor', 'lab', 'oer');
create type material_type as enum ('slides', 'video', 'syllabus', 'reading', 'lab_explanation', 'oer', 'simulation', 'other');

create table department (
  id       bigint generated always as identity primary key,
  slug     text not null unique,                -- e.g. 'common-core' (Department.id in lib/types.ts)
  name     text not null unique,
  aliases  text[] not null default '{}'         -- other spellings in the spreadsheet ('MBG')
);

create table course (
  id             bigint generated always as identity primary key,
  department_id  bigint not null references department(id) on delete restrict,
  code           text not null unique,          -- e.g. 'PHYS 101'
  slug           text not null unique,          -- e.g. 'phys-101', used in /courses/[slug]
  title          text not null,
  instructor     text not null default '',
  description    text not null default '',
  has_lab        boolean not null default false, -- FR-3: lab section only when true
  sharing_mode   sharing_mode not null default 'syllabus_only', -- FR-5, FR-6
  published      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table week (
  id                   bigint generated always as identity primary key,
  course_id            bigint not null references course(id) on delete cascade,
  week_number          int not null check (week_number between 1 and 16),
  topic                text not null check (length(trim(topic)) > 0),
  subtopics            text[] not null default '{}',
  learning_objectives  text[] not null default '{}',
  unique (course_id, week_number)
);

create table material (
  id            bigint generated always as identity primary key,
  week_id       bigint not null references week(id) on delete cascade,
  title         text not null check (length(trim(title)) > 0),
  type          material_type not null,
  section       material_section not null,
  url           text check (url is null or url ~ '^https?://'),  -- external link / embed (FR-7)
  storage_path  text,                             -- uploaded file, see "Storage" below
  source        text not null check (length(trim(source)) > 0),        -- FR-4
  licence_note  text not null check (length(trim(licence_note)) > 0),  -- licence or permission note
  visibility    material_visibility not null default 'hidden',         -- FR-9
  position      int not null default 0,          -- order inside its section
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- A link or a file, not both. Neither means "coming soon" (e.g. a lecture
  -- video that is approved but not recorded yet).
  check (url is null or storage_path is null)
);

-- Team members who can use /admin (FR-8). Add one with:
--   insert into admin_user (email) values ('name@agu.edu.tr');
create table admin_user (
  email     text primary key check (email = lower(email)),
  added_at  timestamptz not null default now()
);

-- Every change made in /admin, with who made it (NFR-4: permission records).
create table change_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  user_email  text,
  action      text not null,          -- insert / update / delete
  entity      text not null,          -- course / week / material
  entity_id   bigint not null,
  label       text not null,          -- e.g. 'PHYS 101 week 3: Vector Addition'
  before      jsonb,
  after       jsonb
);

create index on course (department_id);
create index on week (course_id);
create index on material (week_id);
create index on change_log (at desc);

-- ---------------------------------------------------------------------------
-- Helpers

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_user where email = lower(auth.jwt() ->> 'email'))
$$;

-- Students signed in with an AGU address (FR-5). Sign-in for students is not
-- built yet; the function is ready for it.
create or replace function is_agu_user() returns boolean
language sql stable as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@agu.edu.tr', false)
$$;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger course_touch before update on course for each row execute function touch_updated_at();
create trigger material_touch before update on material for each row execute function touch_updated_at();

-- Writes a change_log row for every insert, update and delete made by a
-- signed-in user. Rows loaded by seed.sql in the SQL editor have no user and
-- are not logged.
create or replace function log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  rec    jsonb := to_jsonb(coalesce(new, old));
  email  text := lower(auth.jwt() ->> 'email');
  label  text;
begin
  if email is null then
    return coalesce(new, old);
  end if;
  if tg_table_name = 'course' then
    label := rec ->> 'code';
  elsif tg_table_name = 'week' then
    select c.code || ' week ' || (rec ->> 'week_number') into label
    from course c where c.id = (rec ->> 'course_id')::bigint;
  else
    select c.code || ' week ' || w.week_number || ': ' || (rec ->> 'title') into label
    from week w join course c on c.id = w.course_id where w.id = (rec ->> 'week_id')::bigint;
  end if;
  insert into change_log (user_email, action, entity, entity_id, label, before, after)
  values (
    email, lower(tg_op), tg_table_name, (rec ->> 'id')::bigint,
    coalesce(label, tg_table_name || ' ' || (rec ->> 'id')),
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

create trigger course_log   after insert or update or delete on course   for each row execute function log_change();
create trigger week_log     after insert or update or delete on week     for each row execute function log_change();
create trigger material_log after insert or update or delete on material for each row execute function log_change();

-- ---------------------------------------------------------------------------
-- Row Level Security (NFR-3)
--
-- Anonymous visitors read published courses and their weeks. Materials are
-- read through the view public_material below, never the table directly.
-- Signed-in @agu.edu.tr users (later) also read agu_only rows. Admins read and
-- write everything.

-- Table privileges first (newer Supabase projects no longer grant them to the
-- API roles automatically); the policies below then decide which rows.
grant usage on schema public to anon, authenticated;
grant select on department, course, week, material to anon, authenticated;
grant insert, update, delete on department, course, week, material to authenticated;
grant select on admin_user, change_log to authenticated;

alter table department enable row level security;
alter table course     enable row level security;
alter table week       enable row level security;
alter table material   enable row level security;
alter table admin_user enable row level security;
alter table change_log enable row level security;

create policy "read departments" on department for select using (true);
create policy "read published courses" on course for select using (published or is_admin());
create policy "read weeks of published courses" on week for select
  using (exists (select 1 from course c where c.id = course_id and (c.published or is_admin())));
create policy "read materials" on material for select using (
  is_admin()
  or exists (
    select 1 from week w join course c on c.id = w.course_id
    where w.id = week_id and c.published and c.sharing_mode <> 'syllabus_only'
      and (visibility = 'public' or (visibility = 'agu_only' and is_agu_user()))
  )
);

create policy "admins write departments" on department for all using (is_admin()) with check (is_admin());
create policy "admins write courses"     on course     for all using (is_admin()) with check (is_admin());
create policy "admins write weeks"       on week       for all using (is_admin()) with check (is_admin());
create policy "admins write materials"   on material   for all using (is_admin()) with check (is_admin());
create policy "admins read admins"       on admin_user for select using (is_admin());
create policy "admins read change log"   on change_log for select using (is_admin());

-- What the public website shows (FR-5, FR-6, FR-9; same rules as lib/visibility.ts):
--   * hidden materials and syllabus-only courses: no rows;
--   * agu_only materials: the row (title, type, source, licence) for the locked
--     card, but url and storage_path are always null, so the link can never
--     reach an anonymous visitor, even through the public API key.
-- The view runs with its owner's rights (security_invoker off), which is why
-- it can return locked rows without their links.
create view public_material with (security_invoker = false) as
select
  m.id, m.week_id, m.title, m.type, m.section,
  case when m.visibility = 'public' then m.url end          as url,
  case when m.visibility = 'public' then m.storage_path end as storage_path,
  m.source, m.licence_note, m.visibility, m.position
from material m
join week w   on w.id = m.week_id
join course c on c.id = w.course_id
where c.published
  and c.sharing_mode <> 'syllabus_only'
  and m.visibility <> 'hidden';

revoke all on public_material from anon, authenticated;
grant select on public_material to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Storage: uploaded slides, PDFs, lab sheets. Videos go to YouTube instead.
--
-- materials          public bucket, for visibility 'public' (anyone with the link)
-- materials-private  private bucket, for 'agu_only' and 'hidden' (admins only for now)
-- The admin panel moves a file between the buckets when its visibility changes.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('materials', 'materials', true, 52428800, null),
  ('materials-private', 'materials-private', false, 52428800, null);

create policy "admins upload materials" on storage.objects for insert to authenticated
  with check (bucket_id in ('materials', 'materials-private') and is_admin());
create policy "admins update materials" on storage.objects for update to authenticated
  using (bucket_id in ('materials', 'materials-private') and is_admin());
create policy "admins delete materials" on storage.objects for delete to authenticated
  using (bucket_id in ('materials', 'materials-private') and is_admin());
create policy "admins read private materials" on storage.objects for select to authenticated
  using (bucket_id in ('materials', 'materials-private') and is_admin());
