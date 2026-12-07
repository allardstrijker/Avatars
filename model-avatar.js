"use strict";

const modelAvatars = (() => {
  const renderer = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.1.0/dist/model-viewer.min.js";
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let rendererReady;

  function modelPaths(expert) {
    const file = expert.model || `${expert.id}.glb`;
    const files = expert.id === "allard" && !expert.model ? [file, "allard.gbd"] : [file];
    return files.filter(name => /^[^/\\]+\.(glb|gbd)$/i.test(name))
      .map(name => new URL(`models/${encodeURIComponent(name)}`, document.baseURI));
  }

  function update(portrait) {
    const viewer = portrait?.querySelector("model-viewer");
    if (!viewer || viewer.hidden || !viewer.availableAnimations?.length) return;
    if (portrait.parentElement.classList.contains("speaking") &&
        !portrait.querySelector("video") && !reduceMotion.matches) viewer.play();
    else viewer.pause();
  }

  function mount(portrait, expert, onModelReady) {
    const paths = modelPaths(expert);
    if (!paths.length) return;
    const controller = new AbortController();
    const {signal} = controller;
    let viewer;

    async function load() {
      try {
        let url;
        for (const candidate of paths) {
          const response = await fetch(candidate, {method: "HEAD", signal});
          if (response.ok) {
            url = candidate;
            break;
          }
        }
        if (!url || signal.aborted) return;
        rendererReady ??= import(renderer).catch(error => {
          rendererReady = undefined;
          throw error;
        });
        await rendererReady;
        if (signal.aborted) return;
        viewer = document.createElement("model-viewer");
        viewer.className = "glb-avatar";
        // Keep the built-in portrait visible while the model loads. A viewer
        // inside display:none would have no viewport to load into.
        viewer.hidden = true;
        viewer.setAttribute("loading", "eager");
        viewer.setAttribute("interaction-prompt", "none");
        viewer.setAttribute("disable-tap", "");
        viewer.addEventListener("load", () => {
          viewer.hidden = false;
          onModelReady();
          update(portrait);
        }, {once: true, signal});
        viewer.addEventListener("error", () => viewer.remove(), {once: true, signal});
        viewer.setAttribute("src", url.href);
        portrait.append(viewer);
      } catch {
        // Missing files, unavailable rendering, or aborted loads leave the built-in portrait visible.
      }
    }

    load();
    return () => {
      controller.abort();
      viewer?.remove();
    };
  }

  return {mount, update};
})();
