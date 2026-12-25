// Reads every labs/<slug>/lab.yaml, checks it, and writes the files that the
// site reads to dist/. See docs/contract.md for the format of the output.
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { parse } from 'yaml';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_URL = 'https://github.com/meshiaret/meshiaret-labs/tree/main/labs';
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REQUIRED_HEADINGS = ['Goal', 'Steps', 'Break it or change it'];

const schema = JSON.parse(await readFile(path.join(ROOT, 'schema/lab.schema.json'), 'utf8'));
const matchesSchema = new Ajv({ allErrors: true, strictRequired: false }).compile(schema);

/** Checks one lab folder. Returns its data and a list of the problems found. */
export async function readLab(dir) {
  const problems = [];

  let data;
  try {
    data = parse(await readFile(path.join(dir, 'lab.yaml'), 'utf8'));
  } catch (error) {
    return { problems: [`lab.yaml: ${error.message}`] };
  }

  if (!matchesSchema(data)) {
    for (const { instancePath, message, params } of matchesSchema.errors) {
      const detail = params.additionalProperty ?? params.allowedValues?.join(', ');
      problems.push(`lab.yaml: ${instancePath.slice(1)} ${message}${detail ? ` (${detail})` : ''}`);
    }
    return { problems };
  }

  if (!isRealDate(data.date)) problems.push(`lab.yaml: ${data.date} is not a real date`);
  if (data.demo && !data.demo.startsWith('https://') && !(await isFileInside(dir, data.demo))) {
    problems.push(`lab.yaml: demo must be an https:// URL or a file in the lab folder (${data.demo})`);
  }

  const readme = await readFile(path.join(dir, 'README.md'), 'utf8').catch(() => null);
  if (readme === null) {
    problems.push('README.md is missing');
  } else {
    const headings = readme.split(/\r?\n/).map((line) => line.trim());
    for (const heading of REQUIRED_HEADINGS) {
      if (!headings.includes(`## ${heading}`)) problems.push(`README.md: add the heading "## ${heading}"`);
    }
  }

  return { data, problems };
}

/** Checks all the labs and returns the content of index.json. Throws if a lab has a problem. */
export async function buildIndex(labsDir) {
  const entries = await readdir(labsDir, { withFileTypes: true });
  const slugs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  const labs = [];
  const problems = [];
  for (const slug of slugs) {
    const lab = await readLab(path.join(labsDir, slug));
    if (!SLUG.test(slug)) lab.problems.push('use lowercase letters, numbers and hyphens in the folder name');
    problems.push(...lab.problems.map((problem) => `labs/${slug}: ${problem}`));
    if (lab.problems.length === 0) labs.push(toEntry(slug, lab.data));
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));

  // Newest first. The slug decides when two labs have the same date.
  labs.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  return { version: 1, labs };
}

function toEntry(slug, { title, summary, from, to, date, tags, runs, demo, command, musings }) {
  return {
    slug,
    title,
    summary,
    from: from ?? null,
    to: to ?? null,
    date,
    tags,
    runs,
    demo: demo && !demo.startsWith('https://') ? path.posix.join('labs', slug, demo) : (demo ?? null),
    command: command ?? null,
    musings: musings ?? null,
    readme: `labs/${slug}/README.md`,
    source: `${SOURCE_URL}/${slug}`,
  };
}

function isRealDate(text) {
  const date = new Date(`${text}T00:00:00Z`);
  // JavaScript changes 2026-02-30 to 2 March, so compare the result with the input.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

async function isFileInside(dir, relativePath) {
  const target = path.resolve(dir, relativePath);
  if (!target.startsWith(path.resolve(dir) + path.sep)) return false;
  return stat(target).then((info) => info.isFile(), () => false);
}

async function main() {
  const labsDir = path.join(ROOT, 'labs');
  const distDir = path.join(ROOT, 'dist');

  const index = await buildIndex(labsDir);
  await rm(distDir, { recursive: true, force: true });
  await mkdir(distDir);
  await writeFile(path.join(distDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
  await cp(labsDir, path.join(distDir, 'labs'), { recursive: true });
  console.log(`Wrote dist/index.json with ${index.labs.length} lab(s).`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
