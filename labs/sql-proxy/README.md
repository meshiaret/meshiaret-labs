# SQL proxy

A proxy sits between a user and a database. It reads each query, and it lets the query through or refuses it. In this lab you test two rules for that decision.

**[Open the demo](https://meshiaret.github.io/meshiaret-labs/labs/sql-proxy/demo/index.html)**

## Goal

After this lab, you can look at a rule for SQL queries and predict which queries it stops, which it lets through, and why.

## Before you start

- You must know `SELECT`, `UPDATE` and `DROP TABLE`.
- You need only a browser. When you send the first query, the page downloads a real Postgres database ([PGlite](https://pglite.dev), approximately 6 MB) and runs it in the page.
- The customers are not real people, and only your browser has them. Press **Reset** to get a new database.
- The proxy here is a JavaScript function. A real proxy is a server, but it must make the same decision.

To run the demo on your computer, start a web server in the lab folder, for example `npx http-server demo`.

## Steps

1. Keep the rule on **No rule**. Send `SELECT * FROM customers;`. You must see 3 customers.
2. Send `DROP TABLE customers;`. You must see `TABLE GONE`. Press **Reset**.
3. Set the rule to **Block words**. This rule refuses a query that contains `DROP`, `DELETE` or `UPDATE`. Send the query from step 2 again. You must see `REFUSED`.
4. Make a table with four columns: query, your prediction, what the proxy did, what the database did.
5. Put these queries in the table. Write all the predictions before you send the first query. Press **Reset** after each one.
   - `drop table customers;`
   - `SELECT 'DROP' AS word;`
   - `SELECT * INTO backup FROM customers;`
6. Look at the lines where your prediction was wrong. Was the rule too strict, or not strict enough? Can one rule be both?
7. Set the rule to **SELECT only**. This rule refuses each query that does not start with `SELECT`. Send the queries from step 5 again.
8. Compare the two rules. One is a list of what is bad. The other is a list of what is good. Which list is easier to complete?

<details>
<summary>Show the results of steps 5 and 7</summary>

| Query | Block words | SELECT only |
|---|---|---|
| `drop table customers;` | `TABLE GONE` | `REFUSED` |
| `SELECT 'DROP' AS word;` | `REFUSED` | `1 row` |
| `SELECT * INTO backup FROM customers;` | `DONE` | `DONE` |

- **Block words** looks for capital letters, but SQL does not need them. The rule is not strict enough. It also refuses a harmless query that only contains the word `DROP`. Thus, the rule is too strict at the same time.
- `SELECT ... INTO` makes a new table. Before you press **Reset**, send `SELECT * FROM backup;` to see it. A query that starts with `SELECT` can write.

</details>

## Break it or change it

**The task:** Set the rule to **SELECT only**. Change the name of one customer through the proxy. Do not change the rule.

**Predict first:** Is this possible? Write yes or no, and one reason, before you send a query.

## Hint

The rule reads how the text starts. What decides where a query ends?

## Check your prediction

<details>
<summary>Show what happens</summary>

Yes, it is possible. Send this:

```sql
SELECT 1; UPDATE customers SET name = 'Nobody' WHERE id = 1;
```

You see `DATA CHANGED`, and customer 1 is now `Nobody`.

The proxy sees one text that starts with `SELECT`. Postgres sees two statements, because a semicolon ends a statement. It runs both.

</details>

## Why this works

<details>
<summary>Show the reason, and two repairs</summary>

**The idea:** the proxy and the database read the same text, but they do not read it in the same way. The proxy looks at letters. The database parses SQL. Each difference between the two readers is a hole.

**Repair 1: send only one statement.** PGlite has two functions. `exec()` sends the text as it is, and this demo uses it. `query()` uses a prepared statement, which can hold only one statement. With `query()`, Postgres refuses the trick: `cannot insert multiple commands into a prepared statement`. But `SELECT * INTO backup FROM customers;` still writes, because it is one statement.

**Repair 2: take the right to write away in the database.** With a role that can only read, Postgres refuses both queries: `permission denied`. This repair does not depend on how the proxy reads the text. The user must log in as that role. If the proxy only uses `SET ROLE`, the text `RESET ROLE;` gives the old role back.

Use the proxy to stop mistakes, and use the rights in the database as the last wall. Also close each path that goes around the proxy. In this demo, you can open the developer tools and call the database directly.

The [tests of this lab](test/sql-proxy.test.js) run each of these queries on Postgres.

</details>
