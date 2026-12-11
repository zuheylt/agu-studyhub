-- Student sign-in (FR-5): people signed in with an @agu.edu.tr address can
-- open AGU-only materials. The material rows were already readable for them
-- (policy "read materials" uses is_agu_user()); what was missing:
--
-- 1. The website must know whether a locked material has a file or link yet,
--    so it can show "Open" or "coming soon", without receiving the link itself.
-- 2. AGU-only files are in the private bucket. Students may create short-lived
--    signed links for exactly those files: AGU-only, not deleted, in a
--    published course that shares materials. Hidden and deleted materials'
--    files stay admin-only.

-- New column at the end (create or replace keeps the grants).
create or replace view public_material with (security_invoker = false) as
select
  m.id, m.week_id, m.title, m.type, m.section,
  case when m.visibility = 'public' then m.url end          as url,
  case when m.visibility = 'public' then m.storage_path end as storage_path,
  m.source, m.licence_note, m.visibility, m.position,
  (m.url is not null or m.storage_path is not null)         as available
from material m
join week w   on w.id = m.week_id
join course c on c.id = w.course_id
where c.published
  and c.sharing_mode <> 'syllabus_only'
  and m.visibility <> 'hidden'
  and m.deleted_at is null;

create policy "agu users read agu-only files" on storage.objects for select to authenticated
using (
  bucket_id = 'materials-private'
  and is_agu_user()
  and exists (
    select 1
    from public.material m
    join public.week w   on w.id = m.week_id
    join public.course c on c.id = w.course_id
    where m.storage_path = objects.name
      and m.visibility = 'agu_only'
      and m.deleted_at is null
      and c.published
      and c.sharing_mode <> 'syllabus_only'
  )
);
