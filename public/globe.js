import * as THREE from 'three';
import { OrbitControls } from '/vendor/orbit.js';

const RAD = Math.PI / 180;
export const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const toVec = (lat, lon, r = 1) => {
  const a = lat * RAD, o = lon * RAD;
  return new THREE.Vector3(Math.cos(a) * Math.cos(o), Math.sin(a), -Math.cos(a) * Math.sin(o)).multiplyScalar(r);
};
const RAMP = [[5, '#4f8fa6'], [15, '#9dbfb4'], [20, '#ece3b8'], [26, '#f0a94e'], [33, '#d9512c'], [42, '#9c1f1c']].map(([t, c]) => [t, new THREE.Color(c)]);
export function heatColor(t) {
  if (t <= RAMP[0][0]) return '#' + RAMP[0][1].getHexString();
  for (let i = 1; i < RAMP.length; i++) if (t <= RAMP[i][0]) {
    const [a, x] = RAMP[i - 1], [b, y] = RAMP[i];
    return '#' + x.clone().lerp(y, (t - a) / (b - a)).getHexString();
  }
  return '#' + RAMP.at(-1)[1].getHexString();
}

const NOISE = `
precision highp sampler3D;uniform sampler3D noiseMap;
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return textureLod(noiseMap,(i+f+.5)/32.,0.).r;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+1.7;a*=.5;}return s;}
vec4 sampleMap(sampler2D t,vec3 p){vec2 uv=vec2(atan(-p.z,p.x)/6.2831853+.5,asin(clamp(p.y,-1.,1.))/3.14159265+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x-=sign(dx.x);if(abs(dy.x)>.5)dy.x-=sign(dy.x);return textureGrad(t,uv,dx,dy);}
`;
const SPHERE_VERT = `varying vec3 p;varying vec3 n;varying vec3 e;void main(){p=normalize(position);vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}`;
const END = `\n#include <colorspace_fragment>\n`;
// One small block of random values; the graphics card blends between them, which is
// far cheaper than computing noise per pixel on integrated graphics.
const noiseTex = new THREE.Data3DTexture(Uint8Array.from({ length: 32 ** 3 }, () => Math.random() * 256), 32, 32, 32);
Object.assign(noiseTex, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
const noiseMap = { value: noiseTex };
const KIND = { quake: 0, storm: 1, wave: 2, heat: 3, cloud: 4 };

export function createGlobe({ canvas, labels, world, places, onHover, onPlace, onEvent }) {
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
  const field = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), fg = field.getContext('2d');
  const fieldTex = new THREE.CanvasTexture(field); fieldTex.wrapS = THREE.RepeatWrapping;

  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: { map: { value: mapTex }, time, noiseMap }, vertexShader: SPHERE_VERT,
    fragmentShader: `uniform sampler2D map;uniform float time;varying vec3 p,n,e;${NOISE}
    void main(){vec4 t=sampleMap(map,p);float f=max(dot(n,e),0.);
     float swell=sin(p.y*70.+fbm(p*5.+time*.03)*16.-time*.5);
     vec3 sea=mix(vec3(.012,.085,.095),vec3(.03,.17,.18),fbm(p*3.));sea+=smoothstep(.86,1.,swell)*.028;
     vec3 land=t.rgb/max(t.a,.001);land*=.86+.28*fbm(p*22.);
     vec3 c=mix(sea,land,t.a);float light=.5+.62*max(dot(n,normalize(vec3(-.45,.55,.75))),0.);
     c*=light;c=mix(c,vec3(.45,.75,.7),pow(1.-f,3.)*.65);gl_FragColor=vec4(c,1.);${END}}`
  })));
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.16, 64, 48), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, vertexShader: SPHERE_VERT,
    fragmentShader: `varying vec3 p,n,e;void main(){float a=pow(clamp(-dot(n,e)*1.95,0.,1.),2.6);gl_FragColor=vec4(.62,.86,.78,a*.5);${END}}`
  })));
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.03, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { field: { value: fieldTex }, time, noiseMap, show: { value: 1 } }, vertexShader: SPHERE_VERT,
    fragmentShader: `uniform sampler2D field;uniform float time,show;varying vec3 p,n,e;${NOISE}
    void main(){float d=sampleMap(field,p).r*show;vec3 q=p*4.2+vec3(time*.012,0.,time*.008);
     if(d<.015)discard;float w=fbm(q*1.6)*1.3;float c=fbm(q+w);float a=smoothstep(.72-d*.42,.98-d*.3,c);
     float s=fbm(q+vec3(-.1,.13,.1)+w);vec3 col=mix(vec3(.93,.95,.9),vec3(.42,.52,.52),smoothstep(-.05,.16,s-c+.05));
     gl_FragColor=vec4(col,a*.8*smoothstep(0.,.35,dot(n,e)));${END}}`
  }));
  scene.add(clouds);

  // Phenomena: discs wrapped to the surface, one shader
  const disc = new THREE.CircleGeometry(1, 56, 0, Math.PI * 2);
  { // subdivide radially so discs bend round the planet
    const pos = [0, 0, 0], idx = [], R = 10, S = 48;
    for (let r = 1; r <= R; r++) for (let s = 0; s < S; s++) pos.push(Math.cos(s / S * 6.283185) * r / R, Math.sin(s / S * 6.283185) * r / R, 0);
    for (let s = 0; s < S; s++) idx.push(0, 1 + s, 1 + (s + 1) % S);
    for (let r = 1; r < R; r++) for (let s = 0; s < S; s++) { const a = 1 + (r - 1) * S + s, b = 1 + (r - 1) * S + (s + 1) % S; idx.push(a, a + S, b, b, a + S, b + S); }
    disc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); disc.setIndex(idx); disc.deleteAttribute('uv'); disc.deleteAttribute('normal');
  }
  const FX = `uniform float time,power,seed;uniform int kind;varying vec2 q;${NOISE}
  void main(){float r=length(q),a=atan(q.y,q.x),t=time+seed*10.;vec4 c=vec4(0.);
   if(kind==0){float k=0.;for(int i=0;i<3;i++){float w=fract(t*.28+float(i)/3.);k+=smoothstep(.055,.0,abs(r-w))*(1.-w)*1.3;}
     float crack=smoothstep(.07,.0,abs(sin(a*3.5+noise(vec3(q*7.,seed))*3.))*r)*smoothstep(.6,.1,r);
     c=vec4(mix(vec3(1.,.86,.5),vec3(1.,.98,.88),k),clamp(k+crack*.9+smoothstep(.13,.09,r),0.,1.));}
   else if(kind==1){float sw=a*2.+log(r+.03)*5.2+t*(1.1+power);float arm=.5+.5*sin(sw);float n=fbm(vec3(q*5.,t*.12));
     float body=smoothstep(1.,.35,r)*smoothstep(.05,.13,r);float d=body*smoothstep(.22,.75,arm*.75+n*.5);
     c=vec4(mix(vec3(.23,.31,.35),vec3(.97,.98,.94),smoothstep(.2,.95,arm*.7+n*.35)),d*.95);}
   else if(kind==2){float x=q.x*1.0,y=q.y+.13*sin(q.x*5.+t*.7);float w=.5+.5*sin(y*20.-t*2.2);float m=smoothstep(1.,.45,r);
     c=vec4(mix(vec3(.18,.62,.68),vec3(.88,1.,.96),smoothstep(.55,1.,w)),m*smoothstep(.35,.85,w)*.95);}
   else if(kind==3){float ray=.5+.5*sin(a*12.+sin(t*.7+a*3.)*.8);float glow=smoothstep(.4,.0,r)+ray*smoothstep(.95,.4,r)*smoothstep(.34,.46,r)*.8;
     c=vec4(mix(vec3(1.,.28,.06),vec3(1.,.8,.3),smoothstep(.45,.0,r)),clamp(glow,0.,.92));}
   gl_FragColor=c;${END}}`;
  const group = new THREE.Group(); scene.add(group);
  const fxMaterial = (kind, power) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time, noiseMap, kind: { value: kind }, power: { value: power }, seed: { value: Math.random() }, size: { value: 0.1 } },
    vertexShader: `uniform float size;varying vec2 q;void main(){q=position.xy;float a=length(q)*size;vec2 d=length(q)>0.?normalize(q):vec2(0.);vec3 s=vec3(d*sin(a),cos(a))*1.045;gl_Position=projectionMatrix*modelViewMatrix*vec4(s,1.);}`, fragmentShader: FX
  });
  const orient = v => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v);

  let events = [], shown = new Set([...Object.keys(KIND), 'wind', 'bolt']), tags = [];
  const clear = gr => { for (const m of [...gr.children]) { gr.remove(m); m.material.dispose(); if (m.geometry !== disc) m.geometry.dispose(); } };

  function setWeather({ temps, events: list, jets }) {
    g.clearRect(0, 0, W, H); g.lineJoin = 'round';
    for (const f of world) {
      const i = byNum.get(String(f.id).padStart(3, '0')), t = i === undefined ? null : temps[i];
      shape(g, f, W, H); g.fillStyle = t == null ? '#6d8480' : heatColor(t); g.fill('evenodd');
      g.lineWidth = 2.2; g.strokeStyle = t == null ? '#5c736f' : '#1d40408c'; g.stroke();
    }
    mapTex.needsUpdate = true;
    fg.fillStyle = '#000'; fg.fillRect(0, 0, 512, 256); fg.globalCompositeOperation = 'lighter';
    for (const e of list) if (e.kind === 'cloud') for (const wrap of [-512, 0, 512]) {
      const x = (e.lon + 180) / 360 * 512 + wrap, y = (90 - e.lat) / 180 * 256, r = 12 + e.size * 130, gr = fg.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, '#fff'); gr.addColorStop(0.5, '#999'); gr.addColorStop(1, '#0000'); fg.fillStyle = gr; fg.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    fg.globalCompositeOperation = 'source-over'; fieldTex.needsUpdate = true;

    clear(group); events = list;
    for (const e of list) {
      e.pos = toVec(e.lat, e.lon, 1.05);
      if (e.kind === 'cloud') continue;
      const m = new THREE.Mesh(disc, fxMaterial(KIND[e.kind], e.power));
      m.material.uniforms.size.value = e.size; m.frustumCulled = false; m.quaternion.copy(orient(e.pos.clone().normalize())); m.userData.kind = e.kind; m.userData.dir = e.pos.clone().normalize(); group.add(m);
    }
    setJets(jets);
    labels.replaceChildren(); tags = [];
    for (const e of list.filter(e => e.label).sort((a, b) => b.rank - a.rank)) {
      const b = document.createElement('button'), s = document.createElement('small');
      b.append(e.label, s); s.textContent = e.note; b.onclick = () => onEvent(e); labels.append(b); tags.push({ e, b, w: b.offsetWidth, h: b.offsetHeight });
    }
    applyLayers();
  }

  // Jet streams: a topic crossing borders
  const jetGroup = new THREE.Group(); scene.add(jetGroup);
  function setJets(jets) {
    clear(jetGroup);
    for (const [from, to] of jets) {
      const a = toVec(...from, 1.04), b = toVec(...to, 1.04), ang = a.angleTo(b); if (ang < 0.03) continue;
      const pts = Array.from({ length: 33 }, (_, i) => {
        const t = i / 32, s = Math.sin(ang), v = a.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(b.clone().multiplyScalar(Math.sin(t * ang) / s));
        return v.normalize().multiplyScalar(1.045 + Math.sin(t * Math.PI) * Math.min(0.17, ang * 0.13));
      });
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.0032, 5), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { time, o: { value: Math.random() } },
        vertexShader: `varying float u;void main(){u=uv.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform float time,o;varying float u;void main(){float h=fract(u-time*.3+o);gl_FragColor=vec4(.95,1.,.93,(.18+.82*pow(h,4.))*smoothstep(0.,.06,u));${END}}`
      }));
      jetGroup.add(m);
    }
  }
  function applyLayers() {
    for (const m of group.children) m.visible = shown.has(m.userData.kind);
    clouds.material.uniforms.show.value = shown.has('cloud') ? 1 : 0; clouds.visible = shown.has('cloud');
    jetGroup.visible = shown.has('wind'); boltGroup.visible = shown.has('bolt');
  }

  // Lightning: one bolt per live edit
  const boltGroup = new THREE.Group(); scene.add(boltGroup);
  const bolts = Array.from({ length: 36 }, () => {
    const pos = []; let x = 0, y = 1; const pts = [[0, 1]];
    while (y > 0.02) { y = Math.max(0, y - 0.1 - Math.random() * 0.16); x = y ? (Math.random() - 0.5) * 0.36 * (0.4 + y) : 0; pts.push([x, y]); }
    for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], w = 0.05; pos.push(a - w, b, 0, a + w, b, 0, c - w, d, 0, c - w, d, 0, a + w, b, 0, c + w, d, 0); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ffe45c', transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.visible = false; m.userData.life = 0; boltGroup.add(m); return m;
  });
  let nextBolt = 0;
  function strike(lat, lon) {
    if (document.hidden) return;
    const m = bolts[nextBolt++ % bolts.length], up = toVec(lat, lon), view = camera.position.clone().sub(up).normalize();
    const side = new THREE.Vector3().crossVectors(up, view).normalize(), face = new THREE.Vector3().crossVectors(side, up);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, up, face)); m.position.copy(up); m.scale.setScalar(0.13); m.userData.life = 1; m.visible = true;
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
    camera.fov = 2 * Math.atan(Math.tan(16 * RAD) * Math.max(1, 0.95 / camera.aspect)) / RAD; camera.updateProjectionMatrix();
  };
  const sizeWatch = new ResizeObserver(resize); sizeWatch.observe(canvas.parentElement); resize();

  function placeTags() {
    const taken = [], v = new THREE.Vector3(), eye = camera.position.clone().normalize(), edge = 1.12 / camera.position.length();
    let n = 0; const max = vw < 760 ? 5 : 10;
    for (const { e, b, w, h } of tags) {
      let ok = shown.has(e.kind) && n < max && e.pos.clone().normalize().dot(eye) > edge;
      if (ok) {
        v.copy(e.pos).project(camera); const x = (v.x + 1) / 2 * vw + 12, y = (1 - v.y) / 2 * vh + 10;
        const box = [x, y, x + w, y + h];
        ok = x + w < vw - 6 && y > 130 && y + h < vh - 110 && !taken.some(t => box[0] < t[2] + 4 && box[2] + 4 > t[0] && box[1] < t[3] + 4 && box[3] + 4 > t[1]);
        if (ok) { taken.push(box); n++; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
      }
      b.style.visibility = ok ? '' : 'hidden';
    }
  }
  const eye = new THREE.Vector3(); let before = performance.now(), slow = 0;
  renderer.setAnimationLoop(now => {
    const gapTime = (now - before) / 1000, dt = Math.min(0.1, gapTime); before = now;
    // Trade sharpness for smoothness on weaker graphics
    slow = gapTime > 0.2 ? slow : // that long means a throttled background window, not a weak chip
       dt > 0.028 ? slow + dt : Math.max(0, slow - dt);
    if (slow > 1.5 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.75); renderer.setPixelRatio(ratio); resize(); slow = 0; }
    time.value += calmMotion ? 0 : dt;
    for (const m of bolts) if (m.visible) { m.userData.life -= dt * 1.5; m.material.opacity = Math.max(0, m.userData.life); if (m.userData.life <= 0) m.visible = false; }
    if (flight) {
      flight.t = Math.min(1, flight.t + dt / 1.1); const k = 1 - (1 - flight.t) ** 3, s = new THREE.Spherical(camera.position.length(), THREE.MathUtils.lerp(flight.from.phi, flight.to.phi, k), THREE.MathUtils.lerp(flight.from.theta, flight.to.theta, k));
      camera.position.setFromSpherical(s); if (flight.t === 1) flight = null;
    }
    controls.update(dt); placeTags();
    eye.copy(camera.position).normalize(); for (const m of group.children) m.visible = shown.has(m.userData.kind) && m.userData.dir.dot(eye) > 0.02; renderer.render(scene, camera);
  });
  applyLayers();
  return { setWeather, setJets, strike, flyTo, setLayers(s) { shown = s; applyLayers(); } };
}
