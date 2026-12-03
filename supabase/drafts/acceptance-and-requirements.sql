-- NOT APPLIED. Prepared against the live trigger and processor definitions.
-- Requires separate explicit owner approval; not part of service lifecycle approval.
-- Applies to NEW orders only. Existing deadlines and financial records unchanged.
begin;
create or replace function private.set_order_acceptance_deadline()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'pending_acceptance' then
    new.acceptance_deadline := now() + interval '4 days';
  end if;
  return new;
end;
$$;
-- Historical trigger name; confirm it exists and is the only deadline setter.
drop trigger if exists set_five_day_acceptance_deadline on public.orders;
create trigger set_four_day_acceptance_deadline before insert on public.orders
  for each row execute function private.set_order_acceptance_deadline();
revoke all on function private.set_order_acceptance_deadline() from public,anon,authenticated;

create function private.validate_new_order_requirements()
returns trigger language plpgsql set search_path = '' as $$
declare word_count integer;
begin
  select count(*) into word_count
  from regexp_split_to_table(coalesce(new.requirements_text,''), '[[:space:]]+') as words(word)
  where word <> '';
  if length(trim(coalesce(new.requirements_text,''))) > 5000
     or word_count < 50 then
    raise exception 'Requirements must contain at least 50 words and at most 5000 characters.';
  end if;
  return new;
end;
$$;
revoke all on function private.validate_new_order_requirements() from public,anon,authenticated;
create trigger validate_new_order_requirements before insert on public.orders
  for each row execute function private.validate_new_order_requirements();
-- Confirm place_order propagates failure so its wallet/transaction changes roll back.
-- Existing scheduler should process pending deadlines; do not replay historical SQL.
-- Only notification/system-message wording changes below; settlement logic is retained.
CREATE OR REPLACE FUNCTION public.process_pending_order_deadlines()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_order public.orders%rowtype;
  v_buyer_wallet public.wallets%rowtype;
  v_expired_count integer := 0;
begin
  -- Send one reminder when fewer than 24 hours remain.
  for v_order in
    select orders.*
    from public.orders as orders
    where orders.status = 'pending_acceptance'
      and orders.escrow_status = 'held'
      and orders.acceptance_deadline > now()
      and orders.acceptance_deadline <= now() + interval '24 hours'
  loop
    perform private.create_notification(
      v_order.seller_id,
      v_order.id,
      'order_expiry_reminder',
      'Order expires within 24 hours',
      'Accept or decline "' || v_order.service_title ||
        '" before the acceptance deadline shown on the order.',
      'order:' || v_order.id::text || ':seller-expiry-reminder'
    );
  end loop;


  -- Expire overdue orders one at a time, safely and atomically.
  for v_order in
    select orders.*
    from public.orders as orders
    where orders.status = 'pending_acceptance'
      and orders.escrow_status = 'held'
      and orders.acceptance_deadline <= now()
    order by orders.acceptance_deadline
    for update skip locked
  loop
    begin
      select wallets.*
      into v_buyer_wallet
      from public.wallets as wallets
      where wallets.user_id = v_order.buyer_id
      for update;

      if not found then
        raise exception 'Buyer wallet not found for order %.', v_order.id;
      end if;

      if v_buyer_wallet.escrow_tokens < v_order.amount_tokens then
        raise exception
          'Escrow balance is inconsistent for order %.',
          v_order.id;
      end if;


      update public.wallets
      set
        escrow_tokens = escrow_tokens - v_order.amount_tokens,
        available_tokens = available_tokens + v_order.amount_tokens,
        updated_at = now()
      where user_id = v_order.buyer_id;


      update public.orders
      set
        status = 'expired',
        escrow_status = 'refunded',
        expired_at = now(),
        auto_release_at = null,
        updated_at = now()
      where id = v_order.id
        and status = 'pending_acceptance'
        and escrow_status = 'held';


      if not found then
        -- Another transaction processed the order first.
        continue;
      end if;


      insert into public.transactions (
        user_id,
        order_id,
        type,
        amount_tokens,
        balance_after,
        description
      )
      values (
        v_order.buyer_id,
        v_order.id,
        'order_refund',
        v_order.amount_tokens,
        v_buyer_wallet.available_tokens + v_order.amount_tokens,
        'Automatic refund after seller acceptance period expired for "' ||
          v_order.service_title || '"'
      );


      insert into public.order_messages (
        order_id,
        sender_id,
        message,
        message_type
      )
      values (
        v_order.id,
        v_order.buyer_id,
        'The seller did not respond before the acceptance deadline. ' ||
          'The order expired and the buyer received a full refund.',
        'system'
      );


      perform private.create_notification(
        v_order.buyer_id,
        v_order.id,
        'order_expired_refunded',
        'Order expired and refunded',
        'The seller did not accept "' || v_order.service_title ||
          '" before the acceptance deadline. ' || v_order.amount_tokens ||
          ' tokens were returned to your wallet.',
        'order:' || v_order.id::text || ':buyer-expired'
      );


      perform private.create_notification(
        v_order.seller_id,
        v_order.id,
        'order_expired',
        'Order expired',
        'You did not accept or decline "' || v_order.service_title ||
          '" before the acceptance deadline. The buyer was refunded.',
        'order:' || v_order.id::text || ':seller-expired'
      );


      v_expired_count := v_expired_count + 1;

    exception
      when others then
        raise warning
          'Could not expire order %: %',
          v_order.id,
          sqlerrm;
    end;
  end loop;

  return v_expired_count;
