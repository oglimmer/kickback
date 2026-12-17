const $ = selector => document.querySelector(selector);
const canvas = $('#board');
const ctx = canvas.getContext('2d');
const portrait = matchMedia('(max-aspect-ratio: 4/5)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const keys = new Set();
const particles = [];
let trails = new WeakMap();
let best = 0, muted = false, audio;
try {
  best = Number(localStorage.getItem('kickback.best')) || 0;
  muted = localStorage.getItem('kickback.mute') === 'true';
} catch { /* Storage is optional for local files and private browsing. */ }
const game = new Game(610, onEvent);
const colors = [
  ['#ffa9b2','#ff677b','#ff435e','#c52457','#84204a'],
  ['#ffd4a2','#ff9e59','#ff783e','#d34729','#932e37'],
  ['#fff8ae','#ffe166','#ffcd38','#e38d1f','#9f542a'],
  ['#b2ffda','#55efa5','#29db8b','#079d70','#096056'],
  ['#abfaff','#53e5ff','#28c7f7','#168bcc','#184989'],
  ['#e1c0ff','#bc8bff','#a365ff','#7840db','#4d248c'],
  ['#ffffff','#e5f5ff','#b4cbe0','#7889a9','#405175']
];
const powers = {
  triple: { color: '#62faff', pixels: [28,62,62,28,0,198,495,495,198] },
  pierce: { color: '#ff91ec', pixels: [408,204,102,51,17,51,102,204,408] },
  fire: { color: '#ffcb45', pixels: [30,60,120,240,254,60,56,48,32] },
  grow: { color: '#64ffa5', pixels: [0,0,56,56,511,511,56,56,0] },
  shrink: { color: '#ff6178', pixels: [0,0,0,0,511,511,0,0,0] }
};
for (const [power, {color}] of Object.entries(powers)) {
  const item = $('#'+power);
  item.style.setProperty('--color',color);
  drawOrb(item.querySelector('canvas').getContext('2d'), {x:24, y:24, power});
}

function updatePowers() {
  const shown = game.mode === 'playing' || game.mode === 'paused';
  const legend = $('#powers');
  if (legend.hidden === shown) legend.hidden = !shown;
  if (!shown) return;
  for (const power of Object.keys(powers)) {
    const value = power === 'triple' ? (game.balls.length > 1 ? '×'+game.balls.length : '') :
      (game[power] ? Math.ceil(game[power]*Game.step)+'s' : '');
    const counter = $('#'+power+' b');
    if (counter.textContent !== value) {
      counter.textContent = value;
      counter.parentElement.classList.toggle('active', !!value);
    }
  }
}

const heart = '<svg viewBox="0 0 13 12" aria-hidden="true"><path fill="#a82659" d="M1 2h1V1h3v1h3V1h3v1h1v1h1v3h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5v-1H4V9H3V8H2V7H1V6H0V3h1z"/><path fill="#ff4267" d="M1 1h1V0h3v1h1v1h1V1h1V0h3v1h1v1h1v3h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v-1H5V9H4V8H3V7H2V6H1V5H0V2h1z"/><path fill="#ff8492" d="M1 1h1V0h3v1H2v1H1v3H0V2h1zm7-1h3v1H8z"/><path fill="white" d="M2 2h2v1H3v1H2z"/></svg>';
$('#hearts').innerHTML = heart.repeat(3);
document.querySelectorAll('.pixel').forEach(el => lettering(el, el.textContent));
drawLogo();

function sound(...notes) {
  if (!audio || muted) return;
  notes.forEach((hz,i) => {
    const wave = audio.createOscillator(), gain = audio.createGain();
    const t = audio.currentTime + i*.088;
    wave.type = 'triangle';
    wave.frequency.value = hz;
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.exponentialRampToValueAtTime(.14,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.18);
    wave.connect(gain).connect(audio.destination);
    wave.start(t);
    wave.stop(t+.19);
  });
}

function unlockSound() {
  if (window.AudioContext && !muted) {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  }
}

function updateUI() {
  const { mode, score, lives } = game;
  if (score > best) {
    best = score;
    try { localStorage.setItem('kickback.best', best); } catch {}
  }
  lettering($('#level'), String(game.level).padStart(2,'0'));
  $('#levelHint').hidden = mode !== 'cleared';
  if (mode === 'cleared') $('#levelHint').textContent = Game.levels[game.level].hint;
  lettering($('#score'), String(score).padStart(6,'0'));
  lettering($('#best'), String(best).padStart(6,'0'));
  $('#hearts').setAttribute('aria-label', lives + (lives === 1 ? ' life' : ' lives'));
  [...$('#hearts').children].forEach((el,i) => el.classList.toggle('empty',i>=lives));
  $('#prompt').hidden = mode === 'playing';
  const heading = { cleared:'Level clear!', paused:'Paused', lost:'Game over', won:'You win!' }[mode] || '';
  lettering($('h2'), heading);
  const actionName = { cleared:'Level '+(game.level+1), paused:'Resume', won:'Play again', lost:'Retry' }[mode] || 'Launch';
  lettering($('#start span'), actionName);
  $('#start').setAttribute('aria-label',actionName);
  $('#pause').disabled = ['won','lost','cleared'].includes(mode);
  $('#pause').classList.toggle('paused',mode==='paused');
  $('#sound').classList.toggle('muted',muted);
  for (const [id,label,shortcut] of [['pause',mode==='paused'?'Resume':'Pause','P'],['sound',muted?'Unmute':'Mute','M']]) {
    const button = $('#'+id);
    button.setAttribute('aria-label',label);
    button.title = label+' ('+shortcut+')';
  }
  canvas.style.cursor = mode === 'ready' ? 'pointer' : 'default';
}

function onEvent(type, detail) {
  if (type === 'pickup') return detail === 'shrink' ? sound(660,440,330) : sound(523,784,1047);
  if (type === 'shot') return sound(880);
  if (type === 'wall') return sound(260);
  if (type === 'paddle') return sound(392);
  if (type === 'dent') {
    if (!detail.ring) cacheBricks();
    return sound(240 + (5-detail.hits)*70, 190);
  }
  if (type === 'brick') {
    const brick = detail;
    if (!brick.ring) cacheBricks();
    if (game.mode === 'won') sound(523,659,784,1047,1319);
    else if (game.mode === 'cleared') sound(523,659,784,1047);
    else sound([1047,988,880,784,659,587,1175][brick.color]);
    if (!reducedMotion.matches) {
      for (let i=0;i<16;i++) particles.push({
        x:brick.x+Math.random()*brick.w, y:brick.y+Math.random()*brick.h,
        vx:Math.random()*300-150, vy:Math.random()*280-170,
        size:Math.random()*6+3, color:colors[brick.color][i%3], life:.45
      });
    }
  }
  if (type === 'miss') {
    sound(293,220,game.lives ? 196 : 110);
  }
  if (type === 'launch') sound(440,660);
  updateUI();
}

function action() {
  unlockSound();
  if (game.mode === 'paused') return pause();
  if (['won','lost','cleared'].includes(game.mode)) {
    if (game.mode === 'cleared') game.nextLevel();
    else if (game.mode === 'lost') game.loadLevel();
    else game.reset();
    cacheBricks();
    particles.length = 0;
  }
  game.launch();
}

function pause() {
  game.pause();
  keys.clear();
  updateUI();
}

function mute() {
  muted = !muted;
  try { localStorage.setItem('kickback.mute', muted); } catch {}
  unlockSound();
  sound(660);
  updateUI();
}

$('#sound').onclick = mute;
$('#pause').onclick = pause;
$('#start').onclick = action;
window.addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'Enter' && e.target.tagName === 'BUTTON') return;
  if (!['ArrowLeft','ArrowRight','KeyA','KeyD','Space','Enter','KeyP','Escape','KeyM'].includes(e.code)) return;
  e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'Space' || e.code === 'Enter') action();
  if (e.code === 'KeyP' || e.code === 'Escape') pause();
  if (e.code === 'KeyM') mute();
});
window.addEventListener('keyup', e => keys.delete(e.code));
window.addEventListener('blur', () => {
  keys.clear();
  if (game.mode === 'playing') pause();
});

