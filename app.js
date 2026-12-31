const form = document.querySelector('#inquiry');
const service = document.querySelector('#service');
const visitorName = document.querySelector('#name');
const project = document.querySelector('#project');

const track = document.querySelector('.hero-track');
const stage = track.querySelector('.hero');
const video = stage.querySelector('video');
const progressBar = stage.querySelector('.scene-line i');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const baseline = stage.querySelector('.word-baseline');
const word = stage.querySelector('.word-anchor');
const filmLines = stage.querySelectorAll('[data-ft-at]');
// Match the encoded hero and mobile frame sheets.
const frameCount = 121;
const framesPerSecond = 24;
let targetFrame = 0;
let requestedFrame = -1;
let scheduled = false;
let trackStart = 0;
let scrollDistance = 0;
let lastProgress = -1;
const touchLayout = matchMedia('(pointer: coarse), (max-width: 700px)');
let mobileFailed = false;
let mobileMode = false;
let filmScale = 1;
let narrowPortrait = false;
let mobileLayoutWidth = 0;
let visibleMobileFrame = 0;
let mobilePosition = 0;
let lastMobileTick = 0;
function presentMobileFrame(frame) {
  visibleMobileFrame = frame;
  const matrix = window.FILMTRACK.wide.surfaces.upperGlass.m[Math.round(frame)];
  word.style.transform = 'translate(' + matrix[4] * filmScale * 0.16 + 'px,' +
    matrix[5] * filmScale * 0.16 + 'px)';
  progressBar.style.transform = 'scaleX(' + frame / (frameCount - 1) + ')';
  track.classList.add('mobile-painted');
}
const mobileFilm = createMobileFilm(stage.querySelector('.mobile-film'), presentMobileFrame, () => {
  mobileFailed = true;
  setSceneMode();
});

function seekToTarget() {
  if (video.readyState < HTMLMediaElement.HAVE_METADATA || video.seeking || video.error) return;
  if (targetFrame === requestedFrame) return;
  requestedFrame = targetFrame;
  // Seek inside the frame interval to avoid rounding onto the preceding frame.
  video.currentTime = targetFrame === 0 ? 0 : (targetFrame + 0.5) / framesPerSecond;
}

function syncScene(now) {
  scheduled = false;
  if (reducedMotion.matches || (!mobileMode && video.error)) return;
  const progress = scrollDistance > 0
    ? Math.min(1, Math.max(0, (window.scrollY - trackStart) / scrollDistance))
    : 0;
  targetFrame = Math.min(frameCount - 1, Math.floor(progress * frameCount));
  if (mobileMode) {
    // Ease the first part of the drag into the camera move, in either direction.
    const eased = progress - progress * Math.pow(1 - progress, 5);
    const goal = eased * (frameCount - 1);
    const dt = Math.min(32, now - lastMobileTick);
    lastMobileTick = now;
    mobilePosition = visibleMobileFrame;
    const delta = goal - mobilePosition;
    const step = Math.min(Math.abs(delta) * (1 - Math.exp(-dt / 85)), dt * 0.036);
    mobilePosition += Math.sign(delta) * step;
    if (Math.abs(goal - mobilePosition) < 0.08) mobilePosition = goal;
    mobileFilm.show(mobilePosition, narrowPortrait);
    if (visibleMobileFrame !== goal) scheduleSync();
    return;
  }
  if (progress !== lastProgress) {
    progressBar.style.transform = 'scaleX(' + progress + ')';
    lastProgress = progress;
  }
  seekToTarget();
}

function scheduleSync() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(syncScene);
}

function measureScene() {
  // Safari changes the visible height mid-gesture as its toolbars collapse.
  // Keep one coordinate system for the poster, canvas, copy and scroll range.
  if (mobileMode && stage.clientWidth !== mobileLayoutWidth) {
    mobileLayoutWidth = stage.clientWidth;
    stage.style.removeProperty('--mobile-height');
    const height = stage.getBoundingClientRect().height;
    stage.style.setProperty('--mobile-height', height + 'px');
    track.style.setProperty('--mobile-span', Math.min(4800, Math.max(2400, height * 4)) + 'px');
    narrowPortrait = mobileLayoutWidth < height && mobileLayoutWidth <= 700;
    track.classList.toggle('portrait-film', narrowPortrait);
  }
  const bounds = track.getBoundingClientRect();
  const rect = stage.getBoundingClientRect();

  trackStart = bounds.top + window.scrollY;
  scrollDistance = bounds.height - rect.height;
  // Convert the headline baseline into the coordinate system of the delivered film.
  const scale = Math.max(rect.width / 1280, rect.height / 720);
  filmScale = scale;
  if (mobileMode && track.classList.contains('mobile-painted')) presentMobileFrame(visibleMobileFrame);
  const anchor = baseline.getBoundingClientRect();
  const x = anchor.left - rect.left - (rect.width - 1280 * scale) / 2;
  const y = anchor.top - rect.top - (rect.height - 720 * scale) / 2;
  stage.style.setProperty('--word-x', x + 'px');
  stage.style.setProperty('--word-y', y + 'px');
  const size = parseFloat(getComputedStyle(word).fontSize) / scale;
  filmLines.forEach(line => { line.style.fontSize = size + 'px'; });
  scheduleSync();
}

