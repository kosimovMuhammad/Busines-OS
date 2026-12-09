/* 03 Tasks: a kanban board that assembles and folds away as the section scrolls. */
import * as THREE from "three";
import {
  basic,
  bgOf,
  ctex,
  ease,
  fitDist,
  isLight,
  lpRoot,
  makeRenderer,
  palette,
  rr,
  runScene,
  seg,
  softRect,
  staticScroll,
  type Scene,
} from "./common";
import { progress } from "./pipeline";

export type TasksCopy = { priorities: string[]; columns: string[]; items: [string, string, string][] };

type Prio = 0 | 1 | 2 | 3;
const PRIO_COL = ["#8B93A7", "#6A67F0", "#E5675F", "#D42A2A"];
const COL_DOT = ["#8B93A7", null, "#D9A23B", "#22A55B"];
const T: { col: number; p: Prio; track?: boolean; over?: boolean }[] = [
  { col: 0, p: 2 },
  { col: 0, p: 1 },
  { col: 0, p: 0 },
  { col: 1, p: 2, track: true },
  { col: 1, p: 3, over: true },
  { col: 1, p: 1 },
  { col: 2, p: 1 },
  { col: 2, p: 3, over: true },
  { col: 3, p: 0 },
  { col: 3, p: 1 },
];

