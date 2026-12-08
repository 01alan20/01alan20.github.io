const graph = document.querySelector('#graph');
const canvas = graph.querySelector('canvas');
const visual = graph.closest('.visual');
const mobile = matchMedia('(max-width: 760px)');
const ctx = canvas.getContext('2d');
const title = document.querySelector('#scene-title');
const motion = document.querySelector('#motion');
const detailTitle = document.querySelector('#detail-title');
const detailText = document.querySelector('#detail-text');
const chapters = [...document.querySelectorAll('.chapters a')];
const sections = chapters.map(link => document.querySelector(link.hash));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const organisms = [
  ['Maya', .48, .47, '#c1f7e2', 'Maya starts the term connected through her course.', 'An advisor reaches Maya in week three. Maya attends tutoring and reenrolls for the next term.'],
  ['Course', .24, .31, '#a7c8ff', 'Maya attends class. Her instructor flags a missed assignment.'],
  ['Advisor', .72, .28, '#f0c596', 'An advisor responds to the early alert and helps Maya arrange tutoring.'],
  ['Tutoring', .73, .67, '#c8b8fa', 'Maya attends a tutoring session after the advisor’s referral.'],
  ['Housing', .28, .66, '#f0c596', 'A student meets with housing staff after reporting a problem in their residence.'],
  ['Wellbeing', .50, .17, '#f3adbb', 'A student books a wellbeing appointment following a referral.'],
  ['Leo', .12, .55, '#b6ddd9', 'Leo attends the same course and meets with housing staff.'],
  ['Noor', .84, .44, '#b6ddd9', 'Noor meets with an advisor and books a wellbeing appointment.'],
  ['Sam', .46, .80, '#b6ddd9', 'Sam still has only a course connection in this scenario.'],
  ['Inez', .88, .23, '#b6ddd9', 'Inez meets their advisor and joins a tutoring session.']
].map(([name, x, y, color, story, followup]) => ({ name, x, y, color, story, followup }));

const interactions = [
  [0, 1, 0], [0, 2, 1], [0, 3, 1], [2, 3, 1],
  [1, 6, 2], [4, 6, 2], [2, 7, 2], [5, 7, 2],
  [1, 8, 2], [2, 9, 2], [3, 9, 2]
];
const visibleCounts = [2, 4, organisms.length];
const camera = [
  [[.57, .45], [.28, .34]],
  [[.46, .45], [.21, .28], [.76, .27], [.72, .68]]
];

let scene = 0;
let selected = 0;
let hovered = null;
let paused = reducedMotion.matches;
let frame = 0;
let time = 0;
let scrollFrame = 0;
let width = 0;
let height = 0;

function inspect(index) {
  const node = organisms[index];
  detailTitle.textContent = node.name;
  detailText.textContent = scene > 0 && node.followup ? node.followup : node.story;
}

function select(index) {
  selected = index;
  organisms.forEach((node, position) => node.button.setAttribute('aria-pressed', String(position === index)));
  inspect(index);
  if (paused) draw();
}

organisms.forEach((node, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'node';
  const label = document.createElement('span');
  label.textContent = node.name;
  button.append(label);
  button.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    hovered = index;
    inspect(index);
    if (paused) draw();
  });
  button.addEventListener('pointerleave', () => {
    hovered = null;
    const focused = organisms.findIndex(item => item.button === document.activeElement);
    inspect(focused === -1 ? selected : focused);
    if (paused) draw();
  });
  button.addEventListener('focus', () => select(index));
  button.addEventListener('click', () => select(index));
  node.button = button;
  graph.append(button);
});

function setScene(next) {
  if (scene === next && !organisms[0].button.hidden && title.dataset.ready) return;
  scene = next;
  hovered = null;
  title.dataset.ready = 'true';
  title.textContent = chapters[scene].textContent;
  chapters.forEach((link, index) => {
    if (index === scene) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  });
  organisms.forEach((node, index) => {
    node.button.hidden = index >= visibleCounts[scene];
  });
  select(0);
  draw();
}

