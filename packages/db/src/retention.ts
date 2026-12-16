import { createDb } from "./client";

const sql = createDb();
if (!sql) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

// Chat logs are kept 30 days, analytics 90 days. Run daily via cron.
const deleted = await sql`
  delete from messages where created_at < now() - interval '30 days'
  returning id
`;
await sql`delete from analytics_events where created_at < now() - interval '90 days'`;
await sql`delete from games where started_at < now() - interval '90 days' and ended_at is not null`;
console.log(`retention: deleted ${deleted.length} messages`);
await sql.end();
