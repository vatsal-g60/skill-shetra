-- READ ONLY. Catalog inspection; no account passwords, tokens, or row data.
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='public'
  and table_name in ('services','orders','order_disputes','users','colleges','wallets')
order by table_name,ordinal_position;

select conrelid::regclass as table_name,conname,pg_get_constraintdef(oid) as definition
from pg_constraint where conrelid in ('public.services'::regclass,'public.orders'::regclass,
  'public.order_disputes'::regclass,'public.users'::regclass,'public.colleges'::regclass)
  or confrelid='public.services'::regclass;

select schemaname,tablename,policyname,roles,cmd,qual,with_check from pg_policies
where schemaname in ('public','storage') order by schemaname,tablename,policyname;

select event_object_schema,event_object_table,trigger_name,action_timing,event_manipulation,action_statement
from information_schema.triggers where event_object_schema in ('public','auth');

select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) as arguments,
  pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','private') and p.prokind='f'
  and p.proname in ('place_order','handle_new_auth_user','set_order_acceptance_deadline',
    'process_pending_order_deadlines','process_delivered_order_auto_release',
    'resolve_order_dispute','delete_own_service');

select grantee,table_name,privilege_type from information_schema.role_table_grants
where table_schema='public' and grantee in ('anon','authenticated') order by table_name,grantee;
select grantee,table_name,column_name,privilege_type from information_schema.column_privileges
where table_schema='public' and grantee in ('anon','authenticated') order by table_name,column_name;
