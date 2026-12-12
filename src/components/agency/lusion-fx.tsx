"use client";
/**
 * P4 · Studio Noir motion kit (DESIGN.md v2 §5), in the spirit of lusion.co, rebuilt from scratch.
 * Raw WebGL shader (no three.js dependency) with a Canvas 2D fallback; calms down under prefers-reduced-motion.
 * AudienceSpheres is the no-three.js fallback for <HeroSpheres>.
 *
 * - IntroLoader: black curtain with a rolling 000→100 counter and a bar, slides away once per session.
 * - AudienceSpheres: glossy spheres with simple physics. Each one is a creator's audience: they huddle and
 *   overlap (naive mix), then spring apart (optimised). The pointer pushes them around; click to toggle.
 * - LineReveal / Reveal: masked line-by-line headline rise and fade-up on scroll.
 * - RollingCounter: odometer-style number.
 */
import { useEffect, useRef, useState } from "react";

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const EASE = "cubic-bezier(.16,1,.3,1)";

/* ------------------------------------------------------------------ */
/* Intro loader                                                        */
/* ------------------------------------------------------------------ */
export function IntroLoader() {
  const [n, setN] = useState(0);
  const [phase, setPhase] = useState<"count" | "leave" | "gone">("count");

  useEffect(() => {
    if (sessionStorage.getItem("hs:lusion-intro") || reduced()) {
      const id = requestAnimationFrame(() => setPhase("gone"));
      return () => cancelAnimationFrame(id);
    }
    sessionStorage.setItem("hs:lusion-intro", "1");
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1600);
      // stepped, slightly irregular progress like a real asset loader
      setN(Math.min(100, Math.round(100 * (1 - Math.pow(1 - p, 2.2)) + (p < 1 ? Math.sin(t / 90) * 2 : 0))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setTimeout(() => setPhase("leave"), 250);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (phase !== "leave") return;
    const t = setTimeout(() => setPhase("gone"), 1000);
    return () => clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;
  const digits = String(Math.max(0, n)).padStart(3, "0").split("");
  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[100] bg-black text-white"
      style={{ transform: phase === "leave" ? "translateY(-100%)" : "none", transition: `transform 900ms ${EASE}` }}
    >
      <div className="absolute top-1/2 left-1/2 h-3 w-20 -translate-x-1/2 -translate-y-1/2 bg-white/20">
        <div className="h-full bg-white transition-[width] duration-100" style={{ width: `${n}%` }} />
      </div>
      <div className="absolute bottom-4 left-5 flex text-[clamp(64px,12vw,160px)] leading-[0.85] font-medium tracking-[-0.06em] tabular-nums">
        {digits.map((d, i) => (
          <span key={i} className="relative inline-block h-[0.85em] w-[0.62em] overflow-hidden">
            <span
              className="absolute left-0 flex flex-col"
              style={{ transform: `translateY(-${Number(d) * 10}%)`, transition: `transform 380ms ${EASE}` }}
            >
              {"0123456789".split("").map((k) => (
                <span key={k} className="h-[0.85em]">
                  {k}
                </span>
              ))}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Physics spheres                                                     */
/* ------------------------------------------------------------------ */
type Tone = "brand" | "chrome" | "ink";
const SPHERES: { r: number; tone: Tone; home: [number, number] }[] = [
  { r: 0.2, tone: "brand", home: [0.28, 0.3] },
  { r: 0.16, tone: "chrome", home: [0.74, 0.26] },
  { r: 0.13, tone: "ink", home: [0.3, 0.74] },
  { r: 0.11, tone: "brand", home: [0.76, 0.7] },
  { r: 0.08, tone: "chrome", home: [0.52, 0.52] },
  { r: 0.065, tone: "ink", home: [0.56, 0.12] },
  { r: 0.05, tone: "chrome", home: [0.14, 0.52] },
];

function brandRgb(el: HTMLElement): [number, number, number] {
  const probe = document.createElement("span");
  probe.style.color = "var(--brand)";
  el.appendChild(probe);
  const m = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g)?.map(Number) ?? [37, 99, 235];
  probe.remove();
  return [m[0], m[1], m[2]];
}

function paintSphere(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tone: Tone, brand: [number, number, number]) {
  const [br, bg, bb] = brand;
  // soft contact shadow
  const sh = ctx.createRadialGradient(x, y + r * 0.9, 0, x, y + r * 0.9, r * 1.2);
  sh.addColorStop(0, "rgba(0,0,0,0.55)");
  sh.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(x, y + r * 0.95, r * 1.1, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  if (tone === "brand") {
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.18, `rgb(${Math.min(255, br + 90)},${Math.min(255, bg + 90)},${Math.min(255, bb + 90)})`);
    g.addColorStop(0.55, `rgb(${br},${bg},${bb})`);
    g.addColorStop(1, `rgb(${br * 0.25},${bg * 0.25},${bb * 0.35})`);
  } else if (tone === "chrome") {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.3, "#E9EBF3");
    g.addColorStop(0.7, "#8E93A6");
    g.addColorStop(1, "#2A2C36");
  } else {
    g.addColorStop(0, "#9CA0B4");
    g.addColorStop(0.22, "#3A3D4C");
    g.addColorStop(0.7, "#121319");
    g.addColorStop(1, "#050507");
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // rim light from below (environment bounce) so dark spheres read on black
  const rim = ctx.createRadialGradient(x + r * 0.3, y + r * 0.55, r * 0.55, x, y, r);
  rim.addColorStop(0, "rgba(255,255,255,0)");
  rim.addColorStop(1, tone === "brand" ? `rgba(${br},${bg},${bb},0.55)` : "rgba(170,180,210,0.35)");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // specular hotspot
  const sp = ctx.createRadialGradient(x - r * 0.38, y - r * 0.42, 0, x - r * 0.38, y - r * 0.42, r * 0.28);
  sp.addColorStop(0, "rgba(255,255,255,0.9)");
  sp.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sp;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}


/* ------------------------------------------------------------------ */
/* WebGL: raymarched glossy metaballs (no three.js, ~2 KB of GLSL)     */
/* ------------------------------------------------------------------ */
const N_SPHERES = 7;
const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uK;
uniform vec4 uS[${N_SPHERES}];
uniform vec4 uC[${N_SPHERES}];

vec3 gCol; float gMetal; vec3 gGrad;

float map(vec3 p){
  float d = 1e5; vec3 col = vec3(0.); float metal = 0.; vec3 grad = vec3(0., 0., 1.);
  float k = max(uK, 1e-4);
  for (int i = 0; i < ${N_SPHERES}; i++) {
    vec4 s = uS[i];
    float wob = 0.006 * sin(p.x * 4. + uTime * 1.3 + float(i)) * sin(p.y * 3.5 - uTime * 1.1);
    float di = length(p - s.xyz) - s.w + wob;
    float h = clamp(0.5 + 0.5 * (d - di) / k, 0., 1.);
    d = mix(d, di, h) - k * h * (1. - h);
    col = mix(col, uC[i].rgb, h);
    metal = mix(metal, uC[i].a, h);
    grad = mix(grad, normalize(p - s.xyz), h);
  }
  gCol = col; gMetal = metal; gGrad = grad;
  return d;
}

// studio environment: dark floor, soft sky, two long softboxes
vec3 env(vec3 r){
  vec3 c = mix(vec3(0.015), vec3(0.16, 0.17, 0.2), smoothstep(-0.4, 0.8, r.y));
  c += vec3(1.) * smoothstep(0.82, 0.9, r.y) * (1. - smoothstep(0.2, 0.7, abs(r.x)));
  c += vec3(0.75, 0.8, 1.) * smoothstep(0.55, 0.7, r.x) * (1. - smoothstep(0.1, 0.5, abs(r.y - 0.15))) * 0.8;
  return c;
}

void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / (0.5 * min(uRes.x, uRes.y));
  vec3 ro = vec3(uv, 2.5);
  vec3 rd = vec3(0., 0., -1.);
  float t = 0.; float d = 1.;
  for (int i = 0; i < 140; i++) {
    d = map(ro + rd * t);
    if (abs(d) < 0.0002 || t > 5.) break;
    t += d * 0.8;
  }
  if (t > 4.9 || d > 0.03) { gl_FragColor = vec4(0.); return; }
  // land exactly on the surface (the smooth-union field is not an exact distance, so the
  // stop point varies per pixel and shows up as rings in the highlights otherwise)
  for (int j = 0; j < 6; j++) t += map(ro + rd * t);
  vec3 p = ro + rd * t;
  map(p);
  vec3 base = gCol; float metal = gMetal;
  // analytic normal from the blended sphere gradients: smoother than finite differences on mobile GPUs
  vec3 n = normalize(gGrad);
  vec3 l = normalize(vec3(-0.55, 0.75, 0.7));
  float dif = max(dot(n, l), 0.);
  float fre = pow(1. - max(dot(n, -rd), 0.), 3.);
  vec3 rf = reflect(rd, n);
  float spe = pow(max(dot(rf, l), 0.), 80.);
  vec3 refl = env(rf);
  vec3 col = base * (0.08 + 0.9 * dif) * (1. - metal);
  col += refl * mix(0.12 + 0.6 * fre, 0.95, metal) * mix(vec3(1.), base + 0.15, metal * 0.6);
  col += vec3(1.) * spe * 1.2;
  col += base * 0.35 * (1. - smoothstep(-0.9, -0.2, n.y)); // coloured bounce from below
  col = pow(col, vec3(0.4545));
  gl_FragColor = vec4(col, 1.);
}`;

function initGl(cv: HTMLCanvasElement) {
  const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: true });
  if (!gl) return null;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? "shader");
    return sh;
  };
  try {
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    return {
      gl,
      uRes: gl.getUniformLocation(prog, "uRes"),
      uTime: gl.getUniformLocation(prog, "uTime"),
      uK: gl.getUniformLocation(prog, "uK"),
      uS: gl.getUniformLocation(prog, "uS"),
      uC: gl.getUniformLocation(prog, "uC"),
    };
  } catch {
    return null;
  }
}

function toneColor(tone: Tone, brand: [number, number, number]): [number, number, number, number] {
  // linear-ish base colour + metalness
  if (tone === "brand") return [Math.pow(brand[0] / 255, 2.2), Math.pow(brand[1] / 255, 2.2), Math.pow(brand[2] / 255, 2.2), 0.15];
  if (tone === "chrome") return [0.8, 0.82, 0.88, 0.92];
  return [0.012, 0.013, 0.018, 0.35];
}

export function AudienceSpheres() {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [optimised, setOptimised] = useState(false);
  const optRef = useRef(false);
  const userToggled = useRef(0);

  useEffect(() => {
    optRef.current = optimised;
  }, [optimised]);

  // auto-toggle unless the user clicked recently
  useEffect(() => {
    const t = setInterval(() => {
      if (Date.now() - userToggled.current > 8000) setOptimised((o) => !o);
    }, 3600);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const el = wrap.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const brand = brandRgb(el);
    const glr = initGl(cv);
    const ctx = glr ? null : cv.getContext("2d");
    if (!glr && !ctx) return;
    const colors = new Float32Array(SPHERES.flatMap((sp) => toneColor(sp.tone, brand)));
    const spheres = new Float32Array(N_SPHERES * 4);
    let k = 0.28;
    const still = reduced();

    let W = 0;
    let H = 0;
    const dpr = Math.min(glr ? 1.5 : 2, window.devicePixelRatio || 1);
    const resize = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = `${W}px`;
      cv.style.height = `${H}px`;
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (glr) glr.gl.viewport(0, 0, cv.width, cv.height);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // bodies start just above the stage and drop in
    const bodies = SPHERES.map((s, i) => ({
      ...s,
      x: (0.5 + (i % 2 ? 0.08 : -0.08)) * W,
      y: -0.3 * H - i * 40,
      vx: 0,
      vy: 0,
    }));
    const mouse = { x: -9999, y: -9999, vx: 0, vy: 0, on: false };

    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      mouse.vx = nx - mouse.x;
      mouse.vy = ny - mouse.y;
      mouse.x = nx;
      mouse.y = ny;
      mouse.on = true;
    };
    const onLeave = () => {
      mouse.on = false;
      mouse.x = mouse.y = -9999;
    };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);

    let raf = 0;
    let last = performance.now();
    const step = (t: number) => {
      const dt = Math.min(2, (t - last) / 16.67);
      last = t;
      const S = Math.min(W, H);
      const opt = optRef.current;

      for (const b of bodies) {
        const r = b.r * S;
        // spring to target: naive = huddle near the centre, optimised = own home slot
        const tx = (opt ? b.home[0] : 0.5 + (b.home[0] - 0.5) * 0.22) * W;
        const ty = (opt ? b.home[1] : 0.5 + (b.home[1] - 0.5) * 0.22) * H;
        b.vx += (tx - b.x) * 0.0065 * dt;
        b.vy += (ty - b.y) * 0.0065 * dt;
        // pointer: push away, plus a little of the cursor's own momentum
        if (mouse.on) {
          const dx = b.x - mouse.x;
          const dy = b.y - mouse.y;
          const d = Math.hypot(dx, dy) || 1;
          const reach = r + S * 0.16;
          if (d < reach) {
            const f = (1 - d / reach) * 1.6 * dt;
            b.vx += (dx / d) * f + mouse.vx * 0.02;
            b.vy += (dy / d) * f + mouse.vy * 0.02;
          }
        }
        b.vx *= Math.pow(0.9, dt);
        b.vy *= Math.pow(0.9, dt);
      }
      // collisions: soft in the naive mix (audiences overlap), solid once optimised
      const solid = opt ? 1 : 0.18;
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const c = bodies[j];
          const ra = a.r * S;
          const rc = c.r * S;
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const d = Math.hypot(dx, dy) || 0.01;
          const overlap = ra + rc - d;
          if (overlap > 0) {
            const push = (overlap * solid * 0.5) / d;
            const ma = ra * ra;
            const mc = rc * rc;
            const wa = mc / (ma + mc);
            const wc = ma / (ma + mc);
            a.x -= dx * push * wa;
            a.y -= dy * push * wa;
            c.x += dx * push * wc;
            c.y += dy * push * wc;
          }
        }
      }
      for (const b of bodies) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
      }
      mouse.vx *= 0.8;
      mouse.vy *= 0.8;

      if (glr) {
        // naive mix: audiences melt into each other (big smooth-union); optimised: separate drops
        k += ((opt ? 0.015 : 0.3) - k) * 0.04 * dt;
        const half = S / 2;
        bodies.forEach((b, i) => {
          spheres[i * 4] = (b.x - W / 2) / half;
          spheres[i * 4 + 1] = -(b.y - H / 2) / half;
          spheres[i * 4 + 2] = 0;
          spheres[i * 4 + 3] = b.r * 2;
        });
        const { gl } = glr;
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(glr.uRes, cv.width, cv.height);
        gl.uniform1f(glr.uTime, t / 1000);
        gl.uniform1f(glr.uK, k);
        gl.uniform4fv(glr.uS, spheres);
        gl.uniform4fv(glr.uC, colors);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else if (ctx) {
        ctx.clearRect(0, 0, W, H);
        // draw back to front by y so lower spheres sit in front
        ctx.globalCompositeOperation = opt ? "source-over" : "lighten";
        [...bodies].sort((p, q) => p.y - q.y).forEach((b) => paintSphere(ctx, b.x, b.y, b.r * S, b.tone, brand));
        ctx.globalCompositeOperation = "source-over";
      }

      if (!still) raf = requestAnimationFrame(step);
    };
    if (still) {
      for (const b of bodies) {
        b.x = b.home[0] * W;
        b.y = b.home[1] * H;
      }
      step(performance.now());
    } else raf = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="relative w-full max-w-[520px]">
      <div
        ref={wrap}
        role="button"
        tabIndex={0}
        aria-label="Comută între mixul naiv și cel optimizat"
        onClick={() => {
          userToggled.current = Date.now();
          setOptimised((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            userToggled.current = Date.now();
            setOptimised((o) => !o);
          }
        }}
        className="relative aspect-square w-full cursor-pointer touch-none outline-none"
      >
        <canvas ref={canvas} className="absolute inset-0" />
      </div>
      <div className="mt-2 flex items-center justify-between font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/60 uppercase">
        <span>{optimised ? "● mix optimizat" : "○ mix naiv"} · click</span>
        <span className="tabular-nums">overlap {optimised ? "08" : "42"}%</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Text + scroll reveals                                               */
/* ------------------------------------------------------------------ */
export function LineReveal({
  lines,
  delay = 0,
  className,
  afterIntro = true,
}: {
  lines: React.ReactNode[];
  delay?: number;
  className?: string;
  /** wait for the agency intro curtain on a first visit (pages without the curtain pass false) */
  afterIntro?: boolean;
}) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    // wait for the intro curtain on first visit
    if (reduced()) {
      // prefers-reduced-motion: lines are shown in place, no rise
      const id = requestAnimationFrame(() => setOn(true));
      return () => cancelAnimationFrame(id);
    }
    const wait = !afterIntro || sessionStorage.getItem("hs:lusion-intro-done") ? 0 : 1900;
    if (afterIntro) sessionStorage.setItem("hs:lusion-intro-done", "1");
    const t = setTimeout(() => setOn(true), wait + delay);
    return () => clearTimeout(t);
  }, [delay, afterIntro]);
  return (
    <span className={className}>
      {lines.map((l, i) => (
        <span key={i} className="block overflow-hidden pb-[0.06em]">
          <span
            className="block motion-reduce:transform-none! motion-reduce:transition-none!"
            style={{
              transform: on ? "none" : "translateY(110%) rotate(3deg)",
              transformOrigin: "0 100%",
              transition: `transform 1100ms ${EASE} ${i * 110}ms`,
            }}
          >
            {l}
          </span>
        </span>
      ))}
    </span>
  );
}

export function Reveal({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      const id = requestAnimationFrame(() => setOn(true));
      return () => cancelAnimationFrame(id);
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={`${className ?? ""} motion-reduce:transform-none! motion-reduce:transition-none!`}
      style={{
        opacity: on ? 1 : 0,
        transform: on ? "none" : "translateY(48px) scale(0.98)",
        transition: `opacity 900ms ${EASE} ${delay}ms, transform 1100ms ${EASE} ${delay}ms`,
      }}
    >
      {children}
    </div>
  );
}

export function RollingCounter({ to, label }: { to: number; label: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (reduced()) {
      const id = requestAnimationFrame(() => setN(to));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now() + 1800;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.max(0, Math.min(1, (t - start) / 1400));
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return (
    <div className="flex flex-col">
      <span className="text-[clamp(48px,6vw,88px)] leading-none font-medium tracking-[-0.04em] tabular-nums">{String(n).padStart(3, "0")}</span>
      <span className="font-[family-name:var(--font-ls-mono)] text-[11px] tracking-[0.04em] text-white/60 uppercase">{label}</span>
    </div>
  );
}

/**
 * Thin brand-coloured thread behind the agency pages that draws itself as you scroll (hero → brief → graph → QA),
 * with a small glowing dot riding its tip. Plain JS on scroll (rAF-throttled), so it works in every browser
 * (CSS scroll timelines don't in Firefox / older Safari). `prefers-reduced-motion`: fully drawn, no dot.
 * The parent must be `isolate` so the `-z-10` layer sits above its black background and below the content.
 */
export function ScrollLine() {
  const path = useRef<SVGPathElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const p = path.current;
    const d = dot.current;
    if (!p || !d) return;
    const len = p.getTotalLength();
    if (reduced()) {
      p.style.strokeDashoffset = "0";
      d.style.display = "none";
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const t = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      p.style.strokeDashoffset = `${1 - t}`; // pathLength=1, so dash units are 0..1 at any viewport size
      const pt = p.getPointAtLength(len * t);
      d.style.left = `${pt.x}%`; // viewBox is 0..100 on both axes
      d.style.top = `${pt.y}%`;
      d.style.opacity = t > 0.005 && t < 0.995 ? "1" : "0";
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <svg className="h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">
        <path
          ref={path}
          pathLength={1}
          d="M70 0 C 20 20, 90 45, 40 60 S 30 90, 60 100"
          stroke="var(--brand)"
          strokeOpacity={0.35}
          strokeWidth={1.5}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          strokeDasharray="1"
          strokeDashoffset="1"
        />
      </svg>
      <span
        ref={dot}
        className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand opacity-0 shadow-[0_0_14px_4px_var(--brand)] transition-opacity duration-300"
      />
    </div>
  );
}
