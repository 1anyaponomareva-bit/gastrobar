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
const sqlFile = "supabase/migrations/20261130120000_erp_production_multi_output.sql";

if (!env.SUPABASE_DB_HOST || !env.SUPABASE_DB_PASSWORD) {
  console.error("Missing SUPABASE_DB_HOST / SUPABASE_DB_PASSWORD in .env.db.local");
  process.exit(1);
}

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
  { encoding: "utf8", env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD }, timeout: 180000 },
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
    `select
       (select count(*) from information_schema.columns where table_schema='public' and table_name='erp_documents' and column_name in ('cost_alloc_mode','waste_qty','waste_reason')) as doc_cols,
       (select count(*) from information_schema.columns where table_schema='public' and table_name='erp_document_lines' and column_name in ('line_kind','cost_share_pct')) as line_cols,
       (select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='erp_post_document' limit 1) as post_fn;`,
  ],
  { encoding: "utf8", env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD }, timeout: 60000 },
);
process.stdout.write(check.stdout || "");
process.stderr.write(check.stderr || "");
process.exit(check.status || 0);
