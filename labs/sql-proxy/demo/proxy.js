// The proxy. It gets the text of a query and says yes or no. It never talks to the database.

const BAD_WORDS = ['DROP', 'DELETE', 'UPDATE'];

/** Each rule returns the reason why it refuses the query, or null to let it through. */
export const RULES = {
  none: () => null,

  // A list of what is bad. Everything else goes through.
  block: (sql) => {
    const word = BAD_WORDS.find((bad) => sql.includes(bad));
    return word ? `The proxy found the word ${word}.` : null;
  },

  // A list of what is good. Everything else is refused.
  select: (sql) => (/^\s*select\b/i.test(sql) ? null : 'The query does not start with SELECT.'),
};

export function decide(sql, rule) {
  const reason = RULES[rule](sql);
  return { allow: reason === null, reason };
}
