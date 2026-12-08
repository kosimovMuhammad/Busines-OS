"use client";

import { useEffect, useRef } from "react";

// The "branch block" desk object from the design: four tiles on a plate built from the logo.
// Three paper blocks = branches (height ~ revenue), the indigo tile = the owner's single view.
const BRANCHES = [
  { key: "dushanbe", h: 0.078, x: -1, z: -1, mat: "paper", dot: false },
  { key: "khujand", h: 0.056, x: 1, z: -1, mat: "paper", dot: true },
  { key: "bokhtar", h: 0.034, x: -1, z: 1, mat: "paper", dot: false },
  { key: "all", h: 0.022, x: 1, z: 1, mat: "indigo", dot: false },
] as const;

export function HeroObject({ title }: { title: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const THREE = await import("three");
      if (disposed) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let renderer: import("three").WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      } catch {
        return; // no WebGL: the composition still reads without the object
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      el.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 10);
      camera.position.set(0.4, 0.33, 0.48);
      camera.lookAt(0, 0.03, 0);

      scene.add(new THREE.HemisphereLight(0xffffff, 0xe4e1da, 1.6));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(-0.4, 0.9, 0.35);
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.radius = 6;
      Object.assign(key.shadow.camera, { left: -0.3, right: 0.3, top: 0.3, bottom: -0.3, near: 0.1, far: 2 });
      key.shadow.bias = -0.0005;
      scene.add(key);
      const fill = new THREE.DirectionalLight(0xffffff, 0.6);
      fill.position.set(0.6, 0.3, -0.2);
      scene.add(fill);

      const ground = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShadowMaterial({ opacity: 0.09 }));
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      scene.add(ground);

      const M = {
        paper: new THREE.MeshStandardMaterial({ color: 0xfbfaf7, roughness: 0.78, metalness: 0 }),
        stone: new THREE.MeshStandardMaterial({ color: 0xe4e1da, roughness: 0.92, metalness: 0 }),
        ink: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6, metalness: 0 }),
        indigo: new THREE.MeshStandardMaterial({ color: 0x2a30b0, roughness: 0.6, metalness: 0 }),
        persimmon: new THREE.MeshStandardMaterial({ color: 0xe2552e, roughness: 0.4, emissive: 0xe2552e, emissiveIntensity: 0.25 }),
      };

      const slab = (w: number, h: number, d: number, r: number, mat: import("three").Material) => {
        const b = Math.min(0.0025, h / 4);
        const x = -w / 2 + b, y = -d / 2 + b, W = w - 2 * b, D = d - 2 * b, R = Math.max(0.0005, r - b);
        const s = new THREE.Shape();
        s.moveTo(x + R, y); s.lineTo(x + W - R, y); s.quadraticCurveTo(x + W, y, x + W, y + R);
        s.lineTo(x + W, y + D - R); s.quadraticCurveTo(x + W, y + D, x + W - R, y + D);
        s.lineTo(x + R, y + D); s.quadraticCurveTo(x, y + D, x, y + D - R);
        s.lineTo(x, y + R); s.quadraticCurveTo(x, y, x + R, y);
        const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0002, h - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 10 });
        g.rotateX(-Math.PI / 2);
        g.translate(0, b, 0);
        g.computeVertexNormals();
        const m = new THREE.Mesh(g, mat);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };

      const root = new THREE.Group();
      const PLATE = 0.014, TILE = 0.104, PITCH = 0.0595;
      root.add(slab(0.27, PLATE, 0.27, 0.014, M.stone));
      const blocks: { group: import("three").Group; dot: import("three").Mesh | null }[] = [];
      for (const b of BRANCHES) {
        const g = new THREE.Group();
        g.position.set(b.x * PITCH, PLATE + 0.001, b.z * PITCH);
        const body = slab(TILE - 0.002, b.h, TILE - 0.002, 0.008, M[b.mat]);
        body.position.y = 0.0035;
        g.add(slab(TILE, 0.003, TILE, 0.008, M.ink), body);
        let dot: import("three").Mesh | null = null;
        if (b.dot) {
          dot = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 32, 16), M.persimmon);
          dot.position.set(TILE / 2 - 0.018, 0.0035 + b.h + 0.0065, -TILE / 2 + 0.018);
          dot.castShadow = true;
          g.add(dot);
        }
        root.add(g);
        blocks.push({ group: g, dot });
      }
      root.rotation.y = -0.35;
      scene.add(root);

      const resize = () => {
        const w = el.clientWidth || 360, h = el.clientHeight || 340;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(el);

      let visible = true;
      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
      io.observe(el);

      // Blocks rise one after another, then the object turns slowly and the signal dot breathes.
      const ease = (t: number) => 1 - Math.pow(1 - t, 3);
      const t0 = performance.now();
      let raf = 0;
      const frame = (now: number) => {
        const t = (now - t0) / 1000;
        blocks.forEach((b, i) => {
          const p = reduce ? 1 : ease(Math.min(1, Math.max(0, (t - 0.15 * i) / 0.7)));
          b.group.scale.y = Math.max(0.001, p);
          if (b.dot) b.dot.scale.setScalar(reduce ? 1 : 0.85 + 0.15 * Math.sin(t * 3));
        });
        if (!reduce) root.rotation.y = -0.35 + Math.sin(t * 0.25) * 0.12;
        if (visible) renderer.render(scene, camera);
        if (!reduce || t < 0.1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);

      cleanup = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        scene.traverse((o) => {
          const mesh = o as import("three").Mesh;
          mesh.geometry?.dispose?.();
        });
        Object.values(M).forEach((m) => m.dispose());
        renderer.dispose();
        renderer.domElement.remove();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return <div ref={host} className="hero-object" role="img" aria-label={title} />;
}
