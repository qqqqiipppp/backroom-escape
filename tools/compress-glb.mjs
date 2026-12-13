// 다시 압축하려면: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer (저장소 밖 폴더에서) 후 이 파일을 그 폴더에서 실행
// GLB 꼭짓점·인덱스만 meshopt로 압축 (텍스처 그림은 그대로, 위치는 float 그대로 — 게임 코드가 위치를 직접 고치는 모델이 있음)
// 사용: node compress.mjs <in.glb> <out.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

const [src, dst] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);
await doc.transform(
  reorder({ encoder: MeshoptEncoder, target: 'size' }),
  quantize({ pattern: /^(NORMAL|TEXCOORD_\d+|COLOR_\d+)$/ }), // 위치·뼈대 가중치는 그대로 (float)
);
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(dst, doc);
