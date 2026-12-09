/* Hero and final-CTA scene: the core with channel badges orbiting it. */
import * as THREE from "three";
import {
  NOISE,
  VS,
  bgOf,
  clamp,
  easeIO,
  glowTex,
  isLight,
  lpRoot,
  makeRenderer,
  mobile,
  reducedMotion,
  runScene,
  seg,
  type Scene,
} from "./common";

const CORE_FS =
  NOISE +
  `uniform float uTime,uLight,uPulse;varying vec3 vN,vP,vW;
void main(){vec3 n=normalize(vN);vec3 V=normalize(cameraPosition-vW);vec3 p=normalize(vP);float t=uTime*0.02;
 float g=fbm(p*2.2+vec3(t,0.0,-t));float g2=fbm(p*6.0+g*1.6+vec3(0.0,t*2.0,0.0));
 float veins=smoothstep(0.06,0.0,abs(g2));
 vec3 deep=vec3(0.06,0.05,0.17),mid=vec3(0.24,0.21,0.72),hi=vec3(0.68,0.65,1.0);
 vec3 c=mix(deep,mid,smoothstep(-0.55,0.6,g));c=mix(c,hi,veins*0.55);
 vec3 L=normalize(vec3(-0.5,0.75,0.8));float wrap=clamp((dot(n,L)+0.45)/1.45,0.0,1.0);float mu=clamp(dot(n,V),0.0,1.0);
 vec3 col=c*(0.3+0.95*wrap)+hi*pow(1.0-mu,2.6)*0.95+hi*uPulse*0.3*pow(1.0-mu,1.5);
 vec3 por=mix(vec3(0.95,0.94,0.98),vec3(0.58,0.55,0.93),smoothstep(-0.4,0.7,g)*0.6);por=mix(por,vec3(0.36,0.33,0.86),veins*0.45);
 vec3 lc=por*(0.6+0.45*wrap)+vec3(0.42,0.39,0.94)*pow(1.0-mu,3.0)*0.55+vec3(0.4,0.38,0.95)*uPulse*0.12;
 gl_FragColor=vec4(mix(col,lc,uLight),1.0);}`;

function atmosphere(rad: number, ratio: number, color: THREE.Color, str: number) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: color },
      uStr: { value: str },
      uLit: { value: 0 },
      uLightPos: { value: new THREE.Vector3() },
      uEdge: { value: Math.sqrt(1 - 1 / (ratio * ratio)) },
    },
    vertexShader: VS,
    fragmentShader: `uniform vec3 uColor,uLightPos;uniform float uStr,uLit,uEdge;varying vec3 vN,vP,vW;
  void main(){vec3 n=normalize(vN);vec3 V=normalize(cameraPosition-vW);float d=-dot(n,V);float i=pow(smoothstep(0.0,uEdge,d),2.2);
  vec3 L=normalize(uLightPos-vW);float lit=mix(1.0,0.2+0.8*smoothstep(-0.35,0.6,dot(n,L)),uLit);gl_FragColor=vec4(uColor,i*uStr*lit);}`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(rad * ratio, 48, 32), mat);
}

const CH = [
  { c: "#25D366", r: 4.6, ph: 0.35 },
  { c: "#2AABEE", r: 5.6, ph: 0.35 + 2.513 },
  { c: "#E1306C", r: 6.6, ph: 0.35 + 5.027 },
  { c: "#EA4335", r: 7.6, ph: 0.35 + 1.257 },
  { c: "#22B8A7", r: 8.6, ph: 0.35 + 3.77 },
];
const TILT = [0.04, -0.05, 0.05, -0.03, 0.04];

type Streak = {
  pos: Float32Array;
  al: Float32Array;
  g: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  on: boolean;
  t0: number;
  i: number;
  side: number;
  lift: number;
  dur: number;
  hit: boolean;
};

