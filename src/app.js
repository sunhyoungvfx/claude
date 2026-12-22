{
const T=THREE,$=i=>document.getElementById(i),R=Math.random,PI=Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
const noise=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v)};
const col=(h,k=1)=>new T.Color(h).multiplyScalar(k);

/* ───────── 장면별 설정 ───────── */
const SCENES=[
 {id:'wash',title:'빨래하는 날',sub:'풀밭을 쓸거나 빨래를 당겨 보세요.',
  root:'#0b1804',mid:'#33600c',tip:'#a3bb22',alt:'#a89a48',sun:col('#ffe68c',1.5),amb:col('#5f8038',.5),
  bg:'#28350f',blot:'#8a8628',comb:.7,wind:.85,ears:30,ear:'#d8c677',frost:0,bowl:0},
 {id:'thaw',title:'서리 녹는 길',sub:'서리를 따라 그어 보세요. 한곳을 누르고 있으면 꽃이 핍니다.',
  root:'#0a2204',mid:'#2f7a0c',tip:'#93dc28',alt:'#6fae1e',sun:col('#ffd9bb',1.15),amb:col('#6d93cf',.62),
  bg:'#1c2a3b',blot:'#94776a',comb:.62,wind:.42,ears:330,ear:'#dbe9ff',frost:1,bowl:0},
 {id:'seeds',title:'씨앗 보관소',sub:'원을 그리면 씨앗이 떠오르고, 빠르게 튕기면 흩어집니다.',
  root:'#260d04',mid:'#96540f',tip:'#efac3a',alt:'#a5381a',sun:col('#ffc27a',1.5),amb:col('#7a4a40',.5),
  bg:'#3a121b',blot:'#8a3a30',comb:.42,wind:.3,ears:260,ear:'#ffe3a6',frost:0,bowl:1}];

let gl;
try{gl=new T.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:false})}
catch(e){$('msg').textContent='이 브라우저에서는 WebGL2를 쓸 수 없어 장면을 그리지 못했습니다. 하드웨어 가속을 켜 주세요.'}
if(gl){
gl.autoClear=false;
const reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
const scene=new T.Scene(),cam=new T.PerspectiveCamera(28,1,1,80),shScene=new T.Scene();
const S=5,G=112,EXT=5.6,CELL=EXT*2/G;

/* ───────── 바람·온기 격자 112×112 ───────── */
const N=G*G,U=new Float32Array(N),V=new Float32Array(N),W=new Float32Array(N),W0=new Float32Array(N),
 WX=new Float32Array(N),WZ=new Float32Array(N),DX=new Float32Array(N),DZ=new Float32Array(N),VX=new Float32Array(N),VZ=new Float32Array(N),tmp=new Float32Array(N);
const fData=new Float32Array(N*4),fTex=new T.DataTexture(fData,G,G,T.RGBAFormat,T.FloatType);
const floatLin=gl.extensions.has('OES_texture_float_linear');
if(floatLin)fTex.minFilter=fTex.magFilter=T.LinearFilter;
const px=i=>(i%G+.5)*CELL-EXT,pz=i=>((i/G|0)+.5)*CELL-EXT;
const curve=z=>{const s=(S-z)/9;return -3.3+6.*s-2.*Math.sin(s*PI*2)*(1-.25*s)};   // S자 해빙선
const crv=[];for(let k=0;k<=80;k++){const z=S-k/80*8;crv.push([curve(z),z])}
for(let i=0;i<N;i++){let d=99;for(const c of crv)d=Math.min(d,Math.hypot(px(i)-c[0],pz(i)-c[1]));W0[i]=1-smooth(.3,1.15,d)}
const nz=new Float32Array(N).map((_,i)=>noise(px(i)*.6+9,pz(i)*.6+3));
const st={s:0,t:0,dir:1,dirS:1,wind:1,vort:{x:.2,z:-.6,v:1.6,sg:1},energy:0};

function box(x,z,r,f){const a=Math.max(0,Math.floor((x-r+EXT)/CELL)),b=Math.min(G-1,Math.ceil((x+r+EXT)/CELL)),c=Math.max(0,Math.floor((z-r+EXT)/CELL)),d=Math.min(G-1,Math.ceil((z+r+EXT)/CELL));
 for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){const k=j*G+i,q=((px(k)-x)**2+(pz(k)-z)**2)/(r*r);if(q<1)f(k,(1-q)*(1-q))}}
function swirl(x,z){const o=st.vort,dx=x-o.x,dz=z-o.z,d=Math.hypot(dx,dz)+1e-4,r=1.7,m=2*d*r/(d*d+r*r)*Math.exp(-d*d/26);return[(-dz*o.sg-dx*.3)/d*m,(dx*o.sg-dz*.3)/d*m,m,d]}
function field(dt){
 const sc=SCENES[st.s],t=st.t,A=sc.wind*st.wind;st.dirS+=(st.dir-st.dirS)*Math.min(1,dt*1.8);const D=st.dirS;
 const dU=Math.exp(-dt*1.7),k=46,c=5.5;let e=0;
 for(let i=0;i<N;i++){const x=px(i),z=pz(i);
  U[i]*=dU;V[i]*=dU;
  const ph=(x*.75+z*.35)*D-t*1.9+nz[i]*4,g=.55+.45*Math.sin(ph)+.22*Math.sin(ph*2.3+z*1.7);
  let wx=D*A*g+U[i],wz=A*(.3*g+.25*Math.sin(t*.7+x*.6))+V[i];
  if(st.s===2){const s=swirl(x,z),v=Math.min(2.1,.75+st.vort.v*.6);wx+=s[0]*v;wz+=s[1]*v}
  WX[i]=wx;WZ[i]=wz;e+=U[i]*U[i]+V[i]*V[i];
  VX[i]+=((wx-DX[i])*k-VX[i]*c)*dt;VZ[i]+=((wz-DZ[i])*k-VZ[i]*c)*dt;DX[i]+=VX[i]*dt;DZ[i]+=VZ[i]*dt;
 }
 st.energy=mix(st.energy,Math.min(1,Math.sqrt(e/N)*1.4+A*.25+(st.s===2?st.vort.v*.12:0)),Math.min(1,dt*3));
 if(st.s===1){tmp.set(W); // 서리는 가장자리부터 되돌아온다
  for(let j=1;j<G-1;j++)for(let i=1;i<G-1;i++){const q=j*G+i,av=(tmp[q-1]+tmp[q+1]+tmp[q-G]+tmp[q+G])*.25,w=tmp[q]+(av-tmp[q])*Math.min(.5,dt*.8);
   W[q]=Math.max(W0[q],w-dt*(.02+.13*(1-smooth(.3,.98,av))))}}
 for(let i=0,j=0;i<N;i++){fData[j++]=DX[i];fData[j++]=DZ[i];fData[j++]=W[i];fData[j++]=0}
 fTex.needsUpdate=true}
const cell=(x,z)=>clamp((z+EXT)/CELL|0,0,G-1)*G+clamp((x+EXT)/CELL|0,0,G-1);

