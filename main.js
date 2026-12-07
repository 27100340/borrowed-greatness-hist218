import * as THREE from './three.module.min.js';
import { audio } from './audio.js';

// ---------- palette ----------
const NIGHT = 0x062218, STONE = 0x24503f, GILT = 0xe2b24c, MARBLE = 0xefe9dc, ROCK = 0x163a2d;
const cStone = new THREE.Color(STONE), cGilt = new THREE.Color(GILT);

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(NIGHT);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(NIGHT, 14, 58);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

scene.add(new THREE.HemisphereLight(0xcfe3d6, 0x04140e, 0.9));
const key = new THREE.DirectionalLight(MARBLE, 0.8);
key.position.set(-4, 8, 6);
scene.add(key);

const SPACING = 90;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(900, 240),
  new THREE.MeshStandardMaterial({ color: 0x08301f, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.x = SPACING * 2.5;
scene.add(ground);

// ---------- helpers ----------
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,225,150,0.9)');
  grad.addColorStop(0.3, 'rgba(226,178,76,0.35)');
  grad.addColorStop(1, 'rgba(226,178,76,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
})();

function makeGlow(scale) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0,
  }));
  s.scale.setScalar(scale);
  return s;
}

// One mould for every figure in the piece.
const PROFILE = [[0, 0], [0.62, 0], [0.6, 0.08], [0.5, 0.5], [0.4, 1.3], [0.36, 1.75], [0.5, 1.95],
  [0.52, 2.08], [0.3, 2.2], [0.13, 2.28], [0.13, 2.42]];
const bodyGeo = new THREE.LatheGeometry(PROFILE.map(([r, y]) => new THREE.Vector2(r, y)), 32);
const headGeo = new THREE.SphereGeometry(0.3, 28, 20);
const HEAD_Y = 2.66;

function makeFigure(scale = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.75, emissive: GILT, emissiveIntensity: 0 });
  const body = new THREE.Mesh(bodyGeo, mat);
  const head = new THREE.Mesh(headGeo, mat);
  head.position.y = HEAD_Y;
  const glow = makeGlow(5.5);
  glow.position.y = 1.7;
  g.add(body, head, glow);
  g.scale.setScalar(scale);
  g.userData = { mat, glow, lit: 0 };
  return g;
}
function setLit(fig, v) {
  const { mat, glow } = fig.userData;
  fig.userData.lit = v;
  mat.emissiveIntensity = v * 0.55;
  mat.color.copy(cStone).lerp(cGilt, v * 0.7);
  glow.material.opacity = v * 0.55;
}

function makePlinth(w, h) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, w),
    new THREE.MeshStandardMaterial({ color: 0xb9c2b4, roughness: 0.9 })
  );
  m.position.y = h / 2;
  return m;
}

function makeStation(i) {
  const g = new THREE.Group();
  g.position.x = i * SPACING;
  scene.add(g);
  return g;
}

// ---------- hero and finale: the figure before the sunburst ----------
function makeSunFigure(station) {
  const g = makeStation(station);
  g.add(makePlinth(2.2, 0.6));
  const fig = makeFigure(1.5);
  fig.position.y = 0.6;
  g.add(fig);

  const sun = new THREE.Group();
  sun.position.set(0, 0.6 + HEAD_Y * 1.5, -3.5);
  const sunMat = new THREE.MeshBasicMaterial({ color: GILT, side: THREE.DoubleSide, transparent: true });
  sun.add(new THREE.Mesh(new THREE.CircleGeometry(1.75, 64), sunMat));
  const N = 40, verts = [];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2, dw = (Math.PI / N) * 0.5;
    const r0 = 2.0, r1 = k % 2 ? 3.6 : 5.6;
    verts.push(Math.cos(a - dw) * r0, Math.sin(a - dw) * r0, 0,
      Math.cos(a + dw) * r0, Math.sin(a + dw) * r0, 0,
      Math.cos(a) * r1, Math.sin(a) * r1, 0);
  }
  const rayGeo = new THREE.BufferGeometry();
  rayGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const rays = new THREE.Mesh(rayGeo, sunMat);
  sun.add(rays);
  const glow = makeGlow(22);
  glow.position.z = -0.5;
  sun.add(glow);
  g.add(sun);

  const front = new THREE.PointLight(MARBLE, 0, 40, 1.4);
  front.position.set(3.5, 6.5, 7);
  g.add(front);

  return {
    update(t, off, sx = 0, dt = 0.016) {
      sun.position.x = lerp(sun.position.x, sx, 1 - Math.exp(-dt * 4));
      rays.rotation.z = t * 0.04;
      sunMat.opacity = 1 - off;
      glow.material.opacity = 0.75 * (1 - off);
      sun.scale.setScalar(1 - off * 0.25);
      front.intensity = off * 60;
    },
  };
}