function followPointer(e) {
  const rect = canvas.getBoundingClientRect();
  game.move((e.clientX-rect.left)*Game.width/rect.width);
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse' || canvas.hasPointerCapture(e.pointerId)) followPointer(e);
});
canvas.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  followPointer(e);
  if (game.mode === 'ready') action();
});

const backdrop = document.createElement('canvas');
const bricks = document.createElement('canvas');

function cacheBricks() {
  const scale = canvas.width / Game.width;
  bricks.width = canvas.width;
  bricks.height = game.brickZone * scale;
  const layer = bricks.getContext('2d');
  layer.scale(scale,scale);
  if (game.rings.length) drawReactor(layer);
  for (const brick of game.bricks) {
    if (!brick.ring) drawBrick(layer,brick);
  }
}

function drawReactor(layer) {
  const x = Game.width / 2, y = game.centerY;
  layer.save();
  layer.translate(x,y);
  layer.scale(1,0.59);
  const glow = layer.createRadialGradient(0,0,10,0,0,235);
  glow.addColorStop(0,'#ffb64077');
  glow.addColorStop(.55,'#ff4a4638');
  glow.addColorStop(1,'#ff337300');
  layer.fillStyle = glow;
  layer.fillRect(-235,-235,470,470);
  layer.restore();
  for (const ring of game.rings) {
    layer.save();
    layer.beginPath();
    layer.ellipse(x,y,ring.rx,ring.ry,0,0,Math.PI*2);
    layer.strokeStyle = ring.period > 0 ? '#946aff' : '#32e7ff';
    layer.shadowColor = layer.strokeStyle;
    layer.shadowBlur = 12;
    layer.globalAlpha = .35;
    layer.lineWidth = 2;
    layer.stroke();
    layer.globalAlpha = .9;
    layer.setLineDash([3,14]);
    layer.stroke();
    layer.restore();
  }
}

