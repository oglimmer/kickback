// Each number encodes one row of a seven-pixel-wide glyph.
const glyphs = {
  A:[28,54,99,99,127,99,99], B:[126,99,99,126,99,99,126],
  C:[62,99,96,96,96,99,62], D:[124,102,99,99,99,102,124],
  E:[127,96,96,124,96,96,127], F:[127,96,96,124,96,96,96],
  G:[62,99,96,111,99,99,62], H:[99,99,99,127,99,99,99],
  I:[63,12,12,12,12,12,63], K:[99,102,108,120,108,102,99],
  L:[96,96,96,96,96,96,127], M:[99,119,127,107,99,99,99],
  N:[99,115,123,111,103,99,99], O:[62,99,99,99,99,99,62],
  P:[126,99,99,126,96,96,96], R:[126,99,99,126,108,102,99],
  S:[63,96,96,62,3,3,126], T:[126,24,24,24,24,24,24],
  U:[99,99,99,99,99,99,62], V:[99,99,99,99,99,54,28],
  W:[99,99,99,107,127,119,99], Y:[102,102,102,60,24,24,24],
  '!':[24,24,24,24,24,0,24], ' ':[0,0,0,0,0,0,0],
  0:[62,99,103,107,115,99,62], 1:[12,28,60,12,12,12,63],
  2:[62,99,3,14,56,96,127], 3:[126,3,3,62,3,3,126],
  4:[14,30,54,102,127,6,6], 5:[127,96,126,3,3,99,62],
  6:[30,48,96,126,99,99,62], 7:[127,99,6,12,24,24,24],
  8:[62,99,99,62,99,99,62], 9:[62,99,99,63,3,6,60]
};

function lettering(el, label) {
  let path = '', x = 0;
  for (const letter of label.toUpperCase()) {
    glyphs[letter].forEach((bits, y) => {
      for (let i = 0; i < 7; i++) {
        if (bits & (64 >> i)) path += 'M' + (x+i) + ' ' + y + 'h1v1h-1z';
      }
    });
    x += letter === ' ' ? 5 : 8;
  }
  el.setAttribute('aria-label', label);
  el.style.aspectRatio = (x-1) + ' / 7';
  el.innerHTML = label ? '<svg aria-hidden="true" viewBox="0 0 '+(x-1)+' 7"><path fill="currentColor" d="'+path+'"/></svg>' : '';
}

function drawLogo() {
  const c = document.querySelector('#logo').getContext('2d');
  const letters = {
    K: ['1100011','1100110','1101100','1111000','1111000','1101100','1100110','1100011'],
    I: ['111','111','111','111','111','111','111','111'],
    C: ['0111110','1111111','1100011','1100000','1100000','1100011','1111111','0111110'],
    B: ['1111110','1111111','1100011','1111110','1111110','1100011','1111111','1111110'],
    A: ['0011100','0111110','1110111','1100011','1111111','1111111','1100011','1100011']
  };
  const ice = ['#ffffff','#ffffff','#f2fdff','#d6f7ff','#86eeff','#60dffe','#45ceff','#37b4fa'];
  const gold = ['#fff8a0','#fff472','#ffe349','#ffdb37','#ffb627','#ff9b20','#ff842d','#ff7042'];
  c.save();
  c.transform(1,0,-0.22,1,77,9);
  for (let layer = 3; layer >= 0; layer--) {
    let x = 0;
    for (const [index, letter] of [...'KICKBACK'].entries()) {
      const rows = letters[letter];
      const blue = index < 4;
      rows.forEach((row,y) => {
        c.fillStyle = layer === 3 ? '#160c44' : layer === 2 ? '#5225a3' :
          layer === 1 ? (blue ? '#3265d7' : '#cd3757') : (blue ? ice : gold)[y];
        const stroke = layer === 3 ? 5 : 0;
        for (let i = 0; i < row.length; i++) {
          if (row[i] === '1') c.fillRect(x + i*8 - stroke, y*8 + layer*5 - stroke, 8.5+stroke*2, 8+stroke*2);
        }
      });
      x += rows[0].length*8 + 6;
    }
  }
  for (let i = 0; i < 3; i++) {
    c.fillStyle = ice[3+i*2];
    c.fillRect(-66+i*11, 12+i*16, 54-i*11, 8);
    c.fillStyle = gold[3+i*2];
    c.fillRect(472,12+i*16,54-i*11,8);
  }
  c.restore();
}

