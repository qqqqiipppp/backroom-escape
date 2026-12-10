import * as THREE from 'three';

const paintings = [
  ['flowers', '정물화'],
  ['self-portrait', '자화상'],
  ['hills', '풍경화'],
];

const loader = new THREE.TextureLoader();

export function makePainting(index) {
  const [file, title] = paintings[index];
  const group = new THREE.Group();
  group.name = title;
  // A stepped walnut frame with two narrow brass fillets and a linen liner.
  for (const [width, height, depth, z, color] of [
    [0.92, 0.76, 0.06, 0, 0x503021],
    [0.91, 0.75, 0.012, 0.035, 0xc4964f],
    [0.89, 0.73, 0.014, 0.048, 0x724129],
    [0.84, 0.68, 0.010, 0.060, 0xe0b569],
    [0.82, 0.66, 0.006, 0.068, 0xffe6bd],
  ]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), new THREE.MeshLambertMaterial({ color }));
    rail.position.z = z;
    group.add(rail);
  }
  const map = loader.load(`assets/decals/corridor-painting-${file}.png`);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const canvas = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.624),
    new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.22 }));
  canvas.position.z = 0.072;
  group.add(canvas);
  return group;
}

// All leaves share one mesh. Each blade grows out of the soil with a raised midrib.
function foliage(variant) {
  const positions = [], colors = [], indices = [];
  const count = [16, 19, 14][variant];
  const greens = [0x337650, 0x659646, 0x36836a, 0x87ad54];
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + variant;
    const x = Math.cos(angle), z = Math.sin(angle);
    const layer = i / count;
    const height = (0.34 + layer * 0.35) * [1, 0.84, 1.1][variant];
    const reach = (0.28 - layer * 0.16) * (0.95 + 0.05 * Math.sin(i));
    const width = [0.065, 0.085, 0.047][variant];
    const green = new THREE.Color(greens[i % greens.length]);
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const r = 0.027 + reach * t * t;
      const y = 0.348 + height * (t + (1 - layer) * 0.24 * Math.sin(Math.PI * t * 1.35));
      const half = width * Math.pow(Math.sin(Math.PI * t), 0.8) * Math.min(1, 0.1 + t * 2);
      for (const v of [-1, -0.055, 0, 0.055, 1]) {
        const edge = half * v;
        const lift = half * (1 - Math.abs(v)) * 0.30;
        positions.push(x * r - z * edge, y + lift, z * r + x * edge);
        const color = green.clone().multiplyScalar(0.6 + 0.6 * t);
        if (v === 0) color.lerp(new THREE.Color(0xcadd83), 0.68);
        colors.push(color.r, color.g, color.b);
        const k = positions.length / 3 - 1;
        if (j && v !== -1) indices.push(k - 6, k - 5, k, k - 6, k, k - 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}

export function makePlanter(index) {
  const group = new THREE.Group();
  const glaze = [0x297d79, 0xb45b3b, 0x48688e][index];
  const clay = new THREE.MeshStandardMaterial({ color: glaze, roughness: 0.46 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe3ae60, roughness: 0.53 });
  const profile = [[0, 0], [0.14, 0], [0.15, 0.03], [0.15, 0.05], [0.18, 0.12],
    [0.201, 0.26], [0.196, 0.31], [0.214, 0.32], [0.216, 0.357],
    [0.209, 0.371], [0.187, 0.371], [0.18, 0.342], [0, 0.342]];
  const pot = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  group.add(new THREE.Mesh(pot, clay));
  for (const [radius, y] of [[0.151, 0.044], [0.198, 0.292], [0.215, 0.351]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.004, 6, 32), gold);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    group.add(band);
  }
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.184, 0.18, 0.012, 30),
    new THREE.MeshLambertMaterial({ color: 0x422b21 }));
  soil.position.y = 0.346;
  group.add(soil, foliage(index));
  return group;
}
