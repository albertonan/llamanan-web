// The valley, high road and night sky share a 672 × 320 panorama. Everything is
// painted on an integer grid. Only the visible storeys are held in memory.
import { random } from './generator.js'

const W = 672, H = 320, centre = W / 2
const night = ['#100e29','#19143b','#241b51','#322461','#453076','#623b89','#894b91','#b95d87','#ea817f','#ffb47d','#ffdc99']
const themes = {
  jardin:    ['#10182e','#192942','#254255','#316065','#639175','#ffc57b'],
  pasarela:  ['#17112c','#28193f','#422757','#663655','#a3555a','#ffb265'],
  glaciar:   ['#121637','#1c2954','#2a4275','#426399','#6798bd','#a9e3ed'],
  caldera:   ['#1e1029','#321630','#56213a','#8e3340','#d45044','#ffa34e'],
  santuario: ['#160e31','#291849','#402464','#653898','#9c69bd','#ffcd8b'],
}
const cache = new Map()
function layer(key, height, paint) {
  if (cache.has(key)) return cache.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = height
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  paint(c)
  if (cache.size >= 24) cache.delete(cache.keys().next().value)
  cache.set(key, canvas)
  return canvas
}
function box(c, color, x, y, w = 1, h = 1) {
  c.fillStyle = color
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}
function oval(c, color, x, y, a, b = a) {
  for (let j = -b; j <= b; j++) {
    const r = Math.round(a * Math.sqrt(1 - (j / b) ** 2))
    box(c, color, x - r, y + j, 2*r + 1)
  }
}
function star(c, x, y, color, r) {
  box(c,color,x-r,y,2*r+1)
  box(c,color,x,y-r,1,2*r+1)
  box(c,'#fff0bf',x,y)
}
function crescent(c, x, y, radius) {
  // Leave the cutout transparent so bands of sky remain continuous.
  const shift = Math.round(radius * .38)
  for(let j=-radius;j<=radius;j++) {
    const w=Math.round(Math.sqrt(radius**2-j*j))
    const inner=(radius-1)**2-(j+shift)**2
    const end=inner<0 ? w : Math.min(w,shift-Math.round(Math.sqrt(inner)))
    if (end>=-w) box(c,'#ffdea6',x-w,y+j,end+w+1)
  }
}
function cloud(c, x, y, size, colors, rnd) {
  const balls = []
  for (let i = 0; i < 10; i++) {
    const r = size * (0.18 + rnd() * 0.55) * Math.sin((i + 1) * Math.PI / 11)
    balls.push([x + (i - 5) * size * 0.49, Math.max(2, Math.round(r))])
  }
  for (let i = 0; i < colors.length; i++) {
    for (const [u,r] of balls) oval(c, colors[i], u, y + i * 2, r * 2, r)
    box(c, colors[i], x - size*3, y+i*2, size*6, 2)
  }
  for (let i = 0; i < 9; i++) box(c, colors.at(-1), x + (rnd()-.5)*size*7, y + rnd()*size*.7, rnd()*size*1.6+1)
}

