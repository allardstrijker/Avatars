"use strict";

// Add speech and blink loops to GLB models that expose facial shapes.
const glbSpeech = (() => {
  const name = "AvatarAI spreken";
  const idle = "AvatarAI rust";
  const jsonChunk = 0x4e4f534a;
  const binaryChunk = 0x004e4942;

  function addClip(buffer) {
    const view = new DataView(buffer);
    if (view.byteLength < 28 || view.getUint32(0, true) !== 0x46546c67 ||
        view.getUint32(4, true) !== 2 || view.getUint32(16, true) !== jsonChunk) return null;
    const binaryHeader = 20 + view.getUint32(12, true);
    if (binaryHeader + 8 > view.byteLength || view.getUint32(binaryHeader + 4, true) !== binaryChunk) return null;
    const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, binaryHeader - 20)));
    if (gltf.animations?.length || gltf.buffers?.length !== 1 || gltf.buffers[0].uri ||
        gltf.images?.some(image => image.uri && !image.uri.startsWith("data:"))) return null;
    const faces = gltf.nodes.flatMap((node, index) => {
      const mesh = gltf.meshes?.[node.mesh];
      const names = mesh?.extras?.targetNames?.map(target => target.toLowerCase());
      const count = mesh?.primitives?.[0]?.targets?.length;
      if (!names || !count) return [];
      const find = name => names.indexOf(name.toLowerCase());
      const mouth = ["jawOpen", "mouthOpen", "viseme_aa"].map(find).find(i => i >= 0 && i < count);
      const eyes = (find("eyesClosed") >= 0 ? ["eyesClosed"] : ["eyeBlinkLeft", "eyeBlinkRight"])
        .map(find).filter(i => i >= 0 && i < count);
      const smile = find("mouthSmile") >= 0 ? [find("mouthSmile")] :
        ["mouthSmileLeft", "mouthSmileRight"].map(find).filter(i => i >= 0 && i < count);
      return [{node: index, count, mouth, eyes, smile, rest: node.weights || mesh.weights || []}];
    });
    const mouths = faces.filter(face => face.mouth !== undefined);
    const eyelids = faces.filter(face => face.eyes.length);
    const smiles = faces.filter(face => face.smile.length);
    const head = gltf.nodes.findIndex(node => /^(head|mixamorig:?head)$/i.test(node.name || ""));
    if (!mouths.length && !eyelids.length && !smiles.length && head < 0) return null;

    const bytes = view.getUint32(binaryHeader, true);
    if (binaryHeader + 8 + bytes !== view.byteLength) return null;
    const blocks = [new Uint8Array(buffer, binaryHeader + 8, bytes)];
    let offset = bytes;
    function accessor(values, limits = {}, type = "SCALAR") {
      const block = new Uint8Array(values.length * 4);
      const floats = new DataView(block.buffer);
      values.forEach((value, index) => floats.setFloat32(index * 4, value, true));
      const bufferView = gltf.bufferViews.push({buffer: 0, byteOffset: offset, byteLength: block.length}) - 1;
      blocks.push(block);
      offset += block.length;
      return gltf.accessors.push({bufferView, componentType: 5126, count: values.length / (type === "VEC4" ? 4 : 1), type, ...limits}) - 1;
    }
    function clip(label, channels, times, levels, targets) {
      const input = accessor(times, {min: [0], max: [Math.fround(times.at(-1))]});
      return {
        name: label,
        samplers: channels.map(face => {
          const selected = targets(face);
          const weights = levels.flatMap(level => Array.from({length: face.count}, (_, i) =>
            selected.includes(i) ? Math.max(face.rest[i] || 0, level) : face.rest[i] || 0));
          return {input, output: accessor(weights), interpolation: "LINEAR"};
        }),
        channels: channels.map(({node}, sampler) => ({sampler, target: {node, path: "weights"}}))
      };
    }
    gltf.animations = [];
    if (mouths.length) gltf.animations.push(clip(name, mouths,
      [0, .13, .24, .38, .52, .65, .79, .93, 1.04, 1.2], [0, .34, .07, .46, .10, .29, .02, .38, .08, 0],
      face => [face.mouth]));
    if (eyelids.length) gltf.animations.push(clip(idle, eyelids,
      [0, 1.9, 1.98, 2.12, 4.65, 4.73, 4.87, 6.7], [0, 0, .88, 0, 0, .9, 0, 0],
      face => face.eyes));
    if (smiles.length) gltf.animations.push(clip(avatarGestures.clipName("lachen"), smiles,
      [0, .35, .63, 1, 1.36, 1.75, 2], [0, .22, .62, .5, .61, .22, 0],
      face => face.smile));
    if (head >= 0) {
      const rest = gltf.nodes[head].rotation || [0, 0, 0, 1];
      const times = Array.from({length: 21}, (_, i) => i / 10);
      const input = accessor(times, {min: [0], max: [2]});
      // Apply yaw and pitch relative to the existing head joint rotation.
      function rotation(yaw, pitch) {
        const y = yaw * Math.PI / 360;
        const x = pitch * Math.PI / 360;
        const q = [Math.sin(x) * Math.cos(y), Math.cos(x) * Math.sin(y),
          -Math.sin(x) * Math.sin(y), Math.cos(x) * Math.cos(y)];
        const [a,b,c,d] = rest;
        const [e,f,g,h] = q;
        return [d*e+a*h+b*g-c*f, d*f-a*g+b*h+c*e,
          d*g+a*f-b*e+c*h, d*h-a*e-b*f-c*g];
      }
      for (const gesture of avatarGestures.names.filter(name => name !== "lachen")) {
        const weights = times.flatMap(time => {
          const pose = avatarGestures.pose(gesture, time / 2);
          return rotation(pose.yaw * .68, pose.pitch * .75);
        });
        gltf.animations.push({
          name: avatarGestures.clipName(gesture),
          samplers: [{input, output: accessor(weights, {}, "VEC4"), interpolation: "LINEAR"}],
          channels: [{sampler: 0, target: {node: head, path: "rotation"}}]
        });
      }
    }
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

  return {addClip, name, idle};
})();
