// Two things that sit on top of the 3D piece:
// 1. a looking glass for the real artworks, with details to find
// 2. a banner maker that borrows greatness for any name

const ART = {
  napoleon: {
    src: 'art/napoleon.jpg',
    title: 'Jacques-Louis David, Napoleon Crossing the Alps, 1801',
    spots: [
      { x: 14, y: 92, name: 'The carved rocks', note: 'BONAPARTE, and beneath it ANNIBAL and KAROLVS MAGNVS IMP. Hannibal and Charlemagne crossed these mountains before him, and the painting writes its hero into their line. We missed this until we studied a high-resolution image.' },
      { x: 48, y: 11, name: 'The pointing hand', note: 'He points up and over the pass, the way others have already gone. The gesture says follow me, and it also says I am following them.' },
      { x: 63, y: 19, name: 'The calm face', note: 'Napoleon wanted to be shown calm on a fiery horse. He did not sit for the portrait, and he made the real crossing on a mule.' },
      { x: 33, y: 73, name: 'The army', note: 'Soldiers drag a cannon uphill, small enough to fit beneath the horse. Scale tells you who matters.' },
    ],
  },
  augustus: {
    src: 'art/augustus.jpg',
    title: 'Augustus of Primaporta, 1st century CE, Vatican Museums',
    spots: [
      { x: 17, y: 8, name: 'The raised arm', note: 'An orator’s gesture. He is shown addressing and persuading, as a servant of the Republic would, not commanding as a king.' },
      { x: 60, y: 30, name: 'The breastplate', note: 'At its centre a Parthian hands back Roman standards lost by an earlier general. Augustus appears as the man who recovered what Rome had lost.' },
      { x: 44, y: 78, name: 'Cupid on a dolphin', note: 'Cupid is the son of Venus, and the Julian family claimed descent from her. Even this statue borrows: its authority comes from a goddess.' },
      { x: 72, y: 93, name: 'The bare feet', note: 'A general would wear boots. Bare feet belong to statues of gods and heroes.' },
    ],
  },
  antoinette: {
    src: 'art/antoinette.jpg',
    title: 'Jacques-Louis David, Marie Antoinette on the Way to the Guillotine, 1793',
    spots: [
      { x: 65, y: 17, name: 'The face', note: 'A hard profile and a thin, downturned mouth. David voted for the king’s death. He is not mourning her.' },
      { x: 78, y: 8, name: 'The cap', note: 'Hair cropped for the blade under a plain cap. Nothing in the drawing says queen.' },
      { x: 88, y: 55, name: 'The hands', note: 'Tied behind her back. She is a prisoner in a cart, drawn as she passed.' },
      { x: 24, y: 30, name: 'The empty page', note: 'No crowd, no halo, no sorrow. The sacrifice was added decades later, in works like Cortot’s marble in the Chapelle Expiatoire. This is why we had to change Poster 2.' },
    ],
  },
  supper: {
    src: 'art/supper.jpg',
    title: 'Leonardo da Vinci, The Last Supper, c. 1495–1498',
    spots: [
      { x: 50.5, y: 47, name: 'The vanishing point', note: 'Every line of the room meets here, at Christ’s head. The architecture points at him.' },
      { x: 50, y: 35, name: 'The window', note: 'Daylight frames his head from behind. Leonardo builds a halo out of a window.' },
      { x: 38, y: 9, name: 'The ceiling', note: 'Follow the beams downward. They all aim at the same place.' },
      { x: 20, y: 52, name: 'The groups of three', note: 'The apostles break into knots of three, each one reacting. Only the centre is still.' },
    ],
  },
};

// ---------- looking glass ----------
const look = document.getElementById('look');
const wrap = look.querySelector('.look-art');
const img = look.querySelector('img');
const lens = look.querySelector('.lens');
const notes = look.querySelector('.look-notes ol');
const count = look.querySelector('.look-count');
const titleEl = look.querySelector('.look-title');
const ZOOM = 2.4;
let current = null, found = new Set(), opener = null;

