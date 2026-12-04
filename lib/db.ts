// One tiny query interface, two backends:
// hosted Postgres when DATABASE_URL is set, embedded Postgres (PGlite) otherwise.
type Query = <T = any>(sql: string, params?: any[]) => Promise<T[]>;

const SCHEMA = [
  `create table if not exists users (
     id text primary key, name text not null, email text not null unique)`,
  `create table if not exists documents (
     id uuid primary key, owner_id text not null references users(id),
     title text not null, content text not null,
     version int not null default 1,
     updated_at timestamptz not null default now())`,
  `create table if not exists shares (
     document_id uuid not null references documents(id) on delete cascade,
     user_id text not null references users(id),
     primary key (document_id, user_id))`,
  `insert into users (id, name, email) values
     ('alice', 'Alice', 'alice@example.com'),
     ('bob', 'Bob', 'bob@example.com'),
     ('carol', 'Carol', 'carol@example.com')
   on conflict do nothing`,
];

async function connect(): Promise<Query> {
  let query: Query;
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import('postgres');
    // prepare:false is required by Supabase's transaction pooler
    const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
    query = async (text, params = []) => (await sql.unsafe(text, params)) as any;
  } else {
    if (process.env.VERCEL) throw new Error('DATABASE_URL is not set');
    const { PGlite } = await import('@electric-sql/pglite');
    const db = new PGlite(process.env.PGLITE_DIR || './.data');
    query = async (text, params = []) => (await db.query(text, params)).rows as any;
  }
  for (const statement of SCHEMA) await query(statement);
  return query;
}

const globals = globalThis as unknown as { __db?: Promise<Query> };

export const db: Query = async (sql, params) => {
  globals.__db ??= connect().catch((error) => {
    globals.__db = undefined; // allow a retry on the next request
    throw error;
  });
  return (await globals.__db)(sql, params);
};
