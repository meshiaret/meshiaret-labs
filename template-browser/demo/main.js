// The page: it takes the input, runs the experiment, and shows the result.
import { run } from './experiment.js';

const $ = (id) => document.getElementById(id);

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const input = $('input').value;
  const { result, why } = await run(input);

  // textContent, and not innerHTML, so that the input of a visitor never runs as HTML.
  $('result').textContent = result;
  $('why').textContent = why;

  // The labs site shows the input become the result. See "Demo messages" in docs/contract.md.
  parent.postMessage({ type: 'lab:become', input, result }, '*');
});