// ---------- 1. transference: light handed down the mountain ----------
function makeNameTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  const draw = (text) => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    if (text) {
      let size = 150;
      const spaced = text.split('').join(' ');
      do { g.font = `600 ${size}px "Bodoni Moda", Didot, Georgia, serif`; size -= 6; }
      while (g.measureText(spaced).width > 960 && size > 40);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(spaced, 512, 138);
    }
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

function makeTransference() {
  const g = makeStation(1);
  const names = ['', 'BONAPARTE', 'KAROLVS MAGNVS', 'HANNIBAL'];
  const figs = [], labels = [], heads = [];
  for (let i = 0; i < 4; i++) {
    const s = 1 + i * 0.45, y = 0.9 + i * 1.3, x = i * 2.7 - 3.4, z = -i * 4.5;
    const rock = new THREE.Group();
    rock.position.set(x, 0, z);
    rock.rotation.y = [0.12, -0.08, 0.1, -0.05][i];
    const h = y, w = 3.3 + i * 0.9;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), new THREE.MeshStandardMaterial({ color: ROCK, roughness: 1, flatShading: true }));
    box.position.y = y - h / 2;
    rock.add(box);
    const nt = makeNameTexture();
    nt.draw(names[i]);
    const lw = Math.min(w - 0.4, 3.6);
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(lw, lw / 4),
      new THREE.MeshBasicMaterial({ map: nt.tex, transparent: true, color: 0x0a2219 })
    );
    label.position.set(0, y - 0.47, 1.52);
    rock.add(label);
    labels.push({ mesh: label, nt });
    const fig = makeFigure(s);
    fig.position.y = y;
    rock.add(fig);
    figs.push(fig);
    heads.push(new THREE.Vector3(x, fig.position.y + HEAD_Y * s, z));
    g.add(rock);
  }
  const curve = new THREE.CatmullRomCurve3([heads[3], heads[2], heads[1], heads[0]]);
  const N = 260, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) seeds.push([Math.random(), Math.random() * 6.28, Math.random() * 0.35 + 0.05, Math.random() * 6.28]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffdf96, size: 0.1, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  pts.frustumCulled = false;
  g.add(pts);
  const starts = [0.62, 0.36, 0.1, -1];
  const v = new THREE.Vector3(), dim = new THREE.Color(0x0a2219);

  document.fonts && document.fonts.ready.then(() => labels.forEach((l, i) => l.nt.draw(names[i])));
  const input = document.getElementById('carve');
  input.addEventListener('input', () => {
    names[0] = input.value.toUpperCase().replace(/U/g, 'V').trim();
    labels[0].nt.draw(names[0]);
  });

  return {
    update(p, t) {
      for (let i = 0; i < 4; i++) {
        const lit = smooth(starts[i], starts[i] + 0.24, p);
        setLit(figs[i], lit * (i === 0 ? 0.9 : 1));
        labels[i].mesh.material.color.copy(dim).lerp(cGilt, lit);
      }
      const reach = clamp01(p * 1.2);
      for (let i = 0; i < N; i++) {
        const sd = seeds[i], s = (t * 0.07 + sd[0]) % 1;
        if (s > reach) { pos[i * 3 + 1] = -99; continue; }
        curve.getPoint(s, v);
        pos[i * 3] = v.x + Math.cos(sd[1] + t * 0.6) * sd[2];
        pos[i * 3 + 1] = v.y + Math.sin(sd[3] + t * 0.8) * sd[2];
        pos[i * 3 + 2] = v.z + Math.sin(sd[1] + t * 0.5) * sd[2];
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- 2. guardianship: the closing ring ----------
function makeGuardianship() {
  const g = makeStation(2);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 2, 20), new THREE.MeshStandardMaterial({ color: 0xb9c2b4, roughness: 0.9 }));
  col.position.y = 1;
  g.add(col);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffe7ab }));
  flame.position.y = 2.5;
  g.add(flame);
  const glow = makeGlow(9);
  glow.position.y = 2.5;
  glow.material.opacity = 0.9;
  g.add(glow);
  const light = new THREE.PointLight(GILT, 70, 30, 1.6);
  light.position.y = 2.5;
  g.add(light);
  const figs = [], K = 9;
  for (let i = 0; i < K; i++) { const f = makeFigure(1.45); g.add(f); figs.push(f); }
  return {
    update(p, t) {
      const r = lerp(5.6, 2.45, smooth(0.05, 0.9, p));
      for (let i = 0; i < K; i++) {
        const a = (i / K) * Math.PI * 2;
        figs[i].position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
      const fl = 1 + Math.sin(t * 7) * 0.04 + Math.sin(t * 13) * 0.03;
      flame.scale.setScalar(fl);
      glow.scale.setScalar(9 * fl);
    },
  };
}