function heavens(c, seed, boss) {
  const rnd = random(seed)
  // Low down the sun sets below the castle. Beyond the cloud belt, the
  // crescent gives way to the ring of the eclipse over the summit.
  const bands = [0, 100, 194, 268, 330, 392, 442, 480, 514, 540, 562, 711]
  for (let i = 0; i < night.length; i++) {
    const y = bands[i]
    box(c, night[i], 0,y,W,bands[i+1]-y)
    if (i) for (let x = 0; x < W; x += 2) {
      box(c, night[i-1], x, y + x%4/2)
      if (x%4) box(c, night[i], x, y-2)
    }
  }
  for (let i = 0; i < 1150; i++) {
    const x = rnd()*W, y = rnd()*451
    if (i % 41 === 0) star(c,x,y,'#b495df', i%3+1)
    else box(c, ['#615593','#9286ba','#ba9ace'][i%3],x,y)
  }
  // An arc of closely spaced stars, with dark pockets between the clusters.
  for (let i=0; i<2700; i++) {
    const x = rnd()*W
    const y = 192 - x*.2 + (rnd()+rnd()+rnd()-1.5)*50 + Math.sin(x*.05)*9
    box(c, ['#36266b','#4a3379','#70509b'][i%3], x,y)
  }
  const x = centre + (seed % 2 ? 52 : -52)
  oval(c, '#ffb47d',x,508,38)
  oval(c, '#ffdc99',x,508,33)
  oval(c, '#fff3c4',x,508,28)
  for (let j=0; j<6; j++) box(c, night[8 + Math.floor(j/3)], x-37+j*4,508+j*5,72-3*j,1+j%2)
  const mx = centre + (boss ? 0 : -22), my = boss ? 126 : 116
  const gold = boss ? ['#ff795d','#72d9ff','#dd8afa','#68f3c3'][seed % 4] : '#f3b26e'
  for (let j=0;j<110;j++) {
    const a = rnd()*Math.PI*2, r=47+rnd()*14
    box(c, '#65335d', mx+Math.cos(a)*r, my+Math.sin(a)*r, 2, 2)
  }
  for (const [color,r] of [['#7c395b',48],[gold,45],['#ffe2a1',42],['#23143c',40],['#100e29',38]]) oval(c,color,mx,my,r)
  for (const d of [-1,1]) {
    const rim = mx+d*43
    box(c, gold, rim - 12,my,25)
    star(c,rim,my,'#ffecb2',4)
    if (boss) {
      // The guardian's seal is edged like a woven diamond.
      for (let j=-33; j<=33; j++) {
        const w = 67-Math.abs(j)
        box(c,'#804868',mx+d*w,my+j,2)
        if (!(j%4)) box(c,gold,mx+d*(w+6),my+j)
        box(c,'#804868',mx+j,my+d*w,1,2)
      }
      star(c,mx,my+d*67,gold,5)
      star(c,mx+d*67,my,gold,5)
      for (let j=0;j<3;j++) {
        const x=mx+d*(92+22*j)
        spire(c,x,321,58+14*j,9,['#171230','#241745','#402461','#653898','#9c69bd','#ad638d'],rnd)
      }
    }
  }
  if (boss) for(let j=0;j<12;j++) cloud(c,rnd()*W,270+rnd()*54,13+rnd()*13,['#322461','#241b51','#19143b'],rnd)
  for (let i=0;i<16;i++) cloud(c,rnd()*W,443+rnd()*102,6+rnd()*12,['#f9a588','#ba6085','#914f88'],rnd)
}
function pine(c, x, y, h, color) {
  box(c,color,x-1,y-h,2,h)
  for (let i=1;i<=5;i++) {
    const width = Math.max(2,Math.floor(h*(i+3)/48))
    for (let j=0;j<width;j++) box(c,color,x-j,y-h+(i-1)*h*.14+j*2,2*j+1,2)
  }
}
function mountain(c, rnd, y, color, light, snow) {
  let x=-50
  while (x<W) {
    const w=50+Math.floor(rnd()*90), height=Math.floor(w*(.48+rnd()*.4))
    const peak=x+Math.floor(w*.5)
    let noise=0
    for (let j=0; j<w; j++) {
      noise = Math.max(-4,Math.min(4,noise + Math.floor(rnd()*5)-2))
      const q = Math.abs(j-w/2)*2/w
      const top=y-height+Math.round(q*height+noise)
      box(c,color,x+j,top,1,height+100)
      if (x+j<peak) box(c,light,x+j,top,1,(1-q)*height*.2+rnd()*4)
      if (snow && q<.24) box(c,snow,x+j,top,1,Math.floor((.24-q)*24+rnd()*4))
    }
    x += Math.round(w*.63)
  }
}
function spire(c,x,y,h,w,p,rnd) {
  const roof = Math.floor(w*1.65)
  box(c,p[0],x-w,y-h,w*2,h)
  box(c,p[1],x-w+2,y-h,w-1,h)
  box(c,p[2],x-w+2,y-h,2,h)
  for (let j=0;j<roof;j++) {
    const r=Math.floor((j/roof)**1.4*(w+3))
    box(c,p[0],x-r,y-h-roof+j,2*r+1)
    box(c,p[2],x-r,y-h-roof+j,Math.max(1,r*.48))
  }
  box(c,p[0],x,y-h-roof-8,1,10)
  box(c,p[4],x+1,y-h-roof-7,6,3)
  for (let j=4;j<h-4;j+=10) {
    box(c,p[2],x-w-1,y-h+j-3,2*w+2,1)
    for (let k=-w+3;k<w-2;k+=5) box(c,rnd()>.4?p[5]:p[0],x+k,y-h+j,2,4)
  }
}
function valley(c,seed) {
  const rnd=random(seed+47)
  mountain(c,rnd,248,'#87497d','#ae5b85','#ffd594')
  mountain(c,rnd,296,'#553976','#734684','#c988a3')
  for(let i=0;i<5;i++) {
    const x=70+i*147
    spire(c,x,292,85+Math.floor(rnd()*44),13,themes.pasarela,rnd)
    for (const d of [-1,1]) spire(c,x+d*16,292,53+Math.floor(rnd()*35),7,themes.pasarela,rnd)
  }
  for(let x=0;x<W;x+=3) {
    const y=276+Math.round(Math.sin(x*.04)*16)
    box(c,'#28204b',x,y,3,80)
    pine(c,x,y+5,10+rnd()*29,'#28204b')
    pine(c,x,328,16+rnd()*46,'#16142f')
  }
}

