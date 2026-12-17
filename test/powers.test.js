const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../game/physics');

function round() {
  const game = new Game();
  game.launch();
  return game;
}

function advance(game, count) {
  for (let i = 0; i < count; i++) game.tick();
}

function catchDrop(game, power) {
  game.drops.push({power, x:game.paddle.x, y:game.paddle.y - Game.dropRadius});
  game.tick();
}

test('destroying a special brick releases its power at the center, with no effect until caught', () => {
  const game = round();
  const specials = game.bricks.filter(b => b.power);
  assert.equal(specials.length, 6);
  assert.equal(new Set(specials.map(b => b.row)).size, 6);
  assert.deepEqual(specials.map(b => b.power).sort(), ['fire','grow','pierce','shrink','triple','triple']);
  const target = game.bricks.find(b => b.row === 5 && b.power === 'triple');
  const x = target.x + target.w / 2;
  Object.assign(game.ball, { x, y:266, vx:0, vy:-400 });
  game.tick();
  assert.deepEqual(game.drops, [{x, y:target.y + target.h / 2, power:'triple'}]);
  assert.equal(game.balls.length, 1);
  game.move(x);
  advance(game, 470);
  assert.equal(game.drops.length, 0);
  assert.equal(game.balls.length, 3);
});

test('missing a drop leaves play unaffected', () => {
  const game = round();
  game.drops.push({power:'fire', x:30, y:game.paddle.y - 20});
  advance(game, 170);
  assert.equal(game.drops.length, 0);
  assert.equal(game.fire, 0);
  assert.equal(game.lives, 3);
});

test('each pickup triples the entire set, and only losing the last ball costs a life', () => {
  const game = round();
  catchDrop(game, 'triple');
  assert.equal(new Set(game.balls.map(b => b.vx)).size, 3);
  advance(game, 30);
  const originals = [...game.balls];
  catchDrop(game, 'triple');
  assert.equal(game.balls.length, 9);
  for (const original of originals) assert.ok(game.balls.includes(original));
  for (const b of game.balls.slice(1)) b.y = game.height + 20;
  game.tick();
  assert.equal(game.balls.length, 1);
  assert.equal(game.lives, 3);
  catchDrop(game,'pierce');
  catchDrop(game,'fire');
  game.ball.y = game.height + 20;
  game.tick();
  assert.equal(game.lives, 2);
  assert.equal(game.mode, 'ready');
  assert.equal(game.fire + game.pierce + game.shots.length, 0);
});

test('breakthrough clears consecutive bricks for every ball, preserving direction and wall bounces', () => {
  const game = round();
  game.balls = [72,156].map(x => ({x, y:266, vx:0, vy:-400}));
  catchDrop(game, 'pierce');
  advance(game, 140);
  assert.equal(game.bricks.length,48);
  for (const ball of game.balls) {
    assert.equal(ball.vy,-400);
    assert.equal(ball.vx,0);
  }
  advance(game, 20);
  assert.ok(game.balls.every(b => b.vy > 0));
  assert.equal(game.score,1200);
});

test('auto-fire aims from the paddle, releases special drops, and respects cooldown on refresh', () => {
  const game = round();
  const target = game.bricks.find(b => b.power === 'fire');
  game.bricks = game.bricks.filter(b => b.x !== target.x || b.y <= target.y);
  game.move(target.x + target.w / 2);
  catchDrop(game,'fire');
  assert.equal(game.shots[0].x,game.paddle.x);
  advance(game,120);
  assert.equal(game.score,100);
  assert.equal(game.shots.length,0);
  assert.equal(game.drops[0].power,'fire');
  game.move(490);
  catchDrop(game,'fire');
  assert.equal(game.fire,Game.duration - 1);
  advance(game,Game.fireInterval - 122);
  assert.equal(game.shots.length,0);
  game.tick();
  assert.equal(game.shots[0].x,490);
});

