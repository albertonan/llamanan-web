// The same striped cloth marks the small doorway and the awning inside.
const ink = '#180f29', gold = '#ffb749', cream = '#fff2a1'
function palette(room) {
  if (room.kind === 'spring') return ['#204477', '#49d1ee']
  if (room.kind === 'forge') return ['#8b2f3e', '#ff9141']
  if (room.kind === 'bargain') return ['#6b2375', '#df63a4']
  if (room.kind === 'lives') return ['#7f2046', '#e6365b']
  if (room.kind === 'coins') return ['#863346', '#eb7434']
  if (room.kind === 'secret') return ['#4c2473', '#a660da']
  return ['#145268', '#21aa96']
}

function brush(ctx) {
  return (x,y,w,h,color) => {
    ctx.fillStyle = color
    ctx.fillRect(x,y,w,h)
  }
}

export function doorway(ctx, room, x, y, t, hold) {
  const [shade, cloth] = palette(room)
  const rect = brush(ctx)
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(-room.side,1)
  rect(0,-35,17,35,ink)
  rect(0,-31,11,30,room.opened ? '#492942' : shade)
  rect(12,-34,3,34,'#af5b47')
  rect(12,-33,1,33,gold)
  rect(0,-39,19,10,ink)
  for (let i=0; i<4; i++) {
    rect(4*i,-38,4,8,i%2 ? cream : cloth)
    rect(4*i,-31,3,2,i%2 ? gold : shade)
  }
  const dx = Math.round(Math.sin(t * 5))
  for (let i=0;i<4;i++) rect(2+i+dx,-17-i,2,2*i+1,room.opened ? cream : gold)
  if (room.hold > 0) {
    rect(0,-42,19,3,ink)
    rect(1,-42,Math.round(17*room.hold/hold),2,cream)
  }
  ctx.restore()
}

// A vaulted, woven shop, drawn in world coordinates as it slides on screen.
// The merchant watches the llama from behind the counter.
export function stall(ctx, room, x, y, t, playerX) {
  const [shade,cloth] = palette(room)
  const rect = brush(ctx)
  ctx.save()
  ctx.translate(x,y)
  const left = room.side < 0 ? -112 : -144
  rect(left,-320,256,640,ink)
  // Recessed brickwork and the stepped arch around the counter.
  for (let j=-12;j<16;j++) {
    for (let i=-3;i<3;i++) {
      const px = i*38 + (j%2 ? 19 : 0)
      if (px<left || px+36>left+256) continue
      rect(px,j*16,36,14,(j+i)%3 ? '#281937' : '#311e3c')
      rect(px+3,j*16,26,1,'#452548')
    }
  }
  for (let i=0;i<10;i++) {
    const w=30+i*8
    rect(-w,-188+i*7,2*w,188-i*7,'#683652')
  }
  for (let i=0;i<10;i++) {
    const w=30+i*8
    rect(3-w,-185+i*7,2*w-6,185-i*7,'#372041')
  }
  for (let i=0;i<10;i++) {
    const w=30+i*8
    rect(8-w,-178+i*7,2*w-16,178-i*7,'#211634')
  }
  // Starlight and the moon above the awning.
  for (let i=0;i<42;i++) {
    const px=(i*37)%109-54, py=-155+((i*69)%49)
    rect(px,py,1,1,Math.floor(t*2+i)%5 ? '#805588' : cream)
  }
  for (let i=-12;i<=12;i++) {
    const w=Math.round(Math.sqrt(145-i*i))
    rect(-w,-148+i,2*w,1,cream)
    rect(4-w,-152+i,2*w,1,'#211634')
  }
  for (const dir of [-1,1]) {
    const pole=dir*79
    rect(pole-4,-108,9,108,'#663345')
    rect(pole-3,-108,2,108,'#cf7250')
    for(let i=0;i<5;i++) rect(pole-4,-17*i-10,9,2,gold)
    const lamp=dir*63
    const bob=Math.round(Math.sin(t*3+dir)*2)
    rect(lamp,-98,1,39+bob,gold)
    rect(lamp-13,-74+bob,27,30,'#ff93491b')
    rect(lamp-8,-69+bob,17,20,shade)
    rect(lamp-6,-68+bob,13,16,gold)
    rect(lamp-3,-67+bob,7,14,cream)
    rect(lamp-4,-51+bob,9,3,cloth)
    rect(lamp-1,-48+bob,3,6,gold)
  }
  rect(-90,-113,180,25,ink)
  for(let i=-7;i<=7;i++) {
    const x=i*12-6
    rect(x,-111,12,22,i%2 ? cloth : cream)
    rect(x,-96,12,8,i%2 ? shade : gold)
    rect(x+2,-88,8,4,i%2 ? cloth : cream)
    rect(x+5,-84,2,3,gold)
  }
  rect(-91,-114,182,3,gold)
  rect(-81,-117,162,3,shade)
  // Tawny shop owl, with a pair of brass spectacles.
  ctx.save()
  ctx.translate(0,Math.round(Math.sin(3*t)))
  rect(-16,-65,32,44,'#813754')
  rect(-13,-70,26,48,'#bb5a43')
  for(const d of [-1,1]) {
    const eye=d*8
    rect(d*14-3,-75,6,15,'#bb5a43')
    rect(d*13-2,-72,4,7,gold)
    rect(eye-8,-64,16,14,gold)
    rect(eye-6,-66,12,18,gold)
    rect(eye-6,-62,12,10,cream)
    rect(eye-4,-64,8,14,cream)
    const blink=t%3.8 < .13
    rect(eye-3+Math.sign(playerX-x),blink ? -57 : -61,6,blink?1:9,ink)
    if (!blink) rect(eye,-60,2,2,'white')
    rect(d*15-4,-48,8,13,'#6a3148')
  }
  rect(-3,-52,6,4,gold)
  rect(-1,-48,2,3,cream)
  rect(-12,-44,24,5,cloth)
  ctx.restore()
  rect(-69,-36,138,33,'#552337')
  rect(-72,-38,144,6,'#a74c3c')
  rect(-72,-38,144,2,gold)
  rect(-20,-34,40,34,shade)
  for(let i=-4;i<=4;i++) rect(i*4,-32+Math.abs(i)*3,4,4,cloth)
  // Point back to the tower when its wall has scrolled out of view.
  const exit = -room.side
  const arrow = exit * (125 + Math.round(2*Math.sin(4*t)))
  rect(arrow-8,-22,17,17,ink)
  for (let i=0;i<5;i++) rect(arrow+exit*(2-i),-14-i,2,2*i+1,cream)
  rect(arrow-5,-15,11,3,cream)
  rect(left,0,256,5,gold)
  rect(left,4,256,11,shade)
  for(let i=0;i<16;i++){
    const u=left+16*i
    rect(u,0,14,2,cream)
    rect(u+2,5,10,3,cloth)
    rect(u+5,8,4,3,gold)
    rect(u+4,15,6,5+i%3*3,shade)
  }
  ctx.restore()
}
