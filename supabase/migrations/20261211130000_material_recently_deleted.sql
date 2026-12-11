-- "Recently deleted" for materials. Deleting a material in /admin sets
-- deleted_at instead of removing the row, so a wrong click can be undone
-- (Restore). "Delete forever" removes the row. A deleted material is never on
-- the website: the read policy and the public view below skip it, and its
-- uploaded file is moved to the private bucket by the admin panel.

alter table material add column deleted_at timestamptz;

drop policy "read materials" on material;
create policy "read materials" on material for select using (
  is_admin()
  or (
    deleted_at is null
    and exists (
      select 1 from week w join course c on c.id = w.course_id
      where w.id = week_id and c.published and c.sharing_mode <> 'syllabus_only'
        and (visibility = 'public' or (visibility = 'agu_only' and is_agu_user()))
    )
  )
);

-- Same columns as before (create or replace keeps the grants), one more condition.
create or replace view public_material with (security_invoker = false) as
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
  and m.visibility <> 'hidden'
  and m.deleted_at is null;
