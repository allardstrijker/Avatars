"use strict";

const avatarGestures = (() => {
  const names = ["lachen", "achterom", "omlaag", "luisteren", "ja", "nee"];
  const active = new WeakMap();
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 2000;
  const clipName = name => `AvatarAI gebaar ${name}`;

  function pose(name, progress, direction = 1) {
    const t = Math.max(0, Math.min(1, progress));
    const accent = Math.sin(t * Math.PI) ** 2;
    switch (name) {
      case "lachen": return {yaw: 0, pitch: -3 * accent, smile: accent};
      case "achterom": return {yaw: direction * 66 * accent, pitch: -4 * accent, smile: 0};
      case "omlaag": return {yaw: 0, pitch: 20 * accent, smile: 0};
      case "luisteren": return {yaw: direction * 9 * accent, pitch: 6 * accent, smile: 0};
      case "ja": return {yaw: 0, pitch: 14 * accent * Math.sin(t * 4 * Math.PI), smile: 0};
      case "nee": return {yaw: 20 * accent * Math.sin(t * 4 * Math.PI), pitch: 0, smile: 0};
      default: return {yaw: 0, pitch: 0, smile: 0};
    }
  }

  function begin(portrait, name, onEnd) {
    if (preference.matches) return;
    clear(portrait);
    const gesture = {name, started: performance.now(), direction: Math.random() < .5 ? -1 : 1};
    gesture.timeout = setTimeout(() => {
      active.delete(portrait);
      onEnd();
    }, duration);
    active.set(portrait, gesture);
  }

  function get(portrait) {
    return preference.matches ? undefined : active.get(portrait);
  }

  function clear(portrait) {
    const gesture = active.get(portrait);
    if (!gesture) return;
    clearTimeout(gesture.timeout);
    active.delete(portrait);
  }

  function sample(portrait, now) {
    const gesture = get(portrait);
    return gesture ? pose(gesture.name, (now - gesture.started) / duration, gesture.direction) : pose();
  }

  return {names, clipName, duration, pose, begin, get, clear, sample};
})();
