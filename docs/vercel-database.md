# Exedra cloud database

Vercel Functions have a read-only application filesystem. Exedra uses a local SQLite file for development, but production records must use managed PostgreSQL. The app uses `DATABASE_URL` when it is set and keeps SQLite for local development when it is not.

## Connect the production database

1. In Supabase, open **Connect** for `Exedra_LTO` and copy the **Transaction pooler** connection string. Use that pooler for Vercel serverless functions; do not use the direct IPv6-only connection.
2. In Vercel, add the connection string as the private `DATABASE_URL` environment variable for Production and Preview. Never use a `NEXT_PUBLIC_` name.
3. Redeploy after the variable is available. Exedra’s server connects over PostgreSQL and keeps tables in its private `exedra` schema.
4. If the cloud database is empty, open Exedra once and complete the first administrator setup.

Do not set `EXEDRA_DATA_DIR=/tmp` in production. Vercel temporary files are not shared between function instances and do not persist.

## Move existing local records

The migration script copies staff account records (including salted password hashes), workspace records, and audit history. It does not copy active login sessions or failed-login counters. The destination must be an empty Exedra database; the script stops rather than replacing records already there.

For local migration, put the same **Transaction pooler** connection string in the ignored `.env.local` file as `DATABASE_URL`, then run `npm run db:migrate:sqlite`. This sends local staff and learning records to the connected Supabase project. Confirm that the destination project is the intended private Exedra database before running it. Staff will need to sign in again after migration.

Keep `.exedra-data/workspace.sqlite` as a private backup until the cloud database has been checked. Never commit `.env.local`, `DATABASE_URL`, or the SQLite database.
