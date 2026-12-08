const COMMON = /* glsl */ `
uniform float uT,uStep,uWind,uLevel,uTouch; uniform sampler2D uKeys; uniform vec4 uGust[8]; uniform vec3 uSun,uPoint,uEye,cHi,cMid,cLow,cSun,cShade,cLeaf,cPlume,cYou,cPartner;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
vec4 keyOf(float k){return k<0.?vec4(0,.5,0,0):texelFetch(uKeys,ivec2(int(k+.5),0),0);}
float keyX(float k){return (k-43.)*uStep;}
// breeze you can see crossing the field, plus the gusts people play
vec2 breeze(vec2 p){ float g=vn(p*vec2(.22,.16)+vec2(-uT*.75,uT*.1)); g=smoothstep(.25,.95,g); float fl=sin(uT*2.6+p.x*3.1+p.y*2.3)*.5+sin(uT*4.1+p.x*5.)*.25;
  vec2 w=vec2(.18+g*.9+fl*.13*(.4+g),fl*.1)*uWind;
  for(int i=0;i<8;i++){vec4 q=uGust[i]; if(q.z>4.)continue; vec2 d=p-q.xy; float r=length(d*vec2(1.,.7)); float f=q.z*4.2; float ring=exp(-pow((r-f)*1.1,2.))*exp(-q.z*1.1); w+=normalize(d+vec2(.001))*ring*abs(q.w)*1.5+vec2(q.w,0.)*ring*.5;}
  vec2 t=p-uPoint.xz; float n=exp(-dot(t,t)*7.); w+=normalize(t+vec2(.001,.001))*n*.55*uTouch; return w; }
vec3 skyCol(vec3 d){ float y=d.y; vec3 c=mix(cLow,cMid,smoothstep(-.02,.2,y)); c=mix(c,cHi,smoothstep(.12,.62,y)); float s=max(dot(d,uSun),0.); c+=cSun*(pow(s,10.)*.15+pow(s,70.)*.35); return c; }
vec3 haze(vec3 col,vec3 w){ vec3 d=w-uEye; float l=length(d); d/=l; d.y=max(d.y,.015); return mix(col,skyCol(d),1.-exp(-max(0.,l-6.)*.024)); }
`;
const V = `precision highp float; ${COMMON} attribute vec4 a,b; varying vec3 vW; varying float vH,vS,vAc; varying vec4 vK;`;
const F = `precision highp float; ${COMMON} varying vec3 vW; varying float vH,vS,vAc; varying vec4 vK;`;
export const LEAVES = {
  vertexShader: /* glsl */ `${V}
void main(){ float key=b.w; vK=keyOf(key); float x=key>=0.?keyX(a.x):a.x, z=a.y; float H=a.z; bool stem=b.y>.5; if(key>=0.)H*=mix(1.,.55+.9*vK.y,uLevel);
  float h=position.y; vec2 w=breeze(vec2(x,z)); if(key>=0.) w.x+=vK.x*.42; float lean=stem?.03:.35+.5*b.x; vec2 dir=vec2(cos(a.w),sin(a.w))*lean+w*(stem?.36:.9);
  float am=min(length(dir),1.5); dir=dir/max(am,.001); float th=am*h*(stem?1.:1.0); vec3 p=vec3(x,0,z); p.xz+=dir*H*h*sin(th*.75); p.y+=H*h*cos(th*.75);
  vec3 side=normalize(cross(vec3(0,1,0),cameraPosition-p)+1e-5); float tap=stem?1.-.4*h:1.-h*h; p+=side*position.x*b.z*tap; if(!stem)p.y+=abs(position.x)*b.z*.3;
  vW=p; vH=h; vS=b.x+(stem?2.:0.); vAc=position.x; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
  fragmentShader: /* glsl */ `${F}
void main(){ vec3 v=normalize(vW-uEye); float s=max(dot(v,uSun),0.); bool stem=vS>1.5; float sd=fract(vS);
  vec3 c=mix(cShade,cLeaf*(.35+.8*sd),smoothstep(.1,1.,vH)); c+=cSun*cLeaf*(pow(s,6.)*1.6+.08)*vH*vH*(1.-.35*abs(vAc)); if(stem)c=mix(cShade,mix(cLeaf,cPlume,.35)*.75,.15+.8*vH);
  vec3 n=vK.w<0.?cPartner:cYou; c+=n*vK.z*vH*vH*.6*abs(vK.w); gl_FragColor=vec4(haze(c,vW),1.); }`,
};
export const STRAND = {
  vertexShader: /* glsl */ `${V}
void main(){ float key=a.w; vK=keyOf(key); float x=key>=0.?keyX(a.x):a.x, z=a.y, H=a.z; if(key>=0.)H*=mix(1.,.55+.9*vK.y,uLevel);
  vec2 w=breeze(vec2(x,z)); if(key>=0.) w.x+=vK.x*.42; vec2 dir=w*.36+vec2(cos(b.w*6.),sin(b.w*9.))*.0+vec2(.03,0.); float am=min(length(dir),1.5); dir=dir/max(am,.001);
  float u=b.x, t=position.y; float L=.78*b.z; // head length
  vec3 p=vec3(x,0,z); p.xz+=dir*H*sin(am*.75); p.y+=H*cos(am*.75); vec3 ax=normalize(vec3(dir.x*sin(am*1.25),cos(am*1.25),dir.y*sin(am*1.25)));
  float nod=u*u*(.16+am*.5); p+=ax*u*L+vec3(dir.x,0.,dir.y)*nod*L*.8; p.y-=nod*L*.25;
  vec3 o=vec3(cos(b.y),0.,sin(b.y)); float fat=mix(.16,.07,u)*smoothstep(0.,.12,u+.06)*b.z; fat*=.75+.5*fract(b.w*7.);
  float fl=sin(uT*(5.+3.*b.w)+b.y*3.+u*9.)*.018*(1.+3.*uWind+abs(vK.x)*2.); float puff=1.+vK.z*.35;
  vec3 q=p+o*fat*(t*1.05)*puff+ax*(t*.36-t*t*.1)*L*(1.-.35*u)*(.6+.5*b.w)+vec3(dir.x,-.25,dir.y)*t*t*(.1+am*.22)*b.z; q+=o.zyx*fl*t; 
  vec3 side=normalize(cross(q-p+vec3(.0001),cameraPosition-q)+1e-6); float dist=length(cameraPosition-q); q+=side*position.x*(.003*b.z+dist*.00024)*(1.-.6*t);
  vW=q; vH=t; vS=u; vAc=b.w; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
  fragmentShader: /* glsl */ `${F}
void main(){ vec3 v=normalize(vW-uEye); float s=max(dot(v,uSun),0.); float edge=smoothstep(.05,.9,vH);
  vec3 c=mix(cShade+cLeaf*.35,cPlume*(.4+.3*vAc),.1+.9*edge); c*=.5+.5*vS; float th=pow(s,7.)*.55+pow(s,30.)*.9+.05; c+=cSun*mix(cPlume,vec3(1.),.15)*th*(.08+.92*edge*edge);
  vec3 n=vK.w<0.?cPartner:cYou; float g=vK.z*abs(vK.w); c=mix(c,n*(.75+edge*1.15),clamp(g*1.5,0.,.96)); c+=cYou*uLevel*pow(max(vK.y-.5,0.)*2.,1.5)*.9*edge; gl_FragColor=vec4(haze(c,vW),1.); }`,
};
export const SKY = {
  vertexShader: /* glsl */ `uniform mat4 uInvVP; varying vec4 vN; void main(){ vN=uInvVP*vec4(position.xy,1.,1.); gl_Position=vec4(position.xy,1.,1.); }`,
  fragmentShader: /* glsl */ `precision highp float; ${COMMON} varying vec4 vN; 
float fb(vec2 p){float a=0.,w=.5;for(int i=0;i<5;i++){a+=w*vn(p);p=p*2.03+7.1;w*=.5;}return a;}
void main(){ vec3 d=normalize(vN.xyz/vN.w-uEye); vec3 c=skyCol(d); float s=max(dot(d,uSun),0.);
  if(d.y>0.){ vec2 q=d.xz/(d.y+.16); float cl=fb(q*vec2(.55,1.3)+vec2(uT*.012,0.)); float m=smoothstep(.5,.82,cl)*smoothstep(.0,.16,d.y); vec3 lit=mix(cMid,cSun,.35+.6*pow(s,3.)); c=mix(c,lit,m*.55); }
  float disc=smoothstep(.99895,.9993,dot(d,uSun)); c+=cSun*disc*2.2;
  for(int i=0;i<3;i++){ float fi=float(i); float ang=atan(d.x,-d.z); float ridge=.075-.026*fi+.04*(fb(vec2(ang*(2.2+fi*1.6)+fi*9.,fi))-.5)*(1.+fi*.3); float k=smoothstep(ridge+.0016,ridge-.0016,d.y); vec3 hc=mix(skyCol(vec3(d.x,.03,d.z)),mix(cHi,cShade,.55),.2+.2*fi); hc+=cSun*pow(s,12.)*.16; hc=mix(hc,cLow,smoothstep(ridge,ridge-.07,d.y)*.4); c=mix(c,hc,k); }
  if(d.y<0.) c=mix(c,mix(cShade,cLeaf,.25),smoothstep(0.,-.12,d.y)); gl_FragColor=vec4(c,1.); }`,
};
export const SEED = {
  vertexShader: /* glsl */ `precision highp float; uniform float uT,uPx,uWind; attribute vec3 vel,col; attribute vec2 life; varying vec4 vC;
void main(){ float age=uT-life.x; bool keep=life.y>100.; vec3 p; float a;
  if(keep){ float e=1.-exp(-age*.75); p=position+vel*(1.-e)+vec3(sin(uT*.4+position.x*3.)*.05,sin(uT*.6+position.x*5.)*.05,0.); a=smoothstep(0.,.4,age)*(.75+.25*sin(uT*1.7+position.x*20.)); }
  else { p=position+vel*(1.-exp(-age*.7))*1.6+vec3(uWind*.35*age,.12*age,0.)+vec3(sin(age*2.+position.x*40.),cos(age*1.6+position.y*30.),0.)*.05*age; a=smoothstep(life.y,life.y*.5,age); }
  if(life.x<-50.||age<0.)a=0.; vec4 m=viewMatrix*vec4(p,1.); gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m; gl_PointSize=clamp(uPx*(keep?.11:.028)/-m.z,2.,uPx*.07); vC=vec4(col,a*(keep?1.:.9)); }`,
  fragmentShader: /* glsl */ `precision highp float; varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*18.)*1.6+exp(-r*r*4.)*.25*(1.-smoothstep(.7,1.,r)); gl_FragColor=vec4(vC.rgb*g*vC.a,1.); }`,
};
export const TRI = `varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
// light leaking between the plumes: smear bright pixels away from the sun
export const RAYS = /* glsl */ `precision highp float; uniform sampler2D t; uniform vec2 s; uniform float f; varying vec2 v;
void main(){ vec3 c=vec3(0.); vec2 d=(s-v)*.62/26.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5); vec2 p=v+d*j; float w=1.; for(int i=0;i<26;i++){ vec3 x=texture2D(t,clamp(p,.001,.999)).rgb; x=min(x,vec3(4.)); float l=dot(x,vec3(.3,.6,.1)); c+=x*smoothstep(.95,2.4,l)*w; w*=.955; p+=d; } gl_FragColor=vec4(c/26.*f,1.); }`;
export const FINAL = /* glsl */ `precision highp float; uniform sampler2D t,g; uniform float uT; varying vec2 v;
vec3 tone(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec3 c=texture2D(t,v).rgb; vec2 px=1./vec2(textureSize(g,0)); vec3 b=vec3(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)b+=texture2D(g,v+vec2(x,y)*px*1.6).rgb; c+=b/9.*.8; c=tone(c*.86); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16); vec2 q=v-.5; c*=1.-dot(q,q)*.28; c=pow(max(c,0.),vec3(1./2.2)); c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.016; gl_FragColor=vec4(c,1.); }`;
