-- NOT APPLIED. Campus signup foundation; explicit owner approval required.
-- Creates protected enrollment state, preserves existing accounts, and keeps
-- new registration CLOSED until email delivery and Auth settings are ready.
begin;

do $$ begin
  if (select count(*) from public.users)<>4 or exists(
    select 1 from public.users where id not in (
      'fe4011fc-1d6d-4c48-b6b5-7e6af5ec555e'::uuid,
      '0eec4721-183c-4ddc-a91b-916cc1fdccfe'::uuid,
      '861bd2e9-a81d-4157-8f95-c503611e1017'::uuid,
      '4010de9c-8c29-4fab-9b4b-78a828484af2'::uuid
    )
  ) or exists(select 1 from auth.users a where not exists(select 1 from public.users u where u.id=a.id)) then
    raise exception 'Accounts changed since review. Review before grandfathering access.';
  end if;
  if exists(select 1 from public.users u left join auth.users a on a.id=u.id
    where not coalesce(u.is_verified,false) or u.college_id is null
      or a.email_confirmed_at is null) then
    raise exception 'An existing account needs review before enrollment migration.';
  end if;
end; $$;

create unique index colleges_normalized_email_domain_key
  on public.colleges(lower(trim(email_domain))) where email_domain is not null;
create unique index users_normalized_username_key
  on public.users(lower(username)) where username is not null;

create table private.campus_signup_settings (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into private.campus_signup_settings(singleton,enabled) values(true,false);
create table private.campus_enrollment (
  user_id uuid primary key references public.users(id) on delete cascade,
  college_id uuid not null references public.colleges(id),
  legacy boolean not null default false,
  completed_at timestamptz,
  activation_session_id uuid,
  password_changed_at timestamptz,
  interest text check(interest in ('buy','sell','both')),
  created_at timestamptz not null default now()
);
alter table private.campus_signup_settings enable row level security;
alter table private.campus_enrollment enable row level security;
revoke all on private.campus_signup_settings,private.campus_enrollment from public,anon,authenticated;
-- Existing users, profiles, credentials, roles and wallet values are not modified.
insert into private.campus_enrollment(user_id,college_id,legacy,completed_at)
  select id,college_id,true,now() from public.users;

create function private.campus_access_ready()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from private.campus_enrollment e
    join public.users u on u.id=e.user_id
    join public.colleges c on c.id=e.college_id
    join auth.users a on a.id=e.user_id
    where e.user_id=auth.uid() and e.completed_at is not null
      and u.is_verified and c.is_active and u.college_id=e.college_id
      and a.email_confirmed_at is not null
      and (e.legacy or (
        lower(a.email)=lower(u.email)
        and split_part(lower(a.email),'@',2)=lower(trim(c.email_domain))
        and exists(select 1 from auth.sessions s where s.user_id=e.user_id
          and s.id::text=auth.jwt()->>'session_id'
          and (s.id=e.activation_session_id or s.created_at>=e.completed_at))
      ))
  );
$$;
revoke all on function private.campus_access_ready() from public,anon;
grant usage on schema private to authenticated;
grant execute on function private.campus_access_ready() to authenticated;

create function private.require_campus_access()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.campus_access_ready() then
    raise exception 'Complete your verified campus account setup before continuing.';
  end if;
end;
$$;
revoke all on function private.require_campus_access() from public,anon,authenticated;

create or replace function private.current_user_college_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select college_id from private.campus_enrollment
  where user_id=auth.uid() and private.campus_access_ready();
$$;
revoke all on function private.current_user_college_id() from public,anon;
grant execute on function private.current_user_college_id() to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare campus public.colleges%rowtype;
begin
  if not coalesce((select enabled from private.campus_signup_settings where singleton),false) then
    raise exception 'Student signup is not open yet.';
  end if;
  if new.email is null or new.email !~ '^[^@[:space:]]+@[^@[:space:]]+$' then
    raise exception 'A partnered college email is required.';
  end if;
  select * into campus from public.colleges
    where lower(trim(email_domain))=split_part(lower(new.email),'@',2) and is_active;
  if not found then raise exception 'This college is not available for signup.'; end if;
  insert into public.users(id,email,college,college_id,role,points,is_verified)
    values(new.id,lower(new.email),campus.name,campus.id,'student',0,false);
  insert into public.wallets(user_id,available_tokens,escrow_tokens) values(new.id,0,0);
  insert into private.campus_enrollment(user_id,college_id) values(new.id,campus.id);
  return new;
end;
$$;
revoke all on function public.handle_new_auth_user() from public,anon,authenticated;

