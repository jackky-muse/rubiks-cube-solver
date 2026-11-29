// Test script: runs the solver on a set of cubes and reports per-cube move
// counts and total time. With no arguments it builds ten deterministic test
// cubes (random 16-18 move scrambles, the same distribution as the bounty)
// in a temp folder and solves those; with an input directory it solves that
// instead. With a manifest (practice/reference/manifest.json) it also prints
// the bounty score. Usage:
//   node test.mjs [input-dir] [manifest.json]
// It verifies every solution by replaying it on the input cube.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { Cube } from './main.ts';

const MOVE_INDEX = {
  U: 0, U2: 1, "U'": 2, R: 3, R2: 4, "R'": 5, F: 6, F2: 7, "F'": 8,
  D: 9, D2: 10, "D'": 11, L: 12, L2: 13, "L'": 14, B: 15, B2: 16, "B'": 17,
};
const SOLVED = 'UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB';

function makeTestCubes(dir) {
  // Deterministic pseudo-random scrambles, seed fixed so the test is stable.
  let seed = 20261129;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 1; i <= 10; i++) {
    const id = `i${String(i).padStart(3, '0')}`;
    const len = 16 + Math.floor(rnd() * 3);
    const moves = [];
    let last = 6;
    while (moves.length < len) {
      const f = Math.floor(rnd() * 6);
      if (last !== 6 && (f === last || f === last - 3)) continue;
      moves.push(f * 3 + Math.floor(rnd() * 3));
      last = f;
    }
    const cube = Cube.fromFacelets(SOLVED);
    for (const m of moves) cube.applyMove(m);
    mkdirSync(join(dir, id), { recursive: true });
    writeFileSync(join(dir, id, 'cube.txt'), cube.toFacelets() + '\n');
  }
}

const inputDir = process.argv[2] ?? join(tmpdir(), 'rubiks-test-input');
const manifestPath = process.argv[3];
if (!process.argv[2]) {
  rmSync(inputDir, { recursive: true, force: true });
  makeTestCubes(inputDir);
}
const outputDir = join(tmpdir(), 'rubiks-test-output');
rmSync(outputDir, { recursive: true, force: true });

const t0 = Date.now();
const run = spawnSync(process.execPath, ['main.ts'], {
  env: { ...process.env, MAKEFUN_INPUT_DIR: inputDir, MAKEFUN_OUTPUT_DIR: outputDir },
  encoding: 'utf8',
});
const totalMs = Date.now() - t0;
if (run.status !== 0) {
  console.error(run.stderr);
  process.exit(1);
}

// The solver's own stderr lines carry per-cube moves and node counts.
const lines = run.stderr.trim().split('\n').filter(Boolean);
let pars = null;
if (manifestPath && existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  pars = {};
  for (const inst of manifest.instances ?? []) pars[inst.id] = inst.key?.par ?? null;
}
let points = [];
for (const line of lines) {
  const m = line.match(/^(i\d+): (\d+) moves, (\d+) nodes/);
  if (!m) continue;
  const [, id, movesStr] = m;
  const moves = Number(movesStr);
  // Verify: replay the solution on the input cube; it must come out solved.
  const facelets = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
  const solution = readFileSync(join(outputDir, id, 'solution.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  const toks = solution.split(/\s+/).filter(Boolean);
  if (toks.length !== moves) { console.error(`${id}: move count mismatch (${toks.length} vs ${moves})`); process.exit(1); }
  for (const tok of toks) {
    if (!(tok in MOVE_INDEX)) { console.error(`${id}: bad move token ${tok}`); process.exit(1); }
    cube.applyMove(MOVE_INDEX[tok]);
  }
  if (!cube.isSolved()) { console.error(`${id}: solution does not solve the cube`); process.exit(1); }
  let extra = '';
  if (pars && pars[id] != null) {
    const pts = 200 + 800 * Math.min(1, pars[id] / moves) ** 2;
    points.push(pts);
    extra = `, ${pts.toFixed(1)} points (par ${pars[id]})`;
  }
  console.log(`${id}: ${moves} moves — verified solved${extra}`);
}
console.log(`total time: ${(totalMs / 1000).toFixed(2)} s for ${lines.length} cubes`);
if (points.length) {
  const mean = points.reduce((a, b) => a + b, 0) / points.length;
  console.log(`score: ${Math.round(1000 * mean)} (mean ${mean.toFixed(1)} points per cube)`);
}
console.log('all solutions verified');
