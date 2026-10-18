import { writeFile } from "node:fs/promises";
// Minimal glTF 2.0 serializer for static, named indexed triangle meshes.
// No browser/FileReader polyfill, proprietary extension, texture or instancing required.
export async function writeGLB(root, path) {
  const buffers = [],
    views = [],
    accessors = [],
    meshes = [],
    nodes = [],
    materials = [],
    materialIds = new Map();
  let offset = 0;
  function accessor(array, type, componentType, target, min, max) {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4);
    bytes.copy(padded);
    const view = views.length;
    views.push({
      buffer: 0,
      byteOffset: offset,
      byteLength: bytes.length,
      target,
    });
    buffers.push(padded);
    offset += padded.length;
    const size = { SCALAR: 1, VEC3: 3 }[type];
    const index = accessors.length;
    accessors.push({
      bufferView: view,
      componentType,
      count: array.length / size,
      type,
      ...(min ? { min, max } : {}),
    });
    return index;
  }
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const geometry = obj.geometry.clone().applyMatrix4(obj.matrixWorld);
    const p = geometry.attributes.position,
      n = geometry.attributes.normal;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!materialIds.has(obj.material.uuid)) {
      const m = obj.material;
      materialIds.set(m.uuid, materials.length);
      materials.push({
        name: m.name,
        pbrMetallicRoughness: {
          baseColorFactor: [m.color.r, m.color.g, m.color.b, 1],
          metallicFactor: 0,
          roughnessFactor: 1,
        },
        doubleSided: m.side === 2,
      });
    }
    const indices = geometry.index
      ? new Uint32Array(geometry.index.array)
      : Uint32Array.from({ length: p.count }, (_, i) => i);
    const primitive = {
      attributes: {
        POSITION: accessor(
          new Float32Array(p.array),
          "VEC3",
          5126,
          34962,
          box.min.toArray(),
          box.max.toArray(),
        ),
        NORMAL: accessor(new Float32Array(n.array), "VEC3", 5126, 34962),
      },
      indices: accessor(indices, "SCALAR", 5125, 34963),
      material: materialIds.get(obj.material.uuid),
      mode: 4,
    };
    meshes.push({ name: obj.name, primitives: [primitive] });
    nodes.push({ name: obj.name, mesh: meshes.length - 1 });
    geometry.dispose();
  });
  const document = {
    asset: {
      version: "2.0",
      generator: "Interaction Lab / Dream Tree authored geometry",
    },
    scene: 0,
    scenes: [{ name: root.name, nodes: [nodes.length] }],
    nodes: [...nodes, { name: root.name, children: nodes.map((_, i) => i) }],
    meshes,
    materials,
    buffers: [{ byteLength: offset }],
    bufferViews: views,
    accessors,
  };
  const raw = Buffer.from(JSON.stringify(document));
  const json = Buffer.alloc(Math.ceil(raw.length / 4) * 4, 0x20);
  raw.copy(json);
  const header = Buffer.alloc(20);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + offset, 8);
  header.writeUInt32LE(json.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(offset, 0);
  binaryHeader.writeUInt32LE(0x004e4942, 4);
  await writeFile(
    path,
    Buffer.concat([header, json, binaryHeader, ...buffers]),
  );
}