/* ───────── 공용 셰이더 ───────── */
const sunDir=new T.Vector3(-.62,.74,-.62).normalize();
const shCam=new T.OrthographicCamera(-8,8,8,-8,1,40);shCam.position.copy(sunDir).multiplyScalar(20);shCam.lookAt(0,1,0);shCam.updateMatrixWorld();
const shRT=new T.WebGLRenderTarget(1024,1024,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const glow=[...Array(6)].map(()=>new T.Vector4());
const X={uTime:{value:0},uField:{value:fTex},uSun:{value:sunDir},uSunC:{value:new T.Color()},uAmb:{value:new T.Color()},uSh:{value:shRT.texture},
 uShM:{value:new T.Matrix4().multiplyMatrices(shCam.projectionMatrix,shCam.matrixWorldInverse)},uGlow:{value:glow},uBowl:{value:new T.Vector4()},uFrost:{value:0}};
const LIB=`
uniform vec3 uSun,uSunC,uAmb;uniform sampler2D uSh,uField;uniform mat4 uShM;uniform vec4 uGlow[6],uBowl;uniform float uTime,uFrost;
vec3 shadowAt(vec3 p){vec4 q=uShM*vec4(p,1.);return textureLod(uSh,q.xy*.5+.5,1.8).rgb;}
vec4 fieldAt(vec2 p){return textureLod(uField,(p+${EXT.toFixed(2)})/${(EXT*2).toFixed(2)},0.);}
vec3 glowAt(vec3 p){vec3 c=vec3(0);for(int i=0;i<6;i++){vec2 d=p.xz-uGlow[i].xy;c+=vec3(1.,.36,.06)*uGlow[i].z*exp(-dot(d,d)*.75);}return c;}
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
`;
const mat=(vs,fs,un={},o={})=>new T.ShaderMaterial({uniforms:{...X,...un},vertexShader:LIB+vs,fragmentShader:LIB+fs,side:T.DoubleSide,...o});

/* ───────── 풀 ───────── */
const GV=`
attribute vec4 aP,aR,aL;uniform float uW,uComb,uFree;
varying vec3 vT3,vN,vPos,vSh;varying vec4 vA;varying vec3 vB;
void main(){
 float t=position.y;vec4 f=fieldAt(aP.xy)*uFree;
 float w=mix(1.,smoothstep(.32,.58,f.z+(aR.x-.5)*.3),uFrost*uFree);
 vec2 fl=vec2(sin(uTime*(5.+3.*aR.y)+aR.x*40.),cos(uTime*(4.+3.*aR.x)+aR.y*40.))*.05*(.4+length(f.xy));
 vec2 lean=aL.xy*mix(1.,uComb,uFree)+(f.xy*(.75+.5*aR.y)+fl)*mix(.55,1.,w);
 float m=length(lean)+1e-4;vec2 d=lean/m;
 float th=1.42*(1.-exp(-m*.95)),a0=th*.42,k=th*.72+.02,a=a0+k*t,L=aP.w*mix(1.06,.86,w*uFrost);
 float h=(cos(a0)-cos(a))/k*L,y=(sin(a)-sin(a0))/k*L;
 vec3 c=vec3(aP.x+d.x*h,aR.w+y,aP.y+d.y*h),tn=vec3(d.x*sin(a),cos(a),d.y*sin(a));
 vec3 vd=normalize(cameraPosition-c),s0=vec3(cos(aP.z),0.,sin(aP.z));
 vec3 sd=normalize(cross(tn,vd)+s0*.45),n=normalize(cross(sd,tn));
 c+=(sd*position.x+n*position.z)*uW*(.7+.6*aR.z);
 vT3=tn;vN=n;vPos=c;vSh=shadowAt(c);vA=vec4(t,w,aL.z,aL.w);vB=aR.xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);
}`;
const GF=`
uniform vec3 uRoot,uMid,uTip,uAlt,uEar;uniform float uIsEar,uFree;
varying vec3 vT3,vN,vPos,vSh;varying vec4 vA;varying vec3 vB;
void main(){
 float t=clamp(vA.x,0.,1.),w=vA.y;vec3 T=normalize(vT3),V=normalize(cameraPosition-vPos);
 vec3 g=mix(uRoot,uMid,smoothstep(0.,.5,t));g=mix(g,uTip,smoothstep(.45,1.,t)*(.35+.65*vA.w));g=mix(g,uAlt,step(.9,vB.z)*smoothstep(.3,.8,t)*.8);
 vec3 fr=mix(vec3(.008,.022,.065),vec3(.10,.19,.38),smoothstep(0.,.55,t));fr=mix(fr,vec3(.66,.79,.96),smoothstep(.5,1.,t)*(.12+.8*vB.y*vB.y*vB.y));
 vec3 al=mix(fr,g,w);
 al=mix(al,mix(uEar,uMid*1.3,uFrost*w*.6),uIsEar*smoothstep(.45,.65,t));
 al*=.45+.85*vB.x*vB.x+.15*vB.y;
 float tl=dot(T,uSun),kd=sqrt(max(0.,1.-tl*tl)),th=dot(T,normalize(uSun+V)),sp=pow(sqrt(max(0.,1.-th*th)),42.);
 float tr=pow(max(0.,dot(-V,uSun)*.5+.5),2.);
 float ao=mix(.03,1.,pow(t,1.6));
 vec2 bd=vPos.xz-uBowl.xy;float bowl=1.-uBowl.w*.8*exp(-dot(bd,bd)/(uBowl.z*uBowl.z));
 float face=.35+.95*max(0.,dot(normalize(vN+vec3(0.,.3,0.)),uSun));
 float dap=mix(1.,mix(.1,2.,vA.z),uFree);
 vec3 sun=uSunC*vSh*dap*bowl;
 vec3 c=al*(uAmb*ao*mix(.55,1.,bowl)+sun*ao*(kd*face*.8+tr*.45*t));
 c+=sun*sp*t*t*mix(vec3(.2,.24,.3),mix(uTip,vec3(1.),.25)*.28,w)*vB.z;
 c+=(al+.03)*glowAt(vPos)*ao*3.2;
 c+=step(.985,vB.y)*(1.-w)*smoothstep(.8,1.,t)*vec3(.7,.85,1.)*(.5+.5*sin(uTime*2.+vB.x*60.));
 gl_FragColor=vec4(c,1.);
}`;
function bladeGeo(seg){const p=[],ix=[];for(let i=0;i<seg;i++){const t=i/seg,w=(1-Math.pow(t,2.1))*(.55+.45*Math.min(1,t*4));p.push(-w,t,0,w,t,0)}p.push(0,1,0);
 for(let i=0;i<seg-1;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}const a=(seg-1)*2;ix.push(a,a+1,a+2);return[p,ix]}
function earGeo(){const p=[-.5,0,0,.5,0,0,-.4,.6,0,.4,.6,0,0,1,0],ix=[0,1,2,1,3,2,2,3,4];
 for(let i=0;i<17;i++){const t=.6+i*.0245,s=i%2?1:-1,q=Math.sin(i*2.4)*2.2,k=1.25-.045*i,b=p.length/3;
  p.push(0,t,0, s*1.1*k,t+.035,q*.4+.7, s*2.9*k,t+.018,q*.5-.6, s*3.6*k,t+.085,q);ix.push(b,b+1,b+2,b+1,b+3,b+2);
  const e=p.length/3;p.push(s*3.2*k,t+.07,q, s*3.6*k,t+.07,q, s*6*k,t+.16,q*1.5);ix.push(e,e+1,e+2)}return[p,ix]}
function field3([p,ix],n,place){const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setIndex(ix);
 const a=new Float32Array(n*4),r=new Float32Array(n*4),l=new Float32Array(n*4);
 for(let i=0;i<n;i++){const o=place(i);a.set([o.x,o.z,R()*PI*2,o.len],i*4);r.set([R(),R(),R(),o.y||0],i*4);l.set([o.lx,o.lz,o.dap,o.hue],i*4)}
 g.setAttribute('aP',new T.InstancedBufferAttribute(a,4));g.setAttribute('aR',new T.InstancedBufferAttribute(r,4));g.setAttribute('aL',new T.InstancedBufferAttribute(l,4));g.instanceCount=n;return g}
const nat=(x,z)=>{const an=.55+(noise(x*.33+3,z*.33+7)-.5)*3.6+(R()-.5)*.8,m=.55+.6*noise(x*.5+20,z*.5)+R()*.3;
 return{x,z,lx:Math.cos(an)*m,lz:Math.sin(an)*m,dap:smooth(.38,.66,noise(x*.36+z*.1+31,z*.5-x*.12+12)*.75+noise(x*1.1+5,z*1.1)*.25),hue:clamp(noise(x*.9,z*.9+50)*.8+R()*.4,0,1)}};
const inR=()=>{for(;;){const x=(R()*2-1)*S,z=(R()*2-1)*S,q=Math.hypot(Math.max(0,Math.abs(x)-S+.45),Math.max(0,Math.abs(z)-S+.45));if(q<.45)return[x,z]}};
const gU={uRoot:{value:new T.Color()},uMid:{value:new T.Color()},uTip:{value:new T.Color()},uAlt:{value:new T.Color()},uEar:{value:new T.Color()},uComb:{value:.7}};
const gm=(w,ear,free,ex={})=>mat(GV,GF,{...gU,uW:{value:w},uIsEar:{value:ear},uFree:{value:free},...ex});
const BLADES=92000;
const grassG=field3(bladeGeo(5),BLADES,()=>{const o=nat(...inR());o.len=(.72+.62*noise(o.x*.55+70,o.z*.55))*(.8+R()*.62);return o});
const addM=(g,m)=>{const o=new T.Mesh(g,m);o.frustumCulled=false;scene.add(o);return o};
addM(grassG,gm(.0175,0,1));
const ears=SCENES.map((sc,si)=>addM(field3(earGeo(),sc.ears,()=>{let o;for(let k=0;k<40;k++){o=nat(...inR());
  if(si===2){const d=Math.hypot(o.x-.2,o.z+.6),a=Math.atan2(o.z+.6,o.x-.2);if((d>1.7&&d<4.6&&a>-.2&&a<1.9&&R()<.6)||(o.z<-3.4&&R()<.5))break}
  else if(noise(o.x*.7+8,o.z*.7)>.5)break}
 o.len=(si===1?1.25:1.4)*(.85+R()*.4);const an=.35+(R()-.5)*.9;o.lx=Math.cos(an)*1.15;o.lz=Math.sin(an)*1.15;return o}),gm(.02,1,1)));
// 옆면 이끼
addM(field3(bladeGeo(3),9000,()=>{const e=R()*4|0,u=(R()*2-1)*(S-.2),n=[[0,1],[0,1],[-1,0],[1,0]][e],inn=R()<.4,q=inn?S-.05-R()*.4:S-.02;const x=n[0]?n[0]*q:u,z=n[1]?q:u,y=inn?0:.06-.4*R()**1.3;
 return{x,z,y,len:inn?.3+R()*.3:.14+R()*.24,lx:n[0]*1.6+(R()-.5)*1.5,lz:n[1]*1.6+(R()-.5)*1.5,dap:.5,hue:R()*.5}}),
 gm(.02,0,0,{uRoot:{value:col('#0c1403')},uMid:{value:col('#4a6418')},uTip:{value:col('#93a432')},uAlt:{value:col('#4a3a18')}}));

/* ───────── 흙판·배경 ───────── */
{const s=new T.Shape(),r=.5,q=S;s.moveTo(-q+r,-q);s.lineTo(q-r,-q);s.quadraticCurveTo(q,-q,q,-q+r);s.lineTo(q,q-r);s.quadraticCurveTo(q,q,q-r,q);s.lineTo(-q+r,q);s.quadraticCurveTo(-q,q,-q,q-r);s.lineTo(-q,-q+r);s.quadraticCurveTo(-q,-q,-q+r,-q);
 const g=new T.ExtrudeGeometry(s,{depth:.62,bevelEnabled:false,curveSegments:8});g.rotateX(PI/2);
 addM(g,mat(`varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
 `varying vec3 p,n;void main(){vec2 q=vec2(p.x+p.z,p.y);float a=vn(q*vec2(9.,11.)),b=vn(q*31.),c=vn(q*70.);
  float m=smoothstep(-.42,-.2,p.y+(a-.5)*.25);vec3 al=mix(mix(vec3(.05,.022,.012),vec3(.15,.07,.035),b),mix(vec3(.02,.03,.006),vec3(.08,.11,.02),b),m);
  if(n.y>.5)al=vec3(.012,.014,.006);
  float l=.35+.9*b*c+.4*step(.86,b);l*=mix(.35,1.,smoothstep(-.62,-.25,p.y));gl_FragColor=vec4(al*l*(uAmb*1.3+uSunC*.22),1.);}`));
 const pl=new T.PlaneGeometry(18,18);pl.rotateX(-PI/2);
 const b=addM(pl,mat(`varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,-.66,position.z,1.);}`,
 `varying vec2 p;void main(){vec2 d=abs(p-vec2(.25,.3))-vec2(4.4);float s=length(max(d,0.))+min(max(d.x,d.y),0.);gl_FragColor=vec4(0.,0.,0.,.82*(1.-smoothstep(-.6,1.5,s)));}`,{},{transparent:true,depthWrite:false}));b.renderOrder=-1}
const bgU={uBg:{value:new T.Color()},uBlot:{value:new T.Color()},uAsp:{value:1}};
{const b=addM(new T.PlaneGeometry(2,2),mat(`varying vec2 u;void main(){u=position.xy;gl_Position=vec4(u,.9999,1.);}`,
 `uniform vec3 uBg,uBlot;uniform float uAsp;varying vec2 u;void main(){vec2 p=vec2(u.x*uAsp,u.y*1.5)*2.1+vec2(uTime*.012,4.);
 float n=vn(p)*.45+vn(p*2.1+3.)*.3+vn(p*4.3+9.)*.17+vn(p*8.5)*.08;float up=smoothstep(-.7,1.,u.y);
 float b=smoothstep(.47,.78,n+up*.08-.02)*up;vec3 c=uBg*(.55+.9*vn(p*.5+20.))+uBlot*b*.62;gl_FragColor=vec4(c,1.);}`,bgU,{depthWrite:false}));b.renderOrder=-2}

/* ───────── 소품 유틸 ───────── */
const groups=SCENES.map(()=>{const g=new T.Group();scene.add(g);return g}),casters=[];
function caster(m,tint,si){const t=new T.Mesh(m.geometry,new T.MeshBasicMaterial({color:tint,side:T.DoubleSide}));t.matrixAutoUpdate=false;t.frustumCulled=false;shScene.add(t);casters.push([m,t,si]);m.frustumCulled=false;return m}
const paint=(g,f)=>{const p=g.attributes.position,a=new Float32Array(p.count*3),c=new T.Color();for(let i=0;i<p.count;i++){const o=f(p.getX(i),p.getY(i),p.getZ(i),i);c.set(o[0]).multiplyScalar(o[1]??1);a.set([c.r,c.g,c.b],i*3)}g.setAttribute('color',new T.BufferAttribute(a,3));return g};
function merge(list){const o={position:[],normal:[],color:[]};for(let g of list){if(g.index)g=g.toNonIndexed();for(const k in o){const a=g.attributes[k].array;for(let i=0;i<a.length;i++)o[k].push(a[i])}}
 const g=new T.BufferGeometry();for(const k in o)g.setAttribute(k,new T.BufferAttribute(new Float32Array(o[k]),3));return g}
function surf(nu,nv,f,cf){const p=[],uv=[],ix=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){p.push(...f(i/nu,j/nv));uv.push(i/nu,j/nv);if(i<nu&&j<nv){const a=j*(nu+1)+i;ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(p),3));g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setIndex(ix);g.computeVertexNormals();
 if(cf)paint(g,(x,y,z,i)=>cf(uv[i*2],uv[i*2+1]));return g}
const PV=`varying vec3 vN,vP,vC;varying vec2 vU;
#ifdef VC
attribute vec3 color;
#endif
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vU=uv;
#ifdef VC
vC=color;
#else
vC=vec3(1.);
#endif
gl_Position=projectionMatrix*viewMatrix*w;}`;
const LIT=`vec3 lit(vec3 al,vec3 n,vec3 V,float tr,float sp){if(dot(n,V)<0.)n=-n;float d=dot(n,uSun);vec3 h=normalize(uSun+V);
 return al*(uAmb*(.55+.45*n.y)+uSunC*(max(d,0.)*.75+tr*max(-d,0.)+tr*.18))+uSunC*sp*pow(max(dot(n,h),0.),38.)+al*glowAt(vP)*1.2;}`;
const PF=`varying vec3 vN,vP,vC;varying vec2 vU;uniform float uTr,uSp,uEm;${LIT}
void main(){gl_FragColor=vec4(lit(vC,normalize(vN),normalize(cameraPosition-vP),uTr,uSp)+vC*uEm,1.);}`;
const prop=(tr=0,sp=.05,em=0)=>mat(PV,PF,{uTr:{value:tr},uSp:{value:sp},uEm:{value:em}},{defines:{VC:1}});

/* ───────── 1. 빨래: 베를레 천 ───────── */
const rA=[-4.45,3.05,-2.0],rB=[3.75,3.35,-2.75];
const rope=x=>{const t=(x-rA[0])/(rB[0]-rA[0]);return[x,mix(rA[1],rB[1],t)-1.5*t*(1-t),mix(rA[2],rB[2],t)]};
const PINS=[-3.7,-2.15,-1.8,-.2,.2,.6];
{const wood=(x,y,z)=>{const a=Math.atan2(z,x),v=noise(a*7,y*1.2)*.7+noise(a*22,y*3)*.5;return['#7a4a24',.35+v]};
 const L=[];for(const q of[rA,rB]){const c=paint(new T.CylinderGeometry(.115,.14,3.5,22,24),wood);c.rotateZ((q===rA?1:-1)*.035);c.translate(q[0],q[1]-1.55,q[2]);L.push(c);
  const b=paint(new T.CylinderGeometry(.135,.135,.14,18,1),()=>['#b89a5c',.8]);b.translate(q[0],q[1]-.03,q[2]);L.push(b)}
 const pts=[];for(let i=0;i<=30;i++)pts.push(new T.Vector3(...rope(mix(rA[0],rB[0],i/30))));
 L.push(paint(new T.TubeGeometry(new T.CatmullRomCurve3(pts),90,.018,5),()=>['#c9a866',.9]));
 for(const x of PINS){const p=rope(x);for(const s of[-1,1]){const b=paint(new T.BoxGeometry(.05,.3,.05),()=>['#c99b5e',.9]);b.rotateX(s*.12);b.translate(p[0],p[1]+.01,p[2]+s*.035);L.push(b)}}
 groups[0].add(caster(new T.Mesh(merge(L),prop()),'#2a2618',0));
 // 토끼풀
 const C=[],cx=-3.75,cz=3.05;
 for(let i=0;i<17;i++){const a=R()*6.28,d=Math.sqrt(R())*.75,x=cx+Math.cos(a)*d*1.1,z=cz+Math.sin(a)*d*.7,y=.95+R()*.35,s=.2+R()*.07,ro=R()*6;
  for(let k=0;k<3;k++){const g=surf(8,6,(u,v)=>{const b=(v-.5)*2,r=Math.sin(PI*Math.min(1,u*.93+.03))**.6*(1-.12*Math.exp(-b*b*30)*u);return[u*1.05-.18*u*u*u*(1-Math.abs(b)),.16*Math.abs(b)*u+.1*u,b*.55*r]},(u,v)=>{const b=Math.abs(v-.5)*2;return[Math.abs(u-.55+b*.2)<.09?'#8fbf58':'#3f8a1c',.75+.35*u]});
   g.scale(s,s,s);g.rotateX((R()-.5)*.5);g.rotateY(ro+k*2.094);g.translate(x,y,z);C.push(g)}
  const q=paint(new T.CylinderGeometry(.012,.014,y,5),()=>['#3d6a18',.8]);q.translate(x,y/2,z);C.push(q)}
 for(const[dx,dz,y,s]of[[-.55,-.5,1.55,.15],[.05,-.6,1.5,.14],[.3,-.05,1.45,.135],[-.75,.35,1.4,.15]]){const x=cx+dx,z=cz+dz;
  for(let i=0;i<120;i++){const h=1-1.7*(i/120),r=Math.sqrt(1-h*h),a=i*2.4,g=paint(new T.ConeGeometry(.022,.11,4),(X,Y)=>[Y<0?'#cfd6a0':'#ffffff',.95]);const n=new T.Vector3(r*Math.cos(a),h,r*Math.sin(a));
   g.applyMatrix4(new T.Matrix4().compose(n.clone().multiplyScalar(s*.8).add(new T.Vector3(x,y,z)),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),n),new T.Vector3(1,1,1)));C.push(g)}
  const q=paint(new T.CylinderGeometry(.013,.016,y,5),()=>['#6f9a3a',.8]);q.translate(x,y/2,z);C.push(q)}
 groups[0].add(caster(new T.Mesh(merge(C),prop(.7,.02)),'#4d5a20',0))}
const CF=`varying vec3 vN,vP,vC;varying vec2 vU;uniform vec3 uCol;uniform vec2 uDim;uniform float uScarf;${LIT}
void main(){vec2 q=vU*uDim;float e=min(min(q.x,uDim.x-q.x),min(q.y,uDim.y-q.y));
 if(uScarf>.5){float r=uDim.y-q.y;if(r<.3&&fract(vU.x*26.+sin(q.y*16.)*.18)>.55)discard;e=min(q.x,uDim.x-q.x);}
 float wv=.93+.07*sin(q.x*190.)*sin(q.y*190.)+.05*vn(q*vec2(60.,5.))+.05*vn(q*vec2(5.,60.));
 float hem=smoothstep(.1,.085,e);float al=q.x-e<.001||uDim.x-q.x-e<.001?q.y:q.x;
 float st=smoothstep(.012,.004,abs(e-.1))*step(.42,fract(al*17.));
 vec3 c=uCol*wv*(1.-hem*.22);c=mix(c,uScarf>.5?c*1.5:vec3(.38,.29,.16),st*.75);
 gl_FragColor=vec4(lit(c,normalize(vN),normalize(cameraPosition-vP),uScarf>.5?.35:mix(.8,.4,hem*.7),.03),1.);}`;
const cloths=[];
function cloth(nx,ny,w,h,p0,p1,o){
 const n=nx*ny,P=new Float32Array(n*3),Q=new Float32Array(n*3),M=new Uint8Array(n),C=[],lx=w/(nx-1),ly=h/(ny-1),id=(i,j)=>j*nx+i;
 const add=(a,b,l,k)=>C.push(a,b,l,k);
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=id(i,j);if(i<nx-1)add(a,id(i+1,j),lx,1);if(j<ny-1)add(a,id(i,j+1),ly,1);
  if(i<nx-1&&j<ny-1){const d=Math.hypot(lx,ly);add(a,id(i+1,j+1),d,.5);add(id(i+1,j),id(i,j+1),d,.5)}if(i<nx-2)add(a,id(i+2,j),lx*2,.18);if(j<ny-2)add(a,id(i,j+2),ly*2,.18)}
 const g=surf(nx-1,ny-1,()=>[0,0,0]);g.attributes.position.array=P;
 const m=new T.Mesh(g,mat(PV,CF,{uCol:{value:col(o.color)},uDim:{value:new T.Vector2(w,h)},uScarf:{value:o.scarf?1:0}}));groups[0].add(caster(m,o.tint,0));
 const c={nx,ny,n,P,Q,M,C,g,o,lx,ly,reset(){for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=id(i,j)*3,u=i/(nx-1);let x=mix(p0[0],p1[0],u),y=mix(p0[1],p1[1],u),z=mix(p0[2],p1[2],u);
   if(o.scarf){const v=j*ly;x+=v*.88*st.dir;y+=-v*.3-u*.7*Math.min(1,j/5);z+=v*.2+.3*u}else{y-=j*ly;z+=.05*Math.sin(j)}
   P[a]=Q[a]=x;P[a+1]=Q[a+1]=y;P[a+2]=Q[a+2]=z;M[id(i,j)]=j===0&&(i===0||i===nx-1||(o.scarf))?1:0}}};
 c.reset();cloths.push(c)}
const clCol='#e9dfbd',clT='#6d6038';
cloth(15,19,1.68,2.0,rope(-3.7),rope(-2.15),{color:clCol,tint:clT,gr:7,wk:3.6});
cloth(15,20,1.74,2.12,rope(-1.8),rope(-.2),{color:clCol,tint:clT,gr:7,wk:3.6});
cloth(13,50,1.4,5.3,rope(.2),rope(.6),{color:'#d01a08',tint:'#c0500c',gr:2.2,wk:9.5,scarf:1});
let grab=null;
function clothStep(dt){const t=st.t;for(const c of cloths){const{P,Q,M,C,nx,ny,o}=c;
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(M[k])continue;const a=k*3,x=P[a],y=P[a+1],z=P[a+2];
  const l=(i?k-1:k)*3,r=(i<nx-1?k+1:k)*3,u=(j?k-nx:k)*3,d=(j<ny-1?k+nx:k)*3;
  const ax=P[r]-P[l],ay=P[r+1]-P[l+1],az=P[r+2]-P[l+2],bx=P[d]-P[u],by=P[d+1]-P[u+1],bz=P[d+2]-P[u+2];
  let n0=ay*bz-az*by,n1=az*bx-ax*bz,n2=ax*by-ay*bx;const nl=Math.hypot(n0,n1,n2)+1e-6;n0/=nl;n1/=nl;n2/=nl;
  const q=cell(x,z),vx=(x-Q[a])/dt,vy=(y-Q[a+1])/dt,vz=(z-Q[a+2])/dt,tb=o.scarf?1:.45,D=st.dirS;
  const w0=WX[q]*(o.scarf?4.6:3.1)-vx,w1=(o.scarf?.35:.1)*Math.hypot(WX[q],WZ[q])+tb*(1.9*Math.sin(x*1.9*D-t*5.2+z)+.7*Math.sin(x*3.9*D-t*8.3))-vy,w2=WZ[q]*2.2+tb*1.1*Math.sin(x*1.4*D-t*4.1+y*1.2)-vz;
  const f=(w0*n0+w1*n1+w2*n2)*o.wk,dr=o.scarf?1.5:.5;
  const nx_=x+(x-Q[a])*.992+(f*n0+w0*dr)*dt*dt,ny_=y+(y-Q[a+1])*.992+(f*n1+w1*dr*.6-o.gr)*dt*dt,nz_=z+(z-Q[a+2])*.992+(f*n2+w2*dr)*dt*dt;
  Q[a]=x;Q[a+1]=y;Q[a+2]=z;P[a]=nx_;P[a+1]=Math.max(ny_,.8);P[a+2]=nz_}
 for(let it=0;it<7;it++){if(grab&&grab.c===c){const a=grab.k*3;for(let q=0;q<3;q++)P[a+q]+=(grab.p[q]-P[a+q])*.6}
  for(let q=0;q<C.length;q+=4){const a=C[q]*3,b=C[q+1]*3,ma=M[C[q]],mb=M[C[q+1]];if(ma&&mb)continue;const x=P[b]-P[a],y=P[b+1]-P[a+1],z=P[b+2]-P[a+2],l=Math.sqrt(x*x+y*y+z*z)+1e-6;
   const e=(l-C[q+2])/l*C[q+3]*(ma||mb?1:.5);if(!ma){P[a]+=x*e;P[a+1]+=y*e;P[a+2]+=z*e}if(!mb){P[b]-=x*e;P[b+1]-=y*e;P[b+2]-=z*e}}}}}

/* ───────── 2. 서리: 종꽃과 이슬 ───────── */
const bellG=(()=>{const L=[];for(let k=0;k<6;k++){L.push(surf(8,12,(u,v)=>{const q=(u-.5)*2,r=.05+.23*Math.sin(Math.min(1,v*1.7)*PI/2)-.07*smooth(.55,.85,v)+.12*smooth(.82,1,v),a=k*PI/3+q*.62*Math.sin(PI*Math.min(1,v*.86+.1))**.7;const rr=r+(k%2)*.012-.015*q*q;return[Math.cos(a)*rr,-v*.85,Math.sin(a)*rr]},(u,v)=>{const q=Math.abs(u-.5)*2;return[q<.12?'#a82c06':'#f0641a',mix(.6,1.15,v)*(1-.25*q)]}))}
 for(let k=0;k<5;k++){const g=paint(new T.CylinderGeometry(.008,.014,.6,5),()=>['#ffc94a',1]);g.translate(Math.cos(k*1.26)*.05,-.42,Math.sin(k*1.26)*.05);L.push(g)}
 L.push(paint(new T.SphereGeometry(.07,10,8),()=>['#3f6a18',.9]));return merge(L)})();
const stemG=(h,b)=>{const c=new T.CatmullRomCurve3([[0,0,0],[b*.12,h*.55,0],[b*.35,h*.95,0],[b*.68,h*1.02,0],[b*.86,h*.9,0]].map(p=>new T.Vector3(...p)));return paint(new T.TubeGeometry(c,24,.024,6),()=>['#3c6a14',.8])};
const plantG=(()=>{const L=[stemG(2.05,.62),stemG(1.7,-.62)];for(let k=0;k<6;k++){const g=surf(4,12,(u,v)=>{const q=(u-.5)*2,w=.085*Math.sin(PI*Math.min(1,v*.95+.05))**.7;return[v*.95-.1*v*v,.55+1.0*v-1.05*v*v,q*w]},(u,v)=>['#4f9a14',.65+.5*v]);g.rotateY(k*1.05+.3);L.push(g)}return merge(L)})();
const flowers=[...Array(6)].map((_,i)=>{const g=new T.Group();g.add(caster(new T.Mesh(plantG,prop(.6,.05)),'#33401c',1));const m=prop(1.1,.1,.42);
 const b=[[.62*.86,2.05*.9],[-.62*.86,1.7*.9]].map(p=>{const q=caster(new T.Mesh(bellG,m),'#b4541c',1);q.position.set(p[0],p[1],0);q.rotation.z=p[0]>0?.28:-.28;g.add(q);return q});
 g.visible=false;groups[1].add(g);return{g,b,grow:0,on:false,x:0,z:0,born:0,ph:i}});
function plant(x,z,g0=0){for(const f of flowers)if(f.on&&Math.hypot(f.x-x,f.z-z)<.8){f.hold=st.t;return}
 const f=flowers.find(f=>!f.on&&f.grow<.02)||flowers.slice(1).reduce((a,b)=>a.born<b.born?a:b);
 f.on=true;f.grow=g0;f.x=x;f.z=z;f.born=st.t;f.g.position.set(x,0,z);f.g.rotation.y=(R()-.5)*.7}
function flowerStep(dt){flowers.forEach((f,i)=>{if(f.on&&W[cell(f.x,f.z)]<.3)f.on=false;
 f.grow=clamp(f.grow+(f.on?dt*.75:-dt*.5),0,1);const g=f.grow,e=1-(1-g)**3;f.g.visible=g>.01;f.g.scale.setScalar(Math.max(.001,e*.98));
 const q=cell(f.x,f.z);f.g.rotation.z=-DX[q]*.09;f.g.rotation.x=DZ[q]*.09;
 for(const b of f.b){const o=smooth(.35,1,g);b.scale.set(mix(.3,1,o),mix(.55,1,o),mix(.3,1,o));b.rotation.x=.12*Math.sin(st.t*1.9+f.ph+b.position.x*3)}
 glow[i].set(f.x,f.z-.1,st.s===1?e*.85:0,0)})}
const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
const TONE=`vec3 tone(vec3 c){c=max(c*1.12,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
const post={uTex:{value:rt.texture},uRes:{value:new T.Vector2()},uFade:{value:0}};
const ovScene=new T.Scene();
const dew=(()=>{const n=520,g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));g.setIndex([0,1,2,0,2,3]);
 const a=new Float32Array(n*4);for(let i=0;i<n;i++){let x,z;if(R()<.6){const c=crv[R()*81|0];x=c[0]+(R()-.5)*1.7;z=c[1]+(R()-.5)*.5}else[x,z]=inR();a.set([x,z,i<46?.055+R()*.05:.009+R()*.014,R()],i*4)}
 g.setAttribute('aD',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;
 const m=new T.Mesh(g,mat(`attribute vec4 aD;varying vec2 q;varying float vR,vB;void main(){vec4 f=fieldAt(aD.xy);q=position.xy;vR=aD.w;vB=step(.04,aD.z);
  vec3 c=vec3(aD.x+f.x*.35,.62+.3*aD.w-.12*length(f.xy),aD.y+f.y*.35);float s=aD.z*smoothstep(.45,.85,f.z);
  vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*s;v.z+=.3;gl_Position=projectionMatrix*v;}`,
 `varying vec2 q;varying float vR,vB;uniform sampler2D uTex;uniform vec2 uRes;uniform float uFade;${TONE}
 void main(){float r=dot(q,q);if(r>1.)discard;vec3 n=vec3(q,sqrt(1.-r));vec2 s=gl_FragCoord.xy/uRes;
  vec3 c=textureLod(uTex,s-n.xy*(.4+r)*vec2(uRes.y/uRes.x,1.)*.035,1.).rgb;                      // 물방울 굴절: 뒤집힌 풀밭
  float F=pow(1.-n.z,2.5);c=c*(1.25-.5*r)+uAmb*F*1.1+uSunC*.12*smoothstep(.2,1.,dot(q,normalize(vec2(.5,-.8))))*r;
  c+=vec3(6.)*smoothstep(.1,.03,length(q-vec2(-.38,.45)));
  if(vB<.5)c=vec3(1.4,1.7,1.1)*(1.-r)*(.35+.65*pow(.5+.5*sin(uTime*2.4+vR*50.),3.));
  gl_FragColor=vec4(tone(c)*uFade,smoothstep(1.,.8,r)*mix(.8,1.,vB));}`,post,{transparent:true,depthTest:false,depthWrite:false}));m.frustumCulled=false;ovScene.add(m);return m})();

/* ───────── 3. 단풍 씨앗 18개 ───────── */
const wingG=surf(30,12,(u,v)=>{const q=v*2-1,w=.04+.19*Math.sin(PI*Math.min(1,u*.86+.02))**.75*(u<.98?1:.8),lead=-.16*Math.sin(u*2.6);return[.06+u*(1.02-.03*q*q),.2*u*u+.05*Math.sin(q*2+u*5)*u,lead+(q>0?q*w*1.25:q*w*.55)]});
const wingM=mat(PV,`varying vec3 vN,vP,vC;varying vec2 vU;${LIT}
void main(){float u=vU.x,q=vU.y;float f=q*3.2-u*2.6;                                             // 앞날에서 부채꼴로 갈라지는 잎맥
 float a=abs(fract(f*3.2+.12*sin(u*14.))-.5)*2.,b=abs(fract(f*9.+.2*sin(u*23.))-.5)*2.;
 float v=smoothstep(.28,.0,a)*.75+smoothstep(.45,.0,b)*.35;float ed=smoothstep(.22,.05,q);
 vec3 c=mix(vec3(.62,.07,.045),vec3(1.,.27,.17),smoothstep(0.,.9,u));c=mix(c,c*.42,v*(1.-.4*u));c=mix(c,vec3(.6,.09,.04),ed*.6);c*=.85+.3*vn(vU*vec2(30.,8.));
 gl_FragColor=vec4(lit(c,normalize(vN),normalize(cameraPosition-vP),.9,.07)+c*.1,1.);}`);
const nutG=(()=>{const g=new T.SphereGeometry(.1,16,12);g.scale(1.25,.78,.95);return paint(g,(x,y,z)=>['#5a2a0c',.5+noise(x*40,z*40+y*20)*.8])})();
const nutM=prop(0,.35),seeds=[];
for(let i=0;i<18;i++){const g=new T.Group(),i2=new T.Group();i2.add(caster(new T.Mesh(wingG,wingM),'#7a3020',2),caster(new T.Mesh(nutG,nutM),'#1c0c06',2));g.add(i2);groups[2].add(g);
 seeds.push({g,i:i2,p:new T.Vector3(),v:new T.Vector3(),spin:R()*6,cone:.35+R()*.75,lift:.65+R()*.8,scale:.62+R()*.35,ph:R()*6,pair:i<2,land:0})}
function seedReset(){Object.assign(st.vort,{x:.2,z:-.6,v:1.7,sg:1});seeds.forEach((s,i)=>{const a=i*2.4+R(),d=1.4+Math.sqrt(i/18)*2.9;s.p.set(clamp(.2+Math.cos(a)*d,-4.4,4.4),1.1+R()*1.4,clamp(-.4+Math.sin(a)*d*.9,-4.3,4.3));s.v.set(0,0,0)})}
function seedStep(dt){const o=st.vort,base=.8+.5*Math.sin(st.t*.33);o.v+=(base-o.v)*(1-Math.exp(-dt*.3));
 X.uBowl.value.set(o.x,o.z,1.55,.75+Math.min(.2,o.v*.07));
 seeds.forEach((s,i)=>{
  if(s.pair){const y=1.75+.12*Math.sin(st.t*1.3)+Math.min(1,o.v*.22);s.p.lerp(new T.Vector3(o.x,y,o.z+.1),Math.min(1,dt*2.5));s.g.position.copy(s.p);s.g.scale.setScalar(1.55);
   s.g.rotation.set(-.15,.18*Math.sin(st.t*.6),0,'YXZ');const f=.8+.07*Math.sin(st.t*1.7);s.i.position.x=.09;s.i.rotation.set(1.05,0,f,'ZXY');s.g.scale.x=i?-1.55:1.55;return}
  const w=swirl(s.p.x,s.p.z),q=cell(s.p.x,s.p.z),dr=1.7;
  s.v.x+=(w[0]*(.35+o.v*.95)+U[q]*2.4-s.v.x)*dr*dt;s.v.z+=(w[1]*(.35+o.v*.95)+V[q]*2.4-s.v.z)*dr*dt;
  const gust=Math.hypot(U[q],V[q]),up=Math.max(0,o.v-.75)*s.lift*1.9*w[2]+gust*s.lift*.9;
  s.v.y+=(up-.62+.12*Math.sin(st.t*2+s.ph)-Math.max(0,s.p.y-2.1)*3.2-s.v.y)*2.2*dt;
  const e=4.5;if(Math.abs(s.p.x)>e)s.v.x-=Math.sign(s.p.x)*dt*9*(Math.abs(s.p.x)-e+.3);if(Math.abs(s.p.z)>e)s.v.z-=Math.sign(s.p.z)*dt*9*(Math.abs(s.p.z)-e+.3);
  const fl=.72+.1*Math.sin(s.ph*9);s.p.addScaledVector(s.v,dt);const on=s.p.y<fl;if(on){s.p.y=fl;s.v.x*=1-Math.min(1,dt*5);s.v.z*=1-Math.min(1,dt*5);s.v.y=Math.max(0,s.v.y)}
  s.land+=((on?1:0)-s.land)*Math.min(1,dt*4);s.spin+=dt*(1-s.land)*(1.2+Math.abs(s.v.y)*5+o.v*.8)*o.sg;
  s.g.position.copy(s.p);s.g.scale.setScalar(s.scale);s.g.rotation.set(.35*Math.sin(st.t*1.1+s.ph)*(1-s.land)+.3,-s.spin,0);s.i.rotation.set(1.1*Math.sin(s.ph)*(1-s.land*.7),0,mix(s.cone,.15,s.land),'ZXY')})}

/* ───────── 화면 맞춤 ───────── */
const ray=new T.Raycaster(),look=new T.Vector2(),lookS=new T.Vector2();let VW=1,VH=1,dpr=Math.min(devicePixelRatio||1,1.75),dist=30,shift=.2,shx=0;
function pose(){const y=lookS.x*.035,p=46*PI/180+lookS.y*.02;cam.position.set(Math.sin(y)*Math.cos(p)*dist,Math.sin(p)*dist+.4,Math.cos(y)*Math.cos(p)*dist);cam.lookAt(0,.4,0);cam.position.x+=dist*.1;cam.updateMatrixWorld();
 cam.updateProjectionMatrix();cam.projectionMatrix.elements[9]=-shift;cam.projectionMatrix.elements[8]=-shx;cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()}
function resize(){VW=innerWidth;VH=innerHeight;gl.setPixelRatio(dpr);gl.setSize(VW,VH,false);const w=gl.domElement.width,h=gl.domElement.height;rt.setSize(w,h);post.uRes.value.set(w,h);bgU.uAsp.value=VW/VH;cam.aspect=VW/VH;
 const foot=$('foot').getBoundingClientRect(),top=clamp(VH*.1,60,100),bot=foot.top-14,wantH=Math.max(120,bot-top)/VH*2,mid=1-(top+bot)/VH;shift=shx=0;
 let lo=10,hi=120,v=new T.Vector3(),a,b,xc=0;lookS.set(0,0);
 for(let k=0;k<24;k++){dist=(lo+hi)/2;pose();a=9;b=-9;let mx=-9,mn=9;for(const x of[-5.3,5.5])for(const y of[-.6,1.2])for(const z of[-5.1,5.1]){v.set(x,y,z).project(cam);mx=Math.max(mx,v.x);mn=Math.min(mn,v.x);a=Math.min(a,v.y);b=Math.max(b,v.y)}
  xc=(mx+mn)/2;if(mx-mn>1.9||b-a>wantH)lo=dist;else hi=dist}
 shift=mid-(a+b)/2;shx=-xc;pose()}

/* ───────── 입력: 바람·온기·소용돌이 ───────── */
const cv=$('c'),pt={x:0,z:0,t:0,ok:false,down:false,still:0,trail:[]},pl=new T.Plane(new T.Vector3(0,1,0),-.7),nd=new T.Vector2(),hit=new T.Vector3(),gp=new T.Plane();
const aim=e=>{nd.set(e.clientX/VW*2-1,1-e.clientY/VH*2);ray.setFromCamera(nd,cam)};
function stroke(x0,z0,x1,z1,dt){const dx=x1-x0,dz=z1-z0,L=Math.hypot(dx,dz),sp=L/dt,c=Math.min(1,15/(sp+1e-3)),vx=dx/dt*c*.24,vz=dz/dt*c*.24,n=Math.max(1,Math.ceil(L/.16)); // 샘플 사이를 이어 끊김 방지
 const r=mix(1.15,.62,clamp(sp/12,0,1));
 for(let i=1;i<=n;i++){const x=x0+dx*i/n,z=z0+dz*i/n;box(x,z,1.25,(k,w)=>{w=Math.min(1,w*.55);U[k]+=(vx-U[k])*w;V[k]+=(vz-V[k])*w});
  if(st.s===1)box(x,z,r*1.35,(k,w)=>{W[k]=Math.max(W[k],Math.min(1,w*1.9))})}
 if(st.s===2){const t=pt.trail;t.push([x1,z1]);if(t.length>22)t.shift();let cx=0,cz=0;for(const p of t){cx+=p[0]/t.length;cz+=p[1]/t.length}
  const a=(x0-cx)*(z1-cz)-(z0-cz)*(x1-cx),q=Math.hypot(x1-cx,z1-cz)*Math.hypot(x0-cx,z0-cz)+.15,an=clamp(a/q,-.7,.7),o=st.vort;pt.turn=mix(pt.turn||0,an,.2);
  if(t.length>9&&Math.abs(pt.turn)>.05){o.x+=(clamp(cx,-3,3)-o.x)*.05;o.z+=(clamp(cz,-3,3)-o.z)*.05;if(Math.sign(an)===o.sg)o.v=Math.min(3.4,o.v+Math.abs(an)*.32);else{o.v-=Math.abs(an)*.5;if(o.v<.2){o.sg*=-1;o.v=.3}}}
  if(sp>16)for(const s of seeds){const d=Math.hypot(s.p.x-x1,s.p.z-z1);if(d<1.8&&!s.pair){const f=(1-d/1.8)*.5;s.v.x+=vx*f*1.6;s.v.z+=vz*f*1.6;s.v.y+=2.4*f*s.lift}}}}
cv.addEventListener('pointerdown',e=>{aim(e);cv.setPointerCapture(e.pointerId);pt.down=true;pt.still=0;cv.classList.add('held');$('panel').hidden=true;$('set').setAttribute('aria-expanded','false');
 if(st.s===0){let bd=e.pointerType==='touch'?44:30;const v=new T.Vector3();for(const c of cloths)for(let k=0;k<c.n;k++){if(c.M[k])continue;v.fromArray(c.P,k*3);const w=v.clone();v.project(cam);const d=Math.hypot((v.x+1)/2*VW-e.clientX,(1-v.y)/2*VH-e.clientY);if(d<bd){bd=d;grab={c,k,p:w.toArray(),w}}}
  if(grab)gp.setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()),grab.w)}
 if(ray.ray.intersectPlane(pl,hit)){pt.x=hit.x;pt.z=hit.z;pt.t=performance.now();pt.ok=true}});
