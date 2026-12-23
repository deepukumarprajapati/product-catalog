#!/usr/bin/env node
// Usage: node scripts/db-snapshot.mjs export|import
// Exports catalog data (Postgres rows + uploaded media) into data/snapshot so it can be committed,
// and restores it into the local docker compose database after a fresh clone.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const snapshotDir = join(root, "data", "snapshot");
const sqlFile = join(snapshotDir, "db.sql");
const mediaSnapshot = join(snapshotDir, "storage", "tenants");
const mediaLive = join(root, "storage", "tenants");

const DB_USER = process.env.POSTGRES_USER ?? "atlas";
const DB_NAME = process.env.POSTGRES_DB ?? "atlas";

// Credentials and short-lived records never leave the machine they were created on.
const EXCLUDED_TABLES = ["Session", "AccessToken", "InviteToken", "PasswordReset", "JobRecord"];

function compose(args, options = {}) {
  const result = spawnSync("docker", ["compose", ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 512,
    ...options,
  });
  if (result.error) throw result.error;
  return result;
}

function psql(sql) {
  const result = compose(["exec", "-T", "postgres", "psql", "-U", DB_USER, "-d", DB_NAME, "-v", "ON_ERROR_STOP=1", "-q", "-At"], { input: sql });
  if (result.status !== 0) throw new Error(result.stderr || "psql failed");
  return result.stdout;
}

function waitForDatabase() {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const result = compose(["exec", "-T", "postgres", "pg_isready", "-U", DB_USER, "-d", DB_NAME]);
    if (result.status === 0) return;
    spawnSync(process.execPath, ["-e", "setTimeout(() => {}, 1000)"]);
  }
  throw new Error("Postgres is not reachable. Run `pnpm db:up` first.");
}

function exportSnapshot() {
  waitForDatabase();
  const args = ["exec", "-T", "postgres", "pg_dump", "-U", DB_USER, "-d", DB_NAME, "--data-only", "--column-inserts", "--no-owner", "--no-privileges", "--schema=public"];
  for (const table of EXCLUDED_TABLES) args.push(`--exclude-table-data="${table}"`);
  const result = compose(args);
  if (result.status !== 0) throw new Error(result.stderr || "pg_dump failed");

  const sql = result.stdout
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !line.startsWith("-- Dumped from") && !line.startsWith("-- Dumped by") && !line.startsWith("\\restrict") && !line.startsWith("\\unrestrict"))
    .join("\n");

  mkdirSync(snapshotDir, { recursive: true });
  writeFileSync(sqlFile, sql);

  rmSync(join(snapshotDir, "storage"), { recursive: true, force: true });
  if (existsSync(mediaLive)) cpSync(mediaLive, mediaSnapshot, { recursive: true });

  const counts = psql(
    `select string_agg(format('select %L, count(*) from %I', tablename, tablename), ' union all ' order by tablename) from pg_tables where schemaname = 'public'`,
  ).trim();
  const summary = psql(`${counts};`).trim().split("\n").filter((line) => !line.endsWith("|0"));
  console.log(`Snapshot written to ${sqlFile}`);
  console.log(summary.map((line) => `  ${line.replace("|", ": ")}`).join("\n"));
}

function importSnapshot() {
  if (!existsSync(sqlFile)) throw new Error(`No snapshot at ${sqlFile}. Run \`pnpm db:export\` on the source machine first.`);
  waitForDatabase();
  const tables = psql(`select string_agg(format('%I', tablename), ', ') from pg_tables where schemaname = 'public'`).trim();
  if (!tables) throw new Error("Database schema is missing. Run `pnpm db:migrate` first.");

  const sql = readFileSync(sqlFile, "utf8");
  psql(`begin;\nset session_replication_role = replica;\ntruncate ${tables} cascade;\n${sql}\nset session_replication_role = origin;\ncommit;\n`);

  if (existsSync(mediaSnapshot)) {
    rmSync(mediaLive, { recursive: true, force: true });
    cpSync(mediaSnapshot, mediaLive, { recursive: true });
  }
  console.log("Snapshot imported. Sign in again; sessions and API tokens are not part of the snapshot.");
}

const command = process.argv[2];
try {
  if (command === "export") exportSnapshot();
  else if (command === "import") importSnapshot();
  else {
    console.error("Usage: node scripts/db-snapshot.mjs export|import");
    process.exit(1);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