// The title looks across the same valley from Nan's ledge.
export function titleValley(canvas) {
  canvas.width=W
  canvas.height=H
  const c=canvas.getContext('2d'), rnd=random(791)
  c.drawImage(layer('title',710,p=>heavens(p,791,false)),0,-334)
  crescent(c,119,61,21)
  star(c,143,66,'#ffe398',3)
  for(let i=0;i<12;i++) cloud(c,rnd()*W,88+rnd()*65,5+rnd()*9,['#e08491','#93498e','#743988'],rnd)
  mountain(c,rnd,224,'#ac527f','#de7984','#ffcb88')
  mountain(c,rnd,249,'#683f81','#8c4f8b','#e07886')
  // Reflected strips of the sunset, interrupted by wooded banks.
  for(let y=214;y<H;y++) {
    box(c,night[Math.max(2,7-Math.floor((y-214)/20))],0,y,W)
    const x=centre+50+Math.sin(y*.08)*30
    for(let i=0;i<8;i++) box(c,i%2 ? '#f6997d':'#ce677e',x+(rnd()-.5)*(y-120),y,1+rnd()*21)
    for(const d of [-1,1]) {
      const bank=x+d*(y-188+Math.sin(y*.12)*14+rnd()*4)
      box(c,y>258?'#261946':'#422660',d<0?0:bank,y,d<0?bank:W-bank)
    }
  }
  const castle=['#271840','#442358','#763968','#934874','#ff9860','#ffd27b']
  for(const [x,h,w] of [[505,76,15],[557,113,14],[597,63,14],[533,100,19],[507,51,13],[565,66,19],[587,36,9]]) {
    spire(c,x,226,h,w,castle,rnd)
  }
  for(const d of [-1,1]) {
    for(let i=0;i<115;i++) {
      const x=d<0?i*3:W-i*2.35
      const y=219+i*.4+11*Math.sin(i*.14)
      box(c,'#251637',x,y,4,110)
      pine(c,x,y,15+Math.floor(rnd()*30),'#251637')
    }
    for(let i=0;i<45;i++) {
      const x=d<0?7*i:W-i*5
      const y=271+i*1.6
      box(c,'#140f2a',x,y-3,8,90)
      pine(c,x,y,20+Math.floor(rnd()*62),'#140f2a')
    }
  }
  for(let i=0;i<14;i++) {
    const x=i*16, y=236
    box(c,'#160f2d',x,y,16,85)
    box(c,'#382052',x,y,15,12+rnd()*38)
    box(c,'#5a3570',x,y,5,8+rnd()*13)
    box(c,'#994872',x,y,16,6)
    box(c,'#ea876a',x,y,16,2)
    if(i>6 && i<11) continue
    for(let j=0;j<7;j++) box(c,j%2?'#bc5974':'#ffb37a',x+rnd()*15,y-rnd()*4,2,4)
    if(i%2) {
      const length = 6+Math.floor(rnd()*16)
      for(let j=0;j<length;j++) {
        const u=x+Math.sin(j*.68+i)*3
        box(c,'#693770',u,y+3*j,3,4)
        if(j%2) box(c,j%3?'#ac5382':'#ea876a',u-2+j%4,y+3*j,5,2)
      }
      star(c,x,y-5,'#ffdf89',2)
    }
  }
}

