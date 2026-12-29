// Draw the real film frames directly during native touch scrolling. This path
// does not depend on a mobile browser unlocking or repainting a paused video.
function createMobileFilm(canvas, onFrame, onError) {
  const context = canvas.getContext('2d', { alpha:false });
  const sheets = new Map();
  let active = false;
  let target = 0;
  let painted = -1;
  let direction = 1;
  let generation = 0;
  let portrait = false;

  function load(index) {
    if (index < 0 || index >= 24 || sheets.has(index)) return;
    const image = new Image();
    const entry = { image, ready:false };
    const version = generation;
    sheets.set(index, entry);
    const ready = () => {
      if (!active || version !== generation || sheets.get(index) !== entry) return;
      entry.ready = true;
      paint();
    };
    image.decoding = 'async';
    image.onerror = () => {
      if (!active || version !== generation || sheets.get(index) !== entry) return;
      sheets.delete(index);
      if (index === Math.floor(target / 8)) onError();
    };
    image.onload = () => {
      // Decode neighboring sheets before the finger reaches their first frame.
      if (image.decode) image.decode().then(ready, ready);
      else ready();
    };
    const folder = portrait ? 'portrait-frames' : 'mobile-frames';
    image.src = folder + '/sheet-' + String(index).padStart(2, '0') + '.webp';
  }

  function paint() {
    const index = Math.floor(target / 8);
    const sheet = sheets.get(index);
    if (!active || !sheet?.ready) return;
    if (portrait && sheets.get(index + direction)?.ready) load(index + 2 * direction);
    if (painted === target) return;
    const tile = target % 8;
    const width = sheet.image.naturalWidth / 4;
    const height = sheet.image.naturalHeight / 2;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.drawImage(sheet.image, tile % 4 * width, Math.floor(tile / 4) * height,
      width, height, 0, 0, width, height);
    painted = target;
    onFrame(painted);
    load(index + direction);
    load(index - direction);
  }

  return {
    show(frame, narrowPortrait) {
      if (!context) { onError(); return; }
      if (portrait !== narrowPortrait) {
        generation++;
        sheets.clear();
        painted = -1;
        portrait = narrowPortrait;
      }
      active = true;
      if (target !== frame) direction = Math.sign(frame - target);
      target = frame;
      const index = Math.floor(frame / 8);
      for (const key of sheets.keys()) {
        const ahead = (key - index) * direction;
        if (ahead < -1 || ahead > (portrait ? 2 : 1)) sheets.delete(key);
      }
      load(index);
      paint();
    },
    reset() {
      active = false;
      generation++;
      sheets.clear();
      painted = -1;
    }
  };
}
