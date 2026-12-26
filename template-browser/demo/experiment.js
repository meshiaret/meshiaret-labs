// The experiment. Text goes in, and it becomes something else.
// Keep this function free of page code, so that a test can run it without a browser.

export function run(input) {
  if (!input.trim()) return { result: 'Nothing', why: 'You put nothing in, so nothing comes out.' };
  return { result: input.toUpperCase(), why: 'Replace this with your experiment, and say why the result occurs.' };
}