end;
$function$
;

CREATE OR REPLACE FUNCTION private.notify_order_events()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  begin
    if tg_op = 'INSERT' then
      perform private.create_notification(
        new.seller_id,
        new.id,
        'new_order',
        'New order received',
        'A buyer placed an order for "' || new.service_title ||
          '". Review the requirements and respond before the acceptance deadline shown on the order.',
        'order:' || new.id::text || ':seller-new-order'
      );

      return new;
    end if;


    if old.status is distinct from new.status then

      if new.status = 'active' then
        perform private.create_notification(
          new.buyer_id,
          new.id,
          'order_accepted',
          'Order accepted',
          'The seller accepted "' || new.service_title ||
            '". Work is now in progress.',
          'order:' || new.id::text || ':buyer-accepted'
        );


      elsif new.status = 'declined' then
        perform private.create_notification(
          new.buyer_id,
          new.id,
          'order_declined',
          'Order declined and refunded',
          'The seller declined "' || new.service_title ||
            '". ' || new.amount_tokens ||
            ' tokens were returned to your wallet.',
          'order:' || new.id::text || ':buyer-declined'
        );


      elsif new.status = 'cancelled' then
        perform private.create_notification(
          new.buyer_id,
          new.id,
          'order_cancelled_refunded',
          'Order cancelled and refunded',
          '"' || new.service_title ||
            '" was cancelled. ' || new.amount_tokens ||
            ' tokens were returned to the buyer.',
          'order:' || new.id::text || ':buyer-cancelled'
        );

        perform private.create_notification(
          new.seller_id,
          new.id,
          'order_cancelled',
          'Order cancelled',
          '"' || new.service_title ||
            '" was cancelled and the buyer was refunded.',
          'order:' || new.id::text || ':seller-cancelled'
        );


      elsif new.status = 'completed' then
        if new.completion_method = 'auto_release' then
          perform private.create_notification(
            new.buyer_id,
            new.id,
            'order_auto_completed',
            'Order automatically completed',
            'The three-day review period for "' || new.service_title ||
              '" ended without a revision request or dispute. Payment was released to the seller.',
            'order:' || new.id::text || ':buyer-completed'
          );

          perform private.create_notification(
            new.seller_id,
            new.id,
            'payment_auto_released',
            'Payment automatically released',
            'The three-day buyer review period for "' || new.service_title ||
              '" ended. ' || new.amount_tokens ||
              ' tokens were added to your wallet.',
            'order:' || new.id::text || ':seller-payment'
          );
        else
          perform private.create_notification(
            new.buyer_id,
            new.id,
            'order_completed',
            'Order completed',
            'You accepted the delivery for "' || new.service_title ||
              '". The payment was released to the seller.',
            'order:' || new.id::text || ':buyer-completed'
          );

          perform private.create_notification(
            new.seller_id,
            new.id,
            'payment_received',
            'Payment received',
            'The buyer accepted "' || new.service_title ||
              '". ' || new.amount_tokens ||
              ' tokens were added to your wallet.',
            'order:' || new.id::text || ':seller-payment'
          );
        end if;
      end if;
    end if;

  exception
    when others then
      raise warning
        'SkillShetra order notification failed for order %: %',
        coalesce(new.id, old.id),
        sqlerrm;
  end;

  return new;
end;
$function$
;
commit;
