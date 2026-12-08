import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const migrationDir = path.join(root, "migrations");
const schema = await readFile(path.join(root, "schema.sql"), "utf8");
const files = (await readdir(migrationDir))
  .filter(name => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
  .sort();

if (files.length === 0) throw new Error("No numbered SQL migrations were found.");

function tableColumns(block) {
  return block.split("\n")
    .map(line => line.trim())
    .filter(line => line && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\b/i.test(line))
    .map(line => line.match(/^([a-zA-Z0-9_]+)\s+/)?.[1])
    .filter(Boolean);
}

function tableDefinitions(sql) {
  const tables = new Map();
  for (const match of sql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-zA-Z0-9_]+)\s*\(([\s\S]*?)\n\);/gi)) {
    tables.set(match[1], new Set(tableColumns(match[2])));
  }
  return tables;
}

function indexNames(sql) {
  return new Set([...sql.matchAll(/CREATE INDEX IF NOT EXISTS\s+([a-zA-Z0-9_]+)/gi)].map(match => match[1]));
}

const canonicalTables = tableDefinitions(schema);
const canonicalIndexes = indexNames(schema);
const migratedTables = new Map();
const migratedIndexes = new Set();

for (let index = 0; index < files.length; index += 1) {
  const expected = String(index + 1).padStart(4, "0");
  if (!files[index].startsWith(expected + "_")) {
    throw new Error("Migration sequence gap: expected " + expected + "_*.sql, found " + files[index]);
  }

  const sql = await readFile(path.join(migrationDir, files[index]), "utf8");

  for (const [table, columns] of tableDefinitions(sql)) {
    if (!canonicalTables.has(table)) {
      throw new Error(files[index] + " creates " + table + ", but canonical schema.sql does not.");
    }
    const accumulated = migratedTables.get(table) ?? new Set();
    for (const column of columns) accumulated.add(column);
    migratedTables.set(table, accumulated);
  }

  for (const match of sql.matchAll(/CREATE INDEX IF NOT EXISTS\s+([a-zA-Z0-9_]+)/gi)) {
    const indexName = match[1];
    if (!canonicalIndexes.has(indexName)) {
      throw new Error(files[index] + " creates index " + indexName + ", but canonical schema.sql does not.");
    }
    migratedIndexes.add(indexName);
  }

  for (const match of sql.matchAll(/ALTER TABLE\s+([a-zA-Z0-9_]+)\s+ADD COLUMN\s+([a-zA-Z0-9_]+)/gi)) {
    const table = match[1];
    const column = match[2];
    const canonical = canonicalTables.get(table);
    if (!canonical || !canonical.has(column)) {
      throw new Error(files[index] + " adds " + table + "." + column + ", but canonical schema.sql is missing it.");
    }
    const accumulated = migratedTables.get(table) ?? new Set();
    accumulated.add(column);
    migratedTables.set(table, accumulated);
  }
}

// Check in both directions: migrations must not add unknown structures, and
// the canonical bootstrap schema must not silently contain structures that a
// fresh database would never receive from the ordered migrations.
for (const [table, columns] of canonicalTables) {
  const migrated = migratedTables.get(table);
  if (!migrated) {
    throw new Error("Canonical table " + table + " is missing from the migration history.");
  }
  for (const column of columns) {
    if (!migrated.has(column)) {
      throw new Error("Canonical column " + table + "." + column + " is missing from the migration history.");
    }
  }
}

for (const indexName of canonicalIndexes) {
  if (!migratedIndexes.has(indexName)) {
    throw new Error("Canonical index " + indexName + " is missing from the migration history.");
  }
}

console.log(
  "Schema consistency passed: " + files.length + " ordered migrations, " +
  canonicalTables.size + " tables, " + canonicalIndexes.size +
  " indexes, and all canonical columns match the migration history."
);
