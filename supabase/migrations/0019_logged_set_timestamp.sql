-- Add the default separately so historical sets keep an unknown logging time.
alter table public.logged_set add column logged_at timestamptz;
alter table public.logged_set alter column logged_at set default now();

comment on column public.logged_set.logged_at is
  'Server time when the set was logged. NULL for historical sets. Used to estimate intervals between logs.';
