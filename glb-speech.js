"use strict";

// Add a short talking loop to a GLB that already has mouth shapes.
const glbSpeech = (() => {
  const name = "AvatarAI spreken";
  const jsonChunk = 0x4e4f534a;
  const binaryChunk = 0x004e4942;

  function addClip(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 28 || view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 || view.getUint32(16, true) !== jsonChunk) return null;
    const binaryHeader = 20 + view.getUint32(12, true);
    if (binaryHeader + 8 > view.byteLength || view.getUint32(binaryHeader + 4, true) !== binaryChunk) return null;
    const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, binaryHeader - 20)));
    if (gltf.animations?.length || gltf.buffers?.length !== 1 || gltf.buffers[0].uri) return null;
    const channels = gltf.nodes.flatMap((node, index) => {
      const mesh = gltf.meshes?.[node.mesh];
      const names = mesh?.extras?.targetNames;
      const count = mesh?.primitives?.[0]?.targets?.length;
      const mouth = ["jawOpen", "mouthOpen", "viseme_aa"]
        .map(shape => names?.findIndex(target => target.toLowerCase() === shape.toLowerCase()) ?? -1)
        .find(target => target >= 0 && target < count);
      return mouth === undefined ? [] : [{node: index, count, mouth, rest: node.weights || mesh.weights || []}];
    });
    if (!channels.length) return null;

    const bytes = view.getUint32(binaryHeader, true);
    if (binaryHeader + 8 + bytes !== view.byteLength) return null;
    const blocks = [new Uint8Array(buffer, binaryHeader + 8, bytes)];
    let offset = bytes;
    const times = [0, .13, .24, .38, .52, .65, .79, .93, 1.04, 1.2];
    const openings = [0, .34, .07, .46, .10, .29, .02, .38, .08, 0];
    function accessor(values, limits = {}) {
      const block = new Uint8Array(values.length * 4);
      const floats = new DataView(block.buffer);
      values.forEach((value, index) => floats.setFloat32(index * 4, value, true));
      const bufferView = gltf.bufferViews.push({buffer: 0, byteOffset: offset, byteLength: block.length}) - 1;
      blocks.push(block);
      offset += block.length;
      return gltf.accessors.push({bufferView, componentType: 5126, count: values.length, type: "SCALAR", ...limits}) - 1;
    }
    const input = accessor(times, {min: [0], max: [Math.fround(times.at(-1))]});
    gltf.animations = [{
      name,
      samplers: channels.map(({count, mouth, rest}) => ({
        input,
        output: accessor(openings.flatMap(open => Array.from({length: count}, (_, i) =>
          i === mouth ? Math.max(rest[i] || 0, open) : rest[i] || 0))),
        interpolation: "LINEAR"
      })),
      channels: channels.map(({node}, sampler) => ({sampler, target: {node, path: "weights"}}))
    }];
    gltf.buffers[0].byteLength = offset;

    const json = new TextEncoder().encode(JSON.stringify(gltf));
    const padding = new Uint8Array((4 - json.length % 4) % 4).fill(32);
    const jsonSize = json.length + padding.length;
    const header = new DataView(new ArrayBuffer(20));
    [0x46546c67, 2, 28 + jsonSize + offset, jsonSize, jsonChunk]
      .forEach((value, index) => header.setUint32(index * 4, value, true));
    const bin = new DataView(new ArrayBuffer(8));
    bin.setUint32(0, offset, true);
    bin.setUint32(4, binaryChunk, true);
    return new Blob([header.buffer, json, padding, bin.buffer, ...blocks], {type: "model/gltf-binary"});
  }

  return {addClip, name};
})();
