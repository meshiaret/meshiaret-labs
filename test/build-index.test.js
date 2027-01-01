import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeEach, afterEach, test } from 'node:test';
import { buildIndex } from '../scripts/build-index.js';

const TEMPLATE = path.resolve(import.meta.dirname, '../template');
let labsDir;

beforeEach(async () => { labsDir = await mkdtemp(path.join(tmpdir(), 'labs-')); });
afterEach(() => rm(labsDir, { recursive: true }));

/** Adds a copy of the template, with some fields of lab.yaml changed. */
async function addLab(slug, changes = {}) {
  const dir = path.join(labsDir, slug);
  await cp(TEMPLATE, dir, { recursive: true });
  const lab = {
    title: 'T', summary: 'S', date: '2026-01-01', tags: ['sql'], runs: 'local', command: 'node main.js', ...changes,
  };
  // JSON is valid YAML, and JSON.stringify leaves out undefined fields.
  await writeFile(path.join(dir, 'lab.yaml'), JSON.stringify(lab));
  return dir;
}

test('a repo with no labs gives an empty list', async () => {
  assert.deepEqual(await buildIndex(labsDir), { version: 1, labs: [] });
});

test('the template is a valid lab', async () => {
  await cp(TEMPLATE, path.join(labsDir, 'my-lab'), { recursive: true });
  const { labs } = await buildIndex(labsDir);
  assert.deepEqual(labs[0], {
    slug: 'my-lab',
    title: 'Name of the lab',
    summary: 'One sentence that tells a visitor what they will do.',
    from: null,
    to: null,
    date: '2026-01-01',
    tags: ['example-tag'],
    runs: 'local',
    demo: null,
    command: 'node main.js',
    musings: null,
    readme: 'labs/my-lab/README.md',
    source: 'https://github.com/meshiaret/meshiaret-labs/tree/main/labs/my-lab',
  });
});

test('the browser template is a valid lab', async () => {
  await cp(path.resolve(import.meta.dirname, '../template-browser'), path.join(labsDir, 'my-lab'), { recursive: true });
  const { labs } = await buildIndex(labsDir);
  assert.equal(labs[0].runs, 'browser');
  assert.equal(labs[0].demo, 'labs/my-lab/demo/index.html');
});

test('the newest lab is first', async () => {
  await addLab('old', { date: '2026-01-01' });
  await addLab('new', { date: '2026-03-01' });
  const { labs } = await buildIndex(labsDir);
  assert.deepEqual(labs.map((lab) => lab.slug), ['new', 'old']);
});

test('a demo can be a file in the lab folder or an https URL', async () => {
  const dir = await addLab('file', { runs: 'browser', command: undefined, demo: 'demo/index.html' });
  await mkdir(path.join(dir, 'demo'));
  await writeFile(path.join(dir, 'demo/index.html'), '');
  await addLab('url', { runs: 'browser', command: undefined, demo: 'https://example.com/' });
  const { labs } = await buildIndex(labsDir);
  assert.deepEqual(labs.map((lab) => lab.demo), ['labs/file/demo/index.html', 'https://example.com/']);
});

test('a lab can say what goes in and what comes out', async () => {
  await addLab('session', { from: 'A password', to: 'a session' });
  const { labs } = await buildIndex(labsDir);
  assert.equal(labs[0].from, 'A password');
  assert.equal(labs[0].to, 'a session');
});

test('musings accepts the new host and the old host', async () => {
  await addLab('new-host', { musings: 'https://musings.ngwenya.dev/a-post' });
  await addLab('old-host', { musings: 'https://musings.meshiaret.com/a-post' });
  const { labs } = await buildIndex(labsDir);
  assert.deepEqual(
    labs.map((lab) => lab.musings).sort(),
    ['https://musings.meshiaret.com/a-post', 'https://musings.ngwenya.dev/a-post'],
  );
});

for (const [name, changes, message] of [
  ['a missing title', { title: undefined }, /title/],
  ['an unknown field', { tagz: ['sql'] }, /tagz/],
  ['a tag with capitals', { tags: ['SQL'] }, /tags\/0/],
  ['a date that does not exist', { date: '2026-02-30' }, /not a real date/],
  ['a browser lab with no demo', { runs: 'browser' }, /demo/],
  ['a docker lab with no command', { runs: 'docker', command: undefined }, /command/],
  ['a demo file that does not exist', { demo: 'nothing.html' }, /demo must be/],
  ['from without to', { from: 'A password' }, /to/],
  ['to without from', { to: 'a session' }, /from/],
  ['a demo outside the lab folder', { demo: '../../package.json' }, /demo must be/],
  ['a musings URL on another host', { musings: 'https://example.com/a-post' }, /musings/],
]) {
  test(`${name} stops the build`, async () => {
    await addLab('bad', changes);
    await assert.rejects(buildIndex(labsDir), message);
  });
}

test('a README with no "Break it or change it" task stops the build', async () => {
  const dir = await addLab('bad');
  await writeFile(path.join(dir, 'README.md'), '## Goal\n\n## Steps\n');
  await assert.rejects(buildIndex(labsDir), /Break it or change it/);
});

test('one error message names every lab that has a problem', async () => {
  await addLab('bad-one', { title: undefined });
  await addLab('Bad_Two');
  await assert.rejects(buildIndex(labsDir), /labs\/bad-one[^]*labs\/Bad_Two|labs\/Bad_Two[^]*labs\/bad-one/);
});
