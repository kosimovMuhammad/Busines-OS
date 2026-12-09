/* 02 Pipeline: a deal card travels across the stage lanes as the section scrolls. */
import * as THREE from "three";
import {
  basic,
  bgOf,
  ctex,
  ease,
  fitDist,
  fmtNum,
  isLight,
  lpRoot,
  makeRenderer,
  palette,
  rr,
  runScene,
  seg,
  softRect,
  staticScroll,
  clamp,
  type Scene,
} from "./common";

export type PipelineCopy = { stages: string[]; deal: string; paid: string; deals: [string, string][] };

const DEALS = [
  { id: "1042", a: 18500, lane: 0, slot: 0, hero: true },
  { id: "1043", a: 42000, lane: 0, slot: 1 },
  { id: "1047", a: 9800, lane: 0, slot: 2 },
  { id: "1031", a: 27300, lane: 1, slot: 1 },
  { id: "1035", a: 6400, lane: 1, slot: 2 },
  { id: "1024", a: 15000, lane: 2, slot: 1 },
  { id: "1027", a: 4750, lane: 2, slot: 2 },
  { id: "1019", a: 33900, lane: 3, slot: 1 },
  { id: "1008", a: 12000, lane: 4, slot: 1 },
];
const WON = "#22A55B";

/** Scroll progress through a pinned section (0..1), or `fixed` when the scene is static. */
export function progress(sec: HTMLElement, fixed: number) {
  if (staticScroll()) return fixed;
  const r = sec.getBoundingClientRect();
  const span = r.height - window.innerHeight;
  return span > 0 ? clamp(-r.top / span) : fixed;
}

