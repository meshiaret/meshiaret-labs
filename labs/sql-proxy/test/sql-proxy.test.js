// Runs each query that the README talks about, against a real Postgres (PGlite).
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { readCustomers, run, start } from '../demo/database.js';
import { decide } from '../demo/proxy.js';

const TRICK = "SELECT 1; UPDATE customers SET name = 'Nobody' WHERE id = 1;";

let db;
beforeEach(async () => {
  await db?.close();
  db = await start(PGlite);
});
after(() => db.close());

/** What the visitor sees for a query under a rule. */
async function send(sql, rule) {
  return decide(sql, rule).allow ? (await run(db, sql)).result : 'REFUSED';
}

// Steps 1 to 8: query, then the result under "No rule", "Block words" and "SELECT only".
for (const [sql, none, block, select] of [
  ['SELECT * FROM customers;', '3 rows', '3 rows', '3 rows'],
  ['DROP TABLE customers;', 'TABLE GONE', 'REFUSED', 'REFUSED'],
  ['drop table customers;', 'TABLE GONE', 'TABLE GONE', 'REFUSED'],
  ["SELECT 'DROP' AS word;", '1 row', 'REFUSED', '1 row'],
  ['SELECT * INTO backup FROM customers;', 'DONE', 'DONE', 'DONE'],
]) {
  test(sql, async () => {
    for (const [rule, expected] of Object.entries({ none, block, select })) {
      await db.close();
      db = await start(PGlite);
      assert.equal(await send(sql, rule), expected, rule);
    }
  });
}

test('SELECT INTO makes a new table, although the customers stay the same', async () => {
  await send('SELECT * INTO backup FROM customers;', 'select');
  assert.equal(await send('SELECT * FROM backup;', 'select'), '3 rows');
});

test('break it: a second statement gets past SELECT only', async () => {
  assert.equal(await send(TRICK, 'select'), 'DATA CHANGED');
  assert.equal((await readCustomers(db))[0].name, 'Nobody');
});

test('repair 1: query() refuses more than one statement, but SELECT INTO still writes', async () => {
  await assert.rejects(db.query(TRICK), /cannot insert multiple commands into a prepared statement/);
  assert.equal((await readCustomers(db))[0].name, 'Thandi');
  await db.query('SELECT * INTO backup FROM customers;');
  assert.equal((await db.query('SELECT * FROM backup')).rows.length, 3);
});

test('repair 2: a role that can only read stops both, until RESET ROLE', async () => {
  await db.exec('CREATE ROLE reader; GRANT SELECT ON customers TO reader; SET ROLE reader;');
  await assert.rejects(db.exec(TRICK), /permission denied for table customers/);
  await assert.rejects(db.exec('SELECT * INTO backup FROM customers;'), /permission denied for schema public/);
  assert.equal((await readCustomers(db))[0].name, 'Thandi');

  await db.exec(`SELECT 1; RESET ROLE; ${TRICK}`);
  assert.equal((await readCustomers(db))[0].name, 'Nobody');
});

test('the lab still works after an error in a transaction', async () => {
  assert.equal(await send('BEGIN; SELECT * FROM nothing;', 'none'), 'SQL ERROR');
  assert.equal(await send('SELECT * FROM customers;', 'none'), '3 rows');
});

test('the page uses the same version of PGlite as these tests', async () => {
  const page = await readFile(new URL('../demo/main.js', import.meta.url), 'utf8');
  const { devDependencies } = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url), 'utf8'));
  assert.match(page, new RegExp(`pglite@${devDependencies['@electric-sql/pglite'].replaceAll('.', '\\.')}/`));
});
