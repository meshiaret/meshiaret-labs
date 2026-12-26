// The database. It runs whatever text the proxy lets through, and reports what happened.

const SEED = `
  CREATE TABLE customers (id int PRIMARY KEY, name text, email text);
  INSERT INTO customers VALUES
    (1, 'Thandi', 'thandi@example.com'),
    (2, 'Sam', 'sam@example.com'),
    (3, 'Rudo', 'rudo@example.com');
`;
const UNDEFINED_TABLE = '42P01';

/** Starts a new database in memory, with 3 customers. */
export async function start(PGlite) {
  const db = new PGlite();
  await db.exec(SEED);
  return db;
}

/** The rows of the customers table, or null if the table is gone. */
export async function readCustomers(db) {
  try {
    return (await db.query('SELECT id, name, email FROM public.customers ORDER BY id')).rows;
  } catch (error) {
    if (error.code === UNDEFINED_TABLE) return null;
    throw error;
  }
}
/** Runs the text and compares the customers before and after, so that no change stays hidden. */
export async function run(db, sql) {
  const before = await readCustomers(db);

  let answers;
  try {
    // exec() sends the text as it is, like psql does. This choice matters for the break-it task.
    answers = await db.exec(sql);
  } catch (error) {
    // An error can leave a transaction open, and then no other query works.
    await db.exec('ROLLBACK');
    const customers = await readCustomers(db);
    return { result: 'SQL ERROR', why: `The database said: ${error.message}`, rows: [], customers };
  }

  const customers = await readCustomers(db);
  const rows = answers.findLast((answer) => answer.fields.length > 0)?.rows ?? [];
  return { ...describe(before, customers, rows), rows, customers };
}

function describe(before, after, rows) {
  if (before && !after) return { result: 'TABLE GONE', why: 'The customers table is not there now.' };
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    return { result: 'DATA CHANGED', why: 'The customers table is different now.' };
  }
  if (rows.length === 0) return { result: 'DONE', why: 'The database ran it and sent back no rows.' };
  return {
    result: rows.length === 1 ? '1 row' : `${rows.length} rows`,
    why: 'The database answered. The customers table is the same as before.',
  };
}
