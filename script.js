const stage = document.querySelector(".stage");
const dialogue = document.querySelector(".dialogue");
const prompt = document.querySelector(".prompt");
const doorway = document.querySelector(".doorway");
const doorwayImage = document.querySelector(".doorway__image");
const nextPage = document.querySelector(".doorway__next");
const question = document.querySelector(".question");
const who = document.querySelector(".question__who");
const why = document.querySelector(".question__why");
const openingWhy = document.querySelector(".response__question");
const answer = document.querySelector(".answer");
const choice = document.querySelector(".answer__choice");
const birthday = document.querySelector(".answer__birthday");
const scrollPrompt = document.querySelector(".prompt__scroll");
const choosePrompt = document.querySelector(".prompt__choose");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const AudioEngine = window.AudioContext || window.webkitAudioContext;

let pendingFrame = 0;
let revealed = false;
let hasScrolledIntoTransition = false;
let audioContext;
let chimeWave;
let requestedChimeAt = -Infinity;
let lastChimeAt = -Infinity;

function soundChime() {
  const now = performance.now();
  if (document.hidden || audioContext.state !== "running" ||
      now - requestedChimeAt > 250 || now - lastChimeAt < 180) return;

  lastChimeAt = now;
  const start = audioContext.currentTime;
  const tone = audioContext.createOscillator();
  const volume = audioContext.createGain();
  tone.setPeriodicWave(chimeWave);
  tone.frequency.value = 784;
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(.085, start + .018);
  volume.gain.exponentialRampToValueAtTime(.0001, start + .46);
  tone.connect(volume);
  volume.connect(audioContext.destination);
  tone.onended = () => volume.disconnect();
  tone.start(start);
  tone.stop(start + .47);
}

function playChime() {
  if (!AudioEngine || document.hidden) return;

  requestedChimeAt = performance.now();
  try {
    if (!audioContext) {
      audioContext = new AudioEngine();
      chimeWave = audioContext.createPeriodicWave(
        new Float32Array([0, 0, 0]),
        new Float32Array([0, 1, .14]),
      );
    }

    if (audioContext.state === "running") {
      soundChime();
    } else {
      audioContext.resume().then(soundChime).catch(() => {});
    }
  } catch {
    // Audio may be unavailable in an embedded preview.
  }
}

function unlockAudio(event) {
  if (event.isTrusted && audioContext?.state !== "running") playChime();
}

function easeInRange(progress, start, end) {
  const fraction = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return fraction * fraction * (3 - 2 * fraction);
}

function updateScene() {
  pendingFrame = 0;
  if (revealed) return;

  const viewport = document.documentElement;
  const distance = viewport.scrollHeight - viewport.clientHeight;
  let progress = distance > 0 ? Math.min(1, Math.max(0, scrollY / distance)) : 0;
  if (reducedMotion.matches) progress = progress >= .5 ? 1 : 0;

  const inTransition = progress >= (hasScrolledIntoTransition ? .02 : .08);
  if (inTransition !== hasScrolledIntoTransition) {
    hasScrolledIntoTransition = inTransition;
    playChime();
  }

  const canChoose = progress >= .83;
  const canScroll = progress < .5;
  const focusWasOnPrompt = document.activeElement === scrollPrompt;
  const focusWasOnAnswer = document.activeElement === answer;

  stage.style.setProperty("--intro", 1 - easeInRange(progress, 0, .63));
  stage.style.setProperty("--choice", easeInRange(progress, .25, .83));
  stage.style.setProperty("--scroll-cue", 1 - easeInRange(progress, 0, .53));
  stage.style.setProperty("--choose-cue", easeInRange(progress, .52, .83));

  scrollPrompt.disabled = !canScroll;
  scrollPrompt.setAttribute("aria-hidden", String(!canScroll));
  openingWhy.setAttribute("aria-hidden", String(progress >= .63));
  answer.disabled = !canChoose;
  answer.setAttribute("aria-hidden", String(!canChoose));
  choosePrompt.setAttribute("aria-hidden", String(!canChoose));

  if (focusWasOnPrompt && !canScroll) question.focus({ preventScroll: true });
  if (canChoose && document.activeElement === question) answer.focus({ preventScroll: true });
  if (focusWasOnAnswer && !canChoose) question.focus({ preventScroll: true });
}

function scheduleUpdate() {
  if (!pendingFrame && !revealed) pendingFrame = requestAnimationFrame(updateScene);
}

scrollPrompt.addEventListener("click", () => {
  window.scrollTo({
    top: document.documentElement.scrollHeight,
    behavior: reducedMotion.matches ? "instant" : "smooth",
  });
});

answer.addEventListener("click", () => {
  playChime();

  if (revealed) {
    stage.dataset.doorway = "";
    doorway.inert = false;
    doorwayImage.focus({ preventScroll: true });
    dialogue.inert = true;
    prompt.inert = true;
    return;
  }

  revealed = true;
  stage.dataset.revealed = "";
  who.setAttribute("aria-hidden", "true");
  why.removeAttribute("aria-hidden");
  choice.setAttribute("aria-hidden", "true");
  birthday.removeAttribute("aria-hidden");
  question.focus({ preventScroll: true });
});

doorway.addEventListener("transitionstart", event => {
  if (event.propertyName === "opacity" &&
      (event.target === doorway || event.target.classList.contains("speech"))) {
    playChime();
  }
});

nextPage.addEventListener("click", async event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
      event.shiftKey || event.altKey || reducedMotion.matches) return;

  event.preventDefault();
  if (stage.hasAttribute("data-leaving")) return;
  stage.dataset.leaving = "";
  playChime();

  const fade = doorway.getAnimations().find(animation => animation.animationName === "leave-doorway");
  await fade?.finished.catch(() => {});
  window.location.assign(nextPage.href);
});

window.addEventListener("pointerdown", unlockAudio, { passive: true });
window.addEventListener("pointerup", unlockAudio, { passive: true });
window.addEventListener("touchend", unlockAudio, { passive: true });
window.addEventListener("keydown", unlockAudio);
window.addEventListener("scroll", scheduleUpdate, { passive: true });
window.addEventListener("resize", scheduleUpdate);
window.addEventListener("pageshow", () => {
  delete stage.dataset.leaving;
  scheduleUpdate();
});
reducedMotion.addEventListener("change", scheduleUpdate);
updateScene();
playChime();
