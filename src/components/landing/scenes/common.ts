/* Shared helpers for the landing page's three.js scenes (ported from the design's
   bos-scenes.js). Each scene owns its renderer and render loop, and disposes both. */
import * as THREE from "three";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const mobile = () => window.innerWidth < 861;
export const staticScroll = () => reducedMotion() || mobile();
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const ease = (t: number) => 1 - Math.pow(1 - t, 4);
export const easeIO = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
export const fmtNum = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** The landing root (.lp) carries the theme and the colour tokens. */
export function lpRoot(el: Element): HTMLElement {
  return (el.closest(".lp") as HTMLElement | null) ?? document.documentElement;
}
export const isLight = (root: HTMLElement) => root.dataset.theme === "light";
export function palette(root: HTMLElement) {
  const cs = getComputedStyle(root);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  return {
    text: v("--text"),
    muted: v("--muted"),
    card: v("--card"),
    lane: v("--lane"),
    line: v("--line2"),
    accent: v("--accent"),
    accentText: v("--accent-text"),
    sans: v("--sans") || "Onest, system-ui, sans-serif",
    mono: v("--mono") || "ui-monospace, monospace",
  };
}
export type Palette = ReturnType<typeof palette>;
export const bgOf = (el: Element) => new THREE.Color(getComputedStyle(el).backgroundColor);

// The design was built on three r128 (no colour management, legacy lights). Matching
// that look on r184: colours pass through untouched and light intensities are scaled by π.
THREE.ColorManagement.enabled = false;
export const LEGACY_LIGHT = Math.PI;

let maxAniso = 8;
export function makeRenderer(canvas: HTMLCanvasElement, cap = 1.5, alpha = false) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: "high-performance" });
  r.setPixelRatio(Math.min(window.devicePixelRatio, mobile() ? 1.5 : cap));
  r.outputColorSpace = THREE.LinearSRGBColorSpace;
  maxAniso = r.capabilities.getMaxAnisotropy();
  return r;
}

export function fitDist(cam: THREE.PerspectiveCamera, w: number, h: number, needW: number, needH: number) {
  const t = Math.tan((cam.fov * Math.PI) / 360);
  return Math.max(needH / 2 / t, needW / 2 / ((t * w) / h));
}

type Draw<A extends unknown[]> = (g: CanvasRenderingContext2D, w: number, h: number, ...a: A) => void;
export type RedrawTexture<A extends unknown[] = []> = THREE.CanvasTexture & { redraw: (...a: A) => void };

/** A canvas-backed texture that can be redrawn (text, theme changes). */
export function ctex<A extends unknown[] = []>(w: number, h: number, draw: Draw<A>, sc = 1): RedrawTexture<A> {
  const c = document.createElement("canvas");
  c.width = w * sc;
  c.height = h * sc;
  const g = c.getContext("2d")!;
  const t = new THREE.CanvasTexture(c) as RedrawTexture<A>;
  t.anisotropy = maxAniso;
  t.redraw = (...a: A) => {
    g.setTransform(sc, 0, 0, sc, 0, 0);
    g.clearRect(0, 0, w, h);
    draw(g, w, h, ...a);
    t.needsUpdate = true;
  };
  (t.redraw as (...a: unknown[]) => void)();
  return t;
}

export function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
export function softRect(w: number, h: number, r: number, blur: number) {
  return ctex(w, h, (g) => {
    g.shadowColor = "#fff";
    g.shadowBlur = blur;
    g.fillStyle = "#fff";
    rr(g, blur, blur, w - 2 * blur, h - 2 * blur, r);
    g.fill();
  });
}
export function glowTex() {
  return ctex(128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(255,255,255,1)");
    gr.addColorStop(0.25, "rgba(255,255,255,.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
}
export function basic(map: THREE.Texture, extra?: THREE.MeshBasicMaterialParameters) {
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...extra });
}

export const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
 const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
 vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
 vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
 vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
 i=mod289(i);
 vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
 float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
 vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
 vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
 vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
 vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
 vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
 vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
 vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
 p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
 vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
 return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
float fbm(vec3 p){float f=0.0,a=0.5;for(int i=0;i<5;i++){f+=a*snoise(p);p*=2.03;a*=0.5;}return f;}
`;
export const VS = `varying vec3 vN;varying vec3 vP;varying vec3 vW;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;

/** What every scene hands to runScene(). */
export type Scene = {
  resize(): void;
  theme(): void;
  tick(t: number): void;
  /** true → only redraw when something marked the scene dirty */
  isStatic(): boolean;
  dirty: boolean;
};
export type SceneHandle = { dispose(): void; setTheme(): void };

/**
 * Drives one scene: renders only while it's near the viewport, redraws static
 * scenes on scroll/resize/theme, and on dispose stops the loop, releases every
 * GPU resource and drops the WebGL context.
 */
export function runScene(
  s: Scene,
  host: Element,
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  opts: { alwaysVisible?: boolean; extraCleanup?: () => void } = {},
): SceneHandle {
  let visible = !!opts.alwaysVisible;
  let raf = 0;
  const io = new IntersectionObserver(
    (es) => {
      visible = es[0].isIntersecting;
      if (visible) s.dirty = true;
    },
    { rootMargin: "150px" },
  );
  io.observe(host);
  const ro = new ResizeObserver(() => {
    s.resize();
    s.dirty = true;
  });
  ro.observe(host);
  const onScroll = () => (s.dirty = true);
  window.addEventListener("scroll", onScroll, { passive: true });
  s.resize();
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (visible && (!s.isStatic() || s.dirty)) {
      s.tick(now / 1000);
      s.dirty = false;
    }
  };
  raf = requestAnimationFrame(loop);
  return {
    setTheme() {
      s.theme();
      s.dirty = true;
    },
    dispose() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      opts.extraCleanup?.();
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => {
          Object.values(mat).forEach((v) => v instanceof THREE.Texture && v.dispose());
          if (mat instanceof THREE.ShaderMaterial)
            Object.values(mat.uniforms).forEach((u) => u.value instanceof THREE.Texture && u.value.dispose());
          mat.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
