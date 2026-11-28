import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

function loadEnvFile(path) {
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, "utf8").split(/\n/)) {
    const m = line.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

const env = { ...loadEnvFile(".env.db.local"), ...process.env };
const psql = process.env.PSQL_PATH || "C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe";
const sqlFile = "supabase/migrations/20261128220000_erp_prep_stock_purchase_qty_not_bag.sql";

const r = spawnSync(
  psql,
  [
    "-h", env.SUPABASE_DB_HOST,
    "-p", env.SUPABASE_DB_PORT || "5432",
    "-U", env.SUPABASE_DB_USER || "postgres",
    "-d", env.SUPABASE_DB_NAME || "postgres",
    "-v", "ON_ERROR_STOP=1",
    "-f", sqlFile,
  ],
  { encoding: "utf8", env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD }, timeout: 120000 },
);
process.stdout.write(r.stdout || "");
process.stderr.write(r.stderr || "");
if (r.status) process.exit(r.status);

const check = spawnSync(
  psql,
  [
    "-h", env.SUPABASE_DB_HOST,
    "-p", env.SUPABASE_DB_PORT || "5432",
    "-U", env.SUPABASE_DB_USER || "postgres",
    "-d", env.SUPABASE_DB_NAME || "postgres",
    "-c",
    `select elem->>'name_en' as name,
            elem->>'purchase_qty_base' as piece,
            elem->>'bag_qty_base' as bag,
            elem->>'purchase_pack_label' as pack_label,
            elem->>'bag_type' as bag_type
       from jsonb_array_elements(public.erp_prep_stock_catalog()) elem
      where elem->>'name_en' = 'Hotdog Sausage';`,
  ],
  { encoding: "utf8", env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD }, timeout: 60000 },
);
process.stdout.write(check.stdout || "");
process.stderr.write(check.stderr || "");
process.exit(check.status || 0);
