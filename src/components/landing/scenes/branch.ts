/* 05 Branches: branch tiles beam live events into the owner's console.
   The tiles and the console are HTML (overlay), pinned onto 3D boxes with a homography. */
import * as THREE from "three";
import {
  LEGACY_LIGHT,
  basic,
  ease,
  fitDist,
  fmtNum,
  isLight,
  lpRoot,
  makeRenderer,
  reducedMotion,
  runScene,
  seg,
  softRect,
  type Scene,
} from "./common";

export type BranchCopy = {
  currency: string;
  open: string;
  evPaid: string;
  evDeal: string;
  evShift: string;
  evContact: string;
};

function homog(s: number[], d: number[]) {
  const adj = (m: number[]) => [
    m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
    m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
    m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
  ];
  const mm = (a: number[], b: number[]) => {
    const c: number[] = [];
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        let x = 0;
        for (let k = 0; k < 3; k++) x += a[3 * i + k] * b[3 * k + j];
        c[3 * i + j] = x;
      }
    return c;
  };
  const mv = (m: number[], v: number[]) => [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
  const basis = (p: number[]) => {
    const m = [p[0], p[2], p[4], p[1], p[3], p[5], 1, 1, 1];
    const v = mv(adj(m), [p[6], p[7], 1]);
    return mm(m, [v[0], 0, 0, 0, v[1], 0, 0, 0, v[2]]);
  };
  const t = mm(basis(d), adj(basis(s)));
  for (let i = 0; i < 9; i++) t[i] /= t[8];
  return "matrix3d(" + [t[0], t[3], 0, t[6], t[1], t[4], 0, t[7], 0, 0, 1, 0, t[2], t[5], 0, t[8]].map((x) => x.toFixed(8)).join(",") + ")";
}

const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));

type Box = {
  g: THREE.Group;
  box: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  edges: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  sh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  home: THREE.Vector3;
  rotY: number;
  w: number;
  h: number;
  ew: number;
  eh: number;
};

