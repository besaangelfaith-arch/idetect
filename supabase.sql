-- Run this in Supabase: SQL Editor > New query > paste > Run

create table if not exists departments (
  id bigint generated always as identity primary key,
  name text not null unique
);

-- Allowed places where clocking in/out is accepted (geofence)
create table if not exists locations (
  id bigint generated always as identity primary key,
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius_m integer not null default 100,
  is_active boolean not null default true
);

create table if not exists employees (
  id bigint generated always as identity primary key,
  emp_no text not null unique,
  full_name text not null,
  department_id bigint references departments(id) on delete set null,
  role text,
  face_descriptors jsonb not null,          -- array of 128-number face vectors
  is_active boolean not null default true,  -- false = not allowed to use face recognition
  created_at timestamptz not null default now()
);

-- One row per time-in / time-out pair (lunch breaks = several pairs a day)
create table if not exists attendance (
  id bigint generated always as identity primary key,
  employee_id bigint not null references employees(id) on delete cascade,
  log_date date not null,                   -- local date (APP_TIMEZONE)
  time_in timestamptz not null,
  time_out timestamptz,
  in_lat double precision, in_lng double precision, in_location_id bigint, in_distance_m integer,
  out_lat double precision, out_lng double precision, out_location_id bigint, out_distance_m integer
);
create index if not exists attendance_emp_date_idx on attendance (employee_id, log_date);

insert into departments (name) values ('Administration'), ('Operations'), ('IT')
on conflict (name) do nothing;

-- SECURITY: face data must never be readable from the browser.
-- RLS on + no policies = the public (anon) key can't read or write anything.
-- Only the server functions (service role key) can touch these tables.
alter table departments enable row level security;
alter table locations   enable row level security;
alter table employees   enable row level security;
alter table attendance  enable row level security;
