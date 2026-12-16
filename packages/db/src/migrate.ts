import { readFile } from "node:fs/promises";
import { createDb } from "./client";

const sql = createDb();
if (!sql) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const schema = await readFile(new URL("../schema.sql", import.meta.url), "utf8");
await sql.unsafe(schema);
console.log("schema applied");
await sql.end();
