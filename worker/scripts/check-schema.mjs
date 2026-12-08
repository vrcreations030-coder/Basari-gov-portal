import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const migrationDir = path.join(root, "migrations");
const schema = await readFile(path.join(root, "schema.sql"), "utf8");
const files = (await readdir(migrationDir))
  .filter(name => /^\\d{4}_[a-z0-9_]+\\.sql$/.test(name))
  .sort();

if (files.length === 0) throw new Error("No numbered SQL migrations were found.");

function tableColumns(block) {
  return block.split("\\n")
    .map(line => line.trim())
    .filter(line => line && !/^(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)\\b/i.test(line))
    .map(line => line.match(/^([a-zA-Z0-9_]+)\\s+/)?.[1])
    .filter(Boolean);
}

for (let index = 0; index < files.length; index += 1) {
  const expected = String(index + 1).padStart(4, "0");
  if (!files[index].startsWith(expected + "_")) {
    throw new Error("Migration sequence gap: expected " + expected + "_*.sql, found " + files[index]);
  }

  const sql = await readFile(path.join(migrationDir, files[index]), "utf8");

  for (const match of sql.matchAll(/CREATE TABLE IF NOT EXISTS\\s+([a-zA-Z0-9_]+)\\s*\\(([\\s\\S]*?)\\n\\);/gi)) {
    const table = match[1];
    const canonical = schema.match(new RegExp(
      "CREATE TABLE IF NOT EXISTS " + table + "\\\\s*\\\\(([\\\\s\\\\S]*?)\\\\n\\\\);", "i"
    ));
    if (!canonical) {
      throw new Error(files[index] + " creates " + table + ", but canonical schema.sql does not.");
    }
    const canonicalColumns = new Set(tableColumns(canonical[1]));
    for (const column of tableColumns(match[2])) {
      if (!canonicalColumns.has(column)) {
        throw new Error(files[index] + " creates " + table + "." + column + ", but canonical schema.sql is missing it.");
      }
    }
  }

  for (const match of sql.matchAll(/CREATE INDEX IF NOT EXISTS\\s+([a-zA-Z0-9_]+)/gi)) {
    const indexName = match[1];
    if (!schema.includes("CREATE INDEX IF NOT EXISTS " + indexName + " ")) {
      throw new Error(files[index] + " creates index " + indexName + ", but canonical schema.sql does not.");
    }
  }

  for (const match of sql.matchAll(/ALTER TABLE\\s+([a-zA-Z0-9_]+)\\s+ADD COLUMN\\s+([a-zA-Z0-9_]+)/gi)) {
    const table = match[1];
    const column = match[2];
    const tableBlock = schema.match(new RegExp(
      "CREATE TABLE IF NOT EXISTS " + table + "\\\\s*\\\\(([\\\\s\\\\S]*?)\\\\n\\\\);", "i"
    ));
    if (!tableBlock || !new RegExp("(?:^|\\\\n)\\\\s*" + column + "\\\\s+", "i").test(tableBlock[1])) {
      throw new Error(files[index] + " adds " + table + "." + column + ", but canonical schema.sql is missing it.");
    }
  }
}

console.log("Schema consistency passed: " + files.length + " ordered migrations and their table columns match canonical schema.sql.");
