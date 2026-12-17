// Fixed-size game coordinates keep angles and speeds consistent at every resolution.
class Game {
  static width = 900;
  static radius = 10;
  static paddleWidth = 154;
  static step = 1 / 240;
  static dropRadius = 19;
  static duration = 10 / Game.step;
  static fireInterval = Math.round(0.8 / Game.step);

  // Digits pick a color, dots leave gaps, and # is reinforced steel.
  static levels = [
    {
      rows: ['0000000000','1111111111','2222222222','3333333333','4444444444','5555555555'],
      top: 42, w: 76, h: 29, gap: 8,
      drops: [
        { 2:'triple' }, { 7:'shrink' }, { 4:'pierce' },
        { 8:'fire' }, { 1:'grow' }, { 6:'triple' }
      ]
    },
    {
      rows: [
        '4.....2.....4',
        '54...212...45',
        '454.21012.454',
        '34#521#125#43',
        '.345.101.543.',
        '..34..0..43..',
        '...3.505.3...',
        '....5...5....'
      ],
      hint: 'Silver bricks take 5 hits',
      top: 34, w: 58, h: 22, gap: 6,
      drops: [
        {}, {}, { 1:'shrink', 11:'pierce' }, {},
        { 3:'fire', 9:'grow' }, {}, { 5:'triple', 7:'triple' }
      ]
    },
    {
      hint: 'Watch the two spinning rings',
      rows: [
        '..000..',
        '.01210.',
        '012#210',
        '.01210.',
        '..000..'
      ],
      top: 119, w: 54, h: 20, gap: 6,
      drops: [],
      // Positive periods rotate clockwise. Each brick keeps its original
      // slot so destroyed bricks leave moving gaps in the ring.
      rings: [
        { rx: 396, ry: 148, period: 17, tiles: '#55445554455'.repeat(2),
          drops: { 3:'triple', 9:'grow', 15:'triple', 21:'fire' } },
        { rx: 273, ry: 99, period: -12, tiles: '3344#443'.repeat(2),
          drops: { 0:'shrink', 8:'pierce' } }
      ]
    }
  ];

  constructor(height = 610, emit = () => {}) {
    this.height = height;
    this.emit = emit;
    this.reset();
  }

  reset() {
    this.level = 1;
    this.entryScore = 0;
    this.loadLevel();
  }

  loadLevel() {
    const { rows, top, w, h, gap, drops, rings = [] } = Game.levels[this.level - 1];
    this.bricks = [];
    this.rings = rings;
    this.orbitTime = 0;
    this.centerY = top + (rows.length * (h + gap) - gap) / 2;
    this.brickZone = this.centerY + Math.max(this.centerY - top, ...rings.map(r => r.ry + h/2)) + Game.radius;
    const makeBrick = (tile, power) => {
      const steel = tile === '#';
      return { w, h, color: steel ? 6 : Number(tile), steel, hits: steel ? 5 : 1, power, vx: 0, vy: 0 };
    };
    rows.forEach((line, row) => {
      const left = (Game.width - line.length * (w + gap) + gap) / 2;
      for (let col = 0; col < line.length; col++) {
        const tile = line[col];
        if (tile === '.') continue;
        this.bricks.push({
          ...makeBrick(tile, drops[row]?.[col]),
          x: left + col * (w + gap), y: top + row * (h + gap), row
        });
      }
    });
    for (const ring of rings) {
      for (let i=0; i<ring.tiles.length; i++) {
        this.bricks.push({
          ...makeBrick(ring.tiles[i], ring.drops[i]),
          ring, phase: 2 * Math.PI * i / ring.tiles.length
        });
      }
    }
    this.positionRings();
    this.score = this.entryScore;
    this.lives = 3;
    this.serve();
  }

  positionRings() {
    for (const brick of this.bricks) {
      const { ring, phase } = brick;
      if (!ring) continue;
      const omega = 2 * Math.PI / ring.period;
      const angle = phase + omega * this.orbitTime;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      brick.x = (Game.width - brick.w)/2 + ring.rx * cos;
      brick.y = this.centerY - brick.h/2 + ring.ry * sin;
      brick.vx = -ring.rx * omega * sin;
      brick.vy = ring.ry * omega * cos;
    }
  }

  nextLevel() {
    if (this.mode !== 'cleared') return;
    this.entryScore = this.score;
    this.level++;
    this.loadLevel();
  }

  get ball() {
    return this.balls[0];
  }

  get paddleWidth() {
    if (this.grow) return Game.paddleWidth * 1.5;
    if (this.shrink) return Game.paddleWidth * 2 / 3;
    return Game.paddleWidth;
  }