export function createSolar(canvas: HTMLCanvasElement, host: HTMLElement, overlay: HTMLElement, mini: boolean) {
  const root = lpRoot(host);
  const R = makeRenderer(canvas, 1.75, mini);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 800);
  const U = { uTime: { value: 0 }, uLight: { value: 0 } };
  const glow = glowTex();

  const N = mini ? 400 : mobile() ? 700 : 1500;
  const sp = new Float32Array(N * 3),
    sa = new Float32Array(N),
    sph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1,
      th = Math.random() * Math.PI * 2,
      rad = 160 + Math.random() * 120,
      q = Math.sqrt(1 - u * u);
    sp[i * 3] = q * Math.cos(th) * rad;
    sp[i * 3 + 1] = u * rad;
    sp[i * 3 + 2] = q * Math.sin(th) * rad;
    sa[i] = 0.6 + Math.pow(Math.random(), 3) * 2.4;
    sph[i] = Math.random() * 6.28;
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  sg.setAttribute("aS", new THREE.BufferAttribute(sa, 1));
  sg.setAttribute("aP", new THREE.BufferAttribute(sph, 1));
  const stars = new THREE.Points(
    sg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: U.uTime, uPR: { value: R.getPixelRatio() } },
      vertexShader: `attribute float aS,aP;uniform float uTime,uPR;varying float vT;void main(){vT=0.55+0.45*sin(uTime*1.1+aP);gl_PointSize=aS*uPR;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: `varying float vT;void main(){float d=length(gl_PointCoord-0.5);gl_FragColor=vec4(0.86,0.88,1.0,smoothstep(0.5,0.05,d)*vT*0.85);}`,
    }),
  );
  scene.add(stars);
  const neb = (
    [
      ["#3b2f9e", -30, 12, -120, 140, 0.22],
      ["#5a2a8a", 40, -18, -140, 160, 0.16],
      ["#1f3a8a", 10, 30, -150, 120, 0.12],
    ] as const
  ).map(([c, x, y, z, s, o]) => {
    const m = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.position.set(x, y, z);
    m.scale.set(s, s * 0.7, 1);
    scene.add(m);
    return m;
  });

  const group = new THREE.Group();
  scene.add(group);
  const coreR = 2.3;
  const coreMat = new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uLight: U.uLight, uPulse: { value: 0 } },
    vertexShader: VS,
    fragmentShader: CORE_FS,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(coreR, 96, 64), coreMat);
  group.add(core);
  const coreAtm = atmosphere(coreR, 1.24, new THREE.Color("#7C7CFF"), 1.0);
  group.add(coreAtm);
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glow, color: "#6d6dff", transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.scale.set(coreR * 5.5, coreR * 5.5, 1);
  group.add(halo);
  const ringMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uLight: U.uLight, uIn: { value: coreR * 1.32 }, uOut: { value: coreR * 1.72 } },
    vertexShader: `varying float vR;void main(){vR=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uLight,uIn,uOut;varying float vR;void main(){float r=(vR-uIn)/(uOut-uIn);float b=0.55+0.45*sin(r*90.0)*sin(r*23.0+1.3);
  float gap=smoothstep(0.5,0.53,r)*smoothstep(0.6,0.57,r);float a=smoothstep(0.0,0.08,r)*smoothstep(1.0,0.75,r)*b*(1.0-gap*0.85);
  gl_FragColor=vec4(mix(vec3(0.66,0.64,1.0),vec3(0.3,0.27,0.78),uLight),a*mix(0.45,0.55,uLight));}`,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(coreR * 1.32, coreR * 1.72, 192, 1), ringMat);
  ring.rotation.set(-Math.PI / 2 + 0.3, 0.18, 0);
  group.add(ring);

  const orbits = CH.map((d, i) => {
    const og = new THREE.Group();
    og.rotation.set(TILT[i], 0, TILT[(i + 2) % 5]);
    group.add(og);
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 200; k++) {
      const a = (k / 200) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * d.r, 0, Math.sin(a) * d.r));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ transparent: true, opacity: 0.16, color: 0xffffff, depthWrite: false }),
    );
    og.add(line);
    const anchor = new THREE.Object3D();
    og.add(anchor);
    return { d, og, line, anchor, a: d.ph, w: mini ? 0.16 * Math.pow(4.6 / d.r, 1.3) : 0.11 };
  });

  let speed = 1;
  const TR = 40;
  const streaks: Streak[] = [0, 1, 2].map(() => {
    const pos = new Float32Array(TR * 3),
      al = new Float32Array(TR),
      sz = new Float32Array(TR);
    for (let j = 0; j < TR; j++) sz[j] = (1 - j / TR) * 1.1 + 0.15;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aA", new THREE.BufferAttribute(al, 1));
    g.setAttribute("aS", new THREE.BufferAttribute(sz, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color() }, uPR: { value: R.getPixelRatio() }, uLight: U.uLight },
      vertexShader: `attribute float aA,aS;uniform float uPR;varying float vA;void main(){vA=aA;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=aS*uPR*(230.0/-mv.z);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform vec3 uColor;uniform float uLight;varying float vA;void main(){float d=length(gl_PointCoord-0.5);float a=smoothstep(0.5,0.0,d);a*=a;vec3 c=mix(uColor,vec3(1.0),smoothstep(0.25,0.0,d)*(1.0-uLight)*0.8);gl_FragColor=vec4(c,a*vA);}`,
    });
    const p = new THREE.Points(g, mat);
    p.frustumCulled = false;
    p.renderOrder = 5;
    scene.add(p);
    return { pos, al, g, mat, on: false, t0: 0, i: 0, side: 1, lift: 0, dur: 1, hit: false };
  });

  const badges = [...overlay.querySelectorAll<HTMLElement>("[data-badge]")];
  const coreEl = overlay.querySelector<HTMLElement>("[data-core]");
  let hover = -1;
  const offs: (() => void)[] = [];
  badges.forEach((b, i) => {
    const on = () => (hover = i);
    const off = () => {
      if (hover === i) hover = -1;
    };
    b.addEventListener("mouseenter", on);
    b.addEventListener("mouseleave", off);
    offs.push(() => {
      b.removeEventListener("mouseenter", on);
      b.removeEventListener("mouseleave", off);
    });
  });
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  offs.push(() => window.removeEventListener("pointermove", onMove));

  const base = new THREE.Vector3();
  let W = 1,
    H = 1,
    last = 0,
    next = 0,
    pulse = 0,
    shown = false;
  const A = new THREE.Vector3(),
    B = new THREE.Vector3(),
    C = new THREE.Vector3(),
    q = new THREE.Vector3();

  const s: Scene = {
    dirty: true,
    isStatic: reducedMotion,
    resize() {
      W = canvas.clientWidth || 1;
      H = canvas.clientHeight || 1;
      R.setSize(W, H, false);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
      const asp = W / H,
        t = Math.tan((cam.fov * Math.PI) / 360),
        RAD = 9.4;
      let dist: number,
        cx = 0;
      if (!mini && asp > 1.1) {
        dist = Math.max(RAD / 0.58 / (t * asp), 7.2 / t);
        cx = 0.42 * dist * t * asp;
      } else if (mini) {
        dist = Math.max((8.6 * Math.sin(0.62) + 2.0) / t, 9.9 / (t * asp));
      } else dist = Math.max(7.0 / t, (RAD * 1.04) / (t * asp));
      group.position.set(cx, mini ? -0.2 : 0, 0);
      const el = mini ? 0.62 : 0.74;
      base.set(0, Math.sin(el) * dist, Math.cos(el) * dist);
    },
    theme() {
      const L = isLight(root);
      U.uLight.value = L ? 1 : 0;
      if (mini && L) {
        scene.background = null;
        R.setClearColor(0x000000, 0);
      } else scene.background = bgOf(host);
      stars.visible = !L;
      neb.forEach((n) => (n.visible = !L));
      const bl = L ? THREE.NormalBlending : THREE.AdditiveBlending;
      [coreAtm.material, halo.material, ...streaks.map((x) => x.mat)].forEach((m) => {
        m.blending = bl;
        m.needsUpdate = true;
      });
      halo.material.color.set(L ? "#8F8BF2" : "#6d6dff");
      halo.material.opacity = L ? 0.22 : 0.5;
      orbits.forEach((o) => {
        o.line.material.color.set(L ? 0x141418 : 0xffffff);
        o.line.material.opacity = L ? 0.14 : 0.16;
      });
    },
    tick(t) {
      const dt = last ? Math.min(0.05, t - last) : 0.016;
      last = t;
      U.uTime.value = t;
      const still = reducedMotion();
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      cam.position.set(base.x + mouse.x * 1.2, base.y - mouse.y * 0.7, base.z);
      cam.lookAt(0, 0, 0);
      core.rotation.y += still ? 0 : dt * 0.04;
      speed += ((hover >= 0 ? 0 : 1) - speed) * Math.min(1, dt * 6);
      orbits.forEach((o) => {
        if (!still) o.a += dt * o.w * speed;
        o.anchor.position.set(Math.cos(o.a) * o.d.r, 0, Math.sin(o.a) * o.d.r);
      });
      scene.updateMatrixWorld();
      if (!still && t > next) {
        next = t + (mini ? 2.6 : 1.8) + Math.random() * 0.9;
        const st = streaks.find((x) => !x.on);
        if (st) {
          st.on = true;
          st.t0 = t;
          st.i = Math.floor(Math.random() * 5);
          st.side = Math.random() < 0.5 ? -1 : 1;
          st.lift = 1.2 + Math.random() * 1.2;
          st.dur = 1.5 + Math.random() * 0.4;
          st.hit = false;
          (st.mat.uniforms.uColor.value as THREE.Color).set(CH[st.i].c);
        }
      }
      for (const st of streaks) {
        if (!st.on) continue;
        const u = (t - st.t0) / st.dur;
        if (u > 1.2) {
          st.on = false;
          st.al.fill(0);
          st.g.attributes.aA.needsUpdate = true;
          continue;
        }
        orbits[st.i].anchor.getWorldPosition(A);
        C.addVectors(A, group.position).multiplyScalar(0.5);
        q.subVectors(group.position, A);
        C.x += -q.z * 0.2 * st.side;
        C.z += q.x * 0.2 * st.side;
        C.y += st.lift;
        B.subVectors(C, group.position).normalize().multiplyScalar(coreR * 0.98).add(group.position);
        const h = easeIO(clamp(u)),
          col = 1 - seg(u, 1, 1.2);
        for (let j = 0; j < TR; j++) {
          const tt = h - j * 0.012 * col;
          if (tt < 0) {
            st.al[j] = 0;
            continue;
          }
          const a = 1 - tt;
          st.pos[j * 3] = a * a * A.x + 2 * a * tt * C.x + tt * tt * B.x;
          st.pos[j * 3 + 1] = a * a * A.y + 2 * a * tt * C.y + tt * tt * B.y;
          st.pos[j * 3 + 2] = a * a * A.z + 2 * a * tt * C.z + tt * tt * B.z;
          st.al[j] = Math.pow(1 - j / TR, 1.4) * col * seg(u, 0.05, 0.15);
        }
        st.g.attributes.position.needsUpdate = true;
        st.g.attributes.aA.needsUpdate = true;
        if (u >= 1 && !st.hit) {
          st.hit = true;
          pulse = 1;
        }
      }
      pulse *= Math.exp(-dt * 2.5);
      coreMat.uniforms.uPulse.value = pulse;
      R.render(scene, cam);

      const proj = (v: THREE.Vector3): [number, number] => {
        q.copy(v).project(cam);
        return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H];
      };
      const cs = proj(group.position);
      const cd = cam.position.distanceTo(group.position);
      const fpx = H / 2 / Math.tan((cam.fov * Math.PI) / 360);
      const csr = (coreR / cd) * fpx;
      if (coreEl) coreEl.style.transform = `translate(${cs[0]}px,${cs[1]}px) translate(-50%,-50%)`;
      const P = orbits.map((o) => {
        o.anchor.getWorldPosition(A);
        const sc = proj(A);
        const d = cam.position.distanceTo(A);
        return { x: sc[0], y: sc[1], k: clamp((cd - d) / 8.6, -1, 1) };
      });
      const minD = mini ? (mobile() ? 40 : 54) : mobile() ? 46 : 62;
      for (let it = 0; it < 4; it++)
        for (let i = 0; i < 5; i++)
          for (let j = i + 1; j < 5; j++) {
            const a = P[i],
              b = P[j];
            let dx = b.x - a.x,
              dy = b.y - a.y,
              dd = Math.hypot(dx, dy);
            if (dd < minD) {
              if (dd < 0.01) {
                dx = 0;
                dy = 1;
                dd = 1;
              }
              const m = (minD - dd) / 2 / dd;
              a.x -= dx * m;
              a.y -= dy * m;
              b.x += dx * m;
              b.y += dy * m;
            }
          }
      badges.forEach((b, i) => {
        const p = P[i];
        const hv = hover === i;
        const sc = (0.74 + (0.26 * (p.k + 1)) / 2) * (hv ? 1.14 : 1);
        const behind = p.k < 0 && Math.hypot(p.x - cs[0], p.y - cs[1]) < csr + 10;
        b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${sc.toFixed(3)})`;
        b.style.opacity = behind ? (mini ? "0" : "0.12") : (0.6 + (0.4 * (p.k + 1)) / 2).toFixed(3);
        b.style.zIndex = String(hv ? 6 : p.k < 0 ? 1 : 3);
        const lb = b.querySelector<HTMLElement>("[data-label]");
        if (lb) {
          lb.style.opacity = hv ? "1" : "0";
          lb.style.transform = `translate(-50%,${hv ? 0 : 4}px)`;
        }
      });
      if (!shown) {
        shown = true;
        overlay.style.opacity = "1";
      }
    },
  };
  s.theme();
  return runScene(s, host, R, scene, { alwaysVisible: !mini, extraCleanup: () => offs.forEach((f) => f()) });
}