function resize() {
  const height = portrait.matches ? Math.round(Math.min(1350,innerHeight/innerWidth*930 - 450)) : 610;
  game.resize(height);
  const scale = Math.min(2, Math.max(1, Math.ceil(canvas.clientWidth * devicePixelRatio / Game.width)));
  canvas.width = Game.width * scale;
  canvas.height = height * scale;
  ctx.scale(scale,scale);
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const c = backdrop.getContext('2d');
  c.scale(scale,scale);
  const g = c.createLinearGradient(0,0,0,height);
  g.addColorStop(0,'#0e0e32'); g.addColorStop(.7,'#090b26'); g.addColorStop(1,'#15133d');
  c.fillStyle = g;
  c.fillRect(0,0,Game.width,height);
  c.fillStyle = '#737be211';
  for(let i=0;i<Game.width;i+=45) c.fillRect(i,0,1,height);
  for(let i=0;i<height;i+=45) c.fillRect(0,i,Game.width,1);
  for(let i=1;i<=height/3;i++) {
    c.fillStyle = i%3 ? '#8a9ff54d' : '#c9caff88';
    const x=(Math.sin(i*579)*5000+6000)%900, y=(Math.cos(i*107)*5000+6000)%height;
    c.fillRect(x,y,2,2);
    if(i%19===0) {
      c.fillRect(x-2,y+.5,6,1);
      c.fillRect(x+.5,y-2,1,6);
    }
  }
  drawSky();
  cacheBricks();
  trails = new WeakMap();
}
window.addEventListener('resize',resize);
resize();
updateUI();

function box(ctx,x,y,w,h,cut,color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x+cut,y);
  ctx.lineTo(x+w-cut,y); ctx.lineTo(x+w,y+cut);
  ctx.lineTo(x+w,y+h-cut); ctx.lineTo(x+w-cut,y+h);
  ctx.lineTo(x+cut,y+h); ctx.lineTo(x,y+h-cut);
  ctx.lineTo(x,y+cut); ctx.closePath();
  ctx.fill();
}