  clearPowers() {
    this.grow = 0;
    this.shrink = 0;
    if (this.paddle) this.clampPaddle();
    this.drops = [];
    this.shots = [];
    this.pierce = 0;
    this.fire = 0;
    this.cooldown = 0;
  }

  serve() {
    this.clearPowers();
    this.mode = 'ready';
    this.paddle = { x: Game.width / 2, y: this.height - 55 };
    this.balls = [{ x: this.paddle.x, y: this.paddle.y - Game.radius, vx: 0, vy: 0 }];
  }

  resize(height) {
    // Stretch only the space below the bricks when the screen rotates.
    const bottom = this.brickZone;
    const oldServe = this.paddle.y - Game.radius;
    const oldSpeed = this.speed;
    this.height = height;
    this.paddle.y = height - 55;
    const newServe = this.paddle.y - Game.radius;
    for (const obj of [...this.balls, ...this.drops, ...this.shots]) {
      if (obj.y > bottom) {
        obj.y = bottom + (obj.y - bottom) * (newServe - bottom) / (oldServe - bottom);
      }
    }
    for (const ball of this.balls) {
      ball.vx *= this.speed / oldSpeed;
      ball.vy *= this.speed / oldSpeed;
    }
  }

  get speed() {
    return Math.min(540, 389 + this.score * 0.04) * Math.sqrt(this.height / 610);
  }

  launch() {
    if (this.mode !== 'ready') return;
    this.mode = 'playing';
    this.aim(this.ball, this.paddle.x > Game.width / 2 ? -0.44 : 0.44);
    this.emit('launch');
  }

  aim(ball, angle) {
    ball.vx = this.speed * Math.sin(angle);
    ball.vy = -this.speed * Math.cos(angle);
  }

  pause() {
    if (this.mode === 'paused') this.mode = this.previousMode;
    else if (this.mode === 'playing' || this.mode === 'ready') {
      this.previousMode = this.mode;
      this.mode = 'paused';
    }
  }

  move(x) {
    if (this.mode !== 'playing' && this.mode !== 'ready') return;
    this.paddle.x = x;
    this.clampPaddle();
    if (this.mode === 'ready') this.ball.x = this.paddle.x;
  }

  clampPaddle() {
    const half = this.paddleWidth / 2;
    this.paddle.x = Math.min(Game.width - half, Math.max(half, this.paddle.x));
  }

  collect(power) {
    if (power === 'triple') {
      // Preserve the original and spread two copies to either side of its heading.
      const spread = 0.42 / Math.sqrt(this.balls.length);
      for (const ball of this.balls.slice()) {
        const heading = Math.atan2(ball.vx, -ball.vy);
        const speed = Math.hypot(ball.vx, ball.vy);
        for (const sign of [-1, 1]) {
          const angle = heading + sign * spread;
          const vx = Math.sin(angle), vy = -Math.cos(angle);
          const safeY = (Math.sign(vy) || -1) * Math.max(0.32, Math.abs(vy));
          const scale = speed / Math.hypot(vx, safeY);
          this.balls.push({ x: ball.x, y: ball.y, vx: vx * scale, vy: safeY * scale });
        }
      }
    } else if (power === 'grow' || power === 'shrink') {
      this.grow = power === 'grow' ? Game.duration : 0;
      this.shrink = power === 'shrink' ? Game.duration : 0;
      this.clampPaddle();
    } else if (power === 'pierce' || power === 'fire') {
      this[power] = Game.duration;
    }
    this.emit('pickup', power);
  }

