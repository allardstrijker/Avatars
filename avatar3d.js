"use strict";

const avatar3D = (() => {
  const shape = [];
  function point(lat, lon) {
    const phi = lat * Math.PI / 14;
    const theta = lon * Math.PI / 12;
    return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
  }
  for (let lat = 0; lat < 14; lat++) {
    for (let lon = 0; lon < 24; lon++) {
      const a = point(lat, lon), b = point(lat + 1, lon);
      const c = point(lat + 1, lon + 1), d = point(lat, lon + 1);
      shape.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const sphere = new Float32Array(shape);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const vertex = `
    attribute vec3 position;
    uniform vec3 center, size;
    uniform float yaw, pitch, aspect, zoom;
    varying vec3 normal;
    vec3 rotate(vec3 v) {
      float c = cos(yaw), s = sin(yaw);
      v = vec3(c*v.x+s*v.z, v.y, c*v.z-s*v.x);
      float p = cos(pitch), q = sin(pitch);
      return vec3(v.x, p*v.y-q*v.z, q*v.y+p*v.z);
    }
    void main() {
      vec3 p = rotate(position * size + center);
      float perspective = 4.0 - p.z;
      gl_Position = vec4(p.x * zoom / aspect, (p.y + 0.13) * zoom, -p.z * 1.5, perspective);
      normal = rotate(position / size);
    }`;
  const fragment = `
    precision mediump float;
    uniform vec3 color;
    varying vec3 normal;
    void main() {
      vec3 n = normalize(normal);
      float light = max(0.0, dot(n, normalize(vec3(-0.45,0.65,0.7))));
      float rim = pow(1.0 - max(0.0,n.z), 3.0);
      gl_FragColor = vec4(color*(0.62+0.38*light)+vec3(0.11,0.14,0.18)*rim,1.0);
    }`;

  function rgb(hex) {
    const value = Number.parseInt(hex.slice(1), 16);
    return [value >> 16, (value >> 8) & 255, value & 255].map(channel => channel / 255);
  }

  function parts({palette, gender, hairLength, glasses}) {
    const [, skin, hair, shirt] = palette;
    const pieces = [];
    const add = (x, y, z, width, height, depth, color) =>
      pieces.push({center: [x,y,z], size: [width,height,depth], color: rgb(color)});

    add(0,-0.87,0,0.69,0.42,0.33,shirt);
    add(0,-0.46,0,0.17,0.27,0.17,skin);
    const faceWidth = gender === "vrouw" ? 0.368 : gender === "man" ? 0.393 : 0.38;
    add(0,0.02,0,faceWidth,0.51,0.36,skin);
    if (hairLength !== "kaal") add(0,0.32,-0.09,0.402,0.31,0.36,hair);

    for (const side of [-1,1]) {
      add(side*0.38,-0.015,0,0.077,0.115,0.096,skin);
      add(side*0.145,0.086,0.328,0.086,0.047,0.033,"#fff4e8");
      add(side*0.143,0.086,0.355,0.033,0.041,0.017,"#292732");
      add(side*0.145,0.171,0.322,0.079,0.018,0.028,hair);
      if (glasses) {
        add(side*0.151,0.085,0.316,0.112,0.078,0.05,"#445263");
        add(side*0.151,0.085,0.361,0.086,0.055,0.014,"#eee1dc");
        add(side*0.143,0.086,0.374,0.031,0.036,0.012,"#292732");
      }
      if (hairLength === "halflang" || hairLength === "lang") {
        const long = hairLength === "lang";
        add(side*0.325,long ? -0.13 : 0.035,-0.11,0.126,long ? 0.57 : 0.38,0.19,hair);
      }
    }
    if (glasses) add(0,0.095,0.366,0.056,0.015,0.012,"#445263");
    if (hairLength !== "kaal") add(-0.09,0.405,0.165,0.27,0.16,0.19,hair);
    add(0,-0.02,0.337,0.071,0.101,0.084,skin);
    add(0,-0.219,0.321,0.12,0.021,0.031,"#693c44");
    return pieces;
  }

  let shared;
  function renderer() {
    if (shared) return shared;
    const surface = document.createElement("canvas");
    const gl = surface.getContext("webgl", {alpha:true, antialias:true});
    if (!gl) return null;
    const program = gl.createProgram();

    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const mesh = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ARRAY_BUFFER, sphere, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(["center","size","yaw","pitch","aspect","zoom","color"]
      .map(name => [name, gl.getUniformLocation(program, name)]));
    gl.enable(gl.DEPTH_TEST);

    shared = {surface, gl, uniforms};
    surface.addEventListener("webglcontextrestored", () => { shared = undefined; });
    return shared;
  }

  function mount(portrait, appearance, style) {
    if (!renderer()) return null;
    const canvas = document.createElement("canvas");
    canvas.className = "avatar3d";
    canvas.setAttribute("aria-hidden", "true");
    const image = canvas.getContext("2d");
    if (!image) return null;
    const model = parts(appearance);
    let frame = 0;
    let last = -Infinity;
    portrait.append(canvas);

    function draw(time) {
      frame = requestAnimationFrame(draw);
      const {surface, gl, uniforms} = renderer() || {};
      canvas.hidden = !gl || gl.isContextLost();
      if (canvas.hidden) return;
      const tile = portrait.parentElement;
      const talking = tile.classList.contains("speaking") && !portrait.querySelector("video");
      const motion = !reduceMotion.matches;
      const width = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2));
      const height = Math.round(canvas.clientHeight * Math.min(devicePixelRatio, 2));
      if (!width || !height || time - last < (talking ? 33 : 125)) return;
      last = time;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;

      }
      if (surface.width !== width || surface.height !== height) {
        surface.width = width;
        surface.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(uniforms.aspect, width / height);
      gl.uniform1f(uniforms.zoom, 4.05);
      const pose = talking ? avatarGestures.pose() : avatarGestures.sample(portrait, time);
      const radians = Math.PI / 180;
      gl.uniform1f(uniforms.yaw, motion ? Math.sin(time / 1550 + style) * (talking ? 0.24 : 0.1) + pose.yaw * radians : 0);
      gl.uniform1f(uniforms.pitch, motion ? Math.sin(time / 760 + style) * (talking ? 0.065 : 0.022) + pose.pitch * radians : 0);
      model.forEach(({center, size, color}, index) => {
        gl.uniform3fv(uniforms.center, center);
        const mouth = index === model.length - 1;
        const mouthMotion = talking && motion ? Math.abs(Math.sin(time / 69)) * .054 : pose.smile * .038;
        gl.uniform3fv(uniforms.size, mouth
          ? [size[0] + pose.smile * .034, size[1] + mouthMotion, size[2]]
          : size);
        gl.uniform3fv(uniforms.color, color);
        gl.drawArrays(gl.TRIANGLES, 0, sphere.length / 3);
      });
      image.clearRect(0, 0, width, height);
      image.drawImage(surface, 0, 0);
    }
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      canvas.remove();
    };
  }

  return {mount};
})();