function drawSymbol(ctx, power, x, y, size, color) {
  ctx.fillStyle = color;
  powers[power].pixels.forEach((bits, row) => {
    for (let col=0; col<9; col++) {
      if (bits & (256>>col)) ctx.fillRect(x+(col-4.5)*size,y+(row-4.5)*size,size,size);
    }
  });
}

function drawOrb(ctx, {x,y,power}) {
  const {color} = powers[power];
  ctx.fillStyle = '#100d38';
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.shadowColor = color;
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.arc(x,y,Game.dropRadius-1.5,0,Math.PI*2);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  drawSymbol(ctx,power,x,y,2,color);
}

function drawBrick(ctx,{x,y,w,h,color,power,steel,hits}) {
  const [shine,light,face,shadow,base] = colors[color];
  box(ctx,x,y+2,w,h,4,'#04041f');
  box(ctx,x,y,w,h,4,base);
  box(ctx,x,y,w,h-2,4,shadow);
  box(ctx,x,y,w,h-6,4,light);
  box(ctx,x+3,y+3,w-6,h-9,2,face);
  box(ctx,x+3,y+3,w-6,8,2,light);
  ctx.fillStyle = shine;
  ctx.fillRect(x+4,y,w-8,3);
  ctx.fillRect(x+2,y+3,3,5);
  ctx.fillStyle = '#ffffff88';
  ctx.fillRect(x+7,y+3,9,2);
  ctx.fillStyle = '#ffffff30';
  ctx.fillRect(x+w-5,y+5,2,h-15);
  if (steel) {
    // Five inset lights show the hits remaining, even on the last hit.
    box(ctx,x+6,y+4,w-12,h-10,2,'#303a59');
    for (let i=0; i<5; i++) {
      const left = x+(w-38)/2+i*8;
      ctx.fillStyle = i < hits ? '#ffb22f' : '#171f40';
      ctx.fillRect(left,y+6,6,8);
      if (i < hits) {
        ctx.fillStyle = '#fffad0';
        ctx.fillRect(left,y+6,6,3);
      }
    }
  }
  if (power) {
    // All special bricks share the same glossy finish, regardless of the drop.
    ctx.save();
    ctx.strokeStyle = '#ffffffe6';
    ctx.lineWidth = 2;
    box(ctx,x+1,y+1,w-2,h-3,4,'#ffffff14');
    ctx.stroke();
    ctx.restore();
  }
}

function drawShimmer() {
  const phase = reducedMotion.matches ? 0.5 : 0.5 + 0.5 * Math.sin(ticks * Game.step * 2.5);
  ctx.save();
  for (const {x,y,w,h,power} of game.bricks) {
    if (!power) continue;
    const left = x + 5 + Math.round(phase * (w - 36));
    ctx.fillStyle = '#ffffff6b';
    for (let i=0; i<(h-9)/2; i++) {
      ctx.fillRect(left + 9-i, y+3+i*2, 10, 2);
      ctx.fillRect(left + 23-i, y+3+i*2, 3, 2);
    }
  }
  ctx.restore();
}

function drawPaddle() {
  const w = game.paddleWidth, x = game.paddle.x-w/2, y = game.paddle.y;
  ctx.shadowColor = game.grow ? powers.grow.color : game.shrink ? powers.shrink.color : '#19dfff';
  ctx.shadowBlur = 32;
  box(ctx,x,y,w,24,7,'#315ec4');
  ctx.shadowBlur = 0;
  box(ctx,x,y,w,20,6,'#39dfff');
  box(ctx,x+4,y,w-8,13,4,'#90f9ff');
  box(ctx,x+6,y,w-12,5,2,'#ffffff');
  ctx.fillStyle = '#faffff';
  ctx.fillRect(x+31,y+5,w-62,5);
  for(const end of [x,x+w-23]) {
    box(ctx,end,y,23,24,6,'#7b246d');
    box(ctx,end,y,23,20,5,'#ff4386');
    box(ctx,end+2,y,19,13,3,'#ff78a2');
    ctx.fillStyle = '#ffd9ef';
    ctx.fillRect(end+5,y,13,4);
  }
  ctx.fillStyle = '#2764b1';
  ctx.fillRect(x+21,y+2,4,19);
  ctx.fillRect(x+w-25,y+2,4,19);
  ctx.fillStyle = '#178bcb';
  for(let i=-1;i<=1;i++) ctx.fillRect(x+w/2+i*7-1.5,y+13,3,5);
  if (game.fire) {
    box(ctx, game.paddle.x-14,y-6,28,27,4,'#653071');
    box(ctx, game.paddle.x-11,y-9,22,26,3,powers.fire.color);
    drawSymbol(ctx,'fire',game.paddle.x,y+4,2,'#411742');
  }
}

