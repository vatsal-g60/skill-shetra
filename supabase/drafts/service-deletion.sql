-- APPLIED on 27 November 2026 (Asia/Calcutta). Do not run this draft again.
-- Migration record: ../migrations/20261126193248_service_archive_and_safe_deletion.sql
-- Requires explicit owner approval for this service-lifecycle update.
-- Verified: orders is the only FK consumer of services; place_order takes FOR SHARE;
-- orders/disputes are read-only for authenticated clients; service RLS scopes access.
-- This migration enables capabilities; it does not delete or archive any listing.
begin;

-- Abort on schema drift rather than silently removing an unexpected relationship.
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_constraint
    where conrelid='public.orders'::regclass and confrelid='public.services'::regclass
      and conname='orders_service_id_fkey' and confdeltype='r'
  ) or (select count(*) from pg_catalog.pg_constraint
    where confrelid='public.services'::regclass and contype='f') <> 1 then
    raise exception 'Service references changed; review the migration again.';
  end if;
end;
$$;

-- Archiving stops new purchases; existing orders keep their own records and actions.
drop trigger prevent_service_archive_with_orders on public.services;

alter table public.orders add column service_snapshot jsonb;
alter table public.orders alter column service_id drop not null;
alter table public.orders drop constraint orders_service_id_fkey;
alter table public.orders add constraint orders_service_id_fkey
  foreign key (service_id) references public.services(id) on delete set null;

create or replace function private.preserve_service_order_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.orders where service_id=old.id
      and (status not in ('completed','resolved','cancelled','declined','expired')
        or escrow_status='held')) then
    raise exception 'Resolve every order before deleting this service.';
  end if;
  if exists (select 1 from public.order_disputes d join public.orders o on o.id=d.order_id
      where o.service_id=old.id and d.status='open') then
    raise exception 'Resolve every dispute before deleting this service.';
  end if;
  update public.orders set service_snapshot=jsonb_build_object(
    'id',old.id,'title',old.title,'description',old.description,'category',old.category,
    'seller_id',old.seller_id,'college_id',old.college_id,
    'price_tokens',old.price_tokens,'delivery_days',old.delivery_days,
    'revisions_allowed',old.revisions_allowed
  ) where service_id=old.id;
  return old;
end;
$$;
revoke all on function private.preserve_service_order_history() from public,anon,authenticated;
create trigger preserve_service_order_history before delete on public.services
  for each row execute function private.preserve_service_order_history();

create function public.delete_own_service(p_service_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare service public.services%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in required.'; end if;
  select * into service from public.services where id=p_service_id for update;
  if not found or service.seller_id is distinct from auth.uid() then
    raise exception 'Only the seller can delete this service.';
  end if;
  delete from public.services where id=p_service_id;
end;
$$;
revoke all on function public.delete_own_service(uuid) from public,anon,authenticated;
grant execute on function public.delete_own_service(uuid) to authenticated;
revoke delete on public.services from public,anon,authenticated;
-- These browser roles do not need bulk deletion or trigger creation privileges.
-- TRUNCATE does not run row deletion guards, so remove that bypass explicitly.
revoke truncate, trigger, references on public.services from public,anon,authenticated;
revoke update (service_snapshot) on public.orders from public,anon,authenticated;
-- No direct browser UPDATE privilege exists on orders. Existing SELECT/RLS remains.
commit;
