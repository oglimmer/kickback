const test = require('node:test');
const assert = require('node:assert/strict');
const Game = require('../game/physics');

test('paddle stays within the walls and carries the ball until launch', () => {
  const game = new Game();
  game.move(-200);
  assert.equal(game.paddle.x, Game.paddleWidth / 2);
  assert.equal(game.ball.x, game.paddle.x);
  game.move(1100);
  assert.equal(game.paddle.x, Game.width - Game.paddleWidth / 2);
  game.launch();
  const x = game.ball.x;
  game.move(100);
  assert.equal(game.ball.x, x);
  game.tick();
  assert.ok(game.ball.y < game.paddle.y - Game.radius);
});

test('each wall reflects the incoming velocity', () => {
  const game = new Game();
  game.launch();
  for (const [x, y, vx, vy] of [[10,300,-200,300], [890,300,200,300], [400,10,200,-300]]) {
    Object.assign(game.ball, { x,y,vx,vy });
    game.tick();
    assert.equal(game.ball.vx, y === 10 ? vx : -vx);
    assert.equal(game.ball.vy, y === 10 ? -vy : vy);
  }
});

test('left and right paddle hits steer the ball in opposite directions', () => {
  const game = new Game();
  game.launch();
  for (const side of [-1,1]) {
    Object.assign(game.ball, {
      x: game.paddle.x + side*60, y: game.paddle.y - Game.radius, vx: 0, vy: 450
    });
    game.tick();
    assert.ok(game.ball.vy < 0);
    assert.equal(Math.sign(game.ball.vx),side);
  }
});

test('brick hits from the side and underneath remove only the brick struck', () => {
  const game = new Game();
  game.launch();
  Object.assign(game.ball, {x: 24, y: 54, vx: 400, vy: 50});
  game.tick();
  assert.ok(game.ball.vx < 0);
  assert.equal(game.bricks.length,59);
  Object.assign(game.ball, {x: 70, y: 266, vx: 20, vy: -400});
  game.tick();
  assert.ok(game.ball.vy > 0);
  assert.equal(game.bricks.length,58);
  assert.equal(game.score,200);
});

test('pause freezes play and resizing keeps the ball in flight', () => {
  const game = new Game();
  game.launch();
  game.tick();
  const ball = {...game.ball};
  game.pause();
  game.tick();
  game.move(0);
  assert.deepEqual(game.ball,ball);
  assert.equal(game.paddle.x,450);
  game.resize(1350);
  assert.ok(game.ball.y > ball.y && game.ball.y < game.paddle.y);
  game.resize(610);
  assert.ok(Math.abs(game.ball.y-ball.y)<1e-8);
  game.pause();
  game.tick();
  assert.ok(game.ball.y < ball.y);
});

test('misses preserve the board until game over and reset restores all bricks', () => {
  const game = new Game();
  for (let lives = 2; lives >= 0; lives--) {
    game.launch();
    Object.assign(game.ball,{x: 100,y: game.height + Game.radius,vx: 0,vy: 300});
    game.tick();
    assert.equal(game.lives,lives);
    assert.equal(game.mode, lives ? 'ready' : 'lost');
  }
  game.launch();
  assert.equal(game.mode,'lost');
  game.reset();
  assert.equal(game.mode,'ready');
  assert.equal(game.lives,3);
  assert.equal(game.bricks.length,60);
});

for (const height of [610,1350]) {
  test('clear all three levels by following the ball at height ' + height, () => {
    const game = new Game(height);
    const boards = [
      {level:1, bricks:60, steel:0, score:6000},
      {level:2, bricks:55, steel:3, score:11500},
      {level:3, bricks:63, steel:5, score:17800}
    ];
    for (const {level,bricks,steel,score} of boards) {
      assert.equal(game.level, level);
      assert.equal(game.mode, 'ready');
      assert.equal(game.bricks.length, bricks);
      assert.equal(game.bricks.filter(b => b.steel).length,steel);
      assert.equal(game.bricks.filter(b => b.power).length,6);
      game.launch();
      for (let i=0; i<600/Game.step && game.mode==='playing'; i++) {
        assert.ok(game.bricks.length > 0);
        game.move(game.ball.x);
        game.tick();
      }
      assert.equal(game.mode,level < 3 ? 'cleared' : 'won');
      assert.equal(game.bricks.length,0);
      assert.equal(game.score,score);
      assert.equal(game.lives,3);
      const ball = {...game.ball};
      game.tick();
      assert.deepEqual(game.ball,ball);
      game.nextLevel();
    }
    assert.equal(game.mode,'won');
    game.reset();
    assert.equal(game.level,1);
    assert.equal(game.bricks.length,60);
    assert.equal(game.score,0);
  });
}