export function createPipeline(canvas: HTMLCanvasElement, section: HTMLElement, copy: PipelineCopy) {
  const root = lpRoot(section);
  const R = makeRenderer(canvas);
  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  const world = new THREE.Group();
  scene.add(world);
  const LANES = copy.stages;
  const LX = (i: number) => (i - 2) * 3.5;
  const SZ = [-1.95, -0.35, 1.25, 2.85];
  const deals = DEALS.map((d, i) => ({ ...d, t: copy.deals[i]?.[0] ?? "", c: copy.deals[i]?.[1] ?? "" }));
  let stage = 0;
  const laneDeals = (i: number) => deals.filter((d) => (d.hero ? stage === i : d.lane === i));
  const chips = [...section.querySelectorAll<HTMLElement>("[data-stage]")];
  const paintChips = () =>
    chips.forEach((c, i) => {
      c.classList.toggle("on", i === stage && i !== 4);
      c.classList.toggle("won", i === stage && i === 4);
    });

  const laneTex = LANES.map((n, i) =>
    ctex(
      512,
      1216,
      (g, w) => {
        const P = palette(root);
        rr(g, 2, 2, w - 4, 1216 - 4, 30);
        g.fillStyle = P.lane;
        g.fill();
        g.strokeStyle = P.line;
        g.lineWidth = 2;
        g.stroke();
        const ds = laneDeals(i);
        g.font = "500 22px " + P.mono;
        g.fillStyle = i === 4 ? WON : P.accentText;
        g.fillText("0" + (i + 1), 28, 58);
        g.font = "600 30px " + P.sans;
        g.fillStyle = P.text;
        g.fillText(n, 70, 60, w - 150);
        g.font = "500 22px " + P.mono;
        g.fillStyle = P.muted;
        g.textAlign = "right";
        g.fillText(String(ds.length), w - 28, 58);
        g.textAlign = "left";
        g.font = "600 34px " + P.sans;
        g.fillStyle = i === 4 ? WON : P.text;
        g.fillText(fmtNum(ds.reduce((a, d) => a + d.a, 0)) + " TJS", 28, 120);
        g.fillStyle = P.line;
        g.fillRect(28, 150, w - 56, 2);
      },
      2,
    ),
  );
  const lanes = LANES.map((_, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 7.6), basic(laneTex[i]));
    m.rotation.x = -Math.PI / 2;
    m.position.set(LX(i), 0, 0);
    m.renderOrder = 0;
    world.add(m);
    return m;
  });
  const shTex = softRect(256, 160, 24, 22);
  const cards = deals.map((d) => {
    const tex = ctex<[boolean]>(
      512,
      256,
      (g, w, h, won) => {
        const P = palette(root);
        rr(g, 3, 3, w - 6, h - 6, 22);
        g.fillStyle = P.card;
        g.fill();
        g.lineWidth = won || d.hero ? 4 : 2;
        g.strokeStyle = won ? WON : d.hero ? P.accent : P.line;
        g.stroke();
        g.font = "500 19px " + P.mono;
        g.fillStyle = P.muted;
        g.fillText(copy.deal + " · #" + d.id, 30, 50);
        if (won) {
          g.font = "600 18px " + P.mono;
          const tw = g.measureText(copy.paid).width;
          rr(g, w - 30 - tw - 24, 24, tw + 24, 34, 8);
          g.fillStyle = "rgba(34,165,91,0.16)";
          g.fill();
          g.fillStyle = WON;
          g.fillText(copy.paid, w - 30 - tw - 12, 47);
        }
        g.font = "600 34px " + P.sans;
        g.fillStyle = P.text;
        g.fillText(d.t, 30, 104, 452);
        g.font = "400 26px " + P.sans;
        g.fillStyle = P.muted;
        g.fillText(d.c, 30, 144);
        g.font = "700 38px " + P.sans;
        g.fillStyle = P.text;
        g.fillText(fmtNum(d.a) + " TJS", 30, 218);
        const ini = d.c
          .split(" ")
          .map((x) => x[0])
          .join("");
        g.beginPath();
        g.arc(w - 60, 202, 26, 0, Math.PI * 2);
        g.fillStyle = d.hero ? P.accent : P.lane;
        g.fill();
        g.font = "600 18px " + P.sans;
        g.fillStyle = d.hero ? "#fff" : P.text;
        g.textAlign = "center";
        g.fillText(ini, w - 60, 208);
        g.textAlign = "left";
      },
      2,
    );
    tex.redraw(false);
    const grp = new THREE.Group();
    const card = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.4), basic(tex));
    card.rotation.x = -Math.PI / 2;
    card.position.y = 0.02;
    card.renderOrder = 3;
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), basic(shTex, { color: 0x000000 }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.005;
    sh.renderOrder = 1;
    grp.add(sh, card);
    world.add(grp);
    return { d, grp, card, sh, tex, won: false };
  });
  const hero = cards[0];
  hero.card.renderOrder = 5;
  hero.sh.renderOrder = 4;
  const confCols = ["#5E5CE6", "#22A55B", "#F2A93B", "#2AABEE"];
  const conf = Array.from({ length: 22 }, (_, k) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.12, 0.06),
      new THREE.MeshBasicMaterial({ color: confCols[k % 4], transparent: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    m.visible = false;
    m.renderOrder = 6;
    world.add(m);
    return { m, v: new THREE.Vector3(), r: new THREE.Vector3() };
  });
  const pr = new THREE.Mesh(
    new THREE.RingGeometry(0.96, 1.0, 96),
    new THREE.MeshBasicMaterial({ color: WON, transparent: true, depthWrite: false, opacity: 0 }),
  );
  pr.rotation.x = -Math.PI / 2;
  pr.position.set(LX(4), 0.03, SZ[0]);
  world.add(pr);

  let W = 1,
    H = 1,
    celebT = -1;
  const dir = new THREE.Vector3(0, 1, 0.8).normalize();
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
      scene.background = bgOf(section);
      laneTex.forEach((t) => t.redraw());
      cards.forEach((c) => c.tex.redraw(c.won));
      cards.forEach((c) => c.sh.material.color.set(isLight(root) ? "#3a3550" : "#000000"));
      paintChips();
    },
    tick(t) {
      const p = progress(section, 0.8);
      const trav = seg(p, 0.2, 0.72) * 4;
      const k = Math.min(3, Math.floor(trav)),
        u = trav >= 4 ? 1 : ease(trav - k);
      const hx = trav >= 4 ? LX(4) : LX(k) + (LX(k + 1) - LX(k)) * u;
      const moving = trav > 0 && trav < 4;
      const lift = moving ? 0.1 + Math.sin(Math.PI * u) * 0.9 : 0;
      const ns = Math.min(4, Math.round(trav));
      if (ns !== stage) {
        stage = ns;
        laneTex.forEach((x) => x.redraw());
        paintChips();
      }
      const won = p >= 0.74;
      if (won !== hero.won) {
        hero.won = won;
        hero.tex.redraw(won);
        if (won && !staticScroll() && celebT < 0) {
          celebT = t;
          conf.forEach((c) => {
            c.m.visible = true;
            c.m.position.set(LX(4) + (Math.random() - 0.5) * 1.4, 0.3, SZ[0] + (Math.random() - 0.5) * 0.6);
            c.v.set((Math.random() - 0.5) * 2.0, 2.2 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6);
            c.r.set(Math.random() * 8, Math.random() * 8, Math.random() * 8);
          });
        }
      }
      if (p < 0.7) celebT = -1;
      // column-by-column enter (rise from below the floor) and exit (drop + fade)
      const enter = (i: number) => ease(seg(p, i * 0.022, i * 0.022 + 0.09)),
        exit = (i: number) => ease(seg(p, 0.83 + i * 0.026, 0.83 + i * 0.026 + 0.06));
      lanes.forEach((m, i) => (m.material.opacity = enter(i) * (1 - exit(i))));
      cards.forEach((c) => {
        const lane = c === hero ? (trav >= 2 ? Math.min(4, Math.round(trav)) : 0) : c.d.lane;
        const en = enter(c === hero ? 0 : lane),
          ex = exit(c === hero ? 4 : lane);
        let x = LX(c.d.lane),
          y = 0;
        const z = SZ[c.d.slot];
        if (c === hero) {
          x = hx;
          y = lift;
          c.grp.rotation.z = moving ? -Math.sin(Math.PI * u) * 0.06 : 0;
        }
        y -= (1 - en) * 0.7 + ex * 0.7;
        c.grp.position.set(x, y, z);
        const op = en * (1 - ex);
        c.card.material.opacity = op;
        c.sh.material.opacity = (op * (isLight(root) ? 0.14 : 0.5)) / (1 + Math.max(0, y) * 1.2);
        c.sh.position.y = -Math.max(0, y) + 0.005;
        c.sh.scale.setScalar(1 + Math.max(0, y) * 0.25);
      });
      if (celebT >= 0) {
        const e = t - celebT;
        const dt = 1 / 60;
        conf.forEach((c) => {
          if (e > 2.0) {
            c.m.visible = false;
            return;
          }
          c.v.y -= 6 * dt;
          c.m.position.addScaledVector(c.v, dt);
          if (c.m.position.y < 0.02) {
            c.m.position.y = 0.02;
            c.v.set(0, 0, 0);
          }
          c.m.rotation.x += c.r.x * dt;
          c.m.rotation.y += c.r.y * dt;
          c.m.material.opacity = 1 - seg(e, 1.3, 2.0);
        });
        const pe = seg(e, 0, 1.1);
        pr.scale.setScalar(1 + pe * 1.5);
        pr.material.opacity = (1 - pe) * 0.55;
      } else {
        pr.material.opacity = 0;
        conf.forEach((c) => (c.m.visible = false));
      }
      const dist = fitDist(cam, W, H, 19.4, 8.4);
      cam.position.set(0, dir.y * dist, dir.z * dist + 0.4);
      cam.lookAt(0, 0, 0.4);
      R.render(scene, cam);
    },
  };
  s.theme();
  return runScene(s, section, R, scene);
}