export function createBranches(canvas: HTMLCanvasElement, stage: HTMLElement, overlay: HTMLElement, names: string[], copy: BranchCopy) {
  const root = lpRoot(stage);
  const R = makeRenderer(canvas, 1.5, true);
  R.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x303045, 0.9 * LEGACY_LIGHT);
  const dl = new THREE.DirectionalLight(0xffffff, 0.7 * LEGACY_LIGHT);
  dl.position.set(-4, 10, 8);
  scene.add(hemi, dl);
  const FLOOR = -4.8;
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uCol: { value: new THREE.Color() }, uA: { value: 0.3 } },
      vertexShader: "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:
        "uniform vec3 uCol;uniform float uA;varying vec3 vW;void main(){vec2 c=vW.xz*0.7;vec2 g=abs(fract(c-0.5)-0.5)/fwidth(c);float l=1.0-min(min(g.x,g.y),1.0);float fade=1.0-smoothstep(5.0,24.0,length(vW.xz-vec2(-1.0,1.0)));gl_FragColor=vec4(uCol,l*uA*fade);}",
    }),
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = FLOOR;
  scene.add(grid);
  const B = [
    { rev: 168420, con: 1240, sh: 12, dl: 20 },
    { rev: 121760, con: 980, sh: 10, dl: 15 },
    { rev: 94350, con: 820, sh: 8, dl: 13 },
    { rev: 58940, con: 510, sh: 6, dl: 9 },
    { rev: 38840, con: 362, sh: 5, dl: 7 },
  ].map((b, i) => ({ ...b, n: names[i] ?? "" }));
  const tilesEl = [...overlay.querySelectorAll<HTMLElement>("[data-tile]")];
  const conEl = overlay.querySelector<HTMLElement>("[data-console]")!;
  const vals = [0, 1, 2, 3].map((j) => overlay.querySelector<HTMLElement>(`[data-val="${j}"]`));
  const bars = [0, 1, 2, 3].map((j) => overlay.querySelector<HTMLElement>(`[data-bar="${j}"]`));
  const evEl = overlay.querySelector<HTMLElement>("[data-event]");
  const segs = bars.map((bar) => (bar ? [...bar.children] as HTMLElement[] : []));
  const shT = softRect(256, 128, 24, 26),
    glT = softRect(256, 160, 30, 34);
  const mkBox = () => {
    const g = new THREE.Group();
    scene.add(g);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x1b1b26, metalness: 0.6, roughness: 0.3, transparent: true, opacity: 0.6 }),
    );
    g.add(box);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: 0x8583ff, transparent: true, opacity: 0.7 }),
    );
    g.add(edges);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basic(glT, { color: 0x6d6bff, blending: THREE.AdditiveBlending, opacity: 0.45 }));
    glow.position.z = -0.1;
    g.add(glow);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basic(shT, { color: 0x000000, opacity: 0.35 }));
    sh.rotation.x = -Math.PI / 2;
    scene.add(sh);
    return { g, box, edges, glow, sh, home: new THREE.Vector3(), rotY: 0, w: 1, h: 1, ew: 0, eh: 0 } as Box;
  };
  const tiles = B.map((b, i) => Object.assign(mkBox(), { b, i, el: tilesEl[i], flash: 0, lift: 0 }));
  const con = mkBox();
  const beamMat = () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uDraw: { value: 0 }, uI: { value: 0.3 }, uC: { value: new THREE.Color("#7C7AFF") }, uK: { value: 1 } },
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
      fragmentShader:
        "uniform float uDraw,uI,uK;uniform vec3 uC;varying vec2 vUv;void main(){float on=1.0-smoothstep(uDraw-0.03,uDraw,vUv.x);gl_FragColor=vec4(uC,(0.12+0.7*uI)*on*uK);}",
    });
  const beams = B.map(() => {
    const core = new THREE.Mesh(new THREE.BufferGeometry(), beamMat());
    const halo = new THREE.Mesh(new THREE.BufferGeometry(), beamMat());
    halo.material.uniforms.uK.value = 0.28;
    scene.add(core, halo);
    return { core, halo, curve: null as THREE.CubicBezierCurve3 | null, i: 0.3 };
  });
  const NP = 26;
  const pp = new Float32Array(NP * 3),
    pa = new Float32Array(NP),
    ps = new Float32Array(NP),
    pc = new Float32Array(NP * 3);
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
  pg.setAttribute("aA", new THREE.BufferAttribute(pa, 1));
  pg.setAttribute("aS", new THREE.BufferAttribute(ps, 1));
  pg.setAttribute("aC", new THREE.BufferAttribute(pc, 3));
  const pmat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uPR: { value: R.getPixelRatio() } },
    vertexShader:
      "attribute float aA,aS;attribute vec3 aC;uniform float uPR;varying float vA;varying vec3 vC;void main(){vA=aA;vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=aS*uPR*(160.0/-mv.z);gl_Position=projectionMatrix*mv;}",
    fragmentShader:
      "varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-0.5);float a=smoothstep(0.5,0.0,d);a*=a;gl_FragColor=vec4(mix(vC,vec3(1.0),smoothstep(0.2,0.0,d)*0.7),a*vA);}",
  });
  const pts = new THREE.Points(pg, pmat);
  pts.frustumCulled = false;
  pts.renderOrder = 9;
  scene.add(pts);
  const packets = Array.from({ length: 20 }, (_, k) => ({
    beam: k % 5,
    t: -(k / 20) * 1.2 - Math.random() * 0.3,
    sp: 0.32 + Math.random() * 0.12,
    m: Math.floor(Math.random() * 4),
  }));
  let evPacket: { beam: number; t: number } | null = null;
  const live = { rev: 482310, con: 3912, sh: 41, dl: 64 };
  const share = { rev: B.map((b) => b.rev), con: B.map((b) => b.con), sh: B.map((b) => b.sh), dl: B.map((b) => b.dl) };
  const pulse = [0, 0, 0, 0];
  let minutes = 14 * 60 + 23,
    inv = 1044,
    hover = -1,
    view: "owner" | "mgr" = "owner",
    mode = "",
    t0: number | null = null,
    inView = false,
    settled = false,
    light = false,
    last = 0,
    nextEv = 0,
    hKey = "",
    psKey = -1;

  const offs: (() => void)[] = [];
  tilesEl.forEach((el, i) => {
    const on = () => {
      hover = i;
      s.dirty = true;
    };
    const off = () => {
      if (hover === i) hover = -1;
      s.dirty = true;
    };
    el.addEventListener("mouseenter", on);
    el.addEventListener("mouseleave", off);
    el.addEventListener("focus", on);
    el.addEventListener("blur", off);
    offs.push(() => {
      el.removeEventListener("mouseenter", on);
      el.removeEventListener("mouseleave", off);
      el.removeEventListener("focus", on);
      el.removeEventListener("blur", off);
    });
  });
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const onMove = (e: PointerEvent) => {
    const r = stage.getBoundingClientRect();
    mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  const onLeave = () => {
    mouse.tx = 0;
    mouse.ty = 0;
  };
  stage.addEventListener("pointermove", onMove);
  stage.addEventListener("pointerleave", onLeave);
  const vio = new IntersectionObserver(
    (es) => {
      const e = es[0];
      if (e.isIntersecting && e.intersectionRatio > 0.25 && !inView) {
        inView = true;
        t0 = null;
      }
      if (!e.isIntersecting) {
        inView = false;
        t0 = null;
      }
    },
    { threshold: [0, 0.25, 0.5] },
  );
  vio.observe(stage);
  offs.push(() => {
    stage.removeEventListener("pointermove", onMove);
    stage.removeEventListener("pointerleave", onLeave);
    vio.disconnect();
  });
  const dimmed = (i: number) => view === "mgr" && i !== 2;

  let W = 1,
    H = 1,
    cfg = { az: 0, el: 0, look: new THREE.Vector3(), nw: 1, nh: 1 };
  function layout() {
    const mob = W < 700;
    mode = mob ? "m" : "d";
    if (!mob) {
      tiles.forEach((t, i) => {
        const k = i - 2;
        t.home.set(-6.1 - k * k * 0.3, -k * 2.35, -k * k * 0.22 + (i % 2 ? -0.35 : 0));
        t.rotY = 0.3;
        t.w = 3.2;
        t.h = 1.5;
        t.ew = 282;
        t.eh = 132;
      });
      con.home.set(4.1, 0.1, 1.7);
      con.rotY = -0.32;
      con.w = 6.4;
      con.h = 4.9;
      con.ew = 520;
      con.eh = 400;
      cfg = { az: -0.34, el: 0.3, look: new THREE.Vector3(-0.9, -0.2, 0.3), nw: 19.5, nh: 13.2 };
    } else {
      tiles.forEach((t, i) => {
        t.home.set(0.35, 0.6 - i * 1.72, -(i % 2) * 0.35);
        t.rotY = 0;
        t.w = 4.5;
        t.h = 1.36;
        t.ew = 330;
        t.eh = 100;
      });
      con.home.set(0, 4.9, 0.5);
      con.rotY = 0;
      con.w = 5.3;
      con.h = 4.5;
      con.ew = 420;
      con.eh = 357;
      cfg = { az: 0, el: 0.2, look: new THREE.Vector3(0, -0.2, 0), nw: 6.8, nh: 16.2 };
    }
    [...tiles, con].forEach((o) => {
      o.box.scale.set(o.w, o.h, 0.14);
      o.edges.scale.set(o.w, o.h, 0.14);
      o.glow.scale.set(o.w * 1.4, o.h * 1.7, 1);
      o.sh.scale.set(o.w * 1.15, 1.1, 1);
    });
    tiles.forEach((o) => {
      if (o.el) {
        o.el.style.width = o.ew + "px";
        o.el.style.height = o.eh + "px";
      }
    });
    conEl.style.width = con.ew + "px";
    conEl.style.height = con.eh + "px";
  }
  const V = new THREE.Vector3(),
    q = new THREE.Vector3();
  function place(el: HTMLElement, o: Box) {
    o.g.updateMatrixWorld();
    const d = 0.071,
      hw = o.w / 2,
      hh = o.h / 2;
    const p = [
      [-hw, hh],
      [hw, hh],
      [-hw, -hh],
      [hw, -hh],
    ].map(([x, y]) => {
      V.set(x, y, d).applyMatrix4(o.g.matrixWorld).project(cam);
      return [((V.x + 1) / 2) * W, ((1 - V.y) / 2) * H];
    });
    el.style.transform = homog([0, 0, o.ew, 0, 0, o.eh, o.ew, o.eh], [p[0][0], p[0][1], p[1][0], p[1][1], p[2][0], p[2][1], p[3][0], p[3][1]]);
    o.g.getWorldPosition(q);
    el.style.zIndex = String(1000 - Math.round(cam.position.distanceTo(q) * 10));
  }
  function setVals(k: number) {
    if (vals[0]) vals[0].textContent = fmtNum(live.rev * k) + " " + copy.currency;
    if (vals[1]) vals[1].textContent = fmtNum(live.con * k);
    if (vals[2]) vals[2].textContent = Math.round(live.sh * k) + " / 47";
    if (vals[3]) vals[3].textContent = Math.round(live.dl * k) + " " + copy.open;
  }
  function paintSegs() {
    const keys = ["rev", "con", "sh", "dl"] as const;
    segs.forEach((row, j) => {
      const arr = share[keys[j]];
      const tot = j === 2 ? 47 : arr.reduce((a, b) => a + b, 0);
      row.forEach((d, i) => {
        d.style.flexBasis = ((arr[i] / tot) * 100).toFixed(2) + "%";
        d.style.opacity = String(hover < 0 ? (dimmed(i) ? 0.25 : 0.55 + 0.45 * (1 - i / 6)) : hover === i ? 1 : 0.18);
      });
    });
  }
  const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
  const EVT: ((b: string, i: number) => { txt: string; m: number } | null)[] = [
    (b, i) => {
      const a = pick([4200, 7600, 9800, 12400, 15300]);
      live.rev += a;
      share.rev[i] += a;
      B[i].rev += a;
      return { txt: fill(copy.evPaid, { branch: b, n: inv++, amount: fmtNum(a) }), m: 0 };
    },
    (b, i) => {
      const a = pick([6800, 12400, 18500]);
      live.dl += 1;
      share.dl[i] += 1;
      return { txt: fill(copy.evDeal, { branch: b, amount: fmtNum(a) }), m: 3 };
    },
    (b, i) => {
      if (live.sh >= 47) return null;
      live.sh += 1;
      share.sh[i] += 1;
      return { txt: fill(copy.evShift, { branch: b }), m: 2 };
    },
    (b, i) => {
      live.con += 1;
      share.con[i] += 1;
      return { txt: fill(copy.evContact, { branch: b }), m: 1 };
    },
  ];
  const fwdD = new THREE.Vector3(),
    fwdM = new THREE.Vector3(0, 0, 1);

  const s: Scene = {
    dirty: true,
    isStatic: () => reducedMotion() && t0 !== null && settled,
    resize() {
      W = canvas.clientWidth || 1;
      H = canvas.clientHeight || 1;
      R.setSize(W, H, false);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
      layout();
    },
    theme() {
      const L = isLight(root);
      (grid.material.uniforms.uCol.value as THREE.Color).set(L ? "#2a2a3a" : "#8a88ff");
      grid.material.uniforms.uA.value = L ? 0.13 : 0.2;
      const bl = L ? THREE.NormalBlending : THREE.AdditiveBlending;
      [...tiles, con].forEach((o) => {
        o.box.material.color.set(L ? "#ffffff" : "#1b1b26");
        o.box.material.metalness = L ? 0.05 : 0.6;
        o.box.material.roughness = L ? 0.45 : 0.3;
        o.box.material.opacity = L ? 0.95 : 0.6;
        o.edges.material.color.set(L ? "#4F46E5" : "#8583ff");
        o.glow.material.blending = bl;
        o.glow.material.color.set(L ? "#4F46E5" : "#6d6bff");
        o.glow.material.needsUpdate = true;
        o.sh.material.color.set(L ? "#3a3550" : "#000000");
      });
      beams.forEach((b) =>
        [b.core, b.halo].forEach((m) => {
          m.material.blending = bl;
          (m.material.uniforms.uC.value as THREE.Color).set(L ? "#4F46E5" : "#7C7AFF");
          m.material.needsUpdate = true;
        }),
      );
      pmat.blending = bl;
      pmat.needsUpdate = true;
      light = L;
    },
    tick(t) {
      const rm = reducedMotion();
      if (t0 === null) {
        t0 = t;
        settled = false;
        paintSegs();
      }
      const e = rm ? 99 : t - t0;
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      const dist = fitDist(cam, W, H, cfg.nw, cfg.nh);
      const c = Math.cos(cfg.el);
      cam.position.set(
        cfg.look.x + Math.sin(cfg.az) * c * dist + mouse.x * 0.8,
        cfg.look.y + Math.sin(cfg.el) * dist - mouse.y * 0.5,
        cfg.look.z + Math.cos(cfg.az) * c * dist,
      );
      cam.lookAt(cfg.look);
      tiles.forEach((tl, i) => {
        const fi = ease(seg(e, 0.15 * i, 0.15 * i + 0.9));
        tl.lift += ((hover === i ? 1 : 0) - tl.lift) * 0.12;
        tl.flash *= 0.94;
        const fl = rm ? 0 : Math.sin(t * 0.8 + i * 1.3) * 0.08;
        const fwd = mode === "d" ? fwdD.set(Math.sin(tl.rotY), 0, Math.cos(tl.rotY)) : fwdM;
        tl.g.position.copy(tl.home).addScaledVector(fwd, tl.lift * 0.7 - (1 - fi) * 12);
        tl.g.position.y += fl;
        tl.g.rotation.set(0, tl.rotY + (rm ? 0 : Math.sin(t * 0.5 + i) * 0.02), 0);
        const op = fi * (dimmed(i) ? 0.3 : 1);
        tl.box.material.opacity = op * (light ? 0.95 : 0.6);
        tl.edges.material.opacity = op * (0.45 + 0.4 * tl.lift + 0.6 * tl.flash);
        tl.glow.material.opacity = op * (light ? 0.12 : 0.4) * (1 + tl.lift + 2 * tl.flash);
        tl.sh.position.set(tl.g.position.x, FLOOR + 0.01, tl.g.position.z);
        tl.sh.material.opacity = op * (light ? 0.1 : 0.3);
        if (tl.el) {
          tl.el.style.opacity = String(op);
          tl.el.style.boxShadow =
            "0 0 " + (22 + 30 * tl.lift + 50 * tl.flash).toFixed(0) + "px var(--tile-glow)" +
            (tl.flash > 0.05 ? ",0 0 0 " + (2 * tl.flash).toFixed(2) + "px var(--accent)" : "");
          place(tl.el, tl);
        }
      });
      const ci = ease(seg(e, 0.5, 1.4));
      con.g.position.copy(con.home);
      con.g.position.z -= (1 - ci) * 10;
      con.g.position.y += rm ? 0 : Math.sin(t * 0.6) * 0.05;
      con.g.rotation.set(0, con.rotY, 0);
      con.box.material.opacity = ci * (light ? 0.95 : 0.6);
      con.edges.material.opacity = ci * 0.5;
      con.glow.material.opacity = ci * (light ? 0.1 : 0.35);
      con.sh.position.set(con.g.position.x, FLOOR + 0.01, con.g.position.z);
      con.sh.material.opacity = ci * (light ? 0.1 : 0.3);
      conEl.style.opacity = String(ci);
      place(conEl, con);
      con.g.updateMatrixWorld();
      beams.forEach((bm, i) => {
        const tl = tiles[i];
        tl.g.updateMatrixWorld();
        let a: THREE.Vector3, b: THREE.Vector3, c1: THREE.Vector3, c2: THREE.Vector3;
        if (mode === "d") {
          a = new THREE.Vector3(tl.w / 2, 0, 0).applyMatrix4(tl.g.matrixWorld);
          b = new THREE.Vector3(-con.w / 2, (2 - i) * 0.72, 0.02).applyMatrix4(con.g.matrixWorld);
          c1 = a.clone().add(new THREE.Vector3(2.2, 0, 0.4));
          c2 = b.clone().add(new THREE.Vector3(-2.2, 0, -0.3));
        } else {
          a = new THREE.Vector3(-tl.w / 2, 0, 0).applyMatrix4(tl.g.matrixWorld);
          b = new THREE.Vector3(-con.w / 2 + 0.6 + i * 0.55, -con.h / 2, 0.02).applyMatrix4(con.g.matrixWorld);
          c1 = a.clone().add(new THREE.Vector3(-0.9 - i * 0.14, 0, 0.2));
          c2 = b.clone().add(new THREE.Vector3(0, -1.0, 0));
        }
        bm.curve = new THREE.CubicBezierCurve3(a, c1, c2, b);
        bm.core.geometry.dispose();
        bm.halo.geometry.dispose();
        bm.core.geometry = new THREE.TubeGeometry(bm.curve, 48, 0.032, 6, false);
        bm.halo.geometry = new THREE.TubeGeometry(bm.curve, 48, 0.11, 6, false);
        const dr = ease(seg(e, 1.3 + i * 0.1, 2.1 + i * 0.1));
        const I = dimmed(i) ? 0.04 : 0.3 + 0.7 * tiles[i].lift + tiles[i].flash;
        bm.i += (I - bm.i) * 0.15;
        [bm.core, bm.halo].forEach((m) => {
          m.material.uniforms.uDraw.value = dr * 1.04;
          m.material.uniforms.uI.value = bm.i;
        });
      });
      const ck = ease(seg(e, 2.0, 3.2));
      if (!settled) {
        setVals(ck);
        if (ck >= 1) settled = true;
      }
      const dt = last ? Math.min(0.05, t - last) : 0.016;
      last = t;
      let k = 0;
      const col = new THREE.Color(light ? "#4F46E5" : "#A9A7FF");
      const liveOn = e > 2.4 && !rm;
      packets.forEach((p) => {
        if (liveOn && !dimmed(p.beam)) {
          p.t += dt * p.sp;
          if (p.t >= 1) {
            p.t = -Math.random() * 0.4;
            pulse[p.m] = 1;
            if (p.m === 0) {
              const a = 40 + Math.floor(Math.random() * 360);
              live.rev += a;
              share.rev[p.beam] += a;
              B[p.beam].rev += a;
            }
          }
        }
        const on = liveOn && p.t > 0 && !dimmed(p.beam);
        const P = on && beams[p.beam].curve ? beams[p.beam].curve!.getPoint(p.t) : V.set(0, -99, 0);
        pp[k * 3] = P.x;
        pp[k * 3 + 1] = P.y;
        pp[k * 3 + 2] = P.z;
        pa[k] = on ? Math.min(1, p.t * 6) * (1 - seg(p.t, 0.9, 1)) : 0;
        ps[k] = 0.9;
        pc[k * 3] = col.r;
        pc[k * 3 + 1] = col.g;
        pc[k * 3 + 2] = col.b;
        k++;
      });
      if (liveOn && t > nextEv && !evPacket) {
        nextEv = t + 4.2 + Math.random() * 1.6;
        const cand = [0, 1, 2, 3, 4].filter((i) => !dimmed(i));
        const i = pick(cand);
        tiles[i].flash = 1;
        evPacket = { beam: i, t: 0 };
      }
      for (let j = k; j < NP; j++) pa[j] = 0;
      if (evPacket) {
        evPacket.t += dt * 0.55;
        const P = beams[evPacket.beam].curve!.getPoint(Math.min(1, evPacket.t));
        pp[k * 3] = P.x;
        pp[k * 3 + 1] = P.y;
        pp[k * 3 + 2] = P.z;
        pa[k] = 1;
        ps[k] = 1.9;
        pc[k * 3] = 1;
        pc[k * 3 + 1] = 1;
        pc[k * 3 + 2] = 1;
        if (evPacket.t >= 1) {
          const i = evPacket.beam;
          let r: { txt: string; m: number } | null = null,
            tries = 0;
          while (!r && tries < 6) {
            r = pick(EVT)(B[i].n, i);
            tries++;
          }
          if (r) {
            minutes += 1 + Math.floor(Math.random() * 2);
            const hh = Math.floor(minutes / 60) % 24,
              mm = minutes % 60;
            if (evEl) evEl.textContent = String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0") + " " + r.txt;
            pulse[r.m] = 1.6;
          }
          const rv = tilesEl[i]?.querySelector("[data-rev]");
          if (rv) rv.textContent = fmtNum(B[i].rev);
          evPacket = null;
        }
      }
      pg.attributes.position.needsUpdate = true;
      pg.attributes.aA.needsUpdate = true;
      pg.attributes.aS.needsUpdate = true;
      pg.attributes.aC.needsUpdate = true;
      if (settled && liveOn) setVals(1);
      bars.forEach((bar, j) => {
        pulse[j] *= 0.92;
        if (bar) bar.style.transform = "scaleY(" + (1 + 0.5 * Math.min(1, pulse[j])).toFixed(3) + ")";
        const v = vals[j];
        if (v) v.style.color = pulse[j] > 0.3 ? "var(--accent-text)" : "";
      });
      const key = hover + view;
      if (hKey !== key) {
        hKey = key;
        paintSegs();
      } else if (Math.floor(t * 2) !== psKey) {
        psKey = Math.floor(t * 2);
        paintSegs();
      }
      R.render(scene, cam);
    },
  };
  s.theme();
  const handle = runScene(s, stage, R, scene, { extraCleanup: () => offs.forEach((f) => f()) });
  return {
    ...handle,
    setView(v: "owner" | "mgr") {
      view = v;
      s.dirty = true;
    },
  };
}