export function createTasks(canvas: HTMLCanvasElement, section: HTMLElement, copy: TasksCopy) {
  const root = lpRoot(section);
  const R = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const world = new THREE.Group();
  scene.add(world);
  const items = T.map((d, i) => ({ ...d, t: copy.items[i]?.[0] ?? "", who: copy.items[i]?.[1] ?? "", due: copy.items[i]?.[2] ?? "" }));
  const BX = (i: number) => (i - 1.5) * 3.8,
    SY = [1.9, 0.55, -0.8, -2.15];
  const boardTex = copy.columns.map((n, i) =>
    ctex(
      512,
      1054,
      (g, w, h) => {
        const P = palette(root);
        rr(g, 2, 2, w - 4, h - 4, 30);
        g.fillStyle = P.lane;
        g.fill();
        g.strokeStyle = P.line;
        g.lineWidth = 2;
        g.stroke();
        g.beginPath();
        g.arc(38, 62, 9, 0, Math.PI * 2);
        g.fillStyle = COL_DOT[i] || P.accent;
        g.fill();
        g.font = "600 32px " + P.sans;
        g.fillStyle = P.text;
        g.fillText(n, 60, 73, w - 140);
        g.font = "500 24px " + P.mono;
        g.fillStyle = P.muted;
        g.textAlign = "right";
        g.fillText(String(items.filter((x) => x.col === i).length), w - 30, 71);
        g.textAlign = "left";
        g.fillStyle = P.line;
        g.fillRect(28, 112, w - 56, 2);
      },
      2,
    ),
  );
  const floorSh = softRect(256, 64, 24, 20);
  const boards = copy.columns.map((_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.0), basic(boardTex[i]));
    m.position.set(BX(i), 0, 0);
    world.add(m);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.9), basic(floorSh, { color: 0x000000, opacity: 0.3 }));
    f.rotation.x = -Math.PI / 2;
    f.position.set(BX(i), -3.75, 0.15);
    world.add(f);
    return { m, f };
  });
  const glowT = softRect(256, 128, 26, 30);
  let sec = 765;
  const fmt = (n: number) =>
    [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map((x) => String(x).padStart(2, "0")).join(":");
  const cards = items.map((d, k) => {
    const slot = items.filter((x, j) => x.col === d.col && j < k).length;
    const tex = ctex(
      480,
      192,
      (g, w, h) => {
        const P = palette(root);
        g.save();
        rr(g, 3, 3, w - 6, h - 6, 18);
        g.fillStyle = P.card;
        g.fill();
        g.clip();
        g.fillStyle = PRIO_COL[d.p];
        g.fillRect(3, 3, 8, h - 6);
        g.restore();
        rr(g, 3, 3, w - 6, h - 6, 18);
        g.lineWidth = 2;
        g.strokeStyle = d.over ? "rgba(212,42,42,0.6)" : P.line;
        g.stroke();
        g.font = "600 28px " + P.sans;
        g.fillStyle = d.col === 3 ? P.muted : P.text;
        g.fillText(d.t, 30, 56, d.track ? 330 : 420);
        const ini = d.who
          .split(" ")
          .map((x) => x[0])
          .join("");
        g.beginPath();
        g.arc(48, 104, 19, 0, Math.PI * 2);
        g.fillStyle = P.lane;
        g.fill();
        g.font = "600 15px " + P.sans;
        g.fillStyle = P.text;
        g.textAlign = "center";
        g.fillText(ini, 48, 109);
        g.textAlign = "left";
        const pn = copy.priorities[d.p].toUpperCase(),
          pc = PRIO_COL[d.p];
        g.font = "600 16px " + P.mono;
        const tw = g.measureText(pn).width;
        rr(g, 30, 140, tw + 22, 32, 8);
        g.fillStyle = pc + "2A";
        g.fill();
        g.fillStyle = pc;
        g.fillText(pn, 41, 162);
        g.textAlign = "right";
        if (d.track) {
          g.font = "600 22px " + P.mono;
          g.fillStyle = P.accentText;
          g.fillText(fmt(sec), w - 26, 164);
        } else {
          g.font = d.over ? "600 18px " + P.sans : "400 18px " + P.sans;
          g.fillStyle = d.over ? "#D42A2A" : P.muted;
          g.fillText(d.due, w - 26, 163, w - tw - 100);
        }
        g.textAlign = "left";
      },
      2,
    );
    const grp = new THREE.Group();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.2), basic(tex));
    m.position.z = 0.03;
    m.renderOrder = 3;
    grp.add(m);
    let glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
    let ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
    if (d.over) {
      glow = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.9), basic(glowT, { color: "#E5484D", opacity: 0.3 }));
      glow.position.z = 0.015;
      glow.renderOrder = 2;
      grp.add(glow);
    }
    if (d.track) {
      ring = new THREE.Mesh(
        new THREE.PlaneGeometry(0.56, 0.56),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uP: { value: 0 }, uR: { value: 0 }, uC: { value: new THREE.Color() }, uT: { value: new THREE.Color() }, uO: { value: 1 } },
          vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
          fragmentShader: `uniform float uP,uR,uO;uniform vec3 uC,uT;varying vec2 vUv;void main(){vec2 c=vUv-0.5;float r=length(c);float a=fract(atan(c.x,c.y)/6.28318-uR);float band=smoothstep(0.5,0.47,r)*smoothstep(0.37,0.4,r);float on=step(a,uP);gl_FragColor=vec4(mix(uT,uC,on),band*mix(0.3,1.0,on)*uO);}`,
        }),
      );
      ring.position.set(1.12, 0.24, 0.045);
      ring.renderOrder = 4;
      grp.add(ring);
    }
    grp.position.set(BX(d.col), SY[slot], 0);
    world.add(grp);
    return { d, grp, m, tex, glow, ring, slot };
  });

  let W = 1,
    H = 1,
    lastSec = 0;
  const s: Scene = {
    dirty: true,
    isStatic: staticScroll,
    resize() {
      W = canvas.clientWidth || 1;
      H = canvas.clientHeight || 1;
      R.setSize(W, H, false);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
    },
    theme() {
      const L = isLight(root);
      scene.background = bgOf(section);
      boardTex.forEach((t) => t.redraw());
      cards.forEach((c) => {
        c.tex.redraw();
        if (c.ring) {
          (c.ring.material.uniforms.uC.value as THREE.Color).set(palette(root).accent);
          (c.ring.material.uniforms.uT.value as THREE.Color).set(L ? "#c9c6be" : "#3a3a44");
        }
      });
      boards.forEach((b) => (b.f.material.opacity = L ? 0.1 : 0.35));
    },
    tick(t) {
      const p = progress(section, 0.5);
      world.rotation.y = -0.2 + 0.14 * ease(seg(p, 0, 0.5));
      const boardIn = (i: number) => ease(seg(p, i * 0.025, i * 0.025 + 0.1)),
        boardOut = (i: number) => ease(seg(p, 0.9 + i * 0.02, 0.96 + i * 0.02));
      boards.forEach((b, i) => {
        const o = boardIn(i) * (1 - boardOut(i));
        b.m.material.opacity = o;
        b.f.material.opacity = o * (isLight(root) ? 0.1 : 0.35);
      });
      cards.forEach((c) => {
        const st = 0.06 + c.d.col * 0.05 + c.slot * 0.025;
        const e = ease(seg(p, st, st + 0.14));
        const fl = ease(seg(p, 0.74 + c.d.col * 0.03, 0.82 + c.d.col * 0.03));
        c.grp.position.set(BX(c.d.col), SY[c.slot], (1 - e) * 1.2);
        c.grp.scale.set(1, Math.max(0.02, 1 - fl), 1);
        const op = e * (1 - seg(fl, 0.6, 1));
        c.m.material.opacity = op;
        if (c.glow) c.glow.material.opacity = op * (staticScroll() ? 0.3 : 0.14 + 0.26 * (0.5 + 0.5 * Math.sin(t * 2.6)));
        if (c.ring) {
          c.ring.material.uniforms.uO.value = op;
          c.ring.material.uniforms.uP.value = 0.68;
          c.ring.material.uniforms.uR.value = staticScroll() ? 0 : (t * 0.35) % 1;
        }
      });
      const sNow = Math.floor(t);
      if (sNow !== lastSec && !staticScroll()) {
        lastSec = sNow;
        sec++;
        cards.forEach((c) => c.d.track && c.tex.redraw());
      }
      const dist = fitDist(cam, W, H, 18.6, 9.8);
      cam.position.set(-1.0, 0.6, dist);
      cam.lookAt(0, 0.1, 0);
      R.render(scene, cam);
    },
  };
  s.theme();
  return runScene(s, section, R, scene);
}