cv.addEventListener('pointermove',e=>{look.set(e.clientX/VW*2-1,e.clientY/VH*2-1);aim(e);
 if(grab){if(ray.ray.intersectPlane(gp,hit)){hit.y=Math.max(hit.y,.85);const a=new T.Vector3(...rope(-.1)),d=hit.clone().sub(a),m=5.2;if(d.length()>m)hit.copy(a).add(d.setLength(m));grab.p=hit.toArray()}return}
 if(!ray.ray.intersectPlane(pl,hit))return;const n=performance.now(),dt=clamp((n-pt.t)/1000,.004,.1);
 if(Math.abs(hit.x)>7||Math.abs(hit.z)>7){pt.ok=false;return}
 if(pt.ok&&n-pt.t<400&&!paused)stroke(pt.x,pt.z,hit.x,hit.z,dt);if(Math.hypot(hit.x-pt.x,hit.z-pt.z)>.09)pt.still=0;pt.x=hit.x;pt.z=hit.z;pt.t=n;pt.ok=true});
const up=e=>{pt.down=false;grab=null;cv.classList.remove('held');if(e.pointerType==='touch')pt.ok=false};
cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);cv.addEventListener('pointerleave',()=>{pt.ok=false});

/* ───────── 장면 전환 ───────── */
let paused=false,fade=0,next=-1;
function setup(i){st.s=i;resize();const c=SCENES[i];grab=null;[U,V,VX,VZ].forEach(a=>a.fill(0));W.set(W0);
 X.uSunC.value.copy(c.sun);X.uAmb.value.copy(c.amb);X.uFrost.value=c.frost;X.uBowl.value.w=0;gU.uComb.value=c.comb;
 for(const[u,k]of[['uRoot','root'],['uMid','mid'],['uTip','tip'],['uAlt','alt'],['uEar','ear']])gU[u].value.set(c[k]);bgU.uBg.value.set(c.bg);bgU.uBlot.value.set(c.blot);
 groups.forEach((g,k)=>g.visible=k===i);ears.forEach((e,k)=>e.visible=k===i);dew.visible=i===1;
 flowers.forEach(f=>{f.on=false;f.grow=0});if(i===1){plant(curve(-2.7),-2.7,1);flowers[0].g.rotation.y=.1}if(i===2)seedReset();if(i===0)cloths.forEach(c=>c.reset());
 document.documentElement.style.setProperty('--bg',c.bg);for(let k=0;k<110;k++)sim(1/60)}
