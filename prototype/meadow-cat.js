// Çayırdaki küçük siyah kedi: görsel bir kez yüklenir, yeri tohuma göre değişir; simgelerden ve manzara öğelerinden uzağa yatar.
// Renkli kediler: görselleri bir kez çizilir (sırtüstü duruş siyah kedinin görselinden boyanır), dinlenir, gezinir, yuvarlanırlar.
// Atlas: satır = renk, sütun = 0 sırtüstü, 1 kıvrılmış, 2-5 yürüyüş (üstten, baş yukarı)
const MEADOW_PAL_CELL=128,MEADOW_PAL_SPEED=12,MEADOW_PAL_SCALE=1.25;   // siyah yavruya göre boy
const MEADOW_PAL_COATS=[
  {fur:'#da8c3e',belly:'#f7dfb4',ink:'#4a2a18',marks:['#a9561f','#a9561f'],stripes:true},  // sarman
  {fur:'#8b8f98',belly:'#d8d9de',ink:'#2c2e34',marks:['#6c707a','#6c707a'],stripes:true},  // gri
  {fur:'#f3ede2',belly:'#e6d2c4',ink:'#3a322d',marks:['#d9893c','#4b4039'],stripes:false}, // üç renkli
  {fur:'#e8c998',belly:'#fcf0d8',ink:'#5a3d28',marks:['#c99a62','#c99a62'],stripes:false}, // krem
];
// Desen yerleri: [x, y, yarı boy, yarı en, açı, renk sırası]
const MEADOW_PAL_MARKS={
  stripes:{back:[[52,26,3,9,.3,0],[62,24,3,10,.45,0],[104,86,4,15,-.4,0],[98,100,4,14,-.5,0],[30,72,4,13,.25,0],[96,52,12,4,-.7,0],[102,108,12,4,.2,0]],
    curl:[[70,44,3,14,-.5,0],[84,52,3,15,-.8,0],[94,66,4,14,-1.15,0],[44,32,2.5,8,0,0],[53,31,2.5,9,.1,0]],
    walk:[[64,61,18,3.2,0,0],[64,73,20,3.4,0,0],[64,85,18,3.2,0,0],[64,22,2.2,7,0,0],[56,23,2.2,6,-.25,0],[72,23,2.2,6,.25,0]]},
  patches:{back:[[46,34,17,13,-.4,0],[92,92,19,22,.5,1],[30,88,12,12,0,0],[104,112,16,9,.3,0]],
    curl:[[86,56,22,18,.5,0],[74,92,18,13,0,1],[38,34,13,10,-.4,1]],
    walk:[[53,24,13,11,-.3,0],[76,76,14,18,.3,1],[52,90,13,10,0,0],[66,116,9,9,0,1]]},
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
  for(const [x,y,rx,ry,rot,k] of MEADOW_PAL_MARKS[coat.stripes?'stripes':'patches'][pose]){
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
function meadowPalDrawn(g,random,coat,frame) {
  if(frame===1){                                        // kıvrılmış uyuyor
    meadowPalBlob(g,random,coat.fur,68,70,37,34);
    g.globalCompositeOperation='source-atop';meadowPalMarks(g,coat,'curl');g.globalCompositeOperation='source-over';
    meadowPalHead(g,random,coat,48,50,23);
    meadowPalTail(g,coat.stripes?coat.marks[0]:coat.marks[1],[104,70,106,108,68,118,38,94],12);
    meadowPalFace(g,coat,48,52,23);
    return;
  }
  const step=Math.sin((frame-2)*Math.PI/2),lift=Math.cos((frame-2)*Math.PI/2);
  meadowPalTail(g,coat.fur,[64,94,64,108,64+lift*20,106,64+lift*14,122],9);
  for(const [side,y,k] of [[-1,50,1],[1,50,-1],[-1,88,-1],[1,88,1]]){        // çapraz ayaklar birlikte
    meadowPalBlob(g,random,coat.fur,64+side*18,y-step*k*11,8,11,side*.15);
    meadowPalBlob(g,random,coat.belly,64+side*19,y-step*k*11-5,4.5,4.5);
  }
  meadowPalBlob(g,random,coat.fur,64,72,20,29);
  meadowPalHead(g,random,coat,64,34,21);
  g.globalCompositeOperation='source-atop';meadowPalMarks(g,coat,'walk');g.globalCompositeOperation='source-over';
  meadowPalFace(g,coat,64,34,21);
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
  const S=MEADOW_PAL_CELL,atlas=document.createElement('canvas');atlas.width=S*6;atlas.height=S*MEADOW_PAL_COATS.length;
  const out=atlas.getContext('2d'),cell=document.createElement('canvas');cell.width=cell.height=S;
  const g=cell.getContext('2d',{willReadFrequently:true});
  MEADOW_PAL_COATS.forEach((coat,row)=>{
    for(let frame=0;frame<6;frame++){
      const random=meadowPalRandom(row*31+7);           // aynı tüyler her karede: yürürken titremez
      g.clearRect(0,0,S,S);g.globalCompositeOperation='source-over';
      if(frame===0)meadowPalBack(g,image,coat);
      else{
        meadowPalDrawn(g,random,coat,frame);
        const picture=g.getImageData(0,0,S,S),d=picture.data,grain=meadowPalRandom(row+99);   // keçe dokusu
        for(let i=0;i<d.length;i+=4){const n=(grain()-.5)*18;d[i]+=n;d[i+1]+=n;d[i+2]+=n;}
        g.putImageData(picture,0,0);
      }
      out.drawImage(cell,frame*S,row*S);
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
function stepMeadowPal(c,dt,area,others,random) {
  c.left-=dt;
  if(c.state==='walk'){
    const dx=c.tx-c.x,dy=c.ty-c.y,d=Math.hypot(dx,dy);
    if(d<2){meadowPalRest(c,random);return;}
    // Önce döner, sonra yürür: yan yan kaymaz
    const turn=Math.atan2(Math.sin(Math.atan2(dx,-dy)-c.a),Math.cos(Math.atan2(dx,-dy)-c.a));
    c.a+=Math.max(-2.4*dt,Math.min(2.4*dt,turn));
    if(Math.abs(turn)>.6)return;
    const go=Math.min(d,MEADOW_PAL_SPEED*dt),x=c.x+dx/d*go,y=c.y+dy/d*go;
    // Başka kedi yola çıktıysa durur
    if(others.some(o=>o!==c&&Math.hypot(o.x-x,o.y-y)<c.size&&Math.hypot(o.x-x,o.y-y)<Math.hypot(o.x-c.x,o.y-c.y))){meadowPalRest(c,random);return;}
    c.x=x;c.y=y;c.walked+=go;c.frame=2+Math.floor(c.walked/3.5)%4;
    return;
  }
  if(c.state==='roll'){
    const k=1-Math.max(0,c.left)/c.span,turn=Math.cos(k*Math.PI*4);
    c.squash=(turn<0?-1:1)*Math.max(.3,Math.abs(turn));
    if(c.left<=0)meadowPalRest(c,random,0);
    return;
  }
  if(c.left>0)return;
  if(random()<.25){c.state='roll';c.frame=0;c.span=c.left=2.4;return;}
  for(let n=0;n<14;n++){
    const a=random()*Math.PI*2,far=60+random()*200,tx=c.x+Math.sin(a)*far,ty=c.y-Math.cos(a)*far;
    let open=others.every(o=>o===c||Math.hypot(o.x-tx,o.y-ty)>c.size*1.3);
    for(let s=12;open&&s<far+12;s+=12){const k=Math.min(1,s/far);open=meadowPalClear(c.x+(tx-c.x)*k,c.y+(ty-c.y)*k,c.size*.5,area);}
    if(open){c.state='walk';c.tx=tx;c.ty=ty;c.frame=2;c.squash=1;return;}
  }
  meadowPalRest(c,random);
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
  const palTexture=gl.createTexture(),random=meadowPalRandom(Date.now()),data=new Float32Array(16),pose=new Float32Array(8);
  let pals=[],area=null;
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
  image.src='assets/meadow-black-kitten.png';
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
        const c={row,x:spot.x,y:spot.y,size:big,a:random()*6.28,walked:0};
        meadowPalRest(c,random);c.left=1+random()*9;pals.push(c);
      });
    }
    area.icons=icons;   // simge taşınınca kediler güncel yeri görür
    if(!place)return null;
    const size=place.size,rect=[place.x-size/2,place.y-size/2,size,size],shadow=[size*.045,size*.06];
    pals.forEach((c,i)=>{
      stepMeadowPal(c,dt,area,pals,random);
      data.set([c.x,c.y,c.a,c.squash],i*4);pose.set([c.frame,c.row],i*2);
    });
    return {texture,rect,shadow,tail:meadowCatTailAngle(time,seed),pals:{texture:palTexture,data,pose,n:pals.length,size:size*MEADOW_PAL_SCALE}};
  }};
}
