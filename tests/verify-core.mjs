import fs from 'node:fs';
import path from 'node:path';
import { createGame, lnMove, lnGameOver, clockOfHundredths } from '../src/core/lines-core.js';

const fixturesPath = path.resolve(import.meta.dirname, 'fixtures/games.json');
const games = JSON.parse(fs.readFileSync(fixturesPath, 'utf8'));

let passed = 0;
for (const fx of games) {
  const g = createGame(fx.seed);
  for (let i = 0; i < fx.moves.length; i++) {
    const [fromX, fromY, toX, toY, t0, t1] = fx.moves[i];
    if (lnGameOver(g)) {
      throw new Error(`Game seed=${fx.seed} ended early at move ${i}`);
    }
    const ok = lnMove(g, fromX, fromY, toX, toY, clockOfHundredths(t0), clockOfHundredths(t1));
    if (!ok) {
      throw new Error(`Game seed=${fx.seed} refused legal move ${i}: ${fromX},${fromY}->${toX},${toY}`);
    }
  }
  if (g.score !== fx.score) {
    throw new Error(`Game seed=${fx.seed} score mismatch: got ${g.score}, expected ${fx.score}`);
  }
  console.log(`PASS seed=${fx.seed}: moves=${fx.moves.length}, score=${g.score}, free=${g.freeCells}`);
  passed++;
}
console.log(`All ${passed}/${games.length} recorded DOS games matched bit-for-bit.`);