// ---------- 3. martyrdom: the figure becomes a halo ----------
function makeMartyrdom() {
  const g = makeStation(3);
  const PH = 1.3, S = 1.5;
  g.add(makePlinth(2.2, PH));
  const martyr = makeFigure(S);
  martyr.position.y = PH;
  martyr.userData.mat.transparent = true;
  g.add(martyr);
  const successors = [[-2.3, 2.6], [2.3, 2.6], [-4.1, 1.3], [4.1, 1.3]].map(([x, z]) => {
    const f = makeFigure(1); f.position.set(x, 0, z); g.add(f); return f;
  });
  const halo = new THREE.PointLight(GILT, 0, 30, 1.5);
  halo.position.set(0, 5.6, 1.6);
  g.add(halo);

  const N = 3400, start = new Float32Array(N * 3), pos = new Float32Array(N * 3), meta = [];
  for (let i = 0; i < N; i++) {
    let x, y, z;
    if (i < N * 0.8) {
      const k = 1 + Math.floor(Math.random() * (PROFILE.length - 2)), u = Math.random(), a = Math.random() * 6.283;
      const r = lerp(PROFILE[k][0], PROFILE[k + 1][0], u);
      y = lerp(PROFILE[k][1], PROFILE[k + 1][1], u);
      x = Math.cos(a) * r; z = Math.sin(a) * r;
    } else {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u) * 0.3;
      x = Math.cos(a) * q; y = HEAD_Y + u * 0.3; z = Math.sin(a) * q;
    }
    start[i * 3] = x * S; start[i * 3 + 1] = PH + y * S; start[i * 3 + 2] = z * S;
    meta.push({
      delay: (1 - (y / 3)) * 0.3 + Math.random() * 0.15, // the head goes last
      ang: Math.random() * 6.283, rr: 1 + (Math.random() - 0.5) * 0.14, dy: (Math.random() - 0.5) * 0.22,
      nx: Math.random() - 0.5, nz: Math.random() - 0.5,
    });
  }
  pos.set(start);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffdf96, size: 0.075, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  g.add(pts);

  return {
    update(p, t) {
      const gone = smooth(0.04, 0.3, p);
      setLit(martyr, 1 - gone * 0.2);
      martyr.userData.mat.opacity = 1 - gone;
      martyr.userData.glow.material.opacity = 0.55 * (1 - gone);
      martyr.visible = gone < 0.995;
      mat.opacity = smooth(0.02, 0.12, p) * 0.95;
      for (let i = 0; i < N; i++) {
        const m = meta[i];
        let e = clamp01((p - 0.08 - m.delay * 0.7) / 0.42);
        e = e * e * (3 - 2 * e);
        const a = m.ang + t * 0.12;
        const tx = Math.cos(a) * 4.3 * m.rr, ty = 5.9 + m.dy + Math.sin(a) * 0.75, tz = 1.6 + Math.sin(a) * 1.6 * m.rr;
        const arc = Math.sin(e * Math.PI);
        pos[i * 3] = lerp(start[i * 3], tx, e) + m.nx * arc * 2.2;
        pos[i * 3 + 1] = lerp(start[i * 3 + 1], ty, e) + arc * 1.6;
        pos[i * 3 + 2] = lerp(start[i * 3 + 2], tz, e) + m.nz * arc * 2.2;
      }
      geo.attributes.position.needsUpdate = true;
      const inherit = smooth(0.62, 0.97, p);
      successors.forEach((f) => setLit(f, inherit * 0.85));
      halo.intensity = inherit * 30;
    },
  };
}

