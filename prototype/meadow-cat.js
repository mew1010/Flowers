// Çayırdaki küçük siyah kedi: görsel bir kez yüklenir, yeri tohuma göre değişir; simgelerden ve manzara öğelerinden uzağa yatar.
// Renkli kediler: görselleri bir kez çizilir (sırtüstü duruş siyah kedinin görselinden boyanır), dinlenir, gezinir, yuvarlanırlar.
// Atlas: satır 0-3 kedi, 4-5 sincap. Kedi sütunları: 0 sırtüstü, 1 kıvrılmış, 2-5 yürüyüş, 6 oturmuş (kuyruk sağda), 7 gerinme, 8 pusu, 9 oturmuş (kuyruk solda).
// Sincap sütunları: 0-3 sıçrayarak koşu, 4-5 oturup yemek yeme (kuyruk iki yanda), 6 dikilip bakma, 7 kazma. Hepsi üstten, baş yukarı.
const MEADOW_PAL_MAX=8,MEADOW_PAL_COLS=10,MEADOW_PAL_ROWS=6,MEADOW_SQ_SCALE=.8;   // sincap sprite'ı kediden bu kadar küçük çizilir
const MEADOW_PAL_CELL=128,MEADOW_PAL_SPEED=12,MEADOW_PAL_SCALE=1.25;   // siyah yavruya göre boy
const MEADOW_PAL_COATS=[
  {fur:'#da8c3e',belly:'#f7dfb4',ink:'#4a2a18',marks:['#a9561f','#a9561f'],stripes:true},  // sarman
  {fur:'#8b8f98',belly:'#d8d9de',ink:'#2c2e34',marks:['#6c707a','#6c707a'],stripes:true},  // gri
  {fur:'#f3ede2',belly:'#e6d2c4',ink:'#3a322d',marks:['#d9893c','#4b4039'],stripes:false}, // üç renkli
  {fur:'#e8c998',belly:'#fcf0d8',ink:'#5a3d28',marks:['#c99a62','#c99a62'],stripes:false}, // krem
];
const MEADOW_SQ_COATS=[
  {fur:'#a9552a',belly:'#efe0c6',dark:'#5a2c14',tail:'#c9753b',tip:'#f2d3a0'},   // kızıl
  {fur:'#8b9097',belly:'#e6e7e8',dark:'#41454b',tail:'#a8adb4',tip:'#eef0f1'},   // gri
];
// Desen yerleri: [x, y, yarı boy, yarı en, açı, renk sırası]
const MEADOW_PAL_MARKS={
  stripes:{back:[[52,26,3,9,.3,0],[62,24,3,10,.45,0],[104,86,4,15,-.4,0],[98,100,4,14,-.5,0],[30,72,4,13,.25,0],[96,52,12,4,-.7,0],[102,108,12,4,.2,0]],
    curl:[[70,44,3,14,-.5,0],[84,52,3,15,-.8,0],[94,66,4,14,-1.15,0],[44,32,2.5,8,0,0],[53,31,2.5,9,.1,0]],
    walk:[[64,52,14,2.3,0,0],[64,60,16,2.3,0,0],[64,68,17,2.3,0,0],[64,76,17,2.3,0,0],[64,84,16,2.3,0,0],[64,92,12,2.3,0,0],[64,66,2.2,26,0,0],[64,22,1.8,6,0,0],[57,25,1.6,5,-.35,0],[71,25,1.6,5,.35,0]],
    loaf:[[64,62,14,2.3,0,0],[64,70,17,2.3,0,0],[64,78,20,2.3,0,0],[64,86,22,2.3,0,0],[64,94,18,2.3,0,0],[64,32,1.8,6,0,0],[57,35,1.6,5,-.35,0],[71,35,1.6,5,.35,0]],
    stretch:[[64,62,12,2.3,0,0],[64,70,14,2.3,0,0],[64,78,14,2.3,0,0],[64,86,13,2.3,0,0],[64,94,10,2.3,0,0],[64,32,1.8,6,0,0],[57,35,1.6,5,-.35,0],[71,35,1.6,5,.35,0]],
    crouch:[[64,56,15,2.3,0,0],[64,64,17,2.3,0,0],[64,72,18,2.3,0,0],[64,80,18,2.3,0,0],[64,88,15,2.3,0,0],[64,26,1.8,6,0,0],[57,29,1.6,5,-.35,0],[71,29,1.6,5,.35,0]]},
  patches:{back:[[46,34,17,13,-.4,0],[92,92,19,22,.5,1],[30,88,12,12,0,0],[104,112,16,9,.3,0]],
    curl:[[86,56,22,18,.5,0],[74,92,18,13,0,1],[38,34,13,10,-.4,1]],
    walk:[[55,62,11,14,-.3,0],[74,86,13,15,.3,1],[59,28,8,7,-.3,0],[66,100,6,6,0,1]],
    loaf:[[54,66,12,12,0,0],[78,88,13,14,.4,1],[55,34,9,8,0,0]],
    stretch:[[55,66,10,12,0,0],[74,86,11,13,.3,1],[58,34,7,7,0,0]],
    crouch:[[54,64,11,14,0,0],[76,84,12,14,.3,1],[58,28,8,7,0,0]]},
};
function meadowPalRandom(seed) {
  let state=seed|0;
  return ()=>{
    state=(state+0x6d2b79f5)|0;
    let v=Math.imul(state^state>>>15,1|state);
    v^=v+Math.imul(v^v>>>7,61|v);
    return ((v^v>>>14)>>>0)/4294967296;
  };
}
function meadowPalMarks(g,coat,pose) {
  for(const [x,y,rx,ry,rot,k] of MEADOW_PAL_MARKS[coat.stripes?'stripes':'patches'][pose]||[]){
    g.fillStyle=coat.marks[k];g.beginPath();g.ellipse(x,y,rx,ry,rot,0,7);g.fill();
  }
}
// Keçe görünümlü parça: oval ve kenarında kısa tüyler
function meadowPalBlob(g,random,color,x,y,rx,ry,rot=0) {
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,rot,0,7);g.fill();
  const n=Math.round((rx+ry)*1.1),c=Math.cos(rot),s=Math.sin(rot);
  for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2+random()*.2,u=Math.cos(a)*rx,v=Math.sin(a)*ry;
    g.beginPath();g.arc(x+u*c-v*s,y+u*s+v*c,.7+random()*1.1,0,7);g.fill();
  }
}
function meadowPalTail(g,color,points,width) {
  g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.beginPath();
  g.moveTo(points[0],points[1]);g.bezierCurveTo(...points.slice(2));g.stroke();
}
function meadowPalHead(g,random,coat,x,y,r) {
  for(const side of [-1,1]){
    for(const [color,k] of [[coat.fur,1],[coat.belly,.55]]){
      g.fillStyle=color;g.beginPath();
      const ex=x+side*r*.66,ey=y-r*.6;
      g.moveTo(ex-side*r*.5*k,ey-r*.1*k);g.lineTo(ex+side*r*.34*k,ey-r*.62*k);g.lineTo(ex+side*r*.36*k,ey+r*.3*k);g.closePath();g.fill();
    }
  }
  meadowPalBlob(g,random,coat.fur,x,y,r,r*.9);
}
function meadowPalFace(g,coat,x,y,r) {
  g.fillStyle=coat.belly;g.beginPath();g.ellipse(x,y+r*.36,r*.44,r*.32,0,0,7);g.fill();
  g.strokeStyle=coat.ink;g.lineWidth=1.8;g.lineCap='round';
  for(const side of [-1,1]){
    g.beginPath();g.arc(x+side*r*.42,y+r*.04,r*.2,Math.PI*1.12,Math.PI*1.88);g.stroke();
    g.beginPath();g.arc(x+side*r*.13,y+r*.33,r*.13,.15,Math.PI-.15);g.stroke();
    g.lineWidth=1.1;
    for(const k of [0,1]){g.beginPath();g.moveTo(x+side*r*.62,y+r*(.24+k*.2));g.lineTo(x+side*r*1.16,y+r*(.16+k*.34));g.stroke();}
    g.lineWidth=1.8;
  }
  g.fillStyle='#e98b8f';g.beginPath();g.ellipse(x,y+r*.25,r*.11,r*.08,0,0,7);g.fill();
}
// ---- Kedi: yeni pozlar (üstten bakış; kürk dokusu, gölge ve gerçekçi oranlarla) ----
// Gövdeye alttan gölge, sırtına hafif ışık; kürk yönünde kısa çizgiler. Yalnız çizilmiş piksellerin üstüne biner.
function meadowPalFinish(g,random,coat,pose,cx,cy,rx,ry,hairs){
  g.save();g.globalCompositeOperation='source-atop';
  meadowPalMarks(g,coat,pose);
  g.translate(cx,cy);g.scale(1,ry/rx);
  const k=g.createRadialGradient(0,0,rx*.3,0,0,rx*1.1);
  k.addColorStop(0,'rgba(255,255,255,.12)');k.addColorStop(.6,'rgba(0,0,0,0)');k.addColorStop(1,'rgba(0,0,0,.28)');
  g.fillStyle=k;g.fillRect(-cx,-cy*rx/ry,128,128*rx/ry);
  g.setTransform(1,0,0,1,0,0);
  g.lineWidth=.9;g.lineCap='round';
  for(let i=0;i<(hairs||150);i++){
    const a=random()*7,r=Math.sqrt(random()),x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r;
    g.strokeStyle=random()<.5?'rgba(0,0,0,.10)':'rgba(255,255,255,.14)';
    g.beginPath();g.moveTo(x,y);g.lineTo(x+(random()-.5)*2,y+3+random()*3);g.stroke();
  }
  g.restore();
}
function meadowPalTailRings(g,color,points,width,coat){
  meadowPalTail(g,color,points,width);
  if(coat&&coat.stripes){g.save();g.setLineDash([width*.55,width*.7]);meadowPalTail(g,coat.marks[0],points,width*.96);g.restore();}
}
function meadowPalLeg(g,random,coat,hx,hy,px,py,w){
  g.strokeStyle=coat.fur;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(hx,hy);g.lineTo(px,py);g.stroke();
  meadowPalBlob(g,random,coat.belly,px,py,w*.58,w*.72);
}
function meadowPalHead2(g,random,coat,hx,hy,rx,ry,flat){
  for(const side of [-1,1]){
    const tri=[[hx+side*rx*.12,hy-ry*.72],[hx+side*rx*.98,hy-ry*.05],
      flat?[hx+side*rx*1.2,hy-ry*.95]:[hx+side*rx*.9,hy-ry*1.55]];
    g.fillStyle=coat.fur;g.beginPath();g.moveTo(...tri[0]);g.lineTo(...tri[2]);g.lineTo(...tri[1]);g.closePath();g.fill();
    const mx=(tri[0][0]+tri[1][0]+tri[2][0])/3,my=(tri[0][1]+tri[1][1]+tri[2][1])/3;
    g.fillStyle='rgba(226,140,140,.6)';g.beginPath();
    g.moveTo(mx+(tri[0][0]-mx)*.55,my+(tri[0][1]-my)*.55);g.lineTo(mx+(tri[2][0]-mx)*.5,my+(tri[2][1]-my)*.5);g.lineTo(mx+(tri[1][0]-mx)*.55,my+(tri[1][1]-my)*.55);g.closePath();g.fill();
  }
  meadowPalBlob(g,random,coat.fur,hx,hy,rx,ry);
  g.fillStyle=coat.belly;g.beginPath();g.ellipse(hx,hy-ry*.5,rx*.4,ry*.32,0,0,7);g.fill();
  g.fillStyle='#e48a90';g.beginPath();g.ellipse(hx,hy-ry*.8,rx*.13,ry*.1,0,0,7);g.fill();
  g.fillStyle=coat.ink;for(const side of [-1,1]){g.beginPath();g.ellipse(hx+side*rx*.46,hy-ry*.38,1.5,1.9,0,0,7);g.fill();}
  g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=.8;g.lineCap='round';
  for(const side of [-1,1])for(const k of [0,1]){g.beginPath();g.moveTo(hx+side*rx*.3,hy-ry*(.55-k*.08));g.lineTo(hx+side*rx*1.3,hy-ry*(.8-k*.5));g.stroke();}
}
function meadowPalWalk(g,random,coat,frame){
  const sw=Math.sin((frame-2)/4*Math.PI*2);
  meadowPalTailRings(g,coat.fur,[64,98,64+sw*9,110,64-sw*11,116,64+sw*7,125],8.5,coat);
  for(const [side,y,k] of [[-1,52,1],[1,52,-1],[-1,88,-1],[1,88,1]])      // çapraz bacaklar birlikte: öndeki sol + arkadaki sağ
    meadowPalLeg(g,random,coat,64+side*11,y,64+side*(y<70?19:21),y-sw*k*10-(y<70?4:0),8.5);
  meadowPalBlob(g,random,coat.fur,64,70,17.5,32);
  meadowPalBlob(g,random,coat.fur,52,87,11,14);meadowPalBlob(g,random,coat.fur,76,87,11,14);
  meadowPalBlob(g,random,coat.fur,64,48,15,12);
  meadowPalHead2(g,random,coat,64+sw*1.2,30,14,12.5,false);
  meadowPalFinish(g,random,coat,'walk',64,68,19,38);
}
function meadowPalLoaf(g,random,coat,flip){
  const t=flip?-1:1;
  meadowPalTailRings(g,coat.fur,[64+t*14,104,64+t*40,102,64+t*44,76,64+t*30,60],9,coat);
  meadowPalBlob(g,random,coat.fur,45,90,12,15);meadowPalBlob(g,random,coat.fur,83,90,12,15);
  meadowPalBlob(g,random,coat.fur,64,82,20,24);
  meadowPalBlob(g,random,coat.fur,64,62,16,14);
  for(const side of [-1,1])meadowPalBlob(g,random,coat.belly,64+side*8,57,4.6,6.4);
  meadowPalHead2(g,random,coat,64+t*2,40,16,14,false);
  meadowPalFinish(g,random,coat,'loaf',64,76,26,30);
}
function meadowPalStretch(g,random,coat){
  meadowPalTailRings(g,coat.fur,[64,100,72,110,56,118,50,126],8,coat);
  meadowPalBlob(g,random,coat.fur,49,92,10,14);meadowPalBlob(g,random,coat.fur,79,92,10,14);
  meadowPalBlob(g,random,coat.fur,64,78,14,26);
  meadowPalBlob(g,random,coat.fur,64,92,17,12);
  for(const side of [-1,1])meadowPalLeg(g,random,coat,64+side*9,58,64+side*10,20,8);
  meadowPalBlob(g,random,coat.fur,64,54,14,10);
  meadowPalHead2(g,random,coat,64,40,13.5,12,true);
  meadowPalFinish(g,random,coat,'stretch',64,70,20,36);
}
function meadowPalCrouch(g,random,coat){
  meadowPalTailRings(g,coat.fur,[64,98,64,110,70,118,61,126],7.5,coat);
  meadowPalBlob(g,random,coat.fur,43,90,11,14);meadowPalBlob(g,random,coat.fur,85,90,11,14);
  meadowPalBlob(g,random,coat.fur,64,74,18,27);
  for(const side of [-1,1])meadowPalLeg(g,random,coat,64+side*10,54,64+side*10,26,7.5);
  meadowPalBlob(g,random,coat.fur,64,54,16,10);
  meadowPalHead2(g,random,coat,64,35,13,11,true);
  meadowPalFinish(g,random,coat,'crouch',64,68,22,34);
}
function meadowPalDrawn(g,random,coat,frame) {
  if(frame===1){                                        // kıvrılmış uyuyor
    meadowPalBlob(g,random,coat.fur,68,70,37,34);
    g.globalCompositeOperation='source-atop';meadowPalMarks(g,coat,'curl');g.globalCompositeOperation='source-over';
    meadowPalHead(g,random,coat,48,50,23);
    meadowPalTail(g,coat.stripes?coat.marks[0]:coat.marks[1],[104,70,106,108,68,118,38,94],12);
    meadowPalFace(g,coat,48,52,23);
    meadowPalFinish(g,random,coat,'',68,70,38,34,120);
    return;
  }
  if(frame<6)meadowPalWalk(g,random,coat,frame);
  else if(frame===6||frame===9)meadowPalLoaf(g,random,coat,frame===9);
  else if(frame===7)meadowPalStretch(g,random,coat);
  else meadowPalCrouch(g,random,coat);
}

