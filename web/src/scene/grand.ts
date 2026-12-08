import * as T from "three"; import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"; import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"; import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"; import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"; import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
// A concert grand: 88 real keys, a string for each, and a velvet curtain behind. One white key is 0.23 wide.
export type Look = { velvet: string; fold: string; lamp: string; you: string; partner: string };
export const LOOKS: Record<string, Look> = {
  emerald: { velvet: "#0a7a58", fold: "#01170f", lamp: "#ffe2a8", you: "#ff8c00", partner: "#ff3f78" },
  cinnabar: { velvet: "#c2261a", fold: "#1c0303", lamp: "#ffd9a8", you: "#ffd23f", partner: "#7fe8ff" },
  peacock: { velvet: "#0f6f8c", fold: "#03161f", lamp: "#ffe0c0", you: "#ff9a3d", partner: "#c8ff5a" },
};
type V3 = [number, number, number]; type Shot = { eye: V3; look: V3; odds: number; open: number; phone?: { eye: V3; look: V3 } };
const SHOTS: Shot[] = [
  { eye: [0, 4.3, 10], look: [0, 2.35, -2], odds: 0, open: 0 },
  { eye: [0.6, 2.7, 5.4], look: [0, 1.75, -1.2], odds: 1, open: 0 },
  { eye: [-5.2, 3.1, 4.4], look: [1.6, 2.3, -4], odds: 0, open: 0, phone: { eye: [-2.4, 3.6, 5.6], look: [0.2, 1.1, -0.4] } },
  { eye: [1.4, 3.1, 4.6], look: [0.2, 1.2, -0.6], odds: 0, open: 0, phone: { eye: [0.6, 3.4, 6.2], look: [0.1, 2, -0.6] } },
  { eye: [2.2, 6.2, 7.2], look: [0, 3.1, -5], odds: 0, open: 0, phone: { eye: [1, 6, 8], look: [0, 1.6, -3] } },
  { eye: [0, 3.5, 10.4], look: [0, 4.2, -8], odds: 0, open: 1 },
];
const STAGE: Shot = { eye: [0, 5.4, 8.6], look: [0, 1.35, -1.4], odds: 0, open: 0 };
// a phone on its side: closer, with the keys above the buttons
const SIDE: Shot = { eye: [0, 4.8, 6.7], look: [0, 0.5, 0.4], odds: 0, open: 0 };
const W = 0.23, KEYS = 88, WAVES = 12, SEEDS = 1400, BLACK = new Set([1, 3, 6, 8, 10]);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, ease = (t: number) => t * t * (3 - 2 * t), isBlack = (m: number) => BLACK.has(m % 12);
/** x of the middle of every key, low A to high C. */
export const KEY_X: number[] = (() => { const o: number[] = []; let w = 0; for (let m = 21; m <= 108; m++) { if (isBlack(m)) o.push((w - 26) * W); else { o.push((w + 0.5 - 26) * W); w++; } } return o; })();
const CURTAIN = {
  vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `precision highp float; varying vec3 vW; uniform float uT,uOpen,uTurn; uniform vec4 uWave[${WAVES}]; uniform vec3 cV,cF,cL,cYou,cPart;
float wave(float x,float y){ float a=0.; for(int i=0;i<${WAVES};i++){ vec4 q=uWave[i]; if(q.y>5.)continue; float d=abs(x-q.x)-q.y*3.2; a+=exp(-d*d*.9)*exp(-q.y*1.1)*abs(q.z)*sin(d*3.); } return a; }
float fold(float x,float y){ float b=smoothstep(14.,-2.,y); float s=x*3.1+sin(x*.43)*2.2+sin(y*.22+x*.3+uT*.25)*.16*b; float w=wave(x,y)*.35; return sin(s+w)*.62+sin(s*2.13+1.7+w*1.6)*.3+sin(s*4.7+y*.1)*.07+sin(s*.5+uT*.12)*.22+w*.3; }
void main(){ float side=sign(vW.x), ax=abs(vW.x), edge=uOpen*13.5; if(ax<edge)discard; float sq=13.5/max(13.5-edge*.72,3.); float x=side*(ax-edge)*sq+side*edge*.0; float y=vW.y; float swag=uOpen*pow(max(0.,1.-(ax-edge)*.12),2.)*.8; x+=side*swag*sin(y*.35);
  float e=.02; float f=fold(x,y), fx=(fold(x+e,y)-f)/e, fy=(fold(x,y+e)-f)/e; vec3 n=normalize(vec3(-fx*.55,-fy*.4,1.)); vec3 v=normalize(cameraPosition-vW);
  vec3 l=normalize(vec3(-7.,15.,9.)-vW), l2=normalize(vec3(9.,13.,8.)-vW); float d=max(dot(n,l),0.)*.75+max(dot(n,l2),0.)*.45; float sheen=pow(1.-max(dot(n,v),0.),2.2);
  float ao=smoothstep(-1.15,.7,f); vec3 c=mix(cF,cV,ao*(.18+.82*d)); c+=cV*cL*sheen*.9*(.15+d); float nap=fract(sin(dot(floor(vW.xy*70.),vec2(12.9,78.2)))*43758.5); c*=.94+.1*nap;
  vec2 p1=(vW.xy-vec2(-4.5,5.5))/vec2(7.5,7.5), p2=(vW.xy-vec2(6.5,4.))/vec2(6.,6.5); float pool=exp(-dot(p1,p1))*1.05+exp(-dot(p2,p2))*.8; c*=.13+pool*.62;
  for(int i=0;i<${WAVES};i++){ vec4 q=uWave[i]; if(q.y>5.||q.w<.5)continue; float h=q.z<0.?15.-q.y*3.4:q.y*3.4; float dx=abs(vW.x-q.x*1.55); float ht=exp(-dx*dx*11.)*smoothstep(h+2.5,h-2.,vW.y)*smoothstep(h-10.,h-1.,vW.y)*exp(-q.y*.6); c+=(q.z<0.?cPart:cYou)*ht*(.1+ao*ao*(.3+d))*abs(q.z)*.8; }
  c*=mix(vec3(1.),vec3(1.9,.42,.7),uTurn*.75); float hem=smoothstep(-2.6,-2.2,vW.y); c*=hem; gl_FragColor=vec4(c,1.); }`,
};
const SKY = { vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: /* glsl */ `precision highp float; varying vec2 v; uniform float uT; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);} void main(){ vec3 c=mix(vec3(.95,.33,.12),vec3(.36,.07,.16),smoothstep(.27,.36,v.y)); c=mix(c,vec3(.02,.012,.05),smoothstep(.33,.5,v.y)); vec2 g=v*vec2(150.,80.); vec2 i=floor(g),f=fract(g)-.5; float r=h(i); float s=step(.955,r)*smoothstep(.16,.0,length(f-(vec2(h(i+3.),h(i+7.))-.5)*.6)); c+=s*(.5+.5*sin(uT*(1.+r*3.)+r*90.))*smoothstep(.35,.45,v.y)*1.2; gl_FragColor=vec4(c,1.); }` };
const STRING = {
  vertexShader: /* glsl */ `attribute vec4 a; attribute float k; uniform float uT; uniform sampler2D uKeys; varying float vG,vU,vW2; varying vec3 vP; void main(){ vec4 q=texelFetch(uKeys,ivec2(int(k+.5),0),0); float u=position.z; vec3 p=vec3(a.x+(a.w-a.x)*u,a.y,-1.95-u*a.z); p.x+=sin(u*3.1416)*sin(u*3.1416*(2.+mod(k,3.)))*sin(uT*(46.+k*.6))*q.x*.075; p.x+=position.x*mix(.02,.008,k/88.); p.y+=sin(u*3.1416)*q.x*.02*sin(uT*61.); vG=q.x*q.y; vU=u; vW2=q.y; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */ `precision highp float; varying float vG,vU,vW2; varying vec3 vP; uniform vec3 cYou,cPart; uniform float uT; void main(){ float s=pow(max(0.,sin(vU*9.+vP.x*.6+1.)),24.); vec3 c=mix(vec3(.42,.36,.28),vec3(1.,.9,.7),s*.8+.15); float g=abs(vG); vec3 n=vW2<0.?cPart:cYou; float run=exp(-pow((vU-fract(uT*.9)),2.)*60.); c=mix(c,n*2.2,clamp(g*1.3,0.,1.)); c+=n*g*run*1.5; gl_FragColor=vec4(c,1.); }`,
};
const SEED = { vertexShader: `attribute vec3 vel,col; attribute vec2 life; uniform float uT,uPx; varying vec4 vC; void main(){ float age=uT-life.x; bool keep=life.y>100.; vec3 p; float a; if(keep){ float e=1.-exp(-age*.8); p=position+vel*(1.-e)+vec3(sin(uT*.5+position.x*3.),cos(uT*.4+position.x*5.),0.)*.06; a=smoothstep(0.,.5,age)*(.8+.2*sin(uT*2.+position.x*20.)); } else { p=position+vel*(1.-exp(-age*1.2)); a=smoothstep(life.y,life.y*.3,age); } if(life.x<-50.||age<0.)a=0.; vec4 m=viewMatrix*vec4(p,1.); gl_Position=a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m; gl_PointSize=uPx*(keep?.34:.06)/-m.z; vC=vec4(col,a); }`, fragmentShader: `precision highp float; varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*26.)*2.4+exp(-r*r*5.)*.3*(1.-smoothstep(.7,1.,r)); gl_FragColor=vec4(vC.rgb*g*vC.a,1.); }` };
/** Outline of a grand seen from above; front edge on z = 0, tail towards -z. */
function outline(s = 0) { const p = new T.Shape(); p.moveTo(-6.35 + s, 0); p.lineTo(-6.35 + s, 8.4); p.bezierCurveTo(-6.3 + s, 10.6 - s, -2.6, 10.8 - s, -1.9, 9 - s * 0.5); p.bezierCurveTo(-0.9 - s * 0.3, 6.6 - s, 2.4, 6.6 - s, 4.4, 5 - s); p.bezierCurveTo(5.9 - s, 3.8 - s * 0.6, 6.35 - s, 2.4, 6.35 - s, 0); p.lineTo(-6.35 + s, 0); return p; }

export class Grand {
  readonly canvas: HTMLCanvasElement; fps = 0; private r: T.WebGLRenderer; private cam = new T.PerspectiveCamera(40, 1, 0.1, 120); private scene = new T.Scene(); private fx: EffectComposer; private bloom: UnrealBloomPass;
  private white!: T.InstancedMesh; private black!: T.InstancedMesh; private white2!: T.InstancedMesh; private black2!: T.InstancedMesh; private bars!: T.InstancedMesh; private slot: number[] = [];
  private key = Array.from({ length: KEYS }, () => ({ x: 0, v: 0, hold: 0, glow: 0, who: 1, level: 0, want: 0 })); private data = new Float32Array(KEYS * 4); private tex: T.DataTexture;
  private wave = Array.from({ length: WAVES }, () => new T.Vector4(0, 99, 0, 0)); private wi = 0; private si = 0; private kept = 0; private seeds!: T.BufferGeometry; private u: Record<string, T.IUniform>; private glow = new T.PointLight("#ffb347", 0, 5, 1.6);
  private turn = 0; turnGoal = 0; private lamp!: T.SpotLight; private t = 0; private last = 0; private raf = 0; private prog = 0; private goal = 0; private mid = 0; private midGoal = 0; private ptr = { x: 0, y: 0, tx: 0, ty: 0 }; private hover = -1; private still: boolean; setStill(v: boolean) { this.still = v; this.run(); } private seen = true; private ro: ResizeObserver; private io: IntersectionObserver; private trash: (T.Material | T.BufferGeometry | T.Texture)[] = []; private vis = () => this.run(); private ray = new T.Raycaster(); private stage: boolean; private ok = false;
  constructor(private el: HTMLElement, o: { look?: string; still?: boolean; lite?: boolean; stage?: boolean; onLost?: () => void } = {}) {
    this.still = !!o.still; this.stage = !!o.stage; const L = LOOKS[o.look ?? "emerald"] ?? LOOKS.emerald, col = (h: string) => new T.Color(h);
    const r = (this.r = new T.WebGLRenderer({ antialias: false, powerPreference: "high-performance" })); this.canvas = r.domElement; r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 0.95; el.appendChild(r.domElement); r.domElement.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (this.ok) o.onLost?.(); }); r.domElement.setAttribute("aria-hidden", "true");
    const pm = new T.PMREMGenerator(r), room = new RoomEnvironment(), env = pm.fromScene(room, 0.03).texture; this.scene.environment = env; this.scene.environmentIntensity = 0.34; this.trash.push(env); pm.dispose(); room.dispose(); this.scene.background = col("#0a0204");
    this.tex = new T.DataTexture(this.data, KEYS, 1, T.RGBAFormat, T.FloatType); this.trash.push(this.tex);
    this.u = { uT: { value: 0 }, uOpen: { value: 0 }, uWave: { value: this.wave }, uKeys: { value: this.tex }, uPx: { value: 1 }, uTurn: { value: 0 }, cV: { value: col(L.velvet) }, cF: { value: col(L.fold) }, cL: { value: col(L.lamp) }, cYou: { value: col(L.you) }, cPart: { value: col(L.partner) } };
    this.build(!!o.lite);
    const rt = new T.WebGLRenderTarget(2, 2, { samples: 4, type: T.HalfFloatType }); this.fx = new EffectComposer(r, rt); this.fx.addPass(new RenderPass(this.scene, this.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(2, 2), 0.16, 0.5, 1); this.fx.addPass(this.bloom); this.fx.addPass(new OutputPass());
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); this.size(); this.ok = true;
    this.io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.run(); }); this.io.observe(el); document.addEventListener("visibilitychange", this.vis); this.run();
  }
  private mesh(g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.scene.add(o); this.trash.push(g, m); return o; }
  private build(lite: boolean) {
    const S = this.scene, lacquer = () => new T.MeshPhysicalMaterial({ color: "#080707", roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.55 }), brass = () => new T.MeshStandardMaterial({ color: "#d9a441", metalness: 1, roughness: 0.28 });
    // keys
    const ivory = new T.MeshPhysicalMaterial({ color: "#fff8ea", roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25 }), ebony = new T.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.2 });
    const wg = new RoundedBoxGeometry(W - 0.012, 0.26, 1.5, 3, 0.022), bg = new RoundedBoxGeometry(0.128, 0.24, 0.96, 3, 0.03); wg.translate(0, -0.13, 0.75); bg.translate(0, 0.02, 0.48);
    { const p = bg.attributes.position as T.BufferAttribute; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.05) p.setX(i, p.getX(i) * 0.74); bg.computeVertexNormals(); }
    const inst = (g: T.BufferGeometry, m: T.Material, n: number, shadow = true) => { const o = new T.InstancedMesh(g, m, n); o.castShadow = o.receiveShadow = shadow; o.frustumCulled = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); for (let i = 0; i < n; i++) o.setColorAt(i, new T.Color()); S.add(o); this.trash.push(g, m); return o; };
    this.white = inst(wg, ivory, 52); this.black = inst(bg, ebony, 36); const ghost = new T.MeshBasicMaterial({ color: "#8d877c", side: T.DoubleSide }); this.white2 = inst(wg, ghost, 52, false); this.black2 = inst(bg, ghost, 36, false); let w = 0, b = 0; for (let m = 21; m <= 108; m++) this.slot.push(isBlack(m) ? b++ : w++);
    const mirror = new T.Group(); mirror.scale.z = -1; mirror.position.z = -0.14; S.add(mirror); mirror.add(this.white2, this.black2); ivory.side = ebony.side = T.DoubleSide;
    // model odds: thin columns of light at the back of each key
    const og = new T.BoxGeometry(0.1, 1, 0.02); og.translate(0, 0.5, 0); this.bars = inst(og, new T.MeshBasicMaterial({ color: this.u.cYou.value, transparent: true, opacity: 0.92, toneMapped: false }), KEYS, false);
    // case
    const felt = new T.MeshStandardMaterial({ color: "#a3122a", roughness: 1 }); this.mesh(new T.BoxGeometry(12.1, 0.06, 0.1), felt, 0, 0.0, 0.0);
    const fall = this.mesh(new T.PlaneGeometry(12.1, 1.15), new T.MeshBasicMaterial({ color: "#060405", transparent: true, opacity: 0.76, depthWrite: false }), 0, 0.58, -0.07); fall.castShadow = false; fall.renderOrder = 2;
    this.mesh(new T.BoxGeometry(12.1, 1.5, 0.1), new T.MeshStandardMaterial({ color: "#000", roughness: 1 }), 0, 0.4, -1.75); this.mesh(new RoundedBoxGeometry(12.1, 0.1, 1.8, 2, 0.04), lacquer(), 0, 1.16, -0.95); this.mesh(new T.CylinderGeometry(0.03, 0.03, 12.1, 10).rotateZ(Math.PI / 2), brass(), 0, 1.2, -0.05);
    for (const s of [-1, 1]) { this.mesh(new RoundedBoxGeometry(0.34, 1.4, 1.95, 3, 0.08), lacquer(), s * 6.18, 0.28, 0.72); }
    this.mesh(new RoundedBoxGeometry(12.7, 0.34, 0.2, 3, 0.07), lacquer(), 0, -0.3, 1.68); this.mesh(new RoundedBoxGeometry(12.7, 0.3, 1.9, 2, 0.05), lacquer(), 0, -0.5, 0.75);
    const rimS = outline(); rimS.holes.push(new T.Path(outline(0.3).getPoints(40))); const rim = new T.ExtrudeGeometry(rimS, { depth: 1.75, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 40 }); rim.rotateX(-Math.PI / 2); this.mesh(rim, lacquer(), 0, -0.55, -1.8).scale.z = 0.84; for (const s of [-1, 1]) this.mesh(new T.BoxGeometry(0.3, 1.75, 1.7), lacquer(), s * 6.2, 0.33, -1);
    const plate = new T.ShapeGeometry(outline(0.28), 40); plate.rotateX(-Math.PI / 2); const wood = new T.MeshStandardMaterial({ color: "#c98a45", roughness: 0.5, metalness: 0.1 }); { const o = this.mesh(plate, wood, 0, 0.35, -1.8); o.castShadow = false; o.scale.z = 0.84; }
    const gold = new T.MeshStandardMaterial({ color: "#b98532", metalness: 0.85, roughness: 0.34, envMapIntensity: 3.2 }); this.mesh(new T.BoxGeometry(12, 0.14, 0.7), gold, 0, 0.62, -2.1); for (const [x, l, a] of [[-4.2, 7.2, 0.0], [-1.4, 7.4, 0.02], [1.6, 5.2, 0.05], [4, 3.4, 0.06]]) { const o = this.mesh(new RoundedBoxGeometry(0.17, 0.2, l, 2, 0.05), gold, x, 0.72, -2 - l / 2); o.rotation.y = a; }
    // strings and the red felt hammers under them
    const ribbon = new T.InstancedBufferGeometry(), v: number[] = [], ix: number[] = [], n = 26; for (let i = 0; i <= n; i++) v.push(-1, 0, i / n, 1, 0, i / n); for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); ribbon.setAttribute("position", new T.Float32BufferAttribute(v, 3)); ribbon.setIndex(ix);
    const a: number[] = [], k: number[] = []; KEY_X.forEach((x, i) => { const f = i / 87, len = lerp(7.4, 1.0, Math.pow(f, 0.62)), x0 = x * 0.95; a.push(x0, 0.66, len, x0 + (i < 24 ? 0.9 : -0.15) * (1 - f)); k.push(i); }); ribbon.setAttribute("a", new T.InstancedBufferAttribute(new Float32Array(a), 4)); ribbon.setAttribute("k", new T.InstancedBufferAttribute(new Float32Array(k), 1)); ribbon.instanceCount = KEYS;
    const sm = new T.ShaderMaterial({ ...STRING, uniforms: this.u, side: T.DoubleSide }), strings = new T.Mesh(ribbon, sm); strings.frustumCulled = false; S.add(strings); this.trash.push(ribbon, sm);
    for (const [x, z] of [[-5.4, 0.2], [5.4, 0.2], [-3.6, -7.6]]) this.mesh(new T.CylinderGeometry(0.3, 0.17, 2.4, 20), lacquer(), x, -1.7, z);
    // stage, curtain, night beyond it
    const floor = this.mesh(new T.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: "#2b1409", roughness: 0.62, envMapIntensity: 0.4 }), 0, -2.6, 0); floor.castShadow = false;
    const plane = (w2: number, h: number, sh: object, y: number, z: number) => { const g = new T.PlaneGeometry(w2, h), m = new T.ShaderMaterial({ ...sh, uniforms: this.u }); const o = new T.Mesh(g, m); o.position.set(0, y, z); S.add(o); this.trash.push(g, m); }; plane(80, 22, CURTAIN, 8, -11.5); plane(110, 60, SKY, 14, -34);
    const key = new T.SpotLight("#fff0d4", 300, 40, 0.5, 0.7, 2); key.position.set(-5, 13, 9); key.target.position.set(0.5, 0, -1.5); key.castShadow = !lite; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; S.add(key, key.target); this.lamp = key; const rimL = new T.SpotLight("#ffd0a0", 260, 40, 0.6, 0.8, 2); rimL.position.set(9, 10, -7); rimL.target.position.set(0, 0, -2); S.add(rimL, rimL.target); S.add(this.glow);
    const g = (this.seeds = new T.BufferGeometry()); for (const nm of ["position", "vel", "col"]) g.setAttribute(nm, new T.BufferAttribute(new Float32Array(SEEDS * 3), 3)); g.setAttribute("life", new T.BufferAttribute(new Float32Array(SEEDS * 2).fill(-99), 2)); const pm = new T.ShaderMaterial({ ...SEED, uniforms: this.u, transparent: true, depthWrite: false, blending: T.AdditiveBlending }), pts = new T.Points(g, pm); pts.frustumCulled = false; S.add(pts); this.trash.push(g, pm);
  }
  private size() { const w = Math.max(2, this.el.clientWidth), h = Math.max(2, this.el.clientHeight); this.r.setSize(w, h); this.fx.setPixelRatio(this.r.getPixelRatio()); this.fx.setSize(w, h); this.cam.aspect = w / h; this.cam.fov = w < h ? 50 : 40; this.cam.updateProjectionMatrix(); this.u.uPx.value = h * this.r.getPixelRatio(); if (this.still && this.ok) this.draw(0); }
  get progress() { return this.goal; } set progress(v: number) { this.goal = v; if (this.still && this.ok) this.draw(0); }
  /** Slide along the piano on narrow screens: midi note to centre on. */
  centre(m: number) { this.midGoal = KEY_X[Math.max(0, Math.min(87, m - 21))]; if (this.still) { this.mid = this.midGoal; this.draw(0); } }
  get narrow() { return this.cam.aspect < 1.15; }
  /** The piano key under a point on the screen (0..1). Off the keys, the nearest one sideways. */
  keyAt(sx: number, sy: number): number {
    this.ray.setFromCamera(new T.Vector2(sx * 2 - 1, 1 - sy * 2), this.cam); const { origin: o, direction: d } = this.ray.ray, at = (y: number) => { const t = (y - o.y) / d.y; return t > 0 ? o.clone().addScaledVector(d, t) : null; };
    const b = at(0.13); if (b && b.z > 0 && b.z < 0.97) for (let i = 0; i < KEYS; i++) if (isBlack(i + 21) && Math.abs(b.x - KEY_X[i]) < 0.072) return i + 21;
    let p = at(0); if (!p || p.z < -0.1 || p.z > 1.7) { const t = (0.75 - o.z) / d.z; p = o.clone().addScaledVector(d, Math.max(0, t)); } const n = Math.max(0, Math.min(51, Math.floor(p.x / W + 26))); let best = 21, bd = 9; for (let i = 0; i < KEYS; i++) { if (isBlack(i + 21)) continue; const e = Math.abs(KEY_X[i] - (n + 0.5 - 26) * W); if (e < bd) { bd = e; best = i + 21; } } return best;
  }
  onKeys(sx: number, sy: number) { this.ray.setFromCamera(new T.Vector2(sx * 2 - 1, 1 - sy * 2), this.cam); const { origin: o, direction: d } = this.ray.ray, t = -o.y / d.y, z = o.z + d.z * t; return t > 0 && z > -0.15 && z < 1.7; }
  strike(midi: number, force: number, who: "you" | "partner" | "plain", lead: boolean, keep = true) {
    const i = midi - 21, k = this.key[i]; if (!k) return; const sg = who === "partner" ? -1 : 1, x = KEY_X[i]; k.hold = 0.24; k.glow = Math.min(1.3, 0.65 + force * 0.6) * (who === "plain" ? 0.3 : 1); k.who = sg;
    if (this.still) { if (lead && keep && who !== "plain") this.hang(midi, sg < 0); k.x = 1; this.draw(0); window.setTimeout(() => { k.x = 0; k.glow = 0; this.draw(0); }, 600); return; }
    this.wave[this.wi++ % WAVES].set(x, 0, sg * (0.5 + force * 0.6), who === "plain" ? 0 : 1); const c = (sg < 0 ? this.u.cPart : this.u.cYou).value as T.Color; this.glow.color.copy(c); this.glow.position.set(x, 0.35, 0.9); this.glow.intensity = 1 + force * 1.6; if (!lead || who === "plain") return;
    for (let n = 0; n < 8; n++) this.seed(x, 0.3, 0.2, (Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 1.6, (Math.random() - 0.5) * 0.4, c, 0.8 + Math.random());
    if (keep) this.hang(midi, sg < 0);
  }
  private hang(midi: number, partner: boolean) { const x = KEY_X[midi - 21], c = (partner ? this.u.cPart : this.u.cYou).value as T.Color, q = this.kept++, wide = this.narrow ? 2.6 : 8, hx = ((q % 28) / 27) * 2 * wide - wide, hy = 4.4 + (midi - 40) * 0.09; this.seed(hx, hy, -16, x - hx, 0.5 - hy, 16, c, 900);
  }
  private seed(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: T.Color, life: number) { const i = life > 100 ? (this.kept - 1) % 1000 : 1000 + (this.si++ % (SEEDS - 1000)), a = this.seeds.attributes; a.position.setXYZ(i, x, y, z); a.vel.setXYZ(i, vx, vy, vz); a.col.setXYZ(i, c.r, c.g, c.b); a.life.setXY(i, this.still ? this.t - 9 : this.t, life); for (const n in a) (a[n] as T.BufferAttribute).needsUpdate = true; }
  levels(v: ArrayLike<number> | null) { this.key.forEach((k, i) => { k.want = v ? v[i] : 0; if (this.still) k.level = k.want; }); if (this.still) this.draw(0); }
  point(x: number, y: number, on: boolean) { this.ptr.tx = x * 2 - 1; this.ptr.ty = 1 - y * 2; this.hover = on && this.onKeys(x, y) ? this.keyAt(x, y) - 21 : -1; }
  private run() { cancelAnimationFrame(this.raf); if (this.still) { if (this.ok) this.draw(0); return; } if (document.hidden || !this.seen) return; this.last = performance.now(); const f = (n: number) => { this.raf = requestAnimationFrame(f); const dt = Math.min(0.05, Math.max(0, (n - this.last) / 1000)); this.fps = lerp(this.fps, 1000 / Math.max(1, n - this.last), 0.05); this.last = n; this.draw(dt); }; this.raf = requestAnimationFrame(f); }
  private m4 = new T.Matrix4(); private c1 = new T.Color(); private ivoryC = new T.Color("#fffaf0"); private ebonyC = new T.Color("#0c0a0a");
  private draw(dt: number) {
    if (!this.ok) return;
    this.t += dt; this.u.uT.value = this.t; const P = this.ptr, k6 = 1 - Math.exp(-dt * 5); P.x = lerp(P.x, P.tx, k6); P.y = lerp(P.y, P.ty, k6); this.prog = this.still ? this.goal : lerp(this.prog, this.goal, 1 - Math.exp(-dt * 4.5)); this.mid = this.still ? this.midGoal : lerp(this.mid, this.midGoal, k6);
    const side = this.stage && !this.narrow && this.el.clientHeight < 480; let A = side ? SIDE : STAGE, B = A, f = 0; if (!this.stage) { const p = Math.max(0, Math.min(SHOTS.length - 1.0001, this.prog)); A = SHOTS[Math.floor(p)]; B = SHOTS[Math.floor(p) + 1]; f = ease(p % 1); } const m = (a: number, b: number) => lerp(a, b, f), odds = m(A.odds, B.odds); this.u.uOpen.value = m(A.open, B.open);
    const asp = this.cam.aspect, fit = this.narrow ? 0.92 : Math.max(1, (side ? 2.4 : 1.82) / asp), sx = this.narrow ? this.mid : 0, sway = this.still ? 0 : Math.sin(this.t * 0.35) * 0.06;
    if (this.narrow) { if (A.phone) A = { ...A, ...A.phone }; if (B.phone) B = { ...B, ...B.phone }; }
    const look = new T.Vector3(m(A.look[0], B.look[0]) * (this.narrow ? 0.4 : 1) + sx, m(A.look[1], B.look[1]) - (this.narrow ? (this.stage ? 1.15 : 0.7) * (1 - this.u.uOpen.value) : 0), m(A.look[2], B.look[2])); this.cam.position.set(m(A.eye[0], B.eye[0]) * (this.narrow ? 0.5 : 1) + sx + P.x * 0.35 + sway, m(A.eye[1], B.eye[1]) + P.y * 0.16 + sway * 0.5, m(A.eye[2], B.eye[2])).sub(look).multiplyScalar(fit).add(look); this.cam.lookAt(look); this.cam.updateMatrixWorld();
    const you = this.u.cYou.value as T.Color, part = this.u.cPart.value as T.Color, M = this.m4;
    for (let i = 0; i < KEYS; i++) {
      const k = this.key[i], bl = isBlack(i + 21); k.hold = Math.max(0, k.hold - dt); const to = k.hold > 0 ? 1 : this.hover === i ? 0.22 : 0; if (!this.still) { k.v += ((to - k.x) * 900 - k.v * 46) * Math.min(dt, 0.02); k.x += k.v * Math.min(dt, 0.02); k.glow *= Math.exp(-dt * 1.9); k.level = lerp(k.level, k.want, 1 - Math.exp(-dt * 8)); }
      M.makeRotationX(k.x * (bl ? 0.075 : 0.07)); M.setPosition(KEY_X[i], bl ? 0.04 : 0, 0.02); const s = this.slot[i], W1 = bl ? this.black : this.white, W2 = bl ? this.black2 : this.white2; W1.setMatrixAt(s, M); W2.setMatrixAt(s, M);
      this.c1.copy(bl ? this.ebonyC : this.ivoryC).lerp(k.who < 0 ? part : you, Math.min(0.92, k.glow)); W1.setColorAt(s, this.c1); W2.setColorAt(s, this.c1);
      const h = Math.max(0.0001, k.level * odds * 1.7); M.makeScale(h < 0.004 ? 0 : 1, h, 1); M.setPosition(KEY_X[i], 0.16, 0.06); this.bars.setMatrixAt(i, M); this.data.set([Math.min(1, k.glow), k.who, 0, 0], i * 4);
    }
    for (const o of [this.white, this.black, this.white2, this.black2]) { o.instanceMatrix.needsUpdate = true; o.instanceColor!.needsUpdate = true; } this.bars.instanceMatrix.needsUpdate = true; this.bars.visible = odds > 0.02; this.tex.needsUpdate = true; for (const w of this.wave) w.y += dt; this.glow.intensity *= Math.exp(-dt * 3);
    this.turn = lerp(this.turn, this.turnGoal, 1 - Math.exp(-dt * 2.5)); this.u.uTurn.value = this.turn; this.lamp.color.set("#fff0d4").lerp(this.c1.set("#ff8fb0"), this.turn * 0.8);
    this.fx.render();
  }
  close() { this.ok = false; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.io.disconnect(); document.removeEventListener("visibilitychange", this.vis); this.trash.forEach((x) => x.dispose()); this.bloom.dispose(); this.fx.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.canvas.remove(); }
}
