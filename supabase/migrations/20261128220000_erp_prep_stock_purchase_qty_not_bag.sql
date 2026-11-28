-- Prep Stock ingredients: purchase_qty_base = purchase pack (Hotdog 0.5 kg),
-- NOT order_pack bag weight (5 kg). Also expose bag_* from order_pack.

create or replace function public.erp_prep_stock_catalog()
returns jsonb
language sql
stable
as $$
  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.sort_order, x.name_en, x.id), '[]'::jsonb)
  from (
    select
      p.id::text as id,
      coalesce(p.name_en, '') as name_en,
      coalesce(
        nullif(btrim(coalesce(p.names->>'ru', '')), ''),
        coalesce(m.name_ru, ''),
        ''
      ) as name_ru,
      coalesce(nullif(btrim(p.name_vn), ''), coalesce(m.name_vn, ''), '') as name_vn,
      coalesce(m.note, '') as note,
      coalesce(m.no_warehouse, false) as no_warehouse,
      coalesce(m.sort_order, p.staff_sort, 0) as sort_order,
      p.type as product_type,
      coalesce(p.base_unit, '') as base_unit,
      case
        when p.type = 'semi_finished' then coalesce(nullif(btrim(p.order_pack_type), ''), 'bag')
        else null
      end as pack_type,
      case
        when p.type = 'semi_finished'
          and p.order_pack_content_qty is not null
          and p.order_pack_content_qty > 1
          then round(p.order_pack_content_qty)::int
        else null
      end as pack_size,
      case
        when p.type = 'semi_finished'
          then coalesce(nullif(btrim(p.order_pack_content_unit), ''), 'pcs')
        else null
      end as pack_unit,
      -- Ingredient piece = purchase pack (0.5 kg), never the bag multiplier.
      case
        when p.type = 'semi_finished' then null
        else coalesce(nullif(btrim(pk.name), ''), nullif(btrim(k.label), ''), 'pack')
      end as purchase_pack_label,
      case
        when p.type = 'semi_finished' then null
        else k.qty_base
      end as purchase_qty_base,
      case
        when p.type = 'semi_finished' then null
        else coalesce(pk.unit, p.base_unit, 'kg')
      end as purchase_unit,
      -- Ingredient bag = order_pack_* (Hotdog: 1 bag = 5 kg).
      case
        when p.type = 'semi_finished' then null
        when p.order_pack_content_qty is not null and p.order_pack_content_qty > 0
          then coalesce(nullif(btrim(p.order_pack_type), ''), 'bag')
        else null
      end as bag_type,
      case
        when p.type = 'semi_finished' then null
        when p.order_pack_content_qty is not null and p.order_pack_content_qty > 0
          then p.order_pack_content_qty
        else null
      end as bag_qty_base,
      case
        when p.type = 'semi_finished' then null
        when p.order_pack_content_qty is not null and p.order_pack_content_qty > 0
          then coalesce(nullif(btrim(p.order_pack_content_unit), ''), p.base_unit, 'kg')
        else null
      end as bag_unit,
      p.staff_stock_alert_qty as stock_alert_qty
    from public.erp_products p
    left join public.erp_prep_stock_items m
      on m.id = p.id::text and m.archived_at is null
    left join lateral (
      select kk.*
      from public.erp_product_packs kk
      where kk.product_id = p.id
        and kk.archived_at is null
      order by kk.is_default desc, kk.label
      limit 1
    ) k on true
    left join public.erp_packs pk on pk.id = k.pack_id
    where coalesce(p.staff_listed, false) = true
      and p.archived_at is null
  ) x;
$$;