// ---------- 4. the communal tableau: the centre is drawn ----------
function makeTableau() {
  const g = makeStation(4);
  const K = 13, figs = [];
  for (let i = 0; i < K; i++) {
    const f = makeFigure(1); f.position.set((i - 6) * 1.35, 0, 0); g.add(f); figs.push(f);
  }
  const table = new THREE.Mesh(new THREE.BoxGeometry(19, 1.05, 1.3), new THREE.MeshStandardMaterial({ color: 0xcfd6c9, roughness: 0.95 }));
  table.position.set(0, 0.525, 1.15);
  g.add(table);

  const src = [];
  const X = 11.5, Y0 = -0.4, Y1 = 8.2, Z = 3;
  for (let i = 0; i <= 8; i++) { const x = lerp(-X, X, i / 8); src.push([x, Y1, Z]); if (i % 2 === 0) src.push([x, Y0, Z + 2]); }
  for (let i = 1; i < 5; i++) { const y = lerp(Y0, Y1, i / 5); src.push([-X, y, Z], [X, y, Z]); }
  const lp = new Float32Array(src.length * 6);
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ color: GILT, transparent: true, opacity: 0.5 }));
  lines.frustumCulled = false;
  g.add(lines);

  let vx = 0, lastC = 6;
  const v = new THREE.Vector3();
  return {
    group: g,
    update(p, t, dt, pointer, active) {
      let c = 6;
      if (active) {
        if (pointer.fresh) {
          let best = 9;
          for (let i = 0; i < K; i++) {
            figs[i].getWorldPosition(v); v.y += HEAD_Y; v.project(camera);
            const d = Math.abs(v.x - pointer.vx);
            if (d < best) { best = d; c = i; }
          }
        } else if (p > 0.15) {
          c = Math.round(6 + 6 * Math.sin((t - 2) * 0.32) * smooth(0.15, 0.4, p));
        }
      }
      if (c !== lastC) { lastC = c; if (active) audio.ping(c); }
      const k = 1 - Math.exp(-dt * 5);
      vx = lerp(vx, (c - 6) * 1.35, k);
      for (let i = 0; i < K; i++) setLit(figs[i], lerp(figs[i].userData.lit, i === c ? 1 : 0, k));
      for (let i = 0; i < src.length; i++) {
        lp.set(src[i], i * 6);
        lp[i * 6 + 3] = vx; lp[i * 6 + 4] = HEAD_Y; lp[i * 6 + 5] = -0.35;
      }
      lgeo.attributes.position.needsUpdate = true;
      lines.material.opacity = 0.5 * smooth(0, 0.12, p);
    },
  };
}