// ---- Sincap (üstten, baş yukarı) ----
function meadowSqBez(p,t){const u=1-t;return [u*u*u*p[0]+3*u*u*t*p[2]+3*u*t*t*p[4]+t*t*t*p[6],u*u*u*p[1]+3*u*u*t*p[3]+3*u*t*t*p[5]+t*t*t*p[7]];}
// Gür kuyruk: koyu kenar, ana renk, ince açık orta çizgi ve kenarda tüy kabarcıkları
function meadowSqTail(g,random,sq,pts,w){
  const stroke=(color,width)=>{g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.beginPath();g.moveTo(pts[0],pts[1]);g.bezierCurveTo(...pts.slice(2));g.stroke();};
  stroke(sq.fur,w+3);
  for(let i=0;i<34;i++){const t=.1+i/34*.9,[x,y]=meadowSqBez(pts,t),[x2,y2]=meadowSqBez(pts,Math.min(1,t+.03)),a=Math.atan2(y2-y,x2-x)+Math.PI/2,side=random()<.5?-1:1,r=w*(.5+random()*.12)*(1-.3*t)*side;
    g.fillStyle=sq.tail;g.beginPath();g.arc(x+Math.cos(a)*r,y+Math.sin(a)*r,1.3+random()*1.6,0,7);g.fill();}
  const [tx,ty]=meadowSqBez(pts,1),grad=g.createLinearGradient(pts[0],pts[1],tx,ty);
  grad.addColorStop(0,sq.tail);grad.addColorStop(.55,sq.tail);grad.addColorStop(1,sq.tip);
  stroke(grad,w);
  g.strokeStyle='rgba(60,30,12,.28)';g.lineWidth=1.1;   // kuyruktaki tüy bantları
  for(const t of [.25,.45,.65]){const [x,y]=meadowSqBez(pts,t),[x2,y2]=meadowSqBez(pts,t+.02),a=Math.atan2(y2-y,x2-x)+Math.PI/2;
    g.beginPath();g.arc(x,y,w*.5,a-.9,a+.9);g.stroke();}
}
function meadowSqHead(g,random,sq,x,y,r){
  for(const side of [-1,1]){
    g.fillStyle=sq.fur;g.beginPath();g.moveTo(x+side*r*.2,y-r*.7);g.lineTo(x+side*r*.95,y-r*.1);g.lineTo(x+side*r*.8,y-r*1.4);g.closePath();g.fill();
    g.strokeStyle=sq.dark;g.lineWidth=1.3;g.lineCap='round';g.beginPath();g.moveTo(x+side*r*.8,y-r*1.38);g.lineTo(x+side*r*.84,y-r*1.6);g.stroke();   // kulak püskülü
  }
  meadowPalBlob(g,random,sq.fur,x,y,r,r*.95);
  g.fillStyle=sq.belly;g.beginPath();g.ellipse(x,y-r*.45,r*.42,r*.3,0,0,7);g.fill();
  g.strokeStyle=sq.belly;g.lineWidth=.9;for(const side of [-1,1]){g.beginPath();g.arc(x+side*r*.46,y-r*.3,r*.26,0,7);g.stroke();}   // göz halkası
  g.fillStyle=sq.dark;for(const side of [-1,1]){g.beginPath();g.ellipse(x+side*r*.46,y-r*.3,1.6,1.8,0,0,7);g.fill();}
  g.beginPath();g.ellipse(x,y-r*.78,1.9,1.4,0,0,7);g.fill();
}
function meadowSqRun(g,random,sq,frame){
  const ext=(1+Math.cos(frame*Math.PI/2))/2,ry=14+ext*7,by=62,hy=by-ry-5,bot=by+ry;
  meadowSqTail(g,random,sq,[64,bot-3,64+18,bot+6,64-14,bot+18,64+4,Math.min(111,bot+30)],23);
  for(const side of [-1,1]){
    meadowPalBlob(g,random,sq.fur,64+side*12,bot-9,8,10);
    meadowPalBlob(g,random,sq.belly,64+side*11,bot-1+ext*6,4,7.5);
    meadowPalBlob(g,random,sq.belly,64+side*9,hy+8-ext*6,3.3,5);
  }
  meadowPalBlob(g,random,sq.fur,64,by,15,ry);
  meadowPalBlob(g,random,sq.belly,64,by+2,6,ry*.55);
  meadowSqHead(g,random,sq,64,hy,11);
  meadowPalFinish(g,random,{stripes:null,marks:[]},'',64,by,14,ry+6,90);
}
function meadowSqSit(g,random,sq,flip){
  const t=flip?-1:1;
  meadowSqTail(g,random,sq,[64+t*8,98,64+t*40,104,64+t*40,58,64+t*(flip?14:18),40],24);
  for(const side of [-1,1]){meadowPalBlob(g,random,sq.fur,64+side*13,90,8,10);meadowPalBlob(g,random,sq.fur,64+side*9,101,3.8,6.5);}
  meadowPalBlob(g,random,sq.fur,64,80,14,16);
  meadowPalBlob(g,random,sq.belly,64,72,8,9);
  meadowSqHead(g,random,sq,64+t*1.5,56,10.5);
  for(const side of [-1,1])meadowPalBlob(g,random,sq.belly,64+side*4,66,3,4.2);
  g.fillStyle='#b07a34';g.beginPath();g.ellipse(64,66,3.8,5,0,0,7);g.fill();   // avuçta meşe palamudu
  g.fillStyle='#6e4a1e';g.beginPath();g.ellipse(64,63,4.3,2.6,0,0,7);g.fill();
  meadowPalFinish(g,random,{stripes:null,marks:[]},'',64,78,16,26,80);
}
function meadowSqAlert(g,random,sq){
  meadowSqTail(g,random,sq,[64,96,64+13,102,64-12,108,64+2,112],22);
  for(const side of [-1,1]){meadowPalBlob(g,random,sq.fur,64+side*11,92,7,9);meadowPalBlob(g,random,sq.fur,64+side*8,103,3.6,6.5);}
  meadowPalBlob(g,random,sq.fur,64,84,11,17);
  meadowPalBlob(g,random,sq.belly,64,76,6.5,10);
  meadowSqHead(g,random,sq,64,54,10);
  for(const side of [-1,1])meadowPalBlob(g,random,sq.belly,64+side*4,68,2.8,4);
  meadowPalFinish(g,random,{stripes:null,marks:[]},'',64,80,14,28,80);
}
function meadowSqDig(g,random,sq){
  meadowSqTail(g,random,sq,[64,94,64+18,100,64+8,106,64-4,112],22);
  for(const side of [-1,1]){meadowPalBlob(g,random,sq.fur,64+side*12,86,7,10);meadowPalBlob(g,random,sq.belly,64+side*9,100,3.6,6.5);}
  meadowPalBlob(g,random,sq.fur,64,76,13,21);
  meadowPalBlob(g,random,sq.belly,64,70,6,9);
  meadowSqHead(g,random,sq,64,48,9.5);
  for(const side of [-1,1]){meadowPalBlob(g,random,sq.belly,64+side*6,34,3.2,5);}
  g.fillStyle='#7d5a35';for(let i=0;i<9;i++){g.beginPath();g.arc(64+(random()-.5)*34,24+random()*12,.9+random()*1.1,0,7);g.fill();}   // saçılan toprak
  meadowPalFinish(g,random,{stripes:null,marks:[]},'',64,70,15,30,80);
}
function meadowSqDrawn(g,random,sq,frame){
  if(frame<4)meadowSqRun(g,random,sq,frame);
  else if(frame<6)meadowSqSit(g,random,sq,frame===5);
  else if(frame===6)meadowSqAlert(g,random,sq);
  else if(frame===7)meadowSqDig(g,random,sq);
}
// Siyah kedi görselini renge boyar: koyu gövde → kürk, gri karın ve patiler → açık ton, beyaz çizgiler → koyu çizgi; pembe burun kalır
function meadowPalBack(g,image,coat) {
  const S=MEADOW_PAL_CELL,rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const mix=(a,b,t)=>a+(b-a)*t,ramp=(a,b,v)=>Math.max(0,Math.min(1,(v-a)/(b-a)));
  const mask=document.createElement('canvas');mask.width=mask.height=S;
  const m=mask.getContext('2d',{willReadFrequently:true});meadowPalMarks(m,coat,'back');
  const marks=m.getImageData(0,0,S,S).data;
  g.drawImage(image,0,0,S,S);
  const picture=g.getImageData(0,0,S,S),d=picture.data,fur=rgb(coat.fur),belly=rgb(coat.belly),ink=rgb(coat.ink);
  const lums=Float32Array.from({length:S*S},(_,i)=>d[i*4+3]?(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11)/255:0);
  for(let i=0;i<d.length;i+=4){
    if(!d[i+3]||d[i]-d[i+1]>40)continue;
    const lum=lums[i/4],edge=[-2,-1,1,2,-S*2,-S,S,S*2].some(o=>lums[i/4+o]>.6);   // beyaz çizginin yumuşak kenarı karın sayılmaz
    const light=edge?0:ramp(.2,.28,lum),line=edge?ramp(.18,.65,lum):ramp(.45,.7,lum),grain=edge?0:(lum-mix(.14,.34,light))*140*(1-line);
    for(let c=0;c<3;c++){
      const body=marks[i+3]?mix(fur[c],marks[i+c],marks[i+3]/255):fur[c];
      d[i+c]=mix(mix(body,belly[c],light),ink[c],line)+grain;
    }
  }
  g.putImageData(picture,0,0);
}
function meadowPalAtlas(image) {
  const S=MEADOW_PAL_CELL,atlas=document.createElement('canvas');atlas.width=S*MEADOW_PAL_COLS;atlas.height=S*MEADOW_PAL_ROWS;
  const out=atlas.getContext('2d'),cell=document.createElement('canvas');cell.width=cell.height=S;
  const g=cell.getContext('2d',{willReadFrequently:true});
  const grainify=row=>{                                // keçe dokusu
    const picture=g.getImageData(0,0,S,S),d=picture.data,grain=meadowPalRandom(row+99);
    for(let i=0;i<d.length;i+=4){const n=(grain()-.5)*14;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}
    g.putImageData(picture,0,0);
  };
  MEADOW_PAL_COATS.forEach((coat,row)=>{
    for(let frame=0;frame<MEADOW_PAL_COLS;frame++){
      const random=meadowPalRandom(row*31+7);           // aynı tüyler her karede: yürürken titremez
      g.clearRect(0,0,S,S);g.globalCompositeOperation='source-over';
      if(frame===0)meadowPalBack(g,image,coat);
      else{meadowPalDrawn(g,random,coat,frame);grainify(row);}
      out.drawImage(cell,frame*S,row*S);
    }
  });
  MEADOW_SQ_COATS.forEach((sq,i)=>{
    for(let frame=0;frame<8;frame++){
      g.clearRect(0,0,S,S);g.globalCompositeOperation='source-over';
      meadowSqDrawn(g,meadowPalRandom(i*57+3),sq,frame);grainify(40+i);
      out.drawImage(cell,frame*S,(MEADOW_PAL_COATS.length+i)*S);
    }
  });
  return atlas;
}
// area: {width, height, taskbar, icons, cloud, obstacles}
function meadowPalClear(x,y,r,area) {
  if(x<r||y<r||x>area.width-r||y>area.height-area.taskbar-r)return false;
  for(const icon of area.icons){
    if(Math.hypot(Math.max(icon.x-x,0,x-icon.x-icon.w),Math.max(icon.y-y,0,y-icon.y-icon.h))<r+area.cloud*.6)return false;
  }
  return area.obstacles.every(o=>Math.hypot(o.x-x,o.y-y)>=r*.7+o.r);
}
function meadowPalRest(c,random,frame) {
  c.state='rest';c.frame=frame===undefined?(random()<.7?1:0):frame;c.left=8+random()*12;c.squash=1;
}
function meadowPalTurn(c,dx,dy,dt,rate) {
  const want=Math.atan2(dx,-dy),turn=Math.atan2(Math.sin(want-c.a),Math.cos(want-c.a));
  c.a+=Math.max(-rate*dt,Math.min(rate*dt,turn));
  return Math.abs(turn);
}
// Hedefe giden yol boştaysa {x,y}, değilse null
function meadowPalPath(c,tx,ty,r,area) {                // aradaki düz yolda gölet, ağaç ya da simge yok
  const far=Math.hypot(tx-c.x,ty-c.y)||1;
  for(let s=12;s<far+12;s+=12){const k=Math.min(1,s/far);if(!meadowPalClear(c.x+(tx-c.x)*k,c.y+(ty-c.y)*k,r,area))return false;}
  return true;
}
function meadowPalPick(c,area,others,random,minFar,maxFar,r) {
  for(let n=0;n<14;n++){
    const a=random()*Math.PI*2,far=minFar+random()*(maxFar-minFar),tx=c.x+Math.sin(a)*far,ty=c.y-Math.cos(a)*far;
    let open=others.every(o=>o===c||Math.hypot(o.x-tx,o.y-ty)>c.size*1.3);
    if(open&&meadowPalPath(c,tx,ty,r,area))return {x:tx,y:ty};
  }
  return null;
}
function meadowPalWalkTo(c,t,gait) {                    // gait 0 yürüyüş, 1 tırıs, 2 koşu
  c.state='walk';c.tx=t.x;c.ty=t.y;c.pace=[1,2.6,8][gait|0];c.frame=2;c.squash=1;
}
function meadowPalSit(c,random,long) {
  c.state='sit';c.left=(long?10:5)+random()*(long?10:9);c.tailT=1.3+random()*2;c.clock=0;c.a0=c.a;c.frame=6;c.squash=1;
}
// Bir iş bitince sıradakini seçer: oturur, uyur, gezinir, koşar, başka kediyi ziyaret eder ya da av kollar
function meadowPalNext(c,area,others,random,sq) {
  const r=random(),near=others.filter(o=>o!==c&&['rest','sit','walk','stretch'].includes(o.state)&&meadowPalPath(c,o.x,o.y,c.size*.5,area));
  if(r<.16){meadowPalSit(c,random,false);return;}
  if(r<.26){meadowPalRest(c,random);return;}
  if(r<.40){                                            // pusu: yakındaki sincap ya da boş bir nokta
    const prey=sq.filter(s=>s.grow>.8&&Math.hypot(s.x-c.x,s.y-c.y)<260&&Math.hypot(s.x-c.x,s.y-c.y)>70);
    const t=prey.length&&random()<.6?prey[Math.floor(random()*prey.length)]:meadowPalPick(c,area,others,random,70,170,c.size*.5);
    if(t){c.state='stalk';c.tx=t.x;c.ty=t.y;c.prey=prey.indexOf(t)>=0?t:null;c.frame=8;c.squash=1;c.clock=0;return;}
  }
  if(r<.56&&near.length){                               // başka bir kediyi ziyaret eder
    const o=near[Math.floor(random()*near.length)];
    c.state='visit';c.other=o;c.role='visitor';c.clock=0;c.frame=2;c.squash=1;return;
  }
  if(r<.70){                                            // uzun gezi: haritanın öbür ucuna kadar birkaç durak
    const t=meadowPalPick(c,area,others,random,220,650,c.size*.5)||meadowPalPick(c,area,others,random,100,300,c.size*.5);
    if(t){c.trek=2+Math.floor(random()*4);meadowPalWalkTo(c,t,0);return;}
  }
  if(r<.82){                                            // koşturma: iki üç hızlı koşu
    const t=meadowPalPick(c,area,others,random,160,420,c.size*.5);
    if(t){c.zoom=1+Math.floor(random()*3);meadowPalWalkTo(c,t,2);return;}
  }
  const t=meadowPalPick(c,area,others,random,60,260,c.size*.5);
  if(t)meadowPalWalkTo(c,t,random()<.2?1:0);else meadowPalRest(c,random);
}
function stepMeadowPal(c,dt,area,others,random,sq) {
  c.left-=dt;c.clock=(c.clock||0)+dt;
  const base=MEADOW_PAL_SPEED*(c.pace||1)*c.temper;
  if(c.state==='walk'||c.state==='dash'){
    const dx=c.tx-c.x,dy=c.ty-c.y,d=Math.hypot(dx,dy),dash=c.state==='dash';
    if(d<2||(dash&&c.left<=0)){
      if(dash){meadowPalSit(c,random,true);return;}
      if(c.zoom>0){c.zoom--;const t=meadowPalPick(c,area,others,random,140,380,c.size*.5);if(t){meadowPalWalkTo(c,t,2);return;}}
      if(c.trek>0){c.trek--;const t=meadowPalPick(c,area,others,random,200,600,c.size*.5)||meadowPalPick(c,area,others,random,90,260,c.size*.5);if(t){meadowPalWalkTo(c,t,0);return;}}
      c.zoom=c.trek=0;
      if(c.pace>5)meadowPalSit(c,random,false);      // koşudan sonra soluklanır
      else meadowPalNext(c,area,others,random,sq);
      return;
    }
    if(meadowPalTurn(c,dx,dy,dt,dash?6:2.4)>(dash?1.2:.6))return;     // önce döner, sonra yürür: yan yan kaymaz
    const speed=dash?85:base,go=Math.min(d,speed*dt),x=c.x+dx/d*go,y=c.y+dy/d*go;
    // Başka kedi yola çıktıysa durur
    if(others.some(o=>o!==c&&Math.hypot(o.x-x,o.y-y)<c.size&&Math.hypot(o.x-x,o.y-y)<Math.hypot(o.x-c.x,o.y-c.y))){meadowPalSit(c,random,false);return;}
    c.x=x;c.y=y;c.walked+=go;c.frame=2+Math.floor(c.walked/(c.pace>5||dash?9:c.pace>1.5?6:3.5))%4;
    return;
  }
  if(c.state==='visit'||c.state==='chase'){            // başka kediye yürür; yetişince selamlaşır ya da kovalamaca biter
    const o=c.other,dx=o.x-c.x,dy=o.y-c.y,d=Math.hypot(dx,dy),chase=c.state==='chase';
    if(chase?((d<c.size*.95&&c.clock>1.5)||c.left<=0):d<c.size*1.15){
      if(chase){meadowPalSit(c,random,false);return;}
      c.state='greet';c.left=3+random()*3.5;c.clock=0;c.tailT=1.2+random();c.frame=6;
      if(['rest','sit','stretch'].includes(o.state)){o.state='greet';o.other=c;o.role='host';o.left=c.left;o.clock=0;o.tailT=1.5+random();o.frame=6;o.squash=1;}
      return;
    }
    if(!chase&&c.clock>40){meadowPalSit(c,random,false);return;}
    if(d<.01)return;                                    // üst üste binen kedilerde sıfıra bölme olmasın
    if(meadowPalTurn(c,dx,dy,dt,chase?6:2.8)>.7)return;
    const speed=chase?62*c.temper:base*1.7,go=Math.min(d,speed*dt);
    c.x+=dx/d*go;c.y+=dy/d*go;c.walked+=go;c.frame=2+Math.floor(c.walked/(chase?9:4))%4;
    return;
  }
  if(c.state==='greet'){                                // burun buruna selam: yüz yüze oturur, kuyruk sallanır
    c.frame=Math.floor(c.clock/c.tailT)%2?9:6;
    meadowPalTurn(c,c.other.x-c.x,c.other.y-c.y,dt,2.2);
    if(c.left<=0){
      const o=c.other;
      if(c.role==='visitor'&&random()<.45){             // oyun: biri kaçar, öteki kovalar
        const t=meadowPalPick(c,area,others,random,160,380,c.size*.5);
        if(t&&['greet','sit','rest'].includes(o.state)){meadowPalWalkTo(c,t,2);c.zoom=0;o.state='chase';o.other=c;o.clock=0;o.left=4+random()*3;o.frame=2;o.walked=0;return;}
      }
      meadowPalSit(c,random,false);
    }
    return;
  }
  if(c.state==='stalk'){                                // yere yapışıp yavaşça sokulur
    if(c.prey)c.tx=c.prey.x,c.ty=c.prey.y;
    const dx=c.tx-c.x,dy=c.ty-c.y,d=Math.hypot(dx,dy);
    if(d<c.size*.9||c.clock>16){c.state='wiggle';c.left=.9;c.frame=8;return;}
    if(meadowPalTurn(c,dx,dy,dt,3)>.5)return;
    const go=Math.min(d,5.5*c.temper*dt),x=c.x+dx/d*go,y=c.y+dy/d*go;
    if(!meadowPalClear(x,y,c.size*.5,area)){meadowPalSit(c,random,false);return;}
    c.x=x;c.y=y;c.frame=8;
    return;
  }
  if(c.state==='wiggle'){                               // atılmadan önce kıçını sallar
    c.a+=Math.sin(c.clock*30)*.012;
    if(c.left<=0){c.state='dash';c.left=.55;c.walked=0;}
    return;
  }
  if(c.state==='sit'){
    c.frame=Math.floor(c.clock/c.tailT)%2?9:6;          // kuyruğu iki yana sallar
    c.a=c.a0+Math.sin(c.clock*.7+c.row*2)*.35*Math.min(1,c.clock);   // etrafa bakınır
    if(c.left<=0){c.a=c.a0;if(random()<.4)meadowPalRest(c,random);else meadowPalNext(c,area,others,random,sq);}
    return;
  }
  if(c.state==='stretch'){
    c.squash=1+Math.sin(Math.min(1,(2.6-c.left)/2.6)*Math.PI)*.04;
    if(c.left<=0){c.squash=1;meadowPalNext(c,area,others,random,sq);}
    return;
  }
  if(c.state==='roll'){
    const k=1-Math.max(0,c.left)/c.span,turn=Math.cos(k*Math.PI*4);
    c.squash=(turn<0?-1:1)*Math.max(.3,Math.abs(turn));
    if(c.left<=0)meadowPalRest(c,random,0);
    return;
  }
  if(c.left>0)return;                                   // uyku bitti
  if(c.frame===0&&random()<.3){c.state='roll';c.frame=0;c.span=c.left=2.4;return;}
  c.state='stretch';c.frame=7;c.left=2.6;c.squash=1;
}

