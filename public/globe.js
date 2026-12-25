import * as THREE from 'three';
import { OrbitControls } from './vendor/orbit.js';

const RAD = Math.PI / 180;
export const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const toVec = (lat, lon, r = 1) => {
  const a = lat * RAD, o = lon * RAD;
  return new THREE.Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)).multiplyScalar(r);
};
const NOISE = `
vec4 sampleMap(sampler2D t,vec3 p){vec2 uv=vec2(atan(-p.z,p.x)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);return textureGrad(t,uv,dx,dy);}
`;
const SPHERE_VERT = `varying vec3 p;varying vec3 n;varying vec3 e;void main(){p=normalize(position);vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
const END = `\n#include <colorspace_fragment>\n`;

export function createGlobe({ canvas, labels, world, places, onHover, onPlace, onStory }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  let ratio = Math.min(devicePixelRatio, 1.75); renderer.setPixelRatio(ratio);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  camera.position.copy(toVec(26, -42, 4.6));
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: true, minDistance: 2.2, maxDistance: 7, rotateSpeed: 0.55, autoRotate: !calmMotion, autoRotateSpeed: 0.35 });
  // On phones the page has to scroll past the globe, so only sideways drags turn it.
  canvas.style.touchAction = 'pan-y';
  const time = { value: 0 };

  // Land map
  const W = 4096, H = 2048, map = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = map.getContext('2d');
  const pick = Object.assign(document.createElement('canvas'), { width: 1440, height: 720 }), pg = pick.getContext('2d', { willReadFrequently: true });
  const byNum = new Map(places.map((p, i) => [p.num, i]));
  const shape = (ctx, f, w, h) => {
    ctx.beginPath();
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) for (const ring of poly) {
      // Follow shapes across the date line instead of streaking back over the map
      let turn = 0, last = ring[0][0]; const pts = ring.map(([x, y]) => { if (x - last > 180) turn -= 360; else if (x - last < -180) turn += 360; last = x; return [x + turn, y]; });
      if (Math.abs(turn) === 360) pts.push([pts.at(-1)[0], -90], [pts[0][0], -90]); // Antarctica circles the pole
      const crosses = pts.some(([x]) => x < -180.5 || x > 180.5);
      for (const off of crosses ? [-360, 0, 360] : [0]) { pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo']((x + off + 180) / 360 * w, (90 - y) / 180 * h)); ctx.closePath(); }
    }
  };
  world.forEach(f => { const i = byNum.get(String(f.id).padStart(3, '0')); if (i === undefined) return; shape(pg, f, 1440, 720); pg.fillStyle = `rgb(${i + 1},0,0)`; pg.fill('evenodd'); });
  const pixels = pg.getImageData(0, 0, 1440, 720).data;
  const mapTex = new THREE.CanvasTexture(map); mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.wrapS = THREE.RepeatWrapping; mapTex.anisotropy = 8;

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: { map: { value: mapTex }, time }, vertexShader: SPHERE_VERT,
    fragmentShader: `uniform sampler2D map;uniform float time;varying vec3 p,n,e;${NOISE}
    void main(){vec4 t=sampleMap(map,p);float f=max(dot(n,e),0.);
     vec3 sea=vec3(.008,.055,.36);vec3 c=mix(sea,t.rgb/max(t.a,.001),t.a);
     c*=.62+.5*max(dot(n,normalize(vec3(-.45,.55,.75))),0.);c=mix(c,vec3(.35,.55,1.),pow(1.-f,3.)*.55);gl_FragColor=vec4(c,1.);${END}}`
  })));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, vertexShader: SPHERE_VERT,
    fragmentShader: `varying vec3 p,n,e;void main(){float a=pow(clamp(-dot(n,e)*1.95,0.,1.),2.6);gl_FragColor=vec4(.5,.68,1.,a*.4);${END}}`
  })));
  // News pins: a dot that pulses when the story is under three hours old
  const pins = new THREE.Group(); scene.add(pins);
  const pinGeo = new THREE.CircleGeometry(1, 40);
  const pinMaterial = (size, live) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time, live: { value: live }, off: { value: Math.random() } }, vertexShader: `varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,live,off;varying vec2 q;void main(){float r=length(q);float dot_=smoothstep(.34,.31,r),rim=smoothstep(.45,.42,r);float w=fract(time*.45+off);
     float ring=live*smoothstep(.05,0.,abs(r-.42-w*.55))*(1.-w);vec3 c=mix(vec3(1.),vec3(.8,.01,.03),dot_);gl_FragColor=vec4(mix(vec3(1.),c,rim),max(rim,ring));${END}}`
  });
  let tags = [], chosen = null, painted = '', lift = 0, floor = 60;

  function paint(fill) {
    g.clearRect(0, 0, W, H); g.lineJoin = 'round';
    for (const f of world) {
      const i = byNum.get(String(f.id).padStart(3, '0')), p = places[i], on = p && p.code === chosen;
      shape(g, f, W, H); g.fillStyle = on ? '#ffd23f' : p ? fill(p) : '#8f9cc0'; g.fill('evenodd'); g.lineWidth = 2.4; g.strokeStyle = '#1d3a9a'; g.stroke();
    }
    mapTex.needsUpdate = true;
  }
  /** stories: [{ lat, lon, title, note, fresh, size, story }] in order of importance */
  function setNews({ stories, fill, place, lift: up = 0, floor: low = 60 }) {
    chosen = place ?? null; floor = low; if (up !== lift) { lift = up; resize(); }
    // Repainting the land is slow, so only do it when a colour changed
    const look = chosen + places.map(fill).join(); if (look !== painted) { painted = look; paint(fill); }
    for (const m of [...pins.children]) { pins.remove(m); m.material.dispose(); }
    labels.replaceChildren(); tags = [];
    for (const s of stories) {
      const pos = toVec(s.lat, s.lon, 1.012), m = new THREE.Mesh(pinGeo, pinMaterial(1, s.fresh && !calmMotion ? 1 : 0));
      m.position.copy(pos); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize()); m.scale.setScalar(s.size); pins.add(m);
      if (!s.title) continue;
      const b = document.createElement('button'), t = document.createElement('span'), n = document.createElement('small');
      t.textContent = s.title; n.textContent = s.note; b.append(n, t); b.onclick = () => onStory(s); labels.append(b); tags.push({ pos, b, w: b.offsetWidth, h: b.offsetHeight });
    }
  }

  // Pointer
  const ray = new THREE.Raycaster(), ball = new THREE.Sphere(new THREE.Vector3(), 1); let down = null;
  const placeAt = ev => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, 1 - (ev.clientY - r.top) / r.height * 2), camera);
    const p = ray.ray.intersectSphere(ball, new THREE.Vector3()); if (!p) return null;
    const x = Math.floor((Math.atan2(-p.z, p.x) / (2 * Math.PI) + 0.5) * 1440) % 1440, y = Math.min(719, Math.floor((0.5 - Math.asin(THREE.MathUtils.clamp(p.y, -1, 1)) / Math.PI) * 720));
    const k = (y * 1440 + x) * 4; return pixels[k + 3] > 250 && pixels[k] ? places[pixels[k] - 1] : null;
  };
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; controls.autoRotate = false; flight = null; });
  canvas.addEventListener('pointermove', e => { const p = placeAt(e); canvas.style.cursor = p ? 'pointer' : ''; onHover(p, e); });
  canvas.addEventListener('pointerleave', e => onHover(null, e));
  canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) { const p = placeAt(e); if (p) onPlace(p); } });

  let flight = null;
  function flyTo(lat, lon) {
    controls.autoRotate = false;
    const to = toVec(Math.max(-55, Math.min(55, lat)), lon);
    if (calmMotion) { camera.position.copy(to.multiplyScalar(camera.position.length())); return; }
    flight = { from: new THREE.Spherical().setFromVector3(camera.position), to: new THREE.Spherical().setFromVector3(to), t: 0 };
    let dt = flight.to.theta - flight.from.theta; dt -= Math.round(dt / (2 * Math.PI)) * 2 * Math.PI; flight.to.theta = flight.from.theta + dt;
  }

  let vw = 1, vh = 1;
  const resize = () => {
    vw = canvas.parentElement.clientWidth; vh = canvas.parentElement.clientHeight; renderer.setSize(vw, vh, false); camera.aspect = vw / vh;
    camera.fov = 2 * Math.atan(Math.tan(16 * RAD) * Math.max(1, 0.95 / camera.aspect) * (lift ? 1.22 : 1)) / RAD;
    if (lift) camera.setViewOffset(vw, vh, 0, lift, vw, vh); else camera.clearViewOffset(); // makes room for the slider
    camera.updateProjectionMatrix();
  };
  const sizeWatch = new ResizeObserver(resize); sizeWatch.observe(canvas.parentElement); resize();

  function placeTags() {
    const taken = [], v = new THREE.Vector3(), eye = camera.position.clone().normalize(), edge = 1.15 / camera.position.length(), small = vw < 760;
    let n = 0;
    for (const { pos, b, w, h } of tags) {
      let ok = n < (small ? 3 : 8) && pos.clone().normalize().dot(eye) > edge;
      if (ok) {
        v.copy(pos).project(camera); const px = (v.x + 1) / 2 * vw, py = (1 - v.y) / 2 * vh; ok = false;
        for (const [x, y] of [[px + 14, py - h / 2], [px - 14 - w, py - h / 2], [px - w / 2, py + 14], [px - w / 2, py - 14 - h]]) {
          if (x < 8 || x + w > vw - 8 || y < (small ? 96 : 112) || y + h > vh - floor || taken.some(t => x < t[2] + 6 && x + w + 6 > t[0] && y < t[3] + 6 && y + h + 6 > t[1])) continue;
          taken.push([x, y, x + w, y + h]); n++; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; ok = true; break;
        }
      }
      b.style.visibility = ok ? '' : 'hidden';
    }
  }
  let before = performance.now(), slow = 0;
  let active = true;
  renderer.setAnimationLoop(now => {
    if (!active) { before = now; return; }
    const gapTime = (now - before) / 1000, dt = Math.min(0.1, gapTime); before = now;
    // Trade sharpness for smoothness on weaker graphics
    slow = gapTime > 0.2 ? slow : // that long means a throttled background window, not a weak chip
       dt > 0.028 ? slow + dt : Math.max(0, slow - dt);
    if (slow > 1.5 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); slow = 0; }
    time.value += calmMotion ? 0 : dt;
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 1.1); const k = 1 - (1 - flight.t) ** 3, s = new THREE.Spherical(camera.position.length(), THREE.MathUtils.lerp(flight.from.phi, flight.to.phi, k), THREE.MathUtils.lerp(flight.from.theta, flight.to.theta, k));
      camera.position.setFromSpherical(s); if (flight.t === 1) flight = null;
    }
    controls.update(dt); placeTags(); renderer.render(scene, camera);
  });
  return { setNews, flyTo, setActive(on) { active = on; if (on) resize(); } };
}
