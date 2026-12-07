"use strict";

const modelAvatars = (() => {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let rendererReady;

  function modelPaths(expert) {
    const file = expert.model || `${expert.id}.glb`;
    const files = expert.id === "allard" ? ["allard.glb", file, "allard.gbd"] : [file];
    return [...new Set(files)].filter(name => /^[^/\\]+\.(glb|gbd)$/i.test(name))
      .map(name => new URL(`models/${encodeURIComponent(name)}`, document.baseURI));
  }

  const motion = new WeakMap();
  const filming = {
    allard: {framing: "hoofd", angle: 0},
    caitlin: {framing: "hoofd", angle: 0},
    gerrit: {framing: "hoofd", angle: 0},
    babette: {framing: "portret", angle: 180},
    anna: {framing: "portret", angle: 180}
  };

  function framePortrait(viewer, expert) {
    const profile = filming[expert.id] || {};
    const size = viewer.getDimensions();
    const center = viewer.getBoundingBoxCenter();
    const framing = expert.modelkader || profile.framing || (size.y > size.z * 2.8 && size.y > size.x * .85 ? "hoofd" : "portret");
    const angle = expert.modelhoek === undefined ? (profile.angle || 0) : Number(expert.modelhoek);
    const top = framing === "hoofd";
    const scale = Math.max(.001, size.y);
    const radius = scale * (top ? .36 : 1.65);
    const baseline = {angle: Number.isFinite(angle) ? angle : 0, radius};
    viewer.setAttribute("field-of-view", "37deg");
    viewer.setAttribute("min-camera-orbit", "auto auto 0.0001m");
    viewer.setAttribute("camera-target", `${center.x}m ${center.y + (top ? .387 * scale : 0)}m ${center.z}m`);
    orbit(viewer, baseline);
    viewer.jumpCameraToGoal();
    motion.set(viewer, {...baseline, frame: 0, speaking: false});
  }

  function orbit(viewer, view, offset = 0, tilt = 0) {
    viewer.setAttribute("camera-orbit", `${view.angle + offset}deg ${88 + tilt}deg ${view.radius}m`);
  }

  function stopMotion(viewer) {
    const view = motion.get(viewer);
    if (!view) return;
    cancelAnimationFrame(view.frame);
    view.frame = 0;
    viewer.pause();
    motion.delete(viewer);
  }

  function supports(portrait, name) {
    const viewer = portrait.querySelector("model-viewer");
    if (!viewer?.loaded) return false;
    return name !== "lachen" || viewer.availableAnimations.includes(avatarGestures.clipName(name));
  }

  function update(portrait) {
    const viewer = portrait?.querySelector("model-viewer");
    if (!viewer || !viewer.loaded) return;
    const view = motion.get(viewer);
    if (!view) return;
    const speaking = portrait.parentElement.classList.contains("speaking") && !portrait.querySelector("video");
    const enabled = !reduceMotion.matches;
    const animations = viewer.availableAnimations || [];
    const gesture = speaking ? undefined : avatarGestures.get(portrait);
    const gestureClip = gesture && avatarGestures.clipName(gesture.name);
    const desired = speaking
      ? animations.find(animation => animation === glbSpeech.name) ||
        animations.find(animation => animation !== glbSpeech.idle && !animation.startsWith("AvatarAI gebaar "))
      : animations.find(animation => animation === gestureClip) ||
        animations.find(animation => animation === glbSpeech.idle);
    view.speaking = speaking;
    if (enabled && desired) {
      if (viewer.animationName !== desired) viewer.animationName = desired;
      viewer.play();
    } else {
      viewer.pause();
      if (viewer.animationName?.startsWith("AvatarAI ")) viewer.currentTime = 0;
    }

    if (view.frame) return;
    const phase = view.angle * Math.PI / 180 + portrait.parentElement.offsetTop / 90;
    let last = 0;
    function move(now) {
      view.frame = requestAnimationFrame(move);
      if (now - last < 80 || document.hidden) return;
      last = now;
      if (reduceMotion.matches) {
        orbit(viewer, view);
        viewer.pause();
        return;
      }
      const bounds = viewer.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= innerHeight || portrait.querySelector("video")) return;
      const yaw = view.speaking ? Math.sin(now / 470) * 5 : Math.sin(now / 1450 + phase) * 3;
      const tilt = view.speaking ? Math.sin(now / 310) * 2 : Math.sin(now / 1030 + phase) * 1.4;
      const current = view.speaking ? undefined : avatarGestures.get(portrait);
      const hasJointMotion = current && animations.includes(avatarGestures.clipName(current.name));
      const pose = current && !hasJointMotion ? avatarGestures.sample(portrait, now) : {yaw: 0, pitch: 0};
      orbit(viewer, view, yaw + pose.yaw * .62, tilt + pose.pitch * .55);
    }
    view.frame = requestAnimationFrame(move);
  }

  function mount(portrait, expert, report) {
    const controller = new AbortController();
    const {signal} = controller;
    let viewer;
    let objectURL;
    const failed = [];

    async function show(url) {
      const response = await fetch(url, {method: "HEAD", signal, cache: "no-cache"});
      if (!response.ok) return false;
      rendererReady ??= import("./vendor/model-viewer.min.mjs");
      await rendererReady;
      if (signal.aborted) return false;
      let source = url.href;
      if (expert.modelmond !== "nee") {
        try {
          const model = await fetch(url, {signal});
          if (model.ok) {
            const bytes = await model.arrayBuffer();
            const glb = glbSpeech.addClip(bytes);
            if (glb) {
              objectURL = URL.createObjectURL(glb);
              source = objectURL;
            }
          }
        } catch (error) {
          if (!signal.aborted) console.warn("Mondanimatie niet toegevoegd:", error);
        }
      }
      if (signal.aborted) return false;
      viewer = document.createElement("model-viewer");
      viewer.className = "glb-avatar pending";
      viewer.setAttribute("loading", "eager");
      viewer.setAttribute("reveal", "auto");
      viewer.setAttribute("interaction-prompt", "none");
      viewer.setAttribute("disable-tap", "");
      return new Promise(resolve => {
        function finish(ok) {
          if (ok) {
            framePortrait(viewer, expert);
            viewer.classList.remove("pending");
            update(portrait);
            reduceMotion.addEventListener("change", () => update(portrait), {signal});
          } else {
            stopMotion(viewer);
            viewer.remove();
            if (objectURL) URL.revokeObjectURL(objectURL);
            objectURL = undefined;
          }
          resolve(ok);
        }
        viewer.addEventListener("load", () => finish(true), {once: true, signal});
        viewer.addEventListener("error", () => finish(false), {once: true, signal});
        signal.addEventListener("abort", () => finish(false), {once: true});
        viewer.setAttribute("src", source);
        portrait.append(viewer);
      });
    }

    async function load() {
      for (const url of modelPaths(expert)) {
        const name = decodeURIComponent(url.pathname.split("/").pop());
        try {
          if (await show(url)) {
            report(true, `model ${name} geladen.`);
            return;
          }
        } catch (error) {
          if (!signal.aborted) console.warn(`Model ${name}:`, error);
        }
        if (signal.aborted) return;
        failed.push(name);
      }
      report(false, `ingebouwde avatar. Geen bruikbaar model gevonden (${failed.join(", ")}).`);
    }

    load();
    return () => {
      controller.abort();
      viewer?.remove();
    };
  }

  return {mount, update, supports};
})();