// ---- Sincap: yuvasından çıkar, yiyecek arar (yer, kazar, etrafa bakar), kedi yaklaşınca yuvaya kaçar ----
// c: {row, x, y, a, home:{x,y}, state, grow (0 yuvada, 1 dışarıda), ...}
function meadowSqMove(s,tx,ty,dt,speed) {
  const dx=tx-s.x,dy=ty-s.y,d=Math.hypot(dx,dy);
  if(d<3)return true;
  if(meadowPalTurn(s,dx,dy,dt,8)>1)return false;
  const go=Math.min(d,speed*dt);
  s.x+=dx/d*go;s.y+=dy/d*go;s.walked+=go;s.frame=Math.floor(s.walked/(speed>80?5:4))%4;
  return false;
}
function stepMeadowSq(s,dt,area,cats,random) {
  s.clock+=dt;s.left-=dt;
  const afraid=!['hidden','emerge','flee','dive'].includes(s.state)&&
    cats.some(c=>['walk','dash','stalk','wiggle'].includes(c.state)&&Math.hypot(c.x-s.x,c.y-s.y)<c.size*.9+s.size*2.2);
  if(afraid){s.state='flee';s.tx=s.home.x;s.ty=s.home.y;}
  switch(s.state){
    case 'hidden':
      s.grow=0;
      if(s.left<=0){s.state='emerge';s.x=s.home.x;s.y=s.home.y;s.a=random()*6.28;s.frame=6;}
      break;
    case 'emerge':
      s.grow=Math.min(1,s.grow+dt*2.4);s.frame=6;
      if(s.grow>=1){s.stops=2+Math.floor(random()*4);meadowSqNext(s,area,random);}
      break;
    case 'run':case 'flee':case 'home':{
      const flee=s.state==='flee',speed=(flee?100:s.state==='home'?58:50)*s.pace;
      if(meadowSqMove(s,s.tx,s.ty,dt,speed)){
        if(s.state==='run')meadowSqStop(s,random);else{s.state='dive';}
      }
      break;
    }
    case 'eat':
      s.frame=Math.floor(s.clock/s.tailT)%2?5:4;
      if(s.left<=0)meadowSqNext(s,area,random);
      break;
    case 'alert':
      s.frame=6;s.a=s.a0+Math.sin(s.clock*2.1)*.5;
      if(s.left<=0)meadowSqNext(s,area,random);
      break;
    case 'dig':
      s.frame=Math.floor(s.clock*4)%2?7:4;s.a=s.a0+Math.sin(s.clock*13)*.07;
      if(s.left<=0)meadowSqNext(s,area,random);
      break;
    case 'dive':                                       // yuvaya dalar: küçülüp kaybolur
      s.grow=Math.max(0,s.grow-dt*3.2);s.frame=0;
      if(s.grow<=0){s.state='hidden';s.left=4+random()*11;}
      break;
  }
}
function meadowSqStop(s,random) {
  const r=random();
  s.state=r<.55?'eat':r<.78?'alert':'dig';s.clock=0;s.a0=s.a;s.tailT=.7+random()*.9;
  s.left=s.state==='eat'?2.5+random()*4:s.state==='alert'?1+random()*1.6:1.8+random()*1.6;
}
function meadowSqNext(s,area,random) {
  if(s.stops-->0){
    const t=meadowPalPick(s,area,[],random,45,150,s.size*.5);
    if(t){s.state='run';s.tx=t.x;s.ty=t.y;s.walked=0;return;}
  }
  s.state='home';s.tx=s.home.x;s.ty=s.home.y;s.walked=0;
}
let meadowCatScene=null;
function meadowCatChoosePlace(width,height,taskbar,sceneSeed,desktopIcons,cloudSize,obstacles=[]) {
  const size=Math.max(28,Math.min(90,Math.min(width/1379,(height-taskbar)/1141)*78))*.578;
  const radius=size*.58,pad=radius+12;
  if(width<=pad*2||height-taskbar<=pad*2)return null;
  let randomState=(sceneSeed|0)^0x71a43d25;
  const random=()=>{
    randomState=(randomState+0x6d2b79f5)|0;
    let v=Math.imul(randomState^randomState>>>15,1|randomState);
    v^=v+Math.imul(v^v>>>7,61|v);
    return ((v^v>>>14)>>>0)/4294967296;
  };
  let best=null,bestScore=Infinity;
  for(let i=0;i<337;i++){
    const x=i<256?random():((i-256)%9+.5)/9;
    const y=i<256?random():(Math.floor((i-256)/9)+.5)/9;
    const p={x:pad+x*(width-pad*2),y:pad+y*(height-taskbar-pad*2)};
    let score=0;
    for(const icon of desktopIcons){
      const dx=Math.max(icon.x-p.x,0,p.x-icon.x-icon.w);
      const dy=Math.max(icon.y-p.y,0,p.y-icon.y-icon.h);
      score+=Math.max(0,radius+cloudSize+25-Math.hypot(dx,dy));
    }
    // Suya ve ağaç tepesine yatmaz
    for(const o of obstacles)score+=Math.max(0,radius+o.r+18-Math.hypot(o.x-p.x,o.y-p.y))*3;
    if(score<bestScore){best={...p,size};bestScore=score;}
    if(score===0)break;
  }
  return best;
}
function meadowCatTailAngle(time,sceneSeed) {
  const period=10+Math.abs(sceneSeed%4),age=(time+Math.abs(sceneSeed%1300)/1000)%period-3;
  if(age<0||age>=1.6)return 0;
  const t=age/1.6;
  // Çoğu zaman kıpırdamadan yatar, arada kuyruğunu iki kez yumuşakça sallar; hareket başladığı duruşta biter.
  return Math.sin(t*Math.PI*4)*Math.pow(Math.sin(t*Math.PI),2)*.34;
}
function prepareMeadowCat(now=0) {
  if(!meadowCatScene)meadowCatScene=createMeadowCatScene();
  return meadowCatScene.prepare(now);
}
function createMeadowCatScene() {
  const texture=gl.createTexture();let ready=false,signature='',place=null;
  let time=0,previousTime=null;
  const palTexture=gl.createTexture(),random=meadowPalRandom(Date.now()),data=new Float32Array(MEADOW_PAL_MAX*4),pose=new Float32Array(MEADOW_PAL_MAX*3);
  let pals=[],squirrels=[],area=null,sqArea=null;
  const image=new Image();
  image.onload=()=>{
    const sprite=document.createElement('canvas');sprite.width=sprite.height=384;
    sprite.getContext('2d').drawImage(image,0,0,384,384);
    gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sprite);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE12);gl.bindTexture(gl.TEXTURE_2D,palTexture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,meadowPalAtlas(image));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);ready=true;
  };
  image.onerror=()=>console.warn('Çayır kedisi görseli yüklenemedi');
  image.src='assets/meadow-black-kitten.webp';
  return {prepare(now){
    const dt=previousTime===null?0:Math.max(0,Math.min(.1,(now-previousTime)/1000));
    time+=dt;previousTime=now;
    if(!ready)return null;
    // Manzarayla birlikte yer değiştirir: boyut ya da tohum değişince ve simgeler ilk kez geldiğinde
    const decor=typeof meadowDecor!=='undefined'?meadowDecor:null;
    const next=[W,H,TASKBAR,seed,decor&&decor.signature].join(';');
    if(next!==signature){
      signature=next;
      const obstacles=decor?decor.obstacles():[];
      place=meadowCatChoosePlace(W,H,TASKBAR,seed,icons,P.sigma,obstacles);
      area={width:W,height:H,taskbar:TASKBAR,icons,cloud:P.sigma,obstacles:place?obstacles.concat({x:place.x,y:place.y,r:place.size*.6}):obstacles};
      pals=[];
      if(place)MEADOW_PAL_COATS.forEach((coat,row)=>{
        const taken=pals.map(c=>({x:c.x,y:c.y,r:c.size*2}));
        const spot=meadowCatChoosePlace(W,H,TASKBAR,seed+977*(row+1),icons,P.sigma,area.obstacles.concat(taken)),big=spot&&spot.size*MEADOW_PAL_SCALE;
        if(!spot||!meadowPalClear(spot.x,spot.y,big*.5,area))return;   // yer yoksa o kedi çıkmaz
        const c={row,x:spot.x,y:spot.y,size:big,a:random()*6.28,walked:0,temper:.8+random()*.5,clock:0};
        meadowPalRest(c,random);c.left=1+random()*9;pals.push(c);
      });
      // Sincaplar: her yuvanın bir sakini var
      const trees=decor?decor.obstacles(false):[],nests=decor?decor.nests():[];
      sqArea={...area,obstacles:place?trees.concat({x:place.x,y:place.y,r:place.size*.6}):trees};
      squirrels=[];
      if(place)nests.slice(0,MEADOW_SQ_COATS.length).forEach((nest,i)=>{
        squirrels.push({row:MEADOW_PAL_COATS.length+i,x:nest.x,y:nest.y,home:nest,size:place.size*MEADOW_PAL_SCALE*MEADOW_SQ_SCALE,
          a:random()*6.28,walked:0,frame:0,clock:0,state:'hidden',grow:0,left:.5+random()*4,pace:.9+random()*.3,stops:0,tailT:1});
      });
    }
    area.icons=icons;sqArea.icons=icons;   // simge taşınınca hayvanlar güncel yeri görür
    if(!place)return null;
    const size=place.size,rect=[place.x-size/2,place.y-size/2,size,size],shadow=[size*.045,size*.06];
    pals.forEach((c,i)=>{
      stepMeadowPal(c,dt,area,pals,random,squirrels);
      data.set([c.x,c.y,c.a,c.squash],i*4);pose.set([c.frame,c.row,1],i*3);
    });
    squirrels.forEach((q,k)=>{
      const i=pals.length+k;
      stepMeadowSq(q,dt,sqArea,pals,random);
      data.set([q.x,q.y,q.a,1],i*4);pose.set([q.frame,q.row,q.grow*MEADOW_SQ_SCALE],i*3);
    });
    return {texture,rect,shadow,tail:meadowCatTailAngle(time,seed),pals:{texture:palTexture,data,pose,n:pals.length+squirrels.length,size:size*MEADOW_PAL_SCALE}};
  }};
}
