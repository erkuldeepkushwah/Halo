import assert from 'node:assert/strict';
import { createDuelBot } from '../src/components/games/ludo/duelBot.ts';

const ai = createDuelBot();
const seats = ['yellow','red'].map(color => ({color, isHuman: color === 'yellow',
  tokens: [0,1,2,3].map(id => ({color,id,step:0}))}));
const [player, bot] = seats.map(s => s.tokens);
function move(token, roll) {
  token.step += roll;
  ai.afterMove(seats, token, roll);
}
for (const n of [6,5,4,6]) {
  assert.equal(ai.choose(seats,n),bot[0]);
  move(bot[0], n);
}
player[0].step = 24;
move(player[0],2);
assert.equal(ai.choose(seats,2),bot[0]);
move(player[0],5);
assert.equal(ai.choose(seats,6),bot[0]);
assert.equal(ai.choose(seats,3),bot[1]);
move(bot[1],3);
move(player[0],3);
assert.equal(ai.choose(seats,5),bot[0]); // protected star
move(player[0],6);
assert.equal(ai.choose(seats,4),bot[1]); // 11 behind
move(player[0],1);
assert.equal(ai.choose(seats,4),bot[0]); // 12 behind
player[1].step=25;
move(player[1],6);
assert.equal(ai.choose(seats,2),bot[1]);
player[1].step=0;
move(bot[1],2);
assert.equal(ai.choose(seats,2),bot[0]);
bot[0].step=55;
assert.equal(ai.choose(seats,3),bot[1]);
assert.equal(ai.choose(seats,1),bot[0]);
move(bot[0],1);
assert.equal(ai.choose(seats,1),bot[1]);
