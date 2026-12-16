// Orthographic studio. Local x/y units match the playfield, z points toward the player.
function makeStudio(){
 const T=THREE, surface=document.createElement('canvas')
 const gl=surface.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true})
 if(!gl)return null
 const renderer=new T.WebGLRenderer({canvas:surface,context:gl,alpha:true,antialias:true})
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,1,4000)
 camera.position.z=2000
 const vertexShader=`
 varying vec3 N,P;
 uniform float height;
 void main(){
   P=position; P.y/=height;
   N=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
 const fragmentShader=`
 varying vec3 N,P;
 uniform vec3 paint;
 uniform float kind, face, cover, radius;
 uniform vec3 motion;
 float gleam(vec2 p,vec2 size){
   vec2 q=p/size;
   return exp(-dot(q,q));
 }
 float spot(vec2 p,vec2 r){return 1.-smoothstep(.82,1.,length(p/r));}
 void main(){
   vec3 n=normalize(N);
   vec3 key=normalize(vec3(-.52,.8,.65));
   float lit=dot(n,key)*.5+.5;
   float fres=pow(1.-max(0.,n.z),3.);
   vec3 color=paint;
   if(kind==3.)color=mix(vec3(.68,.53,1.),vec3(.96,.92,1.),smoothstep(-.92,.68,P.y+.2*P.z));
   if(kind==4.)color=mix(vec3(1.,.51,.04),vec3(1.,.94,.37),.55+.45*P.y);
   vec3 shade=mix(vec3(.59,.47,.72),vec3(1.1,1.05,1.),lit);
   vec3 col=color*shade;
   // Transmitted warm light and violet bounce from the floor.
   col+=color*vec3(.14,.08,.04)*max(0.,-n.x);
   col+=vec3(.09,.06,.12)*smoothstep(.1,.85,-n.y);
   if(kind<2.){
     col=mix(col,color*vec3(1.1,1.04,1.),.26);
     col*=1.-.16*exp(-abs(P.y)*14.);
     if(kind==0.){
       col*=1.-.25*smoothstep(.6,.98,P.y);
       col+=vec3(.1,.083,.056)*exp(-pow(abs(P.y-.39)*4.,2.));
       col=mix(col,vec3(1.,1.,.98),.36*spot(vec2(n.x+.52,P.y-.47),vec2(.082,.29)));
     }
     if(kind==1. && n.y>.4){
       vec2 top=P.xz/radius;
       float radial=length(top);
       float light=spot(top-vec2(-.45,-.21),vec2(.208,.091));
       light+=spot(top-vec2(-.18,-.3),vec2(.048,.051));
       col=mix(col,vec3(1.,.91,.75),.74*light+.19*smoothstep(.48,.81,radial));
       col*=1.-(1.-cover)*.29*exp(-9.*radial*radial);
     }
     if(kind==1.)col*=1.-cover*.34*smoothstep(.85,1.06,P.y);
   }
   if(kind==2.){
     float r=length(P.xz);
     col*=mix(vec3(.79,.75,.95),vec3(.98,.95,1.),smoothstep(95.,133.,r));
     col*=1.-cover*.32*(1.-smoothstep(90.,125.,r));
     col=mix(col,vec3(.78,.64,.99),.7*spot(vec2(r-137.,0.),vec2(2.2,1.)));
   }
   // Reflected studio strip lights, overhead softbox and soft rim.
   vec3 R=reflect(vec3(0.,0.,-1.),n);
   float shine=kind==1.?1.:kind==3.?.38:.69;
   float strip=spot(R.xy-vec2(-.8,.36),vec2(.13,.39))*smoothstep(.22,.48,R.z);
   float spec=pow(max(0.,dot(R,normalize(vec3(-.65,.85,.34)))),32.);
   float side=pow(max(0.,dot(R,normalize(vec3(.94,.43,-.5)))),28.);
   col=mix(col,vec3(1.,.99,.96),min(1.,shine*(.8*strip+.92*spec+.55*side)));
   col+=vec3(.18,.16,.22)*fres;
   if(kind==3. && P.z>0.){
     vec2 q=vec2(abs(P.x),P.y);
     col=mix(col,vec3(1.,.45,.68),.84*exp(-dot((q-vec2(.36,-.06))*vec2(8.,11.),(q-vec2(.36,-.06))*vec2(8.,11.))));
     vec2 e=q-vec2(.228,.064);
     vec3 ink=vec3(.16,.1,.31);
     if(face==1.||face==3.){
       float h=face==1.?.048-10.*e.x*e.x:0.;
       col=mix(col,ink,spot(vec2(e.x,e.y-h),vec2(.078,.026)));
     }else{
       col=mix(col,ink+max(0.,e.y)*2.,spot(e,vec2(.058,.107)));
       col=mix(col,vec3(1.),spot(e-vec2(.012,.045),vec2(.017,.023)));
       if(face==2.)col=mix(col,vec3(.43,.84,1.),spot(e+vec2(0.,.129),vec2(.04,.055)));
     }
     float smile=face==2.?-.055-5.*q.x*q.x:-.103+5.*q.x*q.x;
     col=mix(col,ink,spot(vec2(q.x,q.y-smile),vec2(.098,.024)));
   }
   if(kind==5.){
     // Deformed normal and spring displacement drive both the reflection and the caustic.
     vec2 p=vec2(P.x/radius,P.y);
     float wobble=motion.x*.32+motion.y*.55+motion.z*.22;
     float slope=n.x+.14*wobble;
     float rim=pow(1.-clamp(n.z,0.,1.),2.);
     float path=smoothstep(.03,.76,n.z);
     float cap=smoothstep(.45,.96,n.y);
     float band=.165+.068*sin(6.*p.x+4.*wobble)+.12*motion.y+.047*slope;
     float caustic=gleam(vec2(p.x-.3+wobble,p.y-band),vec2(.57,.052));
     caustic+=.6*gleam(vec2(p.x+.32-wobble,p.y-band-.07),vec2(.4,.095));
     float glint=gleam(vec2(slope+.51,p.y-.54-motion.y*.34),vec2(.065,.24));
     glint+=.86*gleam(vec2(slope+.37,p.y-.68-motion.x*.15),vec2(.036,.086));
     glint+=.65*gleam(vec2(slope-.74,p.y-.37+wobble*.34),vec2(.045,.26));
     vec2 lid=P.xz/radius;
     glint+=cap*(gleam(lid-vec2(-.39+wobble*.55,-.24+motion.y),vec2(.22,.069))
        +gleam(lid-vec2(-.12+wobble*.55,-.29+motion.y),vec2(.05,.045)));
     glint+=.65*spec+.45*side;
     vec3 jelly=paint*(.72+.32*lit+.15*path);
     jelly=mix(jelly,vec3(1.),.26*cap+.16*(1.-path));
     jelly*=1.-.19*cover*smoothstep(.7,1.,p.y);
     jelly+=vec3(.29,.27,.22)*caustic+.36*rim;
     // Small trapped bubbles move with the gel.
     for(int j=0;j<7;j++){
       float k=float(j);
       vec2 center=vec2(.7*sin(7.9*k+1.2),.23+.49*fract(.62*k));
       center.x+=motion.z*center.y;
       float bubble=length((p-center)*vec2(1.,.72))/(.012+.015*fract(k*.73));
       glint+=.52*(1.-smoothstep(.52,1.,bubble));
     }
     jelly=mix(jelly,vec3(1.),min(1.,glint));
     float alpha=clamp(.42+.25*path+.17*cap+.36*rim+.34*glint+.18*caustic,.42,1.);
     gl_FragColor=vec4(jelly,alpha);
     return;
   }
   gl_FragColor=vec4(col,1.);
 }`
 function material(kind,hex){
  const uniforms={motion:{value:new T.Vector3()},radius:{value:1},height:{value:1},kind:{value:kind},paint:{value:new T.Color().setHex(hex,T.LinearSRGBColorSpace)},cover:{value:0},face:{value:0}}
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader})
 }
 function mesh(parent,geo,mat){
  const obj=new T.Mesh(geo,mat);obj.frustumCulled=false;parent.add(obj);return obj
 }
 // Indexed closed rings share normals across the back seam.
 const count=144, angles=Array.from({length:count},(_,i)=>i*Math.PI*2/count)
 function rings(rows){
  const geo=new T.BufferGeometry(),indices=[]
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(rows*count*3),3))
  for(let j=1;j<rows;j++)for(let i=0;i<count;i++){
   const a=(j-1)*count+i,b=(j-1)*count+(i+1)%count
   indices.push(a,b,a+count,b,b+count,a+count)
  }
  geo.setIndex(indices);return geo
 }
 function fill(geo,profile,point){
  const p=geo.attributes.position
  profile.forEach((row,j)=>angles.forEach((a,i)=>point(p,j*count+i,a,row,i)))
  p.needsUpdate=true;geo.computeVertexNormals()
 }
 function plush(points){
  const geo=new T.SphereGeometry(1,96,56),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(x,y)
   const r=1-(points===4?.345:.33)*(.5-.5*Math.cos(a*points))*(x*x+y*y)
   p.setXYZ(i,x*r,y*r,z*.47)
  }
  geo.computeVertexNormals()
  return geo
 }
 const anu=mesh(scene,plush(4),material(3,0xffffff)),gold=plush(5)
 const stars=[0,1,2].map(()=>mesh(scene,gold,material(4,0xffd350)))
 const dish=[[.01,-27],[83,-27],[87,-26],[90,-23],[91,-20],[104,-19],[122,-15],[139,-8],[147,0],[149,5],[148,8],[145,10],[140,10],[128,7],[116,2],[105,0],[.01,0]]
 const plate=mesh(scene,rings(dish.length),material(2,0xfff4ff))
 fill(plate.geometry,dish,(p,i,a,[r,y])=>p.setXYZ(i,r*Math.sin(a),y,r*Math.cos(a)))
 const custard=[[.001,0],[.86,0],[.94,.009],[.976,.035],[.995,.074],[1,.13],[.99,.2],[.96,.34],[.93,.49],[.9,.64],[.87,.79],[.84,.93],[.81,.98],[.72,1],[.001,1]]
 const sauce=[[.77,.88,1],[.84,.84,1],[.868,.85,1],[.878,.88,.98],[.875,.91,.8],[.86,.96,.38],[.84,.996,.06],[.81,1.02,0],[.77,1.033,0],[.69,1.04,0],[.5,1.045,0],[.28,1.05,0],[.001,1.05,0]]
 const colors=[[0xffde78,0xdf611f],[0xffadce,0xf3376b],[0x90f2d9,0x23bf99],[0xd3aaff,0x994ade],[0xf6b787,0x873719]]
 const gel=[[.001,0],[.85,0],[.93,.009],[.976,.035],[.995,.074],[1,.13],[.99,.2],[.96,.34],[.93,.49],[.9,.64],[.87,.79],[.84,.91],[.812,.97],[.78,1.01],[.72,1.036],[.62,1.047],[.46,1.05],[.25,1.055],[.001,1.055]]
 const tints=[0,0xff216d,0x00dcb3,0x963bff,0xff761d,0x66bcff]
 const pool=[]
 let used,starCount
 function begin(){
  if(surface.width!==canvas.width||surface.height!==canvas.height)renderer.setSize(canvas.width,canvas.height,false)
  Object.assign(camera,{left:-W/2,right:W/2,top:0,bottom:-H});camera.updateProjectionMatrix()
  scene.children.forEach(obj=>obj.visible=false)
  used=starCount=0
 }
 function place(obj,x,y){
  const m=c.getTransform(),k=canvas.width/W
  obj.position.set((m.a*x+m.c*y+m.e)/k-W/2,-(m.b*x+m.d*y+m.f)/k,0)
  obj.visible=true
  obj.rotation.set(0,0,-Math.atan2(m.b,m.a),'ZXY')
  return Math.hypot(m.a,m.b)/k
 }
 function pudding(x,y,w,h,index,squash=0,shift=0,ripple=0,covered=false){
  if(!pool[used]){
   const group=new T.Group();scene.add(group)
   mesh(group,rings(custard.length),material(0,0))
   mesh(group,rings(sauce.length),material(1,0))
   const jelly=mesh(group,rings(gel.length),material(5,0))
   jelly.material.transparent=true
   // Lower layers blend first. Depth rejects hidden folds of the same mesh.
   group.renderOrder=used+1
   pool.push(group)
  }
  const group=pool[used++],s=place(group,x,y),flying=mode==='aim'&&!covered&&used===min(12,stack.length)+1
  group.rotation.x=.247+(flying?.28+.07*Math.sin(time*3):0)
  group.rotation.y=.11*Math.sin(index*2+(mode==='menu'||flying?time*2:0))
  const width=w*.5*s*(1+.47*squash),height=h*s*(1-squash)
  // Settled layers keep their buffers as the camera tracks the growing stack.
  if(Math.abs(squash)+Math.abs(shift)+Math.abs(ripple)<.002){
   const key=[width,height,index,covered].join(':')
   if(group.userData.rest===key)return
   group.userData.rest=key
  }else group.userData.rest=null
  const radial=angles.map(a=>{
   if(index===1)return 1-.32*Math.exp(-10*(1+Math.cos(a)))-.2*Math.exp(-4*(1-Math.cos(a)))*Math.abs(Math.sin(2*a))
   if(index===2)return .895+.105*Math.cos(6*a)
   if(index===3)return .935+.065*Math.cos(10*a)
   if(index===4)return Math.pow(Math.pow(Math.abs(Math.sin(a)),4)+Math.pow(Math.abs(Math.cos(a)),4),-.25)*.92
   if(index===5)return 1
   return .985+.015*Math.cos(12*a)
  })
  group.children.forEach((obj,k)=>{
   const isGel=k===2
   obj.visible=isGel===(index!==0)
   if(!obj.visible)return
   const u=obj.material.uniforms
   u.motion.value.set(ripple,squash,shift/(w*.5))
   u.height.value=height;u.radius.value=width;u.paint.value.setHex(isGel?tints[index]:colors[index][k],T.LinearSRGBColorSpace);u.cover.value=Number(covered)
   fill(obj.geometry,isGel?gel:k?sauce:custard,(p,i,a,[r,t,d],j)=>{
    const drip=k===1?d*(.036+.25*Math.pow(.5+.5*Math.cos(9*a+.9),4)*(.74+.26*Math.sin(4*a))):0
    const wave=ripple*Math.sin(3*a+time*6)*r*.072
    const radius=width*(r+drip*.21+.21*squash*Math.sin(t*Math.PI)*r)*radial[j]
    const dx=Math.sin(a),dz=Math.cos(a)
    const heart=index===1?width*r*(.22*Math.exp(-12*(1+dz))-.31*Math.sin(a)**2):0
    p.setXYZ(i,radius*dx+s*shift*t,height*(t-drip+wave*t*t),radius*dz+heart)
   })
  })
 }
 return {begin,pudding,
  plate(y,covered){
   const s=place(plate,0,y);plate.scale.setScalar(s);plate.rotation.x=.247
   plate.material.uniforms.cover.value=Number(covered)
  },
  anu(x,y,r,mood,tilt){
   anu.scale.setScalar(place(anu,x,y)*r)
   anu.position.z=55;anu.rotation.z-=tilt;anu.rotation.y=.21*Math.sin(time*1.9);anu.rotation.x=.09*Math.cos(time*2)
   anu.material.uniforms.face.value=mood==='happy'?1:mood==='sad'?2:time%4.3<.13?3:0
  },
  star(x,y,r,angle){
   const obj=stars[starCount++];obj.scale.setScalar(place(obj,x,y)*r)
   obj.rotation.z-=angle;obj.rotation.y=.48*Math.sin(time*2+x)
  },
  finish(){renderer.render(scene,camera);c.save();c.resetTransform();c.drawImage(surface,0,0);c.restore()}
 }
}