  moveDrops() {
    const { paddle } = this;
    const r = Game.dropRadius;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i];
      drop.y += (this.height - 200) / 2.6 * Game.step;
      const dx = Math.max(0, Math.abs(drop.x - paddle.x) - this.paddleWidth / 2);
      const dy = Math.max(0, paddle.y - drop.y, drop.y - paddle.y - 24);
      if (dx * dx + dy * dy <= r * r) {
        this.drops.splice(i, 1);
        this.collect(drop.power);
      } else if (drop.y - r > this.height) {
        this.drops.splice(i, 1);
      }
    }
  }

  moveShots() {
    if (this.fire && !this.cooldown) {
      this.shots.push({ x: this.paddle.x, y: this.paddle.y - 12 });
      this.cooldown = Game.fireInterval;
      this.emit('shot');
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      shot.y -= this.height * 1.4 * Game.step;
      const hit = this.bricks.find(brick =>
        shot.x + 4 >= brick.x && shot.x - 4 <= brick.x + brick.w &&
        shot.y <= brick.y + brick.h && shot.y + 16 >= brick.y);
      if (hit || shot.y < -16) this.shots.splice(i, 1);
      if (hit) this.hitBrick(hit);
      if (this.mode !== 'playing') return;
    }
  }

  hitBrick(brick) {
    if (--brick.hits > 0) {
      this.emit('dent', brick);
      return;
    }
    this.bricks.splice(this.bricks.indexOf(brick), 1);
    this.score += 100;
    if (!this.bricks.length) {
      this.mode = this.level < Game.levels.length ? 'cleared' : 'won';
      this.clearPowers();
    } else if (brick.power) {
      this.drops.push({ x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, power: brick.power });
    }
    this.emit('brick', brick);
  }

  tick() {
    if (this.mode !== 'playing') return;
    if (this.rings.length) {
      this.orbitTime += Game.step;
      this.positionRings();
    }
    this.moveDrops();
    this.moveShots();
    if (this.mode !== 'playing') return;
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const ball = this.balls[i];
      this.moveBall(ball);
      if (this.mode !== 'playing') return;
      if (ball.y > this.height + Game.radius) this.balls.splice(i, 1);
    }
    if (this.grow) this.grow--;
    if (this.shrink && --this.shrink === 0) this.clampPaddle();
    if (this.pierce) this.pierce--;
    if (this.fire) this.fire--;
    if (this.cooldown) this.cooldown--;
    if (!this.balls.length) {
      if (--this.lives === 0) {
        this.clearPowers();
        this.mode = 'lost';
      } else this.serve();
      this.emit('miss');
    }
  }

  moveBall(b) {
    const p = this.paddle;
    const { radius: r, step, width } = Game;
    b.x += b.vx * step;
    b.y += b.vy * step;
    if (b.x < r || b.x > width - r) {
      b.x = Math.max(r, Math.min(b.x, width - r));
      b.vx *= -1;
      this.emit('wall');
    }
    if (b.y < r) {
      b.y = r;
      b.vy = Math.abs(b.vy);
      this.emit('wall');
    }

    const offset = (b.x - p.x) / (this.paddleWidth / 2 + r / 2);
    if (b.vy > 0 && b.y + r >= p.y && b.y <= p.y && Math.abs(offset) <= 1) {
      b.y = p.y - r;
      // The outside of the paddle sends the ball at a sharper angle.
      const direction = Math.abs(offset) < 0.05 ? Math.sign(b.vx) || 1 : Math.sign(offset);
      this.aim(b, direction * Math.max(0.13, Math.abs(offset) * 1.12));
      this.emit('paddle');
    }
    if (b.y > this.brickZone) {
      b.passing?.clear();
      return;
    }

    // Each step is much shorter than the ball radius. Resolve the deepest
    // contact first so a hit at a seam has one well-defined bounce.
    let hit, depth = 0, normalX, normalY;
    for (let i = this.bricks.length - 1; i >= 0; i--) {
      const brick = this.bricks[i];
      const dx = b.x - Math.max(brick.x, Math.min(brick.x + brick.w, b.x));
      const dy = b.y - Math.max(brick.y, Math.min(brick.y + brick.h, b.y));
      if (dx * dx + dy * dy >= r * r) {
        b.passing?.delete(brick);
        continue;
      }
      // A piercing ball can spend many ticks inside steel. Count only entry,
      // including when the power expires before the ball exits the brick.
      if (b.passing?.has(brick)) continue;
      if (this.pierce) {
        if (brick.steel) {
          b.passing ??= new Set();
          b.passing.add(brick);
        }
        this.hitBrick(brick);
        continue;
      }
      // Test and reflect in the brick's frame of reference. A moving
      // edge can catch up to a ball even when both travel the same way.
      if (dx * (b.vx - brick.vx) + dy * (b.vy - brick.vy) >= 0) continue;
      const distance = Math.hypot(dx, dy);
      if (r - distance > depth) {
        hit = brick;
        depth = r - distance;
        normalX = dx / distance;
        normalY = dy / distance;
      }
    }
    if (!hit) return;
    b.x += normalX * depth;
    b.y += normalY * depth;
    const dot = (b.vx - hit.vx) * normalX + (b.vy - hit.vy) * normalY;
    b.vx -= 2 * dot * normalX;
    b.vy -= 2 * dot * normalY;
    this.hitBrick(hit);
    // Keep glancing corner hits from getting trapped on horizontal paths.
    const angle = Math.atan2(Math.abs(b.vx), Math.abs(b.vy));
    const bounded = Math.min(1.22, Math.max(0.09, angle));
    b.vx = (Math.sign(b.vx) || 1) * Math.sin(bounded) * this.speed;
    b.vy = (Math.sign(b.vy) || 1) * Math.cos(bounded) * this.speed;
  }
}

if (typeof module !== 'undefined') module.exports = Game;
