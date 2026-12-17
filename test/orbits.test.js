const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../game/physics');

function reactor() {
  const game = new Game();
  game.level = 3;
  game.entryScore = 11500;
  game.loadLevel();
  game.launch();
  return game;
}

test('counter-rotating rings leave the core fixed and freeze on pause', () => {
  const game = reactor();
  const [outer,inner] = game.rings.map(ring => game.bricks.find(b => b.ring === ring));
  const core = game.bricks.find(b => b.steel && !b.ring);
  const initial = {...core};
  const y = outer.y;
  assert.equal(inner.y, y);
  assert.equal(game.bricks.filter(b => b.ring).length,40);
  assert.equal(game.bricks.filter(b => b.ring && b.steel).length,4);
  for (let i=0;i<60;i++) game.tick();
  assert.ok(outer.y > y && inner.y < y);
  assert.deepEqual(core, initial);
  game.pause();
  const frozen = JSON.stringify(game);
  for (let i=0;i<60;i++) game.tick();
  assert.equal(JSON.stringify(game),frozen);
  game.pause();
  game.tick();
  assert.notEqual(JSON.stringify(game),frozen);
  game.loadLevel();
  assert.equal(game.orbitTime,0);
  assert.equal(game.score,11500);
});

test('the rings stay in bounds and clear of each other and the core', () => {
  const game = reactor();
  const moving = game.bricks.filter(b=>b.ring);
  // Sample the full 17s × 12s combined cycle at 24 frames per second.
  for (let frame=0;frame<17*12*24;frame++) {
    game.orbitTime = frame/24;
    game.positionRings();
    for (const b of moving) {
      assert.ok(b.x >= 0 && b.x+b.w <= Game.width);
      assert.ok(b.y >= 0 && b.y+b.h+Game.radius <= game.brickZone);
      for (const other of game.bricks) {
        if (b === other) continue;
        if (Math.abs(b.x-other.x) < b.w && Math.abs(b.y-other.y) < b.h) {
          assert.fail('Overlapping bricks at '+game.orbitTime+'s');
        }
      }
    }
  }
});

test('a moving steel edge can overtake a ball and bounce it away', () => {
  const game = reactor();
  const steel = game.bricks.find(b => b.ring && b.steel && b.phase === 0);
  game.bricks = [steel];
  // The lower edge advances at ~55 units/s. The ball drifts down at only 15.
  Object.assign(game.ball,{
    x:steel.x+steel.w/2, y:steel.y+steel.h+Game.radius+0.05, vx:450, vy:15
  });
  game.tick();
  assert.equal(steel.hits,4);
  assert.ok(game.ball.vy > steel.vy);
  assert.ok(Math.abs(Math.hypot(game.ball.vx,game.ball.vy)-game.speed)<1e-8);
  for (let i=0;i<6;i++) game.tick();
  assert.equal(steel.hits,4);
});

test('a shot releases a drop at the current position of a moving brick', () => {
  const game = reactor();
  const special = game.bricks.find(b=>b.ring && b.power);
  const startX = special.x;
  game.orbitTime = 3;
  game.positionRings();
  assert.ok(Math.abs(special.x-startX)>special.w);
  game.shots.push({x:special.x+special.w/2,y:special.y+special.h+1});
  game.tick();
  assert.equal(game.shots.length,0);
  assert.ok(!game.bricks.includes(special));
  assert.deepEqual(game.drops, [{
    power:special.power, x:special.x+special.w/2, y:special.y+special.h/2
  }]);
  assert.equal(game.score,11600);
});

test('moving steel requires five separate hits to win the final level', () => {
  const game = reactor();
  const steel = game.bricks.find(b=>b.steel && b.ring);
  game.bricks = [steel];
  for (let hits=4;hits>=0;hits--) {
    Object.assign(game.ball,{
      x:steel.x+steel.w/2, y:steel.y+steel.h+Game.radius, vx:0, vy:-500
    });
    game.tick();
    assert.equal(steel.hits,hits);
    assert.equal(game.mode, hits ? 'playing' : 'won');
  }
  assert.equal(game.score,11600);
  assert.equal(game.bricks.length,0);
});
