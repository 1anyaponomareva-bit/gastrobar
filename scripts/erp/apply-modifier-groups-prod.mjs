import { existsSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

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
const files = [
  "supabase/migrations/20261204010000_erp_modifier_groups.sql",
  "supabase/migrations/20261204020000_erp_modifier_preference_explode.sql",
];

function runPsql(args) {
  return spawnSync(psql, args, {
    encoding: "utf8",
    env: { ...process.env, PGPASSWORD: env.SUPABASE_DB_PASSWORD },
    timeout: 180000,
  });
}

const baseArgs = [
  "-h",
  env.SUPABASE_DB_HOST,
  "-p",
  env.SUPABASE_DB_PORT || "5432",
  "-U",
  env.SUPABASE_DB_USER || "postgres",
  "-d",
  env.SUPABASE_DB_NAME || "postgres",
  "-v",
  "ON_ERROR_STOP=1",
];

for (const sqlFile of files) {
  console.log(`=== APPLY ${sqlFile} ===`);
  const r = runPsql([...baseArgs, "-f", sqlFile]);
  process.stdout.write(r.stdout || "");
  process.stderr.write(r.stderr || "");
  if (r.status) process.exit(r.status);
}

const verifySql = `
select to_regclass('public.erp_modifier_groups') as groups,
       to_regclass('public.erp_modifier_options') as options,
       to_regclass('public.erp_modifier_option_components') as components,
       to_regclass('public.erp_dish_modifier_groups') as dish_links,
       to_regclass('public.erp_dish_modifier_option_overrides') as overrides;

select proname
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in (
    'erp_save_modifier_group',
    'erp_archive_modifier_group',
    'erp_save_dish_modifier_links',
    'erp_validate_dish_modifier_selection',
    'erp_sales_bom_explode',
    'erp_modifier_selection_type',
    'erp_modifier_operation_type',
    'erp_modifier_rsp_cost_base'
  )
order by 1;

select count(*) as modifier_groups from public.erp_modifier_groups;
`;

const verifyPath = join("scripts", "erp", "_tmp-verify-modifier-groups.sql");
writeFileSync(verifyPath, verifySql, "utf8");
console.log("=== VERIFY ===");
const check = runPsql([...baseArgs, "-f", verifyPath]);
process.stdout.write(check.stdout || "");
process.stderr.write(check.stderr || "");
try {
  unlinkSync(verifyPath);
} catch {
  /* ignore */
}
process.exit(check.status || 0);