function drawBall(ball, time) {
  const {x,y} = ball;
  const trail = trails.get(ball) || [];
  const lift = game.mode==='ready' ? 8 + (reducedMotion.matches ? 0 : Math.sin(time*.004)*3) : 0;
  for(let i=0;i<trail.length;i++){
    const p = trail[i];
    ctx.globalAlpha = .35*i/trail.length;
    ctx.fillStyle = game.pierce ? powers.pierce.color : '#85d4ff';
    ctx.beginPath(); ctx.arc(p.x,p.y,9*i/trail.length,0,2*Math.PI); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff';
  ctx.shadowColor = game.pierce ? powers.pierce.color : '#8edfff';
  ctx.shadowBlur = game.balls.length > 15 ? 0 : 30;
  if (game.pierce) {
    ctx.fillStyle = powers.pierce.color;
    ctx.beginPath(); ctx.arc(x,y,Game.radius+2,0,2*Math.PI); ctx.fill();
    ctx.fillStyle = '#fff';
  }
  ctx.beginPath(); ctx.arc(x,y-lift,Game.radius,0,2*Math.PI); ctx.fill();
  ctx.shadowBlur = 0;
}

function render(time) {
  ctx.drawImage(backdrop,0,0,Game.width,game.height);
  ctx.drawImage(bricks,0,0,Game.width,game.brickZone);
  if (game.rings.length) {
    for (const brick of game.bricks) {
      if (brick.ring) drawBrick(ctx,brick);
    }
  }
  drawShimmer();
  drawPaddle();
  for (const shot of game.shots) {
    box(ctx,shot.x-4,shot.y,8,16,3,powers.fire.color);
    box(ctx,shot.x-2,shot.y+1,4,10,1,'#fffae5');
  }
  for (const ball of game.balls) drawBall(ball, time);
  for (const drop of game.drops) drawOrb(ctx,drop);
  updatePowers();
  for (const p of particles) {
    ctx.globalAlpha = p.life/.45;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x,p.y,p.size,p.size);
  }
  ctx.globalAlpha = 1;
  if (['paused','lost','won','cleared'].includes(game.mode)) {
    ctx.fillStyle = '#07082299';
    ctx.fillRect(0,0,Game.width,game.height);
  }
}

let previous = performance.now(), elapsed = 0, ticks = 0;
function frame(time) {
  elapsed += Math.min((time-previous)/1000,.08);
  previous = time;
  while(elapsed>=Game.step) {
    const direction = Number(keys.has('ArrowRight')||keys.has('KeyD')) - Number(keys.has('ArrowLeft')||keys.has('KeyA'));
    if (direction) game.move(game.paddle.x+direction*825*Game.step);
    game.tick();
    if (game.mode==='playing' && ++ticks%3===0 && !reducedMotion.matches) {
      for (const ball of game.balls) {
        if (!trails.has(ball)) trails.set(ball, []);
        const trail = trails.get(ball);
        trail.push({x:ball.x,y:ball.y});
        if (trail.length>9) trail.shift();
      }
    }
    if (game.mode!=='paused') {
      for(let i=particles.length-1;i>=0;i--) {
        const p=particles[i];
        p.x+=p.vx*Game.step;
        p.y+=p.vy*Game.step;
        p.vy+=480*Game.step;
        p.life-=Game.step;
        if(p.life<=0) particles.splice(i,1);
      }
    }
    elapsed-=Game.step;
  }
  render(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
