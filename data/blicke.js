// Where the walker looks on the route: only the user's own time marks (29.12.2026), triggered by the metres walked.
// Seconds are real seconds at any pace. Turning right is positive. "halt" = given by the user, "kurz" = free, shorter when walking fast.
const AUTO = [91.95, 108.4, -280.5], HOTEL = [174, 99, -5], GIPFEL = [-2, 158.5, -1.4], az = (deg, neig = -3) => ({ az: deg, neig });      // az: 0 east, 90 south
export const MARKEN = [
  { m: 1,   blicke: [{ ort: AUTO, seite: 1, halt: 1, weniger: 35 }] },                                  // over the right shoulder to the car
  { m: 28,  blicke: [{ ort: AUTO, seite: -1, halt: 1 }] },                                                // this one round to the left
  { m: 39,  blicke: [{ ort: HOTEL, halt: 2 }] },
  { m: 63,  blicke: [{ ort: HOTEL, halt: 1, dreh: 35, hoch: 15 }] },                                   // towards the hotel, but more to the right and upwards
  { m: 77,  blicke: [{ ort: GIPFEL, kurz: 1 }, { ort: HOTEL, kurz: .9 }, { ...az(28), kurz: .9 }, { ...az(13), kurz: .9 }] },   // up the mountain, hotel, sea, 15 degrees further left
  { m: 157, blicke: [{ ort: HOTEL, halt: 1 }] },
  { m: 190, blicke: [{ ...az(48, -6), halt: 1.3 }] },                                     // one long look to the left (no turn to the right)
  { m: 227, blicke: [{ ...az(45, -5), kurz: .8 }] },
  { m: 246, blicke: [{ ...az(140, 0), kurz: 1 }] },                                        // right: the mountains ahead
  { m: 273, blicke: [{ ...az(106), halt: .7, dreh: 20 }, { ...az(74), halt: .65 }, { ...az(42), halt: .65 }] },            // 2 s sea: right beside the mountain, further left, further left
  { m: 300.35, blicke: [{ ...az(130, -1), kurz: .5 }, { paar: true, halt: 99 }] }             // short to the right, then the couple
];
const soft = t => { t = Math.min(1, Math.max(0, t)); return t * t * t * (t * (6 * t - 15) + 10); }, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
export function blicke() {
  let queue = [], cur = null, next = 0, yaw = 0, pitch = 0;
  return {
    start(from) { queue = []; cur = null; yaw = pitch = 0; next = MARKEN.findIndex(k => k.m >= from - .5); if (next < 0) next = MARKEN.length; },
    get aktiv() { return cur; },
    // turns controls.target; frei 1..0 fades out where the camera moves into her eyes; paar: the couple's position or null
    schritt(dt, tour, pace, camera, target, frei, paar) {
      while (next < MARKEN.length && tour >= MARKEN[next].m) queue.push(...MARKEN[next++].blicke);
      const here = camera.position, v = target.clone().sub(here), len = v.length(), yaw0 = Math.atan2(v.z, v.x), pitch0 = Math.atan2(v.y, Math.hypot(v.x, v.z)), quick = Math.min(1, Math.max(.75, 1.33 - pace / 12));
      const ziel = b => {                          // yaw and pitch relative to the walking direction
        if (b.vorn || b.paar && !paar) return [0, 0];
        const o = b.paar ? [paar.x, paar.y, paar.z] : b.ort; let y, p;
        if (o) { const dx = o[0] - here.x, dz = o[2] - here.z; y = Math.atan2(dz, dx); p = Math.atan2(o[1] - here.y, Math.hypot(dx, dz)); } else { y = b.az * Math.PI / 180; p = b.neig * Math.PI / 180; }
        y = turn(y - yaw0); if (b.seite > 0 && y < 0) y += 2 * Math.PI; if (b.seite < 0 && y > 0) y -= 2 * Math.PI;                     // really over the right shoulder
        if (b.weniger) y -= b.weniger * Math.PI / 180;                                       // turn that many degrees less far
        return [y + (b.dreh || 0) * Math.PI / 180, p - pitch0 + (b.hoch || 0) * Math.PI / 180];
      };
      if (!cur && queue.length) cur = { b: queue.shift(), t: 0, y: yaw, p: pitch };
      if (cur) {
        const [y1, p1] = ziel(cur.b); cur.dauer ??= (.9 + .55 * Math.abs(y1 - cur.y) + .35 * Math.abs(p1 - cur.p)) * quick;      // unhurried: a quarter turn takes about 1.7 s
        cur.t += dt; const e = soft(cur.t / cur.dauer); yaw = cur.y + (y1 - cur.y) * e; pitch = cur.p + (p1 - cur.p) * e;
        if (cur.t >= cur.dauer + (cur.b.halt ?? (cur.b.kurz ?? 0) * quick)) {
          if (cur.b.vorn && !queue.length) { cur = null; yaw = pitch = 0; } else cur = { b: queue.shift() || { vorn: true }, t: 0, y: yaw, p: pitch };
        }
      }
      if (!yaw && !pitch) return;
      const a = yaw0 + yaw * frei, h = pitch0 + pitch * frei;
      target.set(here.x + Math.cos(a) * Math.cos(h) * len, here.y + Math.sin(h) * len, here.z + Math.sin(a) * Math.cos(h) * len);
    }
  };
}