test('both timers freeze with drops and shots on pause, then expire after ten seconds of play', () => {
  const game = round();
  // Leave the firing lane empty so new drops cannot refresh either timer.
  game.bricks = game.bricks.filter(brick => brick.x < 200);
  Object.assign(game.ball,{x:400,y:400,vx:0,vy:0});
  game.drops.push({x:40, y:300, power:'triple'});
  game.collect('pierce');
  game.collect('fire');
  game.tick();
  game.pause();
  const frozen = JSON.stringify(game);
  advance(game,300);
  assert.equal(JSON.stringify(game), frozen);
  game.pause();
  advance(game,Game.duration - 2);
  assert.equal(game.fire,1);
  assert.equal(game.pierce,1);
  game.tick();
  assert.equal(game.fire + game.pierce,0);
  Object.assign(game.ball,{x:72,y:266,vy:-400});
  game.tick();
  assert.ok(game.ball.vy > 0);
});

for (const power of ['fire','pierce']) {
  test(power + ' can clear the final brick and trigger a single win', () => {
    const game = new Game();
    game.level = Game.levels.length;
    game.loadLevel();
    game.launch();
    const target = game.bricks[0];
    game.bricks = [target];
    game.move(target.x + target.w / 2);
    if (power === 'pierce') Object.assign(game.ball,{x:game.paddle.x,y:target.y+target.h+10,vx:0,vy:-400});
    catchDrop(game,power);
    advance(game,240);
    assert.equal(game.mode,'won');
    assert.equal(game.score,100);
    assert.equal(game.shots.length + game.drops.length,0);
    game.reset();
    assert.equal(game.balls.length,1);
    assert.equal(game.fire + game.pierce,0);
  });
}

for (const power of ['grow', 'shrink']) {
  test(power + ' changes the visible paddle, ball contacts and drop catch area together', () => {
    const game = round();
    catchDrop(game, power);
    const wide = power === 'grow';
    assert.ok(Math.abs(game.paddleWidth / Game.paddleWidth - (wide ? 1.5 : 2/3)) < 1e-10);
    const x = game.paddle.x + (wide ? 100 : 75);
    Object.assign(game.ball, { x, y:game.paddle.y - Game.radius, vx:0, vy:400 });
    game.drops.push({x, y:game.paddle.y, power:'pierce'});
    game.tick();
    assert.equal(game.ball.vy < 0, wide);
    assert.equal(game.pierce > 0, wide);
    game.move(-1);
    assert.equal(game.paddle.x,game.paddleWidth / 2);
    game.move(Game.width + 1);
    assert.equal(game.paddle.x,Game.width - game.paddleWidth / 2);
  });

  test(power + ' pauses, expires at ten seconds, and keeps the paddle inside the wall', () => {
    const game = round();
    Object.assign(game.ball,{x:400,y:400,vx:0,vy:0});
    catchDrop(game, power);
    game.move(0);
    game.pause();
    advance(game,120);
    assert.equal(game[power],Game.duration - 1);
    game.pause();
    advance(game,Game.duration - 2);
    assert.equal(game[power],1);
    game.tick();
    assert.equal(game.paddleWidth,Game.paddleWidth);
    assert.ok(game.paddle.x >= Game.paddleWidth / 2);
  });
}

test('size drops replace each other, preserve other effects and reset on a miss', () => {
  const game = round();
  catchDrop(game,'fire');
  catchDrop(game,'shrink');
  game.move(0);
  catchDrop(game,'grow');
  assert.equal(game.shrink,0);
  assert.equal(game.paddle.x,game.paddleWidth / 2);
  catchDrop(game,'shrink');
  assert.equal(game.grow,0);
  assert.ok(game.fire && game.shrink);
  game.ball.y = game.height + 20;
  game.tick();
  assert.equal(game.mode,'ready');
  assert.equal(game.paddleWidth,Game.paddleWidth);
  assert.equal(game.fire + game.shrink + game.grow,0);
});
