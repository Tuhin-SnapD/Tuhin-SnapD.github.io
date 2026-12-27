// Backdrops. Every file is a real photo, duotoned into the chapter accent and
// listed with its licence and source in CREDITS.md.
const FILES = {
  boisar: '/art/01.webp',
  pune: '/art/02.webp',
  bharuch: '/art/04.webp',
  vadodara: '/art/05.webp',
  vit: '/art/07.webp',
  payu: '/art/10.webp',
  now: '/art/11.webp'
  // kamala, fiitjee, giftcity and low have no honest photograph: there is no
  // free image of the school, the coaching centre, GIFT City or the abstract
  // last chapter, and a picture of somewhere else is worse than none. Those
  // chapters draw a typographic plate instead (see drawPlate in main.js).
};

export class Art {
  constructor() {
    this.cache = new Map();
    this.plates = new Map();
  }
  preload(keys) {
    for (const k of keys) {
      const src = FILES[k];
      if (!src || this.cache.has(k)) continue;
      const im = new Image();
      im.decoding = 'async';
      im.src = src;
      this.cache.set(k, im);
    }
  }
  ready(k) {
    const im = this.cache.get(k);
    return !!(im && im.complete && im.naturalWidth);
  }
  // The photos are portrait, 640x960. Cover-fitting one into a wide playfield
  // shows a slice of wall and nothing else, so a wide field gets the scene
  // composed in a centred band with a blurred continuation of the same photo
  // filling the sides. Both the band's edges and the fill are baked once into
  // an offscreen plate: the band is drawn in vertical slices whose alpha ramps
  // up over its edges, which is a real feather rather than a gradient laid over
  // a hard edge.
  plate(key, w, h, alpha, scale) {
    const im = this.cache.get(key);
    if (!im || !im.complete || !im.naturalWidth) return null;
    const id = key + ':' + Math.round(w) + 'x' + Math.round(h) + ':' + alpha + ':' + scale.toFixed(2);
    const hit = this.plates.get(id);
    if (hit) return hit;
    const iw = im.naturalWidth,
      ih = im.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(w * scale));
    cv.height = Math.max(1, Math.round(h * scale));
    const c = cv.getContext('2d');
    const W = cv.width,
      H = cv.height;
    c.fillStyle = '#06080f';
    c.fillRect(0, 0, W, H);
    const ar = iw / ih;
    if (ar >= 1.45) {
      // a landscape photograph crops a little and fills the field, which is
      // what a wide stage wants; no band, no blur
      const s = Math.max(W / iw, H / ih);
      c.globalAlpha = alpha;
      c.drawImage(im, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
      c.globalAlpha = 1;
      // held back towards the console's ink so the HUD, the marker and the
      // chapter's own drawing stay on top of it
      c.fillStyle = 'rgba(7,10,24,.34)';
      c.fillRect(0, 0, W, H);
      const vig = c.createRadialGradient(
        W / 2,
        H * 0.48,
        Math.min(W, H) * 0.22,
        W / 2,
        H * 0.5,
        Math.max(W, H) * 0.72
      );
      vig.addColorStop(0, 'rgba(6,8,15,0)');
      vig.addColorStop(1, 'rgba(6,8,15,.85)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);
      this.plates.set(id, cv);
      return cv;
    }
    // square or portrait: the scene is composed in a band, with a blurred
    // continuation of the same photo filling the sides
    const fs = Math.max(W / iw, H / ih);
    c.filter = 'blur(' + Math.round(18 * scale) + 'px) saturate(.9)';
    c.globalAlpha = alpha * 0.45;
    c.drawImage(im, (W - iw * fs) / 2, (H - ih * fs) / 2, iw * fs, ih * fs);
    c.filter = 'none';
    c.globalAlpha = 1;
    this.plates.set(id, cv);
    return cv;
  }
  draw(ctx, key, x, y, w, h, alpha = 0.42, scale = 1) {
    const plate = this.plate(key, w, h, alpha, scale);
    if (!plate) return;
    ctx.drawImage(plate, x, y, w, h);
  }
}