-- Record an Auth-managed password change without copying passwords or hashes.
-- Completion requires it to follow this session's OTP verification, preventing a
-- pre-created password account from skipping password replacement during setup.
create function private.record_enrollment_password_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password
    and coalesce(new.encrypted_password,'')<>'' then
    update private.campus_enrollment set password_changed_at=clock_timestamp()
      where user_id=new.id and completed_at is null;
  end if;
  return new;
end;
$$;
revoke all on function private.record_enrollment_password_change() from public,anon,authenticated;
create trigger campus_enrollment_password_changed after update of encrypted_password on auth.users
  for each row execute function private.record_enrollment_password_change();

create function public.campus_signup_status(p_email text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled',coalesce((
    select enabled from private.campus_signup_settings where singleton
  ),false) and p_email ~ '^[^@[:space:]]+@[^@[:space:]]+$' and exists(
    select 1 from public.colleges where is_active
      and lower(trim(email_domain))=split_part(lower(trim(p_email)),'@',2)
  ));
$$;
revoke all on function public.campus_signup_status(text) from public;
grant execute on function public.campus_signup_status(text) to anon,authenticated;

create function public.campus_onboarding_status()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare account auth.users%rowtype; enrollment private.campus_enrollment%rowtype;
begin
  select * into account from auth.users where id=auth.uid();
  if not found then raise exception 'Sign in required.'; end if;
  select * into strict enrollment from private.campus_enrollment where user_id=account.id;
  return jsonb_build_object('complete',enrollment.completed_at is not null,
    'can_access',private.campus_access_ready(),'email',account.email,
    'email_verified',account.email_confirmed_at is not null,
    'password_ready',coalesce(enrollment.password_changed_at >= (
      select max(to_timestamp((m->>'timestamp')::double precision))
      from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) m
      where m->>'method'='otp' and m->>'timestamp' ~ '^[0-9]+$'
    ),false),
    'otp_verified',exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) m
      where m->>'method'='otp'));
end;
$$;
revoke all on function public.campus_onboarding_status() from public,anon;
grant execute on function public.campus_onboarding_status() to authenticated;

create function public.complete_campus_signup(p_full_name text,p_username text,p_skills text[],p_interest text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account auth.users%rowtype;
  enrollment private.campus_enrollment%rowtype;
  campus public.colleges%rowtype;
  active_session uuid;
  otp_verified_at timestamptz;
  clean_username text := lower(trim(p_username));
begin
  select * into account from auth.users where id=auth.uid();
  if not found then raise exception 'Sign in required.'; end if;
  select * into strict enrollment from private.campus_enrollment where user_id=account.id for update;
  if enrollment.completed_at is not null then return jsonb_build_object('complete',true); end if;
  if account.email_confirmed_at is null or coalesce(account.encrypted_password,'')='' then
    raise exception 'Verify your email and set a password first.';
  end if;
  if not exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) m
    where m->>'method'='otp') then raise exception 'Verify your college email with a code to finish setup.'; end if;
  select max(to_timestamp((m->>'timestamp')::double precision)) into otp_verified_at
    from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) m
    where m->>'method'='otp' and m->>'timestamp' ~ '^[0-9]+$';
  if otp_verified_at is null or enrollment.password_changed_at is null
    or enrollment.password_changed_at < otp_verified_at then
    raise exception 'Set a new password after verifying your email to finish setup.';
  end if;
  select id into active_session from auth.sessions
    where user_id=account.id and id::text=auth.jwt()->>'session_id';
  if active_session is null then raise exception 'Your verification session expired. Verify your email again.'; end if;
  select * into campus from public.colleges where id=enrollment.college_id and is_active
    and lower(trim(email_domain))=split_part(lower(account.email),'@',2);
  if not found then raise exception 'College eligibility could not be confirmed.'; end if;
  if p_full_name is null or length(trim(p_full_name)) not between 1 and 120
    or clean_username is null or clean_username !~ '^[a-z][a-z0-9_]{2,29}$' then
    raise exception 'Enter a valid name and username.';
  end if;
  if p_interest is null or p_interest not in ('buy','sell','both') then raise exception 'Choose a valid interest.'; end if;
  if p_skills is null or cardinality(p_skills)>20 or exists(
    select 1 from unnest(p_skills) skill where skill is null or length(trim(skill)) not between 1 and 60
  ) then raise exception 'Use up to 20 skills with 1 to 60 characters each.'; end if;
  update public.users set full_name=trim(p_full_name),username=clean_username,
    skills=p_skills,email=lower(account.email),is_verified=true,updated_at=now()
    where id=account.id;
  update private.campus_enrollment set completed_at=clock_timestamp(),
    activation_session_id=active_session,interest=p_interest where user_id=account.id;
  return jsonb_build_object('complete',true);
end;
$$;
revoke all on function public.complete_campus_signup(text,text,text[],text) from public,anon;
grant execute on function public.complete_campus_signup(text,text,text[],text) to authenticated;

