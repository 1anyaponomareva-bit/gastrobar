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
// Bag = 10 kg (order_pack); piece = purchase фасовка Pack (500 g)
const q = `
update public.erp_products p
   set order_pack_content_qty = 10,
       order_pack_content_unit = 'kg',
       order_pack_type = 'bag'
 where p.archived_at is null
   and p.name_en = 'Hotdog Sausage'
   and p.base_unit = 'kg'
 returning p.name_en, p.order_pack_type, p.order_pack_content_qty::float8, p.order_pack_content_unit;
`;

const r = spawnSync(
  psql,
  [
    "-h",
    env.SUPABASE_DB_HOST,
    "-p",
    env.SUPABASE_DB_PORT || "5432",
    "-U",
    env.SUPABASE_DB_USER || "postgres",
    "-d",
    env.SUPABASE_DB_NAME || "postgres",
    "-c",
    q,
  ],
  { encoding: "utf8", env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD }, timeout: 60000 },
);
process.stdout.write(r.stdout || "");
process.stderr.write(r.stderr || "");
process.exit(r.status || 0);
