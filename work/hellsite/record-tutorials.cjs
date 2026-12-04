// Capture two winning performances per chamber at the game's simulation rate.
// The standalone HTML replays their controller inputs in the actual 3D room.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const chambers = new Map();
const runtime = {structuredClone};
runtime.window = runtime;
runtime.HellMiniStage = {register(room) { chambers.set(room.id, room); }};
const context = vm.createContext(runtime);
for (const name of ['minis.js', ...process.argv.slice(2)]) {
  const filename = path.join(__dirname, 'src', name);
  vm.runInContext(fs.readFileSync(filename, 'utf8'), context, {filename});
}
function keys(p = {}) {
  return (p.x < 0 ? 1 : p.x > 0 ? 2 : 0) | (p.y < 0 ? 4 : p.y > 0 ? 8 : 0)
    | (p.held ? 16 : 0) | (p.action ? 32 : 0);
}
function record(room, seed) {
  const game = runtime.HellMinis.create(room.id, {seed, silent:true});
  const variant = room.variant(game.checkpoint());
  const rows = [];
  for (let i = 0; i < Math.floor(room.duration * 60); i++) {
    const input = room.tutorial(game.checkpoint(), i);
    const a = keys(input.p1), b = keys(input.p2), last = rows.at(-1);
    if (last && last[1] === a && last[2] === b) last[0]++;
    else rows.push([1, a, b]);
    if (game.tick(1 / 60, input) === 'win') return {variant, seed, frames:i+1, keys:rows};
  }
}
const takes = {};
for (const room of chambers.values()) {
  const pair = [];
  for (let n = 1; n <= 64 && pair.length < 2; n++) {
    const take = record(room, Math.imul(n, 0x9e3779b1) >>> 0);
    if (take && pair.every(other => other.variant !== take.variant)) pair.push(take);
  }
  if (pair.length !== 2) throw Error('Two different successful tutorial layouts required for ' + room.id);
  takes[room.id] = pair;
}
process.stdout.write(JSON.stringify(takes));
