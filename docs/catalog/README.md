# GASTROFOOD EN ↔ VN catalog lookup

Source of truth: live Supabase tables `public.erp_products` and `public.erp_dishes`.

| Field | Language |
| --- | --- |
| `name_en` | English |
| `name_vn` | Vietnamese |

## Files here

- `gastrofood-en-vn-products.csv` — all products (ingredients, packaging, preps, …)
- `gastrofood-en-vn-dishes.csv` — menu tech cards / dishes
- `gastrofood-en-vn-lookup.json` — live-only EN→VN maps + counts

Offline snapshot (may lag live): `.erp-menu-backup/before-2026-11-06T21-04-37-434Z.json` → `products[].name_en` / `products[].name_vn`.

Do not invent Vietnamese names. Empty `name_vn` means unknown, not “copy English”.