-- Restrictive policies are combined with, not substituted for, current participant
-- and campus policies. SECURITY DEFINER callers are guarded separately below.
create policy campus_profile_visibility on public.users as restrictive for select to authenticated
  using(id=auth.uid() or (private.campus_access_ready() and is_verified));
create policy campus_profile_changes on public.users as restrictive for update to authenticated
  using(private.campus_access_ready()) with check(private.campus_access_ready());
create policy campus_college_visibility on public.colleges as restrictive for select to authenticated
  using(id=private.current_user_college_id());
create policy campus_service_access on public.services as restrictive for all to authenticated
  using(private.campus_access_ready() and college_id=private.current_user_college_id())
  with check(private.campus_access_ready() and college_id=private.current_user_college_id());
create policy campus_order_access on public.orders as restrictive for all to authenticated
  using(private.campus_access_ready() and college_id=private.current_user_college_id())
  with check(private.campus_access_ready() and college_id=private.current_user_college_id());
do $$ declare tab text; begin
  foreach tab in array array['wallets','transactions','order_messages','order_deliveries',
    'order_files','order_revision_requests','order_disputes','order_cancellation_requests','notifications'] loop
    execute format('create policy campus_account_ready on public.%I as restrictive for all to authenticated using (private.campus_access_ready()) with check (private.campus_access_ready())',tab);
  end loop;
end; $$;
create policy campus_storage_access on storage.objects as restrictive for all to authenticated
  using(private.campus_access_ready()) with check(private.campus_access_ready());

-- Signed-in users may edit presentation fields only, never enrollment or authority.
revoke all on public.users from anon,authenticated;
grant select on public.users to authenticated;
grant update(full_name,username,bio,profile_image,skills,updated_at) on public.users to authenticated;

-- Add only an enrollment guard to the reviewed routines. Abort on source drift
-- instead of overwriting an intervening change to payment/order logic.
do $guard$
declare expected record; routine oid; body text; definition text; guarded text;
begin
  for expected in select * from (values
    ('public.accept_delivered_order(uuid)','db6ad7b5c1454751de8c18eda17acbdb'),
    ('public.accept_order(uuid)','a7b49fce53c9be8fd892d98e2a4bb01a'),
    ('public.cancel_pending_order(uuid)','075cef84cc7c36c60d3a929e1a464b27'),
    ('public.decline_order(uuid)','5a167b0e9cafc944ab0404becc01351b'),
    ('public.delete_own_service(uuid)','9be2af2ac6f28c914baee0580acfb1fe'),
    ('public.place_order(uuid,text)','c7e8233c16c843dd5f9a243dd8d0814d'),
    ('public.raise_order_dispute(uuid,text)','0f780d1a70373866a3c155245a0e375b'),
    ('public.register_order_file(uuid,text,text,text)','3a6fce52ecd942d376aba1f45167f58c'),
    ('public.request_order_cancellation(uuid,text)','b0215ec6d8038db37060eae7ec2c8354'),
    ('public.request_order_revision(uuid,text)','301034b6d4ef0c5031ca76507c47b443'),
    ('public.resolve_order_dispute(uuid,text,text,integer)','ad49beb8fdeeea758e36bbb1c4afd5bb'),
    ('public.respond_to_order_cancellation(uuid,boolean)','99860b9ade2b0337461134e153d5f8c3'),
    ('public.send_order_message(uuid,text)','0428a6b6cb8214ec9ef35e85b3362e0f'),
    ('public.submit_order_delivery(uuid,text,text)','f3bbf81680ca4b56cfb27eccecf0b411')
  ) as reviewed(signature,body_hash) loop
    routine := to_regprocedure(expected.signature);
    select prosrc, pg_get_functiondef(oid) into body,definition from pg_proc where oid=routine;
    if routine is null or md5(body) is distinct from expected.body_hash then
      raise exception 'Function changed since review: %',expected.signature;
    end if;
    guarded := regexp_replace(body,E'(\\r?\\nbegin\\r?\\n)',E'\\1' || '  perform private.require_campus_access();' || chr(10),'i');
    if guarded=body then raise exception 'Guard insertion failed: %',expected.signature; end if;
    execute replace(definition,body,guarded);
    execute format('revoke all on function %s from public,anon',routine::regprocedure);
    execute format('grant execute on function %s to authenticated',routine::regprocedure);
  end loop;
end;
$guard$;

-- Cron executes as postgres. Browsers must not invoke global payment processors.
revoke execute on function public.process_pending_order_deadlines() from public,anon,authenticated;
revoke execute on function public.process_delivery_auto_releases() from public,anon,authenticated;
grant execute on function public.process_pending_order_deadlines() to service_role;
grant execute on function public.process_delivery_auto_releases() to service_role;
commit;
