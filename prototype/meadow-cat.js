// Çayırdaki küçük siyah kedi: görsel bir kez yüklenir, yeri tohuma göre değişir; simgelerden ve manzara öğelerinden uzağa yatar.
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
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);ready=true;
  };
  image.onerror=()=>console.warn('Çayır kedisi görseli yüklenemedi');
  image.src='assets/meadow-black-kitten.png';
  return {prepare(now){
    if(previousTime!==null)time+=Math.max(0,Math.min(.1,(now-previousTime)/1000));
    previousTime=now;
    if(!ready)return null;
    // Manzarayla birlikte yer değiştirir: boyut ya da tohum değişince ve simgeler ilk kez geldiğinde
    const decor=typeof meadowDecor!=='undefined'?meadowDecor:null;
    const next=[W,H,TASKBAR,seed,decor&&decor.signature].join(';');
    if(next!==signature){
      signature=next;place=meadowCatChoosePlace(W,H,TASKBAR,seed,icons,P.sigma,decor?decor.obstacles():[]);
    }
    if(!place)return null;
    const size=place.size,rect=[place.x-size/2,place.y-size/2,size,size],shadow=[size*.045,size*.06];
    return {texture,rect,shadow,tail:meadowCatTailAngle(time,seed)};
  }};
}
