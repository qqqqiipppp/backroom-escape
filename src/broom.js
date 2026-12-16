import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRng } from './maze.js';
import { paint } from './art/kit.js';
import { contactShadow } from './character-detail.js';

const STRAW = [0x966a3b, 0xad814b, 0xc3955c, 0xd3ab70, 0xe2bf82, 0xbc9561, 0xe8c991];
const lerp = T.MathUtils.lerp;

function handleTexture() {
  return paint('attic-broom-handle', (g, rand, size) => {
    g.fillStyle = '#a5744d';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 47; i++) {
      const x = rand() * size, bend = 1 + rand() * 3;
      g.strokeStyle = i % 3 === 0 ? '#e1b58365' : '#50301962';
      g.lineWidth = .6 + rand() * 1.8;
      g.beginPath();
      for (let y = 0; y <= size; y += 8) {
        const wave = x + Math.sin(y / 33 + i) * bend;
        if (y === 0) g.moveTo(wave, y);
        else g.lineTo(wave, y);
      }
      g.stroke();
    }
    g.fillStyle = '#6e45285c';
    g.beginPath();
    g.ellipse(size * .48, size * .31, 8, 22, .06, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#e2b78757';
    g.beginPath();
    g.ellipse(size * .62, size * .8, 14, 31, .04, 0, Math.PI * 2);
    g.fill();
  }, { size: 256, grain: 12 });
}

function makeHandle() {
  const tip = new T.Vector3(-.009, .029, -.59);
  const neck = new T.Vector3(.003, .068, .366);
  const axis = new T.Vector3().subVectors(neck, tip);
  const wood = new T.MeshStandardMaterial({ map: handleTexture(), roughness: .86 });
  const handle = new T.Mesh(new T.CylinderGeometry(.014, .018, axis.length(), 12, 2), wood);
  handle.position.copy(tip).lerp(neck, .5);
  handle.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  return handle;
}

// 낱가닥은 끝으로 갈수록 가늘어지고, 솔 바깥쪽으로 부채처럼 벌어진다.
function makeStraw(rand) {
  const positions = [], colors = [], indices = [];
  const sides = 5, knots = [0, .27, .65, 1];
  const tint = new T.Color();
  for (let layer = 0; layer < 7; layer++) {
    for (let fibre = 0; fibre < 29; fibre++) {
      const lane = (fibre - 14 + (rand() - .5) * .95) / 14;
      const height = (layer - 3 + (rand() - .5) * .7) / 3;
      const rootZ = .315 + rand() * .042;
      const tipZ = .658 - .035 * Math.abs(lane) + (rand() - .5) * .062;
      const bend = (rand() - .5) * .023;
      const tipX = lane * (.146 + rand() * .023) + (rand() - .5) * .015;
      const radius = .0027 + rand() * .0016;
      const tone = STRAW[Math.floor(rand() * STRAW.length)];
      const start = positions.length / 3;
      for (const [ring, t] of knots.entries()) {
        const x = lerp(.029 * lane, tipX, t ** .83) + Math.sin(t * Math.PI) * bend;
        const y = lerp(.064, .028, t) + height * lerp(.022, .018, t) * (1 - .25 * Math.abs(lane)) + Math.sin(t * Math.PI) * .007;
        const z = lerp(rootZ, tipZ, t);
        const r = radius * [1.1, 1, .76, .20][ring];
        tint.setHex(tone).multiplyScalar(ring === 0 ? .64 : ring === 3 ? .83 : 1);
        for (let k = 0; k < sides; k++) {
          const theta = k / sides * Math.PI * 2;
          positions.push(x + Math.cos(theta) * r, Math.max(.004, y + Math.sin(theta) * r), z);
          colors.push(tint.r, tint.g, tint.b);
          if (ring === knots.length - 1) continue;
          const a = start + ring * sides + k, b = start + ring * sides + (k + 1) % sides;
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ vertexColors: true, roughness: .96 }));
}

function makeBinding() {
  const cords = [];
  const tube = (points, sections, radius) => cords.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), sections, radius, 5));
  // 손잡이 목의 삼끈과 솔 폭을 잡아 주는 두 줄의 박음질.
  const turns = Array.from({ length: 73 }, (_, i) => {
    const t = i / 72, angle = t * Math.PI * 9;
    return new T.Vector3(Math.cos(angle) * lerp(.033, .052, t), .064 + Math.sin(angle) * .028, lerp(.336, .378, t));
  });
  tube(turns, 80, .0038);
  for (const [z, width, height] of [[.438, .085, .048], [.479, .102, .043]]) {
    const stitch = Array.from({ length: 23 }, (_, i) => {
      const t = i / 22;
      return new T.Vector3(lerp(-width, width, t), height + Math.sin(Math.PI * t) * .026 + (i % 2) * .005, z + (i % 2) * .011);
    });
    tube(stitch, 40, .0026);
  }
  tube([new T.Vector3(.013, .091, .365), new T.Vector3(.034, .092, .381), new T.Vector3(.058, .067, .404)], 9, .003);
  const geometry = mergeGeometries(cords);
  cords.forEach(geometry => geometry.dispose());
  return new T.Mesh(geometry, new T.MeshStandardMaterial({ color: 0x7c5133, roughness: 1 }));
}

export function makeBroom() {
  const broom = new T.Group();
  broom.name = 'Attic straw broom';
  broom.add(makeHandle(), makeStraw(makeRng(6815)), makeBinding());
  const shadow = new T.Group();
  shadow.position.z = .47;
  contactShadow(shadow, .40, .43);
  broom.add(shadow);
  return broom;
}