// A different silhouette breaks the horizon in each biome. The islands
// are anchored in world space so falling back down returns to the same view.
function island(c,x,y,r,name,rnd) {
  const p=themes[name]
  for (let j=-r;j<=r;j+=3) {
    const h=(1-Math.abs(j)/r)*r*(.46+rnd()*.52)
    box(c,p[0],x+j,y,3,h+3)
    box(c,p[1],x+j,y,1,h*.7)
    box(c,p[3],x+j,y-1,3,3)
    if (j%4===0) box(c,p[2],x+j,y,2,h*.54+7)
  }
  if(name==='jardin') {
    for(let i=0;i<9;i++) pine(c,x+(rnd()-.5)*r*1.7,y,12+rnd()*r,p[i%3])
    for(let j=0;j<6;j++) box(c,p[j%2+2],x-7+j*2,y,2,r*1.6+rnd()*18)
  } else if(name==='glaciar'||name==='caldera') {
    for(let i=0;i<7;i++) {
      const u=x+(i-3)*r*.23, h=10+Math.floor(rnd()*r)
      for(let j=0;j<h;j++) {
        const a=Math.floor((h-j)*.16)
        box(c,p[1],u-a,y-j,a*2+1)
        box(c,p[3],u-a,y-j,a)
        if (j>h*.64) box(c,p[4],u-a,y-j,a+1)
      }
      if(name==='caldera') box(c,p[4],u,y+1,1,rnd()*22+3)
    }
  } else {
    spire(c,x,y,r+17,10,p,rnd)
    for(const d of [-1,1]) spire(c,x+18*d,y,r*.54,6,p,rnd)
    if(name==='santuario') {
      const b=y-r-57
      oval(c,p[3],x,b,7)
      oval(c,p[0],x,b,5)
      star(c,x,b,p[5],2)
    }
  }
}
function storey(c,seed,n,name) {
  const rnd=random(seed ^ Math.imul(n+13,0x459bf3b))
  const p=themes[name]
  for(let i=0;i<13;i++) cloud(c,rnd()*W,46+rnd()*165,7+rnd()*18,[p[3],p[2],p[1]],rnd)
  const x=centre+(n%2?1:-1)*(51+Math.floor(rnd()*48))
  for (const u of [x, x-218,x+218]) island(c,u,125+rnd()*20,28+Math.floor(rnd()*32),name,rnd)
  for(let i=0;i<7;i++) cloud(c,rnd()*W,181+rnd()*44,8+rnd()*16,[p[2],p[1]],rnd)
}

// Fragments of the tower pass close to the camera. Preserve an open centre
// and let the last stretch climb completely clear of the masonry.
function frame(c, seed, n, name) {
  const p=themes[name], rnd=random(seed ^ Math.imul(n+1,0x726d13))
  for (const d of [-1,1]) {
    c.save()
    c.translate(centre+d*128,0)
    c.scale(-d,1)
    const w=6+Math.floor(rnd()*13)
    if (n > 0 && rnd() < .32) {
      // Broken colonnade. Only the hanging chain and its pennant remain.
      const a = 34+Math.floor(rnd()*46)
      box(c,p[1],5,0,2,a)
      box(c,p[3],-8,a,27,3)
      box(c,p[1],-6,a+3,22,44)
      for(let j=0;j<11;j++) {
        box(c,p[1],-6+j,a+47+j,22-2*j)
        box(c,p[3],5-Math.floor(j*.5),a+13+j,j+1)
        box(c,p[3],5-Math.floor(j*.5),a+33-j,j+1)
      }
      star(c,5,a+23,p[5],3)
      c.restore()
      continue
    }
    for(let y=0;y<240;y+=12) {
      const a=y%24?0:10
      for(let x=w-22+a;x>=-32;x-=22) {
        const width=Math.min(w-x,22)
        box(c,p[0],x,y,width,12)
        box(c,rnd()>.7?p[2]:p[1],x+1,y+1,width-2,10)
        box(c,p[2],x+1,y+1,width-3,1)
      }
    }
    for (let i=0;i<4;i++) box(c,p[i],w-6+i*2,0,2,240)
    const y=40+Math.floor(rnd()*55)
    for(let i=0;i<4;i++) box(c,p[3-i],-25,y+i*4, w+35-i*2,4)
    if (name==='jardin') {
      for(let i=0;i<38;i++) {
        const x=w+Math.sin(i*.35)*5
        box(c,p[2],x,y+4*i,2,6)
        box(c,p[i%2+2],x-(i%2)*5,y+4*i,7,3)
        if(i%11===0) box(c,p[5],x,y+4*i,2,2)
      }
    } else if(name==='glaciar') {
      for(let i=0;i<6;i++) {
        const h=14+rnd()*47
        for(let j=0;j<h;j++) box(c,p[i%2+2],w+8-i*5,y+16+j,1+Math.floor(4*(1-j/h)),1)
      }
    } else {
      const x=w+8
      for(let i=0;i<12;i++) box(c,p[2],x-(i%2),y+5*i,1+i%2*2,4)
      box(c,p[0],x-5,y+60,11,16)
      box(c,p[3],x-4,y+62,9,12)
      box(c,p[5],x-2,y+63,5,9)
      box(c,p[4],x-7,y+59,15,2)
      box(c,p[4],x-6,y+75,13,2)
    }
    c.restore()
  }
}