function openLook(key, from) {
  current = ART[key]; found = new Set(); opener = from;
  img.src = current.src; img.alt = current.title;
  lens.style.backgroundImage = `url(${current.src})`;
  titleEl.textContent = current.title;
  notes.innerHTML = '';
  wrap.querySelectorAll('.spot').forEach((s) => s.remove());
  current.spots.forEach((s, i) => {
    const b = document.createElement('button');
    b.className = 'spot'; b.type = 'button';
    b.style.left = s.x + '%'; b.style.top = s.y + '%';
    b.setAttribute('aria-label', s.name);
    b.addEventListener('focus', () => reveal(i));
    b.addEventListener('click', () => reveal(i));
    wrap.appendChild(b);
  });
  updateCount();
  look.hidden = false;
  document.body.classList.add('looking');
  look.querySelector('.look-close').focus();
}
function closeLook() {
  look.hidden = true;
  document.body.classList.remove('looking');
  if (opener) opener.focus();
}
function updateCount() {
  const n = current.spots.length;
  count.textContent = found.size === n
    ? `All ${n} details found.`
    : `Move over the artwork and look closely. ${found.size} of ${n} details found.`;
}
function reveal(i) {
  if (found.has(i)) return;
  found.add(i);
  wrap.querySelectorAll('.spot')[i].classList.add('found');
  const li = document.createElement('li');
  const s = current.spots[i];
  li.innerHTML = '<strong></strong><span></span>';
  li.firstChild.textContent = s.name;
  li.lastChild.textContent = s.note;
  notes.prepend(li);
  updateCount();
  window.dispatchEvent(new CustomEvent('detail-found'));
}
wrap.addEventListener('pointermove', (e) => {
  const r = img.getBoundingClientRect();
  const x = e.clientX - r.left, y = e.clientY - r.top;
  if (x < 0 || y < 0 || x > r.width || y > r.height) { lens.style.opacity = 0; return; }
  const L = lens.offsetWidth;
  lens.style.opacity = 1;
  lens.style.left = x - L / 2 + 'px';
  lens.style.top = y - L / 2 + 'px';
  lens.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`;
  lens.style.backgroundPosition = `${-(x * ZOOM - L / 2)}px ${-(y * ZOOM - L / 2)}px`;
  const px = (x / r.width) * 100, py = (y / r.height) * 100;
  current.spots.forEach((s, i) => {
    const dx = s.x - px, dy = (s.y - py) * (r.height / r.width);
    if (Math.hypot(dx, dy) < 4.5) reveal(i);
  });
});
wrap.addEventListener('pointerleave', () => { lens.style.opacity = 0; });
look.querySelector('.look-close').addEventListener('click', closeLook);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !look.hidden) closeLook(); });
document.querySelectorAll('.frame').forEach((b) => b.addEventListener('click', () => openLook(b.dataset.art, b)));

// ---------- banner maker ----------
const DEVICES = {
  transference: { art: 'napoleon', urdu: 'وراثت', slogan: 'Heir to the great', focus: 0.12 },
  guardianship: { art: 'augustus', urdu: 'امانت', slogan: 'Guardian of the founder’s vision', focus: 0.02 },
  martyrdom: { art: 'antoinette', urdu: 'شہادت', slogan: 'The sacrifice lives on', focus: 0.0 },
  tableau: { art: 'supper', urdu: 'اجتماع', slogan: 'At the centre of the nation', focus: 0.5 },
};
const PROFILE = [[0.62, 0], [0.6, 0.08], [0.5, 0.5], [0.4, 1.3], [0.36, 1.75], [0.5, 1.95], [0.52, 2.08], [0.3, 2.2], [0.13, 2.28], [0.13, 2.42]];
const cv = document.getElementById('banner');
const g = cv.getContext('2d');
const nameIn = document.getElementById('banner-name');
const images = {};
const W = cv.width, H = cv.height;

function loadArt(key) {
  if (!images[key]) {
    images[key] = new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = ART[key].src; });
  }
  return images[key];
}

async function drawBanner() {
  const device = document.querySelector('input[name="device"]:checked').value;
  const d = DEVICES[device];
  const im = await loadArt(d.art);
  const name = (nameIn.value.trim() || 'Your name').toUpperCase();

  g.fillStyle = '#0b4a2e'; g.fillRect(0, 0, W, H);

  // the borrowed image: large, behind, on the right
  const bx = W * 0.5, bw = W - bx;
  const s = Math.max(bw / im.width, H / im.height);
  const iw = im.width * s, ih = im.height * s;
  g.save(); g.beginPath(); g.rect(bx, 0, bw, H); g.clip();
  g.drawImage(im, bx + (bw - iw) / 2, -(ih - H) * d.focus, iw, ih);
  g.restore();
  const fade = g.createLinearGradient(bx, 0, bx + bw * 0.55, 0);
  fade.addColorStop(0, '#0b4a2e'); fade.addColorStop(1, 'rgba(11,74,46,0)');
  g.fillStyle = fade; g.fillRect(bx - 2, 0, bw, H);
  g.fillStyle = 'rgba(226,178,76,0.14)'; g.fillRect(bx, 0, bw, H);

  // the candidate: the same plain statue, smaller, in front, with a halo
  const cx = W * 0.57, base = H + 30, u = (H * 0.66) / 2.96, hy = base - 2.66 * u;
  g.save(); g.translate(cx, hy);
  g.fillStyle = 'rgba(226,178,76,0.95)';
  g.beginPath(); g.arc(0, 0, u * 0.78, 0, Math.PI * 2); g.fill();
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2, dw = 0.04, r0 = u * 0.9, r1 = u * (k % 2 ? 1.45 : 2.1);
    g.beginPath();
    g.moveTo(Math.cos(a - dw) * r0, Math.sin(a - dw) * r0);
    g.lineTo(Math.cos(a + dw) * r0, Math.sin(a + dw) * r0);
    g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); g.fill();
  }
  g.restore();
  g.fillStyle = '#06261b'; g.strokeStyle = '#e2b24c'; g.lineWidth = 3;
  g.beginPath();
  PROFILE.forEach(([r, y], i) => (i ? g.lineTo(cx - r * u, base - y * u) : g.moveTo(cx - r * u, base - y * u)));
  [...PROFILE].reverse().forEach(([r, y]) => g.lineTo(cx + r * u, base - y * u));
  g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.arc(cx, hy, 0.3 * u, 0, Math.PI * 2); g.fill(); g.stroke();

  // the words
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.fillStyle = '#e2b24c';
  g.font = '500 92px "Noto Nastaliq Urdu", serif';
  g.direction = 'rtl'; g.textAlign = 'left';
  g.fillText(d.urdu, 90, 235);
  g.direction = 'ltr';
  let size = 190;
  do { g.font = `600 ${size}px "Bodoni Moda", Didot, Georgia, serif`; size -= 8; }
  while (g.measureText(name).width > W * 0.31 && size > 50);
  g.fillStyle = '#efe9dc';
  g.fillText(name, 86, 500);
  size = 54;
  do { size -= 2; g.font = `italic 500 ${size}px "Bodoni Moda", Didot, Georgia, serif`; }
  while (g.measureText(d.slogan).width > W * 0.31 && size > 24);
  g.fillStyle = '#e2b24c';
  g.fillText(d.slogan, 90, 585);
  g.fillStyle = '#e2b24c'; g.fillRect(0, H - 74, W, 74);
  g.fillStyle = '#06261b';
  g.font = '600 28px "Hanken Grotesk", Arial, sans-serif';
  g.fillText('This banner was made by a machine. The greatness is borrowed.', 90, H - 28);
}

let queued = false;
const redraw = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; drawBanner(); }); };
nameIn.addEventListener('input', redraw);
document.querySelectorAll('input[name="device"]').forEach((r) => r.addEventListener('change', redraw));
document.getElementById('banner-save').addEventListener('click', () => {
  cv.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'borrowed-greatness-banner.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
});
Promise.all([
  document.fonts.load('600 100px "Bodoni Moda"'),
  document.fonts.load('500 92px "Noto Nastaliq Urdu"', 'وراثت'),
  document.fonts.load('600 28px "Hanken Grotesk"'),
]).catch(() => {}).then(redraw);
redraw();