function drawSky() {
  const canvas = document.querySelector('#sky');
  const scale = Math.max(1.45, innerHeight / 400);
  const w = canvas.width = Math.ceil(innerWidth / scale);
  const h = canvas.height = Math.ceil(innerHeight / scale);
  const c = canvas.getContext('2d');
  let seed = 472;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rect = (x,y,width,height,color) => {
    c.fillStyle = color;
    c.fillRect(Math.floor(x),Math.floor(y),Math.ceil(width),Math.ceil(height));
  };
  const haze = (x,y,r,color) => {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);
    g.addColorStop(1,color.slice(0,7)+'00');
    rect(x-r,y-r,r*2,r*2,g);
  };
  const horizon = Math.floor(h*.83);
  const sky = c.createLinearGradient(0,0,0,horizon);
  ['#09082a','#121143','#211859','#45207f','#b43caa'].forEach((v,i) => sky.addColorStop(i/4,v));
  rect(0,0,w,h,sky);
  haze(w*.8,h*.46,h*.36,'#4136c877');
  haze(w*.17,h*.74,h*.25,'#ea46b977');
  for (let i = 0; i < w*h/245; i++) {
    const x = random()*w, y = random()*horizon;
    const t = random();
    const color = ['#ffccff','#acaaff','#93edff','#b68dff'][Math.floor(random()*4)];
    if (t > .967) {
      haze(x,y,6,'#939cff77');
      rect(x-1,y,3,1,color);
      rect(x,y-2,1,5,color);
      rect(x,y,1,1,'#ffffff');
    } else rect(x,y,1,1,color + (t>.78 ? 'dd' : t>.4 ? '88' : '48'));
  }
  function streak(x,y,len) {
    for(let i=0;i<len;i++){
      c.globalAlpha = (1-i/len)**2;
      rect(x+i,y-i*.54,1,1,'#aba8ff');
    }
    c.globalAlpha = 1;
    rect(x,y,2,1,'#f9ffff');
    haze(x,y,5,'#9991ff77');
  }
  streak(w*.878,h*.31,33);
  streak(w*.06,h*.51,24);
  streak(w*.68,h*.1,15);

  // Pixel planets with banded surfaces, a curved terminator and a tilted ring.
  function planet(cx, cy, r, colors, rings) {
    cx = Math.round(cx); cy = Math.round(cy);
    haze(cx,cy,r*1.95,colors[2]+'66');
    function ring(front) {
      for(let y=-r;y<=r;y++) for(let x=-r*2;x<=r*2;x++){
        const dy = y + .36*x;
        if ((dy>0)!==front) continue;
        const d = Math.hypot((x-y*.36)/2,dy*2.7)/r;
        const band = d>.86 && d<.9 ? 1 : d>.77 && d<.84 ? 2 : d>.68 && d<.76 ? 3 : -1;
        if (band>=0) rect(cx+x,cy+y,1,1,colors[band]);
      }
    }
    if (rings) ring(false);
    for(let y=-r;y<=r;y++){
      const band = random();
      for(let x=-r;x<=r;x++){
        const d = Math.hypot(x,y)/r;
        if(d>1) continue;
        const light = Math.hypot(x+r*.51,y+r*.62)/r;
        const line = Math.floor(y+.24*x-.13*x*x/r);
        let shade = Math.floor(light*3.4 + (Math.sin(line*.77)+Math.sin(line*.28))*.53 + band*.28);
        if(d>.93 && light<1.4) shade-=2;
        if(d>.96 && light>=1.4) shade--;
        rect(cx+x,cy+y,1,1,colors[Math.max(0,Math.min(colors.length-1,shade))]);
      }
    }
    if (rings) ring(true);
  }
  const gutter = (innerWidth-document.querySelector('main').offsetWidth)/scale/2;
  if (gutter>21) {
    const r = Math.round(Math.min(h*.074, gutter*.245));
    planet(gutter*.5,h*.292,r,['#ffe0ce','#ff9dc3','#f26cb9','#b24dc7','#7738b7','#502598','#321a70'],true);
    planet(w-gutter*.48,h*.495,Math.round(r*.55),['#bafcff','#71dcff','#5fa3ff','#5362ea','#4635b1','#2d227a','#241858'],false);
  }

  // Layered ridges and lit facets along the valley.
  const ridges = [
    ['#6c2f97','#9c3aa9','#e65bb5','#7838a4'],
    ['#392078','#602993','#b750c9','#49228c'],
    ['#1b1552','#3b207b','#8742b6','#2a1c6b'],
    ['#0c0c31','#201549','#573292','#171142']
  ];
  ridges.forEach(([dark,light,rim,mid],k) => {
    const points = [];
    let x = -8;
    while(x<w+50) {
      const height = (.22-.044*k + (random()-.5)*.11) * h * (1-.32*Math.sin(x/w*Math.PI));
      points.push([x, horizon-height]);
      x += 16+Math.floor(random()*36);
    }
    for(let i=1;i<points.length;i++){
      const [x0,y0] = points[i-1], [x1,y1] = points[i];
      for(let px=x0;px<x1;px++){
        const t=(px-x0)/(x1-x0);
        const y=Math.floor(y0+(y1-y0)*t+Math.sin(px*.31+k)*1.5+random()*2);
        const lit = (y1>y0)===(px<w/2);
        rect(px,y,1,horizon-y,dark);
        const cut = Math.floor((lit?.93:.22)*(1-Math.abs(t-.45)*1.6)*(horizon-y)*(.68+.24*Math.cos(px*.58)+.14*random()));
        rect(px,y,1,cut,lit?light:mid);
        if(lit || random()>.5) rect(px,y,1,1+Math.floor(random()*2),lit?rim:light);
        if(lit && random()>.4) rect(px,y+cut+2,1,random()*4,mid);
      }
    }
  });
  const floor = c.createLinearGradient(0,horizon,0,h);
  floor.addColorStop(0,'#321460'); floor.addColorStop(.32,'#190e43'); floor.addColorStop(1,'#080721');
  rect(0,horizon,w,h-horizon,floor);
  for (let x=-w; x<w*2; x+=Math.max(28,w/18)) {
    for(let y=horizon;y<h;y++) {
      const p = (y-horizon)/(h-horizon);
      const screenX = w/2+(x-w/2)*(.29+p*.83);
      rect(screenX,y,Math.max(1,Math.abs(x-w/2)*.83/(h-horizon)),1,'#652eaa77');
    }
  }
  for(let i=0;i<9;i++) rect(0,horizon+Math.pow(i/9,2.4)*(h-horizon),w,1,'#7236bf88');
  rect(0,horizon,w,1,'#b363ff');
}
