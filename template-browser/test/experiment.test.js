import assert from 'node:assert/strict';
import { test } from 'node:test';
import { run } from '../demo/experiment.js';

// Test each result that the README promises, the "Break it or change it" task included.
test('something becomes something else', () => {
  assert.equal(run('Something').result, 'SOMETHING');
});

test('nothing stays nothing', () => {
  assert.equal(run(' ').result, 'Nothing');
});