function label(i){const c=SCENES[i];$('ttl').textContent=c.title;$('sub').textContent=c.sub;document.querySelectorAll('nav [data-s]').forEach(b=>b.setAttribute('aria-current',+b.dataset.s===i))}
function go(i,push=true){i=(i+3)%3;if(i===(next<0?st.s:next))return;next=i;label(i);if(push)try{history.replaceState(null,'','#'+SCENES[i].id)}catch(e){}}
function sim(dt){st.t+=dt;X.uTime.value=st.t;field(dt);if(st.s===0){clothStep(dt/2);clothStep(dt/2)}if(st.s===1){
  if(pt.down&&pt.ok){pt.still+=dt;box(pt.x,pt.z,Math.min(1.7,.9+pt.still*.5),(k,w)=>{W[k]=Math.max(W[k],Math.min(1,W[k]+w*dt*5))});if(pt.still>.5&&Math.abs(pt.x)<4.7&&Math.abs(pt.z)<4.7)plant(pt.x,pt.z)}}
 flowerStep(dt);if(st.s===2)seedStep(dt)}

/* ───────── 렌더 ───────── */
const fs=new T.Scene();{const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:post,depthTest:false,depthWrite:false,vertexShader:`varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`varying vec2 u;uniform sampler2D uTex;uniform vec2 uRes;uniform float uFade;${TONE}
 vec3 b(float l,float r){vec3 s=vec3(0);vec2 p=exp2(l)/uRes*r;for(int i=0;i<8;i++){float a=float(i)*.785+l;s+=max(textureLod(uTex,u+vec2(cos(a),sin(a))*p,l).rgb-.42,0.);}return s/8.;}
 void main(){vec3 c=textureLod(uTex,u,0.).rgb;c+=b(2.,1.1)*.16+b(3.6,1.2)*.2+b(5.,1.2)*.2;vec2 q=u-.5;c*=1.-dot(q,q)*.75;c=tone(c);
 c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/160.;gl_FragColor=vec4(c*uFade,1.);}`}));m.frustumCulled=false;fs.add(m)}
function render(){if(st.s===0)for(const c of cloths){c.g.attributes.position.needsUpdate=true;c.g.computeVertexNormals()}
 pose();scene.updateMatrixWorld();for(const[m,t,s]of casters){t.visible=s===st.s&&m.parent.visible;t.matrix.copy(m.matrixWorld);t.matrixWorldNeedsUpdate=true}
 gl.setRenderTarget(shRT);gl.setClearColor(0xffffff,1);gl.clear();gl.render(shScene,shCam);
 gl.setRenderTarget(rt);gl.setClearColor(0,1);gl.clear();gl.render(scene,cam);
 gl.setRenderTarget(null);gl.clear();gl.render(fs,cam);if(dew.visible)gl.render(ovScene,cam)}
let last=0,slow=0,cnt=0,lvl=0,raf=0;
function frame(n){raf=requestAnimationFrame(frame);const real=(n-last)/1000;last=n;const dt=clamp(real,.001,1/30);
 if(next>=0){fade-=dt*3.6;if(fade<=0){fade=0;setup(next);next=-1}}else fade=Math.min(1,fade+dt*2);post.uFade.value=smooth(0,1,fade);
 lookS.lerp(look,reduce?0:Math.min(1,dt*3));if(!paused)sim(dt);render();
 if(real<.3){slow+=real;if(++cnt===70){const a=slow/70;slow=cnt=0;if(a>.027&&lvl<4){lvl++;if(dpr>1.01){dpr=Math.max(1,dpr*.75);resize()}else{grassG.instanceCount=Math.max(BLADES*.3|0,grassG.instanceCount*.72|0);$('den').value=grassG.instanceCount/BLADES*100}}}}
 if(noiseG)noiseG.gain.setTargetAtTime(paused||document.hidden?0:.03+st.energy*.3,ac.currentTime,.25)}

/* ───────── 버튼 ───────── */
const I={on:'<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11"/></svg>',off:'<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 10l4 4M21 10l-4 4"/></svg>',play:'<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M9 5v14M15 5v14"/></svg>'};
let ac,noiseG,snd=false;$('snd').innerHTML=I.off;
$('snd').onclick=async()=>{try{if(!ac){ac=new AudioContext();const n=ac.sampleRate*6,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let p=0,q=0;for(let i=0;i<n;i++){const w=R()*2-1;p=.985*p+.015*w;q=.8*q+.2*w;d[i]=(p*6+q*.35)*Math.min(1,i/9000,(n-i)/9000)}
  const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=b;s.loop=true;f.type='lowpass';f.frequency.value=1500;noiseG=ac.createGain();noiseG.gain.value=0;s.connect(f).connect(noiseG).connect(ac.destination);s.start()}
 snd=!snd;await(snd?ac.resume():ac.suspend())}catch(e){snd=false}$('snd').innerHTML=snd?I.on:I.off;$('snd').setAttribute('aria-pressed',snd);$('snd').setAttribute('aria-label',snd?'바람 소리 끄기':'바람 소리 켜기')};
const setP=p=>{paused=p;$('pau').innerHTML=p?I.play:I.pause;$('pau').setAttribute('aria-label',p?'재생':'일시정지')};
$('pau').onclick=()=>setP(!paused);
$('set').onclick=()=>{const p=$('panel');p.hidden=!p.hidden;$('set').setAttribute('aria-expanded',!p.hidden)};
$('ful').onclick=()=>{const p=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();p?.catch(()=>{})};
$('den').oninput=e=>{lvl=9;grassG.instanceCount=BLADES*e.target.value/100|0};
$('win').oninput=e=>{st.wind=e.target.value/100};
$('rev').onclick=()=>{st.dir*=-1};$('res').onclick=()=>{next=st.s};
$('prv').onclick=()=>go((next<0?st.s:next)-1);$('nxt').onclick=()=>go((next<0?st.s:next)+1);
document.querySelectorAll('nav [data-s]').forEach(b=>b.onclick=()=>go(+b.dataset.s));
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(e.key==='ArrowLeft')$('prv').click();if(e.key==='ArrowRight')$('nxt').click();if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();setP(!paused)}});
const fromHash=()=>SCENES.findIndex(s=>'#'+s.id===location.hash);
addEventListener('hashchange',()=>{const i=fromHash();if(i>=0)go(i,false)});
addEventListener('resize',resize);document.fonts?.ready.then(resize);
Promise.resolve(window.claude?.use?.('downloads')).then(d=>{if(!d)return;$('cam').hidden=false;
 $('cam').onclick=()=>{render();cv.toBlob(async b=>{if(b)try{await d.save({filename:'meadow-'+SCENES[st.s].id+'.png',data:b})}catch(e){}},'image/png')}}).catch(()=>{});

const i0=Math.max(0,fromHash());label(i0);resize();setup(i0);setP(reduce);
window.meadow={sim,render,setup,label,resize,stroke,st,pt,seeds,cloths,flowers,W,post,cell,stop(){cancelAnimationFrame(raf);raf=0;post.uFade.value=1}};
if(!window.__still)raf=requestAnimationFrame(n=>{last=n;frame(n)});
}}
