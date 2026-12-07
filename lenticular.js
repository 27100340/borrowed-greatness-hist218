import * as THREE from './three.module.min.js';

// A lenticular print, built for real: a sheet of tiny ridges. The left slope of every
// ridge carries a strip of the old image, the right slope a strip of the new one.
// Which picture you get depends on where you stand.

const PAIRS = {
  transference: {
    aspect: 880 / 1100,
    a: 'David, Napoleon Crossing the Alps, 1801',
    b: 'Nawaz Sharif and Maryam Nawaz on a campaign billboard, Lahore, 2024. Photograph: Getty Images via CNBC',
  },
  guardianship: {
    aspect: 880 / 1100,
    a: 'Augustus of Primaporta, 1st century CE',
    b: 'Cover of the PML-N manifesto, 2018',
  },
  martyrdom: {
    aspect: 840 / 1120,
    a: 'Cortot, Marie Antoinette Supported by Religion, 1826, Chapelle Expiatoire',
    b: 'Benazir Bhutto among family leaders above Bilawal Bhutto Zardari, PPP manifesto, 2024',
  },
  tableau: {
    aspect: 1280 / 800,
    a: 'Leonardo da Vinci, The Last Supper, c. 1495–1498',
    b: 'Friday prayers at the Islamic Summit, Lahore, 1974. Photograph: Dawn / White Star Archives',
  },
};

const canvas = document.getElementById('lenti');
const caption = document.getElementById('lenti-caption');
const side = document.getElementById('lenti-side');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
camera.position.z = 8.6;
const loader = new THREE.TextureLoader();
const print = new THREE.Group();
scene.add(print);
let pair = PAIRS.transference;

function slopes(width, height, n, which) {
  const w = width / n, d = w / 2, pos = [], uv = [];
  for (let i = 0; i < n; i++) {
    const x0 = -width / 2 + i * w, xm = x0 + w / 2, x1 = x0 + w;
    const [xa, za, xb, zb] = which === 'a' ? [x0, 0, xm, d] : [xm, d, x1, 0];
    const u0 = i / n, u1 = (i + 1) / n, t = height / 2;
    pos.push(xa, -t, za, xb, -t, zb, xb, t, zb, xa, -t, za, xb, t, zb, xa, t, za);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function build(key) {
  pair = PAIRS[key];
  while (print.children.length) {
    const m = print.children.pop();
    m.geometry.dispose();
    if (m.material.map) m.material.map.dispose();
    m.material.dispose();
  }
  const landscape = pair.aspect > 1;
  const height = landscape ? 2.7 : 3.5, width = height * pair.aspect, n = Math.round(width * 30);
  ['a', 'b'].forEach((which) => {
    const tex = loader.load(`art/lent/${key}_${which}.jpg`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    print.add(new THREE.Mesh(slopes(width, height, n, which), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })));
  });
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width + 0.28, height + 0.28, 0.12), new THREE.MeshBasicMaterial({ color: 0xe2b24c }));
  frame.position.z = -0.07;
  const back = new THREE.Mesh(new THREE.BoxGeometry(width + 0.36, height + 0.36, 0.1), new THREE.MeshBasicMaterial({ color: 0x7a5a1c }));
  back.position.z = -0.1;
  print.add(frame, back);
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.position.z = w / h < 1 ? 11.5 : 8.6;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

// turning: pointer, touch drag, phone tilt, and a slow sway when left alone
const MAX = 0.95;
let target = 0, angle = 0, lastInput = -99, visible = false, shownSide = '';
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  target = -(((e.clientX - r.left) / r.width) * 2 - 1) * MAX;
  lastInput = performance.now() / 1000;
});
window.addEventListener('deviceorientation', (e) => {
  if (e.gamma == null || !visible) return;
  target = -THREE.MathUtils.clamp(e.gamma / 30, -1, 1) * MAX;
  lastInput = performance.now() / 1000;
});
canvas.addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  target = THREE.MathUtils.clamp(target + (e.key === 'ArrowLeft' ? 0.25 : -0.25), -MAX, MAX);
  lastInput = performance.now() / 1000 + 4;
});

document.querySelectorAll('input[name="lenti-pair"]').forEach((r) => r.addEventListener('change', () => { build(r.value); shownSide = ''; }));
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) resize(); }).observe(canvas);

let prev = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  if (!visible) return;
  const t = now / 1000;
  if (t - lastInput > 2.5) target = Math.sin(t * 0.55) * MAX;
  angle += (target - angle) * (1 - Math.exp(-dt * 5));
  print.rotation.y = angle;
  const s = angle > 0.3 ? 'a' : angle < -0.3 ? 'b' : 'both';
  if (s !== shownSide) {
    shownSide = s;
    side.textContent = s === 'a' ? 'Then' : s === 'b' ? 'Now' : 'Both at once';
    caption.textContent = s === 'a' ? pair.a : s === 'b' ? pair.b : 'From straight ahead the two images are woven into each other.';
  }
  renderer.render(scene, camera);
}
build('transference');
resize();
requestAnimationFrame(frame);
