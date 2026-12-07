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

  function update(portrait) {
    const viewer = portrait?.querySelector("model-viewer");
    if (!viewer || !viewer.loaded || !viewer.availableAnimations?.length) return;
    if (portrait.parentElement.classList.contains("speaking") &&
        !portrait.querySelector("video") && !reduceMotion.matches) viewer.play();
    else viewer.pause();
  }

  function mount(portrait, expert, report) {
    const controller = new AbortController();
    const {signal} = controller;
    let viewer;
    const failed = [];

    async function show(url) {
      const response = await fetch(url, {method: "HEAD", signal, cache: "no-cache"});
      if (!response.ok) return false;
      rendererReady ??= import("./vendor/model-viewer.min.mjs");
      await rendererReady;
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
            viewer.classList.remove("pending");
            update(portrait);
          } else viewer.remove();
          resolve(ok);
        }
        viewer.addEventListener("load", () => finish(true), {once: true, signal});
        viewer.addEventListener("error", () => finish(false), {once: true, signal});
        signal.addEventListener("abort", () => finish(false), {once: true});
        viewer.setAttribute("src", url.href);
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

  return {mount, update};
})();
