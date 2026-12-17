const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../game/physics');

function secondLevel() {
  const game = new Game();
  game.launch();
  game.lives = 1;
  game.collect('grow');
  game.collect('triple');
  for (const brick of [...game.bricks]) game.hitBrick(brick);
  assert.equal(game.mode,'cleared');
  game.nextLevel();
  assert.equal(game.level,2);
  assert.equal(game.lives,3);
  assert.equal(game.balls.length,1);
  assert.equal(game.grow,0);
  assert.equal(game.drops.length,0);
  assert.equal(game.score,6000);
  game.launch();
  return game;
}

function steelOnly() {
  const game = secondLevel();
  const brick = game.bricks.find(b => b.steel);
  game.bricks = [brick];
  return {game, brick, x:brick.x+brick.w/2, y:brick.y+brick.h+Game.radius};
}

test('steel bounces a ball five times and only awards points on destruction', () => {
  const {game,brick,x,y} = steelOnly();
  for (let i=1;i<=5;i++) {
    Object.assign(game.ball,{x,y,vx:0,vy:-450});
    game.tick();
    assert.ok(game.ball.vy > 0);
    assert.equal(brick.hits,5-i);
    assert.equal(game.bricks.length,i<5 ? 1 : 0);
    assert.equal(game.score,i<5 ? 6000 : 6100);
    assert.equal(game.mode,i<5 ? 'playing' : 'cleared');
  }
});

test('each shot counts once and the fifth can finish the level', () => {
  const {game,brick,x} = steelOnly();
  for (let i=1;i<=5;i++) {
    game.shots.push({x,y:brick.y+brick.h+1});
    game.tick();
    assert.equal(game.shots.length,0);
    assert.equal(brick.hits,5-i);
  }
  assert.equal(game.mode,'cleared');
});

test('piercing balls each damage steel once per pass, including the return trip', () => {
  const {game,brick,x,y} = steelOnly();
  game.collect('pierce');
  game.balls = [x-6,x+6].map(x => ({x,y,vx:0,vy:-480}));
  for (let i=0;i<30;i++) game.tick();
  assert.equal(brick.hits,3);
  assert.ok(game.balls.every(b => b.vy < 0));
  for (let i=0;i<130;i++) game.tick();
  assert.equal(brick.hits,1);
  assert.ok(game.balls.every(b => b.vy > 0));
});

test('piercing can expire inside a brick without causing a second hit', () => {
  const {game,brick,x,y} = steelOnly();
  game.pierce = 2;
  Object.assign(game.ball,{x,y,vx:0,vy:-480});
  for (let i=0;i<30;i++) game.tick();
  assert.equal(brick.hits,4);
  assert.equal(game.ball.vy,-480);
});

test('steel damage persists across lives and retry restores level two and its starting score', () => {
  const game = secondLevel();
  const brick = game.bricks.find(b => b.steel);
  game.hitBrick(brick);
  game.hitBrick(game.bricks.find(b => !b.steel));
  for (let i=0;i<3;i++) {
    game.launch();
    game.ball.y = game.height + 20;
    game.tick();
    assert.equal(brick.hits,4);
    assert.equal(game.score,6100);
  }
  assert.equal(game.mode,'lost');
  game.loadLevel();
  assert.equal(game.level,2);
  assert.equal(game.score,6000);
  assert.equal(game.lives,3);
  assert.equal(game.bricks.filter(b => b.hits === 5).length,3);
});