export function altitude(g) {
  return g.boss ? 1 : Math.max(0, Math.min(1, g.camera / Math.max(1,g.height-12)))
}
const views = new WeakMap()
export function vista(ctx,g) {
  let c=views.get(ctx)
  if(!c) {
    const surface=document.getElementById('vista')
    surface.width=W
    surface.height=H
    c=surface.getContext('2d')
    c.imageSmoothingEnabled=false
    views.set(ctx,c)
  }
  const lift=altitude(g), seed=(g.seed ^ Math.imul(g.loop+1,104729))>>>0
  const dx=Math.max(-8,Math.min(8,g.player.x-8))
  const dy=g.player.y-g.camera-6
  const skyY=Math.max(0,Math.round((1-lift)*318-dy*.28))
  box(c,night[0],0,0,W,H)
  c.drawImage(layer('sky'+seed+!!g.boss,710,p=>heavens(p,seed,g.boss)),Math.round(-dx*.25),-skyY)
  if (lift > .08 && lift < .82) {
    c.globalAlpha = Math.min(1,(lift-.08)*12,(.82-lift)*12)
    const mx=centre+58-Math.round(dx*.25),my=308-skyY
    crescent(c,mx,my,17)
    c.globalAlpha=1
  }
  const t=g.elapsed
  for(let i=0;i<28;i++) {
    const x=(i*79+seed)%W, y=(i*61+seed)%410-skyY
    if(y>=0 && Math.sin(t*2+i)>.75) star(c,x,y,'#ac89c2',1)
  }
  if(lift<.45) c.drawImage(layer('valley'+seed,H,p=>valley(p,seed)),Math.round(-dx*.5),Math.round(lift*510+dy*.5))
  if (lift > .55) {
    const tick = t % 8
    if (tick < 1.5) {
      const px=centre+108-tick*160, py=32+tick*72
      for(let j=0;j<16;j++) box(c,night[8-Math.floor(j*.4)],px+j*2,py-j,2,1)
      star(c,px,py,'#f6d893',2)
    }
  }
  const name=g.grounds[g.tramo]
  const scroll=Math.round(g.camera*2.15+dy*.7)
  const nearest=Math.floor(scroll/240)
  for(let n=nearest-1;n<=nearest+1 && !g.boss;n++) {
    if(n<1) continue
    const y=scroll-n*240
    const ground=g.grounds[Math.min(g.grounds.length-1,Math.floor(n*240/(2.15*g.height)*g.grounds.length))]
    const key=seed+'-'+n+ground
    if(lift>.87) c.globalAlpha=Math.max(0,(1-lift)*7)
    c.drawImage(layer(key,240,p=>storey(p,seed,n,ground)),Math.round(-dx*.9),y)
    c.globalAlpha=1
  }
  if(lift<.96) {
    const motion=Math.round(g.camera*6.7+dy*1.15)
    c.globalAlpha=Math.min(1,(.96-lift)*12)
    for(let n=Math.floor(motion/240)-1;n<=Math.floor(motion/240)+1;n++) {
      const area=g.grounds[Math.max(0,Math.min(g.grounds.length-1,Math.floor(n*240/(6.7*g.height)*g.grounds.length)))]
      c.drawImage(layer('wall'+seed+'-'+n+area,240,p=>frame(p,seed,n,area)),Math.round(-dx*1.6), motion-n*240)
    }
    c.globalAlpha=1
  } else {
    const p=themes[name]
    for(const d of [-1,1]) {
      const x=centre+d*119-Math.round(dx)
      box(c,p[0],x-7,0,15,H)
      box(c,p[2],x-5,0,3,H)
      for(let j=0;j<6;j++) box(c,p[3],x-9,j*60+9,19,3)
    }
  }
  ctx.drawImage(c.canvas,centre-128,0,256,H,0,0,256,H)
  box(ctx,g.boss ? '#110e2c26' : '#110e2c55',0,0,256,H)
}
