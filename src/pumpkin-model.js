import * as THREE from 'three';

// Profile from the approved model, from the base to the hollow below the stem.
const BODY = [
  [.0005,.075], [.22,.056], [.46,.037], [.64,.029], [.79,.065], [.92,.175],
  [.985,.32], [1.004,.49], [.986,.66], [.943,.842], [.882,1.021],
  [.808,1.184], [.711,1.348], [.598,1.483], [.475,1.584],
  [.363,1.639], [.254,1.655], [.137,1.622], [.0005,1.604],
];
const STEM = [
  [0,1.585,.004,.137], [-.008,1.640,.012,.160], [-.01,1.681,.015,.132],
  [-.005,1.709,.016,.090], [-.012,1.753,.016,.073], [-.022,1.821,.017,.071],
  [-.051,1.897,.028,.067], [-.117,1.957,.035,.069], [-.201,1.973,.042,.064],
  [-.225,1.966,.044,.056],
];
const TAU = Math.PI * 2;
const textures = new THREE.TextureLoader();
export const PUMPKIN_RADIUS = 1.05;

function interpolate(profile, t) {
  const position = Math.min((profile.length - 1) * t, profile.length - 1.0000001);
  const i = Math.floor(position), u = position - i;
  const a = profile[Math.max(0, i - 1)], b = profile[i];
  const c = profile[i + 1], d = profile[Math.min(i + 2, profile.length - 1)];
  return b.map((b, k) => {
    const ak = a[k], ck = c[k], dk = d[k];
    return .5 * (2 * b + (ck - ak) * u +
      (2 * ak - 5 * b + 4 * ck - dk) * u ** 2 +
      (3 * b - ak - 3 * ck + dk) * u ** 3);
  });
}

function bodyPoint(theta, t) {
  let [radius, height] = interpolate(BODY, t);
  const skew = .033 * Math.sin(theta * 3 + t * 4) + .021 * Math.sin(theta * 2 - t * 7);
  const lobe = ((1 + Math.cos(10 * (theta + skew))) * .5) ** .64;
  const taper = Math.min(1, Math.max(0, radius / .63));
  radius *= 1 - taper * (.153 + .025 * Math.sin(theta * 4 + t * 8)) * (1 - lobe);
  radius *= 1 + .023 * Math.sin(theta * 3 + .65) + .019 * Math.cos(theta * 2 - 1.2);
  height += taper * (.026 * Math.cos(theta * 4 + t * 6) + .018 * Math.sin(theta * 2 - 1.5)) *
    (.35 + .65 * Math.sin(t * Math.PI));
  height += .043 * (1 - lobe) * taper * Math.exp(-(((t - .23) / .145) ** 2));
  return [radius * Math.cos(theta), height, radius * Math.sin(theta) * .955];
}

function stemPoint(theta, t) {
  let [x, y, z, radius] = interpolate(STEM, t);
  const [prevX, prevY] = interpolate(STEM, Math.max(0, t - .001));
  const [nextX, nextY] = interpolate(STEM, Math.min(1, t + .001));
  const dx = nextX - prevX, dy = nextY - prevY, norm = Math.hypot(dx, dy);
  if (t > .84) radius *= .98 + .02 * Math.cos((t - .84) * Math.PI);
  radius *= 1 + .052 * Math.cos(theta * 6 + 1.6 * t) * Math.max(0, 1 - t * 1.1);
  return [x + radius * Math.cos(theta) * dy / norm,
    y - radius * Math.cos(theta) * dx / norm,
    z - radius * Math.sin(theta) * .95];
}

function surface(point, rows, sides, flip = false) {
  const positions = [], uv = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let i = 0; i <= sides; i++) {
      positions.push(...point(i / sides * TAU, row / rows));
      uv.push(i / sides, row / rows);
      if (row === rows || i === sides) continue;
      const a = row * (sides + 1) + i, b = a + sides + 1;
      if (flip) indices.push(a, a + 1, b, b, a + 1, b + 1);
      else indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();

  // Average the two vertices at the texture seam so its lighting is continuous.
  const normals = g.getAttribute('normal');
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let row = 0; row <= rows; row++) {
    const i = row * (sides + 1), j = i + sides;
    a.fromBufferAttribute(normals, i).add(b.fromBufferAttribute(normals, j)).normalize();
    normals.setXYZ(i, a.x, a.y, a.z);
    normals.setXYZ(j, a.x, a.y, a.z);
  }
  return g;
}

function stemCap(sides) {
  const points = Array.from({ length: sides }, (_, i) => stemPoint(i / sides * TAU, 1));
  const center = new THREE.Vector3();
  for (const p of points) center.add(new THREE.Vector3(...p));
  center.divideScalar(sides);
  const uv = [.5, .5], indices = [];
  for (let i = 0; i < sides; i++) {
    const angle = i / sides * TAU;
    uv.push(.5 + .5 * Math.cos(angle), .5 + .5 * Math.sin(angle));
    indices.push(0, i + 1, (i + 1) % sides + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...center.toArray(), ...points.flat()], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function makePumpkin(assetRoot) {
  const sculpture = new THREE.Group();
  sculpture.name = '호박';
  const parts = [
    ['body', surface(bodyPoint, 72, 150), 36],
    ['stem', surface(stemPoint, 32, 36, true), 42],
    ['cap', stemCap(36), 18],
  ];
  for (const [name, geometry, shininess] of parts) {
    const map = textures.load(new URL('pumpkin-' + name + '.webp', assetRoot).href);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    sculpture.add(new THREE.Mesh(geometry, new THREE.MeshPhongMaterial({
      map, shininess, specular: 0x777061,
    })));
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const shade = ctx.createRadialGradient(32, 32, 6, 32, 32, 32);
  shade.addColorStop(0, 'rgba(15,9,6,.83)');
  shade.addColorStop(.55, 'rgba(15,9,6,.65)');
  shade.addColorStop(1, 'rgba(15,9,6,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.58, 2.34),
    new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false}));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .005;
  sculpture.add(shadow);
  return sculpture;
}