function setSceneMode() {
  const useFrames = touchLayout.matches && !reducedMotion.matches && !mobileFailed;
  if (mobileMode && !useFrames) {
    mobileFilm.reset();
    mobileLayoutWidth = 0;
    stage.style.removeProperty('--mobile-height');
    track.style.removeProperty('--mobile-span');
    track.classList.remove('portrait-film');
    track.classList.remove('mobile-painted','touching');
    word.style.transform = '';
    lastProgress = -1;
  }
  mobileMode = useFrames;
  track.classList.toggle('mobile-scrub', mobileMode);
  const animate = !reducedMotion.matches && (mobileMode || !video.error);
  track.classList.toggle('scrubbable', animate);
  track.classList.toggle('k-static', !animate);
  track.classList.toggle('k-media-ready', animate && !mobileMode && video.readyState >= 2);
  if (animate && !mobileMode && !video.hasAttribute('src')) video.src = video.dataset.src;
  measureScene();
}

window.addEventListener('scroll', scheduleSync, { passive:true });
window.addEventListener('pageshow', measureScene);
window.addEventListener('resize', measureScene, { passive:true });
const sceneObserver = new ResizeObserver(measureScene);
sceneObserver.observe(stage);
sceneObserver.observe(track);
reducedMotion.addEventListener('change', setSceneMode);
touchLayout.addEventListener('change', setSceneMode);
video.addEventListener('loadedmetadata', scheduleSync);
video.addEventListener('loadeddata', setSceneMode);
video.addEventListener('seeked', scheduleSync);
video.addEventListener('error', setSceneMode);
setSceneMode();

function lightGlass(event) {
  if (reducedMotion.matches || !event.touches.length) return;
  const point = event.touches[0];
  const rect = stage.getBoundingClientRect();
  stage.style.setProperty('--touch-x', point.clientX - rect.left + 'px');
  stage.style.setProperty('--touch-y', point.clientY - rect.top + 'px');
  track.classList.add('touching');
}
function endGlassTouch() { track.classList.remove('touching'); }
stage.addEventListener('touchstart', lightGlass, { passive:true });
stage.addEventListener('touchmove', lightGlass, { passive:true });
stage.addEventListener('touchend', endGlassTouch, { passive:true });
stage.addEventListener('touchcancel', endGlassTouch, { passive:true });

const reveal = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('arrived');
    reveal.unobserve(entry.target);
  }
}, { threshold:0.08 });
document.querySelectorAll('.section-head, .card, .contact-grid > div').forEach(el => reveal.observe(el));

const cards = document.querySelector('.cards');
cards.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' || reducedMotion.matches) return;
  const card = event.target.closest('.card');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--fx-x', event.clientX - rect.left + 'px');
  card.style.setProperty('--fx-y', event.clientY - rect.top + 'px');
  card.classList.add('touch-lit');
}, { passive:true });
function releaseTouch() {
  cards.querySelectorAll('.touch-lit').forEach(card => card.classList.remove('touch-lit'));
}
window.addEventListener('pointerup', releaseTouch, { passive:true });
window.addEventListener('pointercancel', releaseTouch, { passive:true });

for (const link of document.querySelectorAll('[data-plan]')) {
  link.addEventListener('click', () => {
    service.value = link.dataset.plan;
  });
}

for (const field of [visitorName, project]) {
  field.addEventListener('input', () => {
    field.setCustomValidity(field.value && !field.value.trim() ? 'Completá este campo.' : '');
  });
}

form.addEventListener('formdata', (event) => {
  const message = [
    'Hola, Lyra. Soy ' + visitorName.value.trim() + '.',
    'Servicio de interés: ' + service.value + '.',
    project.value.trim()
  ].join('\n\n');
  event.formData.delete('name');
  event.formData.set('text', message);
});