const hero = makeSunFigure(0);
const transference = makeTransference();
const guardianship = makeGuardianship();
const martyrdom = makeMartyrdom();
const tableau = makeTableau();
const finale = makeSunFigure(5);

// ---------- camera path ----------
const cams = [
  () => ({ pos: [0, 3.9, 13], look: [0, 3.6, 0] }),
  (p) => ({ pos: [-2 + p * 1.5, 3.6, 12.5 - p * 1.2], look: [1.4, 3.1, -5] }),
  (p, t) => { const a = 1.1 + p * 1.5 + t * 0.03 - orbit; return { pos: [Math.cos(a) * lerp(15, 11.5, p), lerp(4.6, 2.9, p), Math.sin(a) * lerp(15, 11.5, p)], look: [0, 2.3, 0] }; },
  (p) => ({ pos: [0, 4.2, 16.5 - p], look: [0, 3.6, 0] }),
  () => ({ pos: [0, 3.4, 17], look: [0, 2.2, 0] }),
  () => ({ pos: [0, 3.9, 12], look: [0, 3.5, 0] }),
];
// where the scene sits in the frame: [shift right, shift up] as a fraction of the viewport
const offsetFor = { left: [0.2, 0], right: [-0.2, 0], bottom: [0, 0.2] };
const MOBILE_OFFSET = [0, 0.2];

const sections = [...document.querySelectorAll('.station')];
const sides = sections.map((s) => s.dataset.side);
let W = 1, H = 1, mobile = false;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  mobile = W <= 860;
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  const base = Math.tan(THREE.MathUtils.degToRad(20));
  camera.fov = W / H < 1.1 ? Math.min(72, THREE.MathUtils.radToDeg(2 * Math.atan((base * 1.1) / (W / H)))) : 40;
  tableau.group.scale.setScalar(Math.min(1, Math.max(0.42, (W / H) / 1.55)));
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const pointer = { x: 0, y: 0, vx: 0, last: -99, fresh: false };
let orbit = 0, lastCur = 0;
window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / W) * 2 - 1;
  pointer.y = -((e.clientY / H) * 2 - 1);
  pointer.last = performance.now() / 1000;
});

// hold to take the light away
let holding = false, off = 0;
const holdBtn = document.getElementById('hold');
const setHold = (v) => { holding = v; holdBtn.classList.toggle('held', v); holdBtn.textContent = v ? 'This is who was standing there' : 'Hold to take the light away'; };
holdBtn.addEventListener('pointerdown', (e) => { holdBtn.setPointerCapture(e.pointerId); setHold(true); });
['pointerup', 'pointercancel', 'blur'].forEach((ev) => holdBtn.addEventListener(ev, () => setHold(false)));
holdBtn.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setHold(true); } });
holdBtn.addEventListener('keyup', () => setHold(false));
holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());

const soundBtn = document.getElementById('sound');
soundBtn.addEventListener('click', () => {
  const on = audio.toggle();
  soundBtn.setAttribute('aria-pressed', on);
  soundBtn.textContent = on ? 'Mute the music' : 'Play the music';
});
window.addEventListener('detail-found', () => audio.ping(Math.floor(Math.random() * 7)));

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const tPos = new THREE.Vector3(), tLook = new THREE.Vector3(), a3 = new THREE.Vector3(), b3 = new THREE.Vector3();
let offX = 0, offY = 0, first = true, prev = performance.now();

