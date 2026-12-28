const form = document.querySelector('#inquiry');
const service = document.querySelector('#service');
const visitorName = document.querySelector('#name');
const project = document.querySelector('#project');

const track = document.querySelector('.hero-track');
const stage = track.querySelector('.hero');
const video = stage.querySelector('video');
const progressBar = stage.querySelector('.scene-line i');
// The glass stack clip contains eight seconds of constant-rate video.
const frameCount = 192;
const framesPerSecond = 24;
let targetFrame = 0;
let requestedFrame = -1;
let scheduled = false;
let trackStart = 0;
let scrollDistance = 0;
let lastProgress = -1;

function seekToTarget() {
  if (video.readyState < HTMLMediaElement.HAVE_METADATA || video.seeking || video.error) return;
  if (targetFrame === requestedFrame) return;
  requestedFrame = targetFrame;
  // Seek inside the frame interval to avoid rounding onto the preceding frame.
  video.currentTime = targetFrame === 0 ? 0 : (targetFrame + 0.5) / framesPerSecond;
}

function syncScene() {
  scheduled = false;
  const progress = scrollDistance > 0
    ? Math.min(1, Math.max(0, (window.scrollY - trackStart) / scrollDistance))
    : 0;
  if (progress !== lastProgress) {
    progressBar.style.transform = 'scaleX(' + progress + ')';
    lastProgress = progress;
  }
  targetFrame = Math.min(frameCount - 1, Math.floor(progress * frameCount));
  seekToTarget();
}

function scheduleSync() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(syncScene);
}

function measureScene() {
  const bounds = track.getBoundingClientRect();
  trackStart = bounds.top + window.scrollY;
  scrollDistance = bounds.height - stage.getBoundingClientRect().height;
  scheduleSync();
}

track.classList.toggle('scrubbable', !video.error);
window.addEventListener('scroll', scheduleSync, { passive:true });
window.addEventListener('pageshow', measureScene);
const sceneObserver = new ResizeObserver(measureScene);
sceneObserver.observe(stage);
sceneObserver.observe(track);
video.addEventListener('loadedmetadata', scheduleSync);
video.addEventListener('loadeddata', scheduleSync);
video.addEventListener('seeked', seekToTarget);
video.addEventListener('error', () => track.classList.remove('scrubbable'));
measureScene();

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
  event.formData.set('text', message);
});
