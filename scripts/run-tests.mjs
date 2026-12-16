import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

/* Runs compiled tests with the built-in node:test runner. Test files are passed
   explicitly so behaviour is identical on every supported Node version (glob semantics differ). */
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const testDir = join(root, '.test-build', 'test');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (name.endsWith('.test.js')) out.push(p);
  }
  return out;
}

const files = walk(testDir).sort();
if (files.length === 0) {
  console.error('no test files found');
  process.exit(1);
}
const compact = process.argv.includes('--compact');
if (compact) {
  /* Compact mode: show only failing test names and the summary counters. */
  const out = spawnSync(process.execPath, ['--test', ...files], { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  const text = (out.stdout ?? '') + (out.stderr ?? '');
  const failMark = String.fromCharCode(0x2716);
  const infoMark = String.fromCharCode(0x2139);
  const counters = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo'];
  const lines = text.split('\n').filter((l) => {
    const t = l.trimStart();
    return t.startsWith(failMark) || t.startsWith('not ok') || counters.some((c) => l.startsWith(`${infoMark} ${c} `)) || l.includes('SKIPPED');
  });
  console.log(lines.join('\n'));
  process.exit(out.status ?? 1);
}
if (process.argv.includes('--coverage')) {
  /* Coverage mode (npm run coverage): Node's built-in coverage, no extra dependency. Source maps map the
     compiled .test-build files back to src/*.ts, and only src/ is measured. Only modules that a test
     loads are measured (src/bin.ts and src/index.ts are entry points that no test imports). The numbers are
     reported, never gated. Needs Node 22 or later. Writes coverage/lcov.info and coverage/coverage-summary.json. */
  const covDir = join(root, 'coverage');
  mkdirSync(covDir, { recursive: true });
  const lcovPath = join(covDir, 'lcov.info');
  const res = spawnSync(
    process.execPath,
    [
      '--test',
      '--experimental-test-coverage',
      '--enable-source-maps',
      /* Measure src/ only (Node 22 would otherwise also count the test files). Node 24 matches the source-mapped
         path, Node 22 the compiled path, and a glob ** does not enter the dot directory .test-build. */
      '--test-coverage-include=**/src/**',
      '--test-coverage-include=**/.test-build/src/**',
      /* A checkout under a directory named src (for example ~/src/ReadmeProof) would otherwise also match
         node_modules, whose source maps point at files that do not exist locally. */
      '--test-coverage-exclude=**/node_modules/**',
      '--test-reporter=spec',
      '--test-reporter-destination=stdout',
      '--test-reporter=lcov',
      `--test-reporter-destination=${lcovPath}`,
      ...files,
    ],
    { stdio: 'inherit', cwd: root },
  );
  if (res.status !== 0 || !existsSync(lcovPath)) process.exit(res.status || 1);
  const total = { lines: [0, 0], branches: [0, 0], functions: [0, 0] };
  const keys = { LF: ['lines', 1], LH: ['lines', 0], BRF: ['branches', 1], BRH: ['branches', 0], FNF: ['functions', 1], FNH: ['functions', 0] };
  let measured = 0;
  for (const line of readFileSync(lcovPath, 'utf8').split('\n')) {
    if (line.startsWith('SF:')) measured++;
    const m = /^([A-Z]+):(\d+)$/.exec(line.trim());
    const k = m && keys[m[1]];
    if (k) total[k[0]][k[1]] += Number(m[2]);
  }
  const summary = { files: measured };
  for (const [name, [covered, all]] of Object.entries(total)) {
    summary[name] = { covered, total: all, pct: all === 0 ? null : Math.round((covered / all) * 10000) / 100 };
  }
  writeFileSync(join(covDir, 'coverage-summary.json'), JSON.stringify(summary, null, 2) + '\n');
  console.log(`\ncoverage of ${measured} source files (from coverage/lcov.info):`);
  for (const name of ['lines', 'branches', 'functions']) {
    const s = summary[name];
    console.log(`  ${name.padEnd(9)} ${s.covered}/${s.total} (${s.pct}%)`);
  }
  process.exit(0);
}
const res = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit', cwd: root });
process.exit(res.status ?? 1);
