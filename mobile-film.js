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
  // Keep the compressed portrait sheets for reverse seeks. Only the small
  // moving window in "sheets" holds decoded images.
  const encoded = new Map();
  let warming = 0;
  function getPortrait(index) {
    if (!encoded.has(index)) {
      const url = 'portrait-frames/sheet-' + String(index).padStart(2, '0') + '.webp?v=neon1';
      const request = fetch(url).then(response => {
        if (!response.ok) throw Error('Sheet unavailable');
        return response.blob();
      }).then(blob => URL.createObjectURL(blob)).catch(error => {
        encoded.delete(index);
        throw error;
      });
      encoded.set(index, request);
    }
    return encoded.get(index);
  }
  function warmPortrait() {
    if (!active || !portrait || painted < 0) return;
    const here = Math.floor(target / 8);
    for (let offset = 1; offset < 16 && warming < 3; offset++) {
      const index = here + direction * offset;
      if (index < 0 || index >= 16 || encoded.has(index)) continue;
      warming++;
      getPortrait(index).then(() => { warming--; warmPortrait(); }, () => { warming--; });
    }
  }

  function load(index) {
    if (index < 0 || index >= 16 || sheets.has(index)) return;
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
    if (portrait) {
      getPortrait(index).then(url => {
        if (version === generation && sheets.get(index) === entry) image.src = url;
      }, image.onerror);
    } else {
      image.src = 'mobile-frames/sheet-' + String(index).padStart(2, '0') + '.webp?v=neon1';
    }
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
    warmPortrait();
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
