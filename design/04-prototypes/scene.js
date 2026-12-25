(()=>{
 if(!window.THREE)return;
 const T=THREE,reduce=matchMedia('(prefers-reduced-motion:reduce)');
 function grain(){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const p=c.getContext('2d');p.fillStyle='#f9eede';p.fillRect(0,0,1024,512);
  for(let i=0;i<3900;i++){
   const y=Math.random()*560-24;p.beginPath();p.strokeStyle=`rgba(100,56,22,${Math.random()*.14})`;p.lineWidth=Math.random()*2;
   for(let x=0;x<=1024;x+=8)p.lineTo(x,y+5*Math.sin(x/120+y*.03)+18*Math.exp(-((x-570)**2+(y-310)**2)/23000));p.stroke();
  }
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
 }
 const tex=grain();
 function material(color,wood=false){return new T.MeshStandardMaterial({color,map:wood?tex:null,roughness:wood ? .56:.8,bumpMap:wood?tex:null,bumpScale:wood ? .19:0})}
 function build(shop){
  const root=shop?$('#studio'):room,svg=root.querySelector('svg'),view=document.createElement('div');
  const r=new T.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-400,400,340,-340,1,5000),canvas=r.domElement;
  scene.background=new T.Color(0xeae6dc);scene.add(new T.HemisphereLight(0xfff9ec,0xe6d5c1,1.85));
  const sun=new T.DirectionalLight(0xfff2dc,2.3);sun.position.set(470,850,410);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-850,right:850,top:850,bottom:-850,far:2400});sun.shadow.normalBias=1;scene.add(sun);
  const oak=material(0xdfaf7b,true),timber=material(0xbb814d,true),iron=material(0x41423e),cream=material(0xf2ebde);
  // Project edge vertices onto a rounded box, keeping flat faces and their UVs.
  function softened(w,h,d){
   const min=Math.min(w,h,d);
   if(min<8 || Math.max(w,h,d)>1000)return new T.BoxGeometry(w,h,d);
   const radius=Math.min(5,min*.17), half=new T.Vector3(w,h,d).multiplyScalar(.5);
   const core=half.clone().subScalar(radius),low=core.clone().negate();
   const g=new T.BoxGeometry(w,h,d,7,7,7),{position,normal,uv}=g.attributes;
   const point=new T.Vector3(),center=new T.Vector3();
   for(let i=0;i<position.count;i++){
    point.fromBufferAttribute(position,i);
    for(const axis of ['x','y','z']){
     const length=half[axis],value=point[axis]/length;
     point[axis]=Math.sign(value)*(length-radius*(1-Math.abs(value))*3.5);
    }
    const face=i>>6;
    const u=face<2?point.z/d:point.x/w,v=face===2||face===3?point.z/d:point.y/h;
    uv.setXY(i,.5+u,.5+v);
    center.copy(point).clamp(low,core);
    point.sub(center).normalize();normal.setXYZ(i,point.x,point.y,point.z);
    point.multiplyScalar(radius).add(center);position.setXYZ(i,point.x,point.y,point.z);
   }
   return g;
  }
  function box(parent,m,x,y,z,w,h,d){const mesh=new T.Mesh(softened(w,h,d),typeof m==='number'?material(m):m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh}
  box(scene,0xe6ddcd,0,-11,0,4000,22,4000);
  let angle=.63,tilt=.35,focus=0;
  function draw(){
   if(shop){cam.position.set(430-360*focus,850+120*focus,1440-400*focus);cam.lookAt(0,346-79*focus,110*focus);cam.zoom=1+1.04*focus}
   else{cam.position.set(1450*Math.sin(angle)*Math.cos(tilt),240+1450*Math.sin(tilt),1450*Math.cos(angle)*Math.cos(tilt));cam.lookAt(0,240,0)}
   cam.updateProjectionMatrix();r.render(scene,cam);
  }
  view.style.cssText='position:relative;min-width:0;overflow:hidden;aspect-ratio:'+(shop?'4/3':'800/680');canvas.style.cssText='width:100%;height:100%;display:block;touch-action:pan-y';view.append(canvas);
  const hint=document.createElement('button');hint.style.cssText='position:absolute;left:4%;bottom:3%;font-size:13px;background:#fffdf6de;padding:6px 12px';
  let frame;
  function tween(duration,update){cancelAnimationFrame(frame);const start=performance.now();function tick(now){const t=reduce.matches?1:Math.min(1,(now-start)/duration);update(t*t*(3-2*t));draw();if(t<1)frame=requestAnimationFrame(tick)}tick(start)}
  if(!shop){
   box(scene,oak,0,468,0,420,24,320);
   for(const x of [-174,174])for(const z of [-124,124])box(scene,oak,x,228,z,456,32,32).rotation.z=Math.PI/2;
   for(const sign of [-1,1]){box(scene,oak,0,434,124*sign,316,44,17);box(scene,oak,174*sign,434,0,216,44,17).rotation.y=Math.PI/2;box(scene,oak,174*sign,103,0,216,28,22).rotation.y=Math.PI/2}
   const shelf=box(scene,oak,0,126,0,374,18,214);shelf.material=oak.clone();
   function sync(){const color=room.classList.contains('dark')?0x855437:0xdfaf7b;oak.color.setHex(color);shelf.material.color.copy(oak.color);shelf.visible=!room.classList.contains('bare');draw()}
   controls.forEach(b=>b.addEventListener('click',sync));sync();
   hint.textContent='拖动查看 · 复位';view.append(hint);hint.onclick=()=>{angle=.63;tilt=.35;draw()};
   let start;canvas.style.cursor='grab';canvas.onpointerdown=e=>{start=[e.clientX,angle,e.clientY,tilt];canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(start){angle=start[1]+(e.clientX-start[0])*.012;tilt=Math.max(.08,Math.min(.91,start[3]+(e.clientY-start[2])*.005));draw()}};canvas.onlostpointercapture=()=>start=null;
   const label=document.createElement('div');label.style.cssText='position:absolute;top:4%;left:4%;background:#fffdf6da;padding:8px 12px;font-size:13px';label.textContent='宽 420　深 320　高 480 mm';label.hidden=true;view.append(label);ruler.addEventListener('click',()=>label.hidden=!room.classList.contains('measured'));
  }else{
   box(scene,cream,0,400,-280,2300,1150,25);box(scene,timber,0,497,-248,810,304,22);
   for(let x=-370;x<=370;x+=37)for(let y=380;y<640;y+=42)box(scene,0x745439,x,y,-235,4,4,3);
   for(let x of [-305,-255,-205,235,285,335]){box(scene,iron,x,462,-210,12,111,9);box(scene,oak,x,547,-210,86,23,22).rotation.z=Math.PI/2}
   for(let x of [-303,303])for(let z of [-92,230])box(scene,timber,x,110,z,220,41,41).rotation.z=Math.PI/2;
   box(scene,timber,0,239,70,750,38,418);box(scene,oak,0,274,80,424,32,135);
   const items={plane:new T.Group(),square:new T.Group()};scene.add(...Object.values(items));
   box(items.plane,timber,0,17,0,123,34,52);box(items.plane,iron,0,44,0,12,47,43).rotation.z=.35;
   box(items.square,iron,0,3,0,16,6,159);box(items.square,timber,51,3,76,118,18,14);
   // Tool details and floor-standing timber rack.
   const brass=material(0xc19657);brass.metalness=.52;
   for(let x=-72;x<=55;x+=5)box(items.square,brass,3,6.2,x,x%10===-2?9:5,.45,1);
   box(items.plane,brass,0,2,0,118,3,51);
   box(items.plane,oak,-18,28,0,18,16,91);
   box(items.plane,brass,9,38,0,10,9,47);
   box(items.plane,iron,21,34,0,14,2,36);
   for(const x of [-376,-8,369])box(scene,iron,x,596,-210,7,10,48);
   box(scene,oak,0,610,-195,760,15,86);
   for(let i=0;i<4;i++){
    const jar=new T.Mesh(new T.CylinderGeometry(22,20,38+i*5,24),i%2?cream:iron);
    jar.position.set(-325+i*60,637+i*2.5,-193);jar.castShadow=true;scene.add(jar);
    box(scene,timber,jar.position.x,jar.position.y+20+i*2.5,-193,43,5,43);
   }
   for(let i=0;i<3;i++)box(scene,i%2?cream:oak,237,626+i*16,-195,155-i*14,16,69);
   for(const z of [-90,230])box(scene,timber,0,64,z,580,24,30);
   for(const x of [-300,300])box(scene,timber,x,65,70,290,20,29).rotation.y=Math.PI/2;
   box(scene,timber,0,85,70,638,18,350);
   for(let i=0;i<3;i++)box(scene,i===1?timber:oak,-100+i*8,105+i*22,145,305,22,136);
   for(let i=0;i<6;i++)box(scene,iron,-270+i*108,258,182,10,1,10);
   const line=box(scene,iron,-97,290.5,80,1,1,134);const curl=new T.Mesh(new T.TorusGeometry(14,2,8,32,5.7),oak);curl.position.set(193,304,80);scene.add(curl);
   function home(){items.plane.position.set(83,465,-197);items.square.position.set(-116,499,-191);items.square.rotation.x=-Math.PI/2;line.visible=curl.visible=false}
   home();function run(key){home();let f=focus;const obj=items[key],plane=key==='plane',from=obj.position.clone();tween(1850,t=>{const u=Math.min(1,t*1.8),v=Math.max(0,(t-.56)/.44);focus=f+(1-f)*u;obj.position.lerpVectors(from,new T.Vector3(plane?-141:-105,290,80),u);obj.position.y+=90*Math.sin(Math.PI*u);if(plane){obj.position.x+=v*279;curl.visible=v>.93}else{obj.rotation.x=-(1-u)*Math.PI/2;line.visible=v>.4}})}
   tools.forEach(b=>b.addEventListener('click',()=>run(b.dataset.tool)));$('#reset').addEventListener('click',()=>{home();const f=focus;tween(700,t=>focus=f*(1-t))});
   canvas.onclick=e=>{const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},cam);const hit=ray.intersectObjects(Object.values(items),true)[0];if(hit)tools[hit.object.parent===items.plane?1:0].click()};
  }
  const initialSize=Math.max(320,svg.clientWidth);r.setSize(initialSize,initialSize*(shop ? .75:.85),false);
  draw();svg.style.display='none';svg.after(view);if(!shop)view.append(ruler);
  new ResizeObserver(()=>{if(view.clientWidth){r.setSize(view.clientWidth,view.clientHeight,false);if(shop){cam.left=-550;cam.right=550;cam.top=412.5;cam.bottom=-412.5}draw()}}).observe(view);
 }
 for(const shop of [false,true])try{build(shop)}catch(error){console.warn(error)}
})();
