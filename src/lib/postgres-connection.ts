import { getVercelOidcToken } from "@vercel/functions/oidc";
import { Pool } from "pg";

async function supabaseDatabasePassword() {
  const projectRef = process.env.SUPABASE_PROJECT_REF;
  if (!projectRef) throw new Error("Supabase is not connected to this Vercel project.");
  const oidcToken = await getVercelOidcToken();
  const response = await fetch(`https://api.vercel.com/v1/integrations/resources/${encodeURIComponent(projectRef)}/token?role=postgres`, {
    method: "POST", headers: { Authorization: `Bearer ${oidcToken}` }, cache: "no-store",
  });
  if (!response.ok) throw new Error(`Supabase database authorization failed (${response.status}).`);
  const result = await response.json() as { token?: string };
  if (!result.token) throw new Error("Supabase did not provide a database token.");
  return result.token;
}

export function createPostgresPool() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return new Pool({ connectionString: url, options: "-c search_path=exedra,public", max: 5, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  const host = process.env.POSTGRES_POOLER_HOST?.trim();
  const database = process.env.POSTGRES_DATABASE?.trim();
  const projectRef = process.env.SUPABASE_PROJECT_REF?.trim();
  if (!host || !database || !projectRef) {
    throw new Error("Connect the Supabase database integration to Vercel and redeploy Exedra.");
  }
  return new Pool({ host, port: 6543, database, user: `postgres.${projectRef}`, password: supabaseDatabasePassword,
    ssl: true, options: "-c search_path=exedra,public -c jit=true", max: 1, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
}