function pose(i, p, t, outPos, outLook) {
  const c = cams[i](p, t);
  outPos.set(c.pos[0] + i * SPACING, c.pos[1], c.pos[2]);
  outLook.set(c.look[0] + i * SPACING, c.look[1], c.look[2]);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  const t = now / 1000;
  const y = window.scrollY;

  // which station, how far through it, and how far into the move to the next
  let cur = sections.length - 1, p = 1, trans = 0;
  for (let i = 0; i < sections.length; i++) {
    const top = sections[i].offsetTop, h = sections[i].offsetHeight;
    if (y < top + h || i === sections.length - 1) {
      cur = i;
      p = clamp01((y - top) / Math.max(1, h - H));
      trans = i < sections.length - 1 ? smooth(0, 1, (y - (top + h - H)) / H) : 0;
      break;
    }
  }
  const prog = (i) => (i < cur ? 1 : i > cur ? 0 : p);

  pointer.fresh = t - pointer.last < 2.5;
  pointer.vx = pointer.x; // corrected for view offset below

  const sunX = cur === 0 && pointer.fresh && !mobile ? THREE.MathUtils.clamp((pointer.x - offX * 2) * 11, -7, 7) : 0;
  hero.update(t, 0, sunX, dt);
  orbit = lerp(orbit, cur === 2 ? pointer.x * 0.9 : 0, 1 - Math.exp(-dt * 3));
  transference.update(prog(1), t);
  guardianship.update(prog(2), t);
  martyrdom.update(prog(3), t);
  off = lerp(off, holding ? 1 : 0, 1 - Math.exp(-dt * (holding ? 2.2 : 3.5)));
  finale.update(t, off);

  pose(cur, p, t, tPos, tLook);
  let so = mobile ? MOBILE_OFFSET : offsetFor[sides[cur]];
  let ox = so[0], oy = so[1];
  if (trans > 0) {
    pose(cur + 1, 0, t, a3, b3);
    tPos.lerp(a3, trans); tLook.lerp(b3, trans);
    const no = mobile ? MOBILE_OFFSET : offsetFor[sides[cur + 1]];
    ox = lerp(ox, no[0], trans); oy = lerp(oy, no[1], trans);
  }
  if (!reduced && cur !== 4) { tPos.x += pointer.x * 0.35; tPos.y += pointer.y * 0.2; }

  const k = first || reduced ? 1 : 1 - Math.exp(-dt * 6);
  camPos.lerp(tPos, k); camLook.lerp(tLook, k);
  offX = lerp(offX, ox, k); offY = lerp(offY, oy, k);
  first = false;
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  camera.setViewOffset(W, H, -offX * W, offY * H, W, H);
  camera.updateMatrixWorld();

  // pointer position in the un-shifted view, so picking lines up with what is drawn
  pointer.vx = pointer.x - offX * 2;
  tableau.update(prog(4), t, dt, pointer, cur === 4 && trans < 0.5);

  // the score follows the light
  const score = (i, q) => {
    if (i === 1) return [0.22 + 0.73 * smooth(0.5, 0.9, q), 0];
    if (i === 2) return [0.7, smooth(0.05, 0.9, q)];
    if (i === 3) return [q < 0.45 ? lerp(0.75, 0.06, smooth(0.04, 0.3, q)) : lerp(0.06, 0.95, smooth(0.6, 0.97, q)), 0];
    if (i === 4) return [0.5, 0];
    if (i === 5) return [0.95 * (1 - off), 0];
    return [0.6, 0];
  };
  let [gr, mu] = score(cur, p);
  if (trans > 0) { const n = score(cur + 1, 0); gr = lerp(gr, n[0], trans); mu = lerp(mu, n[1], trans); }
  const last = sections[sections.length - 1];
  if (y > last.offsetTop + last.offsetHeight - H * 0.5) gr = Math.min(gr, 0.3);
  audio.set(gr, mu);
  const shown = trans > 0.5 ? cur + 1 : cur;
  if (shown !== lastCur) { lastCur = shown; audio.hit(); }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
