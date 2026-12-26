// The page: it takes the query, asks the proxy, and sends the query on only if the proxy agrees.
import { readCustomers, run, start } from './database.js';
import { decide } from './proxy.js';

const PGLITE = 'https://cdn.jsdelivr.net/npm/@electric-sql/pglite@0.6.4/dist/index.js';
const MAX_ROWS = 50;

const $ = (id) => document.getElementById(id);
let db = null;

/** The database is large, so the page gets it only when the first query needs it. */
async function getDatabase() {
  if (db) return db;
  show('Starting Postgres', 'The first time, the page downloads about 6 MB.');
  const { PGlite } = await import(PGLITE);
  db = await start(PGlite);
  return db;
}

async function send() {
  const sql = $('sql').value.trim();
  if (!sql) return;

  const { allow, reason } = decide(sql, $('rule').value);
  if (!allow) {
    fill($('answer'), []);
    finish(sql, 'REFUSED', `${reason} The database did not see this query.`);
    return;
  }

  const { result, why, rows, customers } = await run(await getDatabase(), sql);
  fill($('answer'), rows);
  showCustomers(customers);
  finish(sql, result, why);
}

async function reset() {
  fill($('answer'), []);
  await db?.close();
  db = null;
  showCustomers(await readCustomers(await getDatabase()));
  show('New database', 'The 3 customers are back.');
}

function finish(input, result, why) {
  show(result, why);
  // The labs site shows the query become the result. See "Demo messages" in docs/contract.md.
  parent.postMessage({ type: 'lab:become', input, result }, '*');
}

function show(result, why) {
  $('result').textContent = result;
  $('why').textContent = why;
}

function showCustomers(customers) {
  $('now').hidden = false;
  fill($('customers'), customers ?? []);
  if (!customers) $('customers').textContent = 'There is no customers table.';
}

/** Writes rows into a table. It uses textContent, so data from a query never runs as HTML. */
function fill(table, rows) {
  table.replaceChildren();
  if (rows.length === 0) return;
  const columns = Object.keys(rows[0]);
  const addRow = (tag, values) => {
    const row = table.appendChild(document.createElement('tr'));
    for (const value of values) row.appendChild(document.createElement(tag)).textContent = value;
  };
  addRow('th', columns);
  for (const row of rows.slice(0, MAX_ROWS)) addRow('td', columns.map((name) => String(row[name])));
}

/** Locks the buttons while an action runs, and shows an error instead of failing silently. */
async function busy(action) {
  const buttons = document.querySelectorAll('button');
  for (const button of buttons) button.disabled = true;
  try {
    await action();
  } catch (error) {
    show('The lab stopped', `${error.message}. Check your connection, then press Reset.`);
  } finally {
    for (const button of buttons) button.disabled = false;
  }
}

$('form').addEventListener('submit', (event) => {
  event.preventDefault();
  busy(send);
});
$('sql').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  $('form').requestSubmit();
});
$('reset').addEventListener('click', () => busy(reset));