function positions() {
  return organisms.slice(0, visibleCounts[scene]).map((node, index) => {
    const [x, y] = camera[scene]?.[index] ?? [node.x, node.y];
    const drift = paused ? 0 : time;
    const px = x * width + Math.sin(drift * .57 + index * 2) * 4;
    const py = y * height + Math.cos(drift * .65 + index) * 3;
    node.button.style.left = px + 'px';
    node.button.style.top = py + 'px';
    return [px, py];
  });
}

function draw() {
  if (!ctx || !width || !height) return;
  ctx.clearRect(0, 0, width, height);
  const points = positions();
  const active = hovered ?? selected;
  const degree = points.map(() => 0);

  interactions.forEach(([from, to, stage], index) => {
    if (stage > scene) return;
    degree[from]++;
    degree[to]++;
    const [x, y] = points[from];
    const [endX, endY] = points[to];
    const midX = (x + endX) / 2;
    const midY = (y + endY) / 2 + (index % 2 ? 16 : -16);
    const emphasized = from === active || to === active;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(midX, midY, endX, endY);
    ctx.strokeStyle = emphasized ? '#a0f6d8bb' : '#a0f6d84d';
    ctx.lineWidth = emphasized ? 1.5 : .8;
    ctx.stroke();

    if (!paused) {
      const t = (time * .26 + index * .37) % 1;
      const u = 1 - t;
      ctx.beginPath();
      ctx.arc(u * u * x + 2 * u * t * midX + t * t * endX, u * u * y + 2 * u * t * midY + t * t * endY, emphasized ? 2.4 : 1.5, 0, Math.PI * 2);
      ctx.fillStyle = emphasized ? '#dcfff2' : '#a0f6d888';
      ctx.fill();
    }
  });

  points.forEach(([x, y], index) => {
    const node = organisms[index];
    const radius = (scene === 2 ? 5 : 9) + degree[index] * 2 + (index === active ? 3 : 0);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.65);
    glow.addColorStop(0, node.color + (degree[index] > 1 ? '85' : '40'));
    glow.addColorStop(1, node.color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius * 3, y - radius * 3, radius * 6, radius * 6);
    ctx.beginPath();
    for (let vertex = 0; vertex <= 52; vertex++) {
      const angle = vertex / 52 * Math.PI * 2;
      const edge = radius * (1 + .13 * Math.sin(angle * 3 + time * .8 + index) + .08 * Math.cos(angle * 5 - index));
      ctx.lineTo(x + Math.cos(angle) * edge, y + Math.sin(angle) * edge);
    }
    ctx.closePath();
    ctx.fillStyle = node.color + (degree[index] > 1 || index === active ? 'd9' : '91');
    ctx.fill();
    ctx.strokeStyle = node.color;
    ctx.lineWidth = .8;
    ctx.stroke();
  });
}

function tick(timestamp) {
  time = timestamp / 1000;
  draw();
  frame = requestAnimationFrame(tick);
}

function setMotion(shouldPause) {
  paused = shouldPause;
  cancelAnimationFrame(frame);
  motion.textContent = paused ? 'Play motion' : 'Pause motion';
  if (paused) draw();
  else frame = requestAnimationFrame(tick);
}

function syncScene() {
  scrollFrame = 0;
  const readingLine = mobile.matches ? Math.max(innerHeight * .55, visual.getBoundingClientRect().bottom + 28) : innerHeight * .55;
  let next = 0;
  sections.forEach((section, index) => {
    if (section.getBoundingClientRect().top <= readingLine) next = index;
  });
  setScene(next);
}

chapters.forEach((link, index) => link.addEventListener('click', () => setScene(index)));
addEventListener('scroll', () => {
  if (!scrollFrame) scrollFrame = requestAnimationFrame(syncScene);
}, { passive: true });
motion.addEventListener('click', () => setMotion(!paused));
reducedMotion.addEventListener('change', event => setMotion(event.matches));

new ResizeObserver(([entry]) => {
  ({ width, height } = entry.contentRect);
  const scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  ctx?.setTransform(scale, 0, 0, scale, 0, 0);
  syncScene();
  draw();
}).observe(graph);

new ResizeObserver(() => {
  document.documentElement.style.setProperty('--visual-height', visual.offsetHeight + 'px');
}).observe(visual);

setScene(0);
setMotion(paused);

