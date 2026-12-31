// look around by tilting and turning the phone (needs https or localhost: browsers hide the sensor otherwise)
import * as THREE from "three";

const flat = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), Z = new THREE.Vector3(0, 0, 1);
const euler = new THREE.Euler(), turn = new THREE.Quaternion(), v = new THREE.Vector3();

// compass angle of a camera orientation; looking almost straight down or up, the top edge of the picture gives it
export function heading(q) {
  v.set(0, 0, -1).applyQuaternion(q);
  if (Math.abs(v.y) > .9) { const s = v.y < 0 ? 1 : -1; v.set(0, s, 0).applyQuaternion(q); }
  return Math.atan2(-v.x, -v.z);
}

export function tilt(button, changed) {
  const t = { on: false, ready: false, q: new THREE.Quaternion() };
  const read = e => {
    if (e.beta === null || e.alpha === null) return;
    const rad = THREE.MathUtils.degToRad, screenAngle = screen.orientation?.angle ?? window.orientation ?? 0;
    t.q.setFromEuler(euler.set(rad(e.beta), rad(e.alpha), -rad(e.gamma), "YXZ")).multiply(flat).multiply(turn.setFromAxisAngle(Z, -rad(screenAngle)));
    t.ready = true;
  };
  const set = on => {
    t.on = on; t.ready = false;
    button.setAttribute("aria-pressed", on);
    (on ? addEventListener : removeEventListener)("deviceorientation", read);
    changed(on);
  };
  button.onclick = async () => {
    if (t.on) return set(false);
    if (!window.isSecureContext) return alert("Neigen geht nur über die https-Adresse.");
    try {
      const D = window.DeviceOrientationEvent;
      if (D?.requestPermission && await D.requestPermission() !== "granted") return alert("Ohne Zugriff auf den Lagesensor geht Neigen nicht. Seite neu laden und erlauben.");
    } catch (e) { return alert("Lagesensor nicht verfügbar: " + e.message); }
    set(true);
    setTimeout(() => { if (t.on && !t.ready) { set(false); alert("Dieses Gerät liefert keine Lagedaten."); } }, 2000);
  };
  return t;
}
