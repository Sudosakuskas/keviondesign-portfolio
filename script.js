const desktop = document.querySelector("#desktop");
const bootScreen = document.querySelector("[data-boot-screen]");
const unlockPanel = document.querySelector("[data-unlock-panel]");
const unlockTrack = document.querySelector("[data-unlock-track]");
const unlockThumb = document.querySelector("[data-unlock-thumb]");
const bootStatus = document.querySelector("[data-boot-status] span");

const windows = {
  about: document.querySelector("#about-window"),
  skills: document.querySelector("#skills-window"),
  projects: document.querySelector("#projects-window"),
  robot: document.querySelector("#robot-window"),
  coffee: document.querySelector("#coffee-window"),
  mini: document.querySelector("#mini-window"),
  materials: document.querySelector("#materials-window"),
  gallery: document.querySelector("#gallery-window"),
  readme: document.querySelector("#readme-window"),
  contact: document.querySelector("#contact-window"),
};

let topZ = 200;
const windowNames = new WeakMap();
const windowAnimations = new WeakMap();
const motionOK = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const dockButtons = [...document.querySelectorAll(".dock-item[data-window]")];
const criticalAssetPaths = [
  "./assets/macbook/desktop-wallpaper-think-different.jpeg",
  "./assets/legacy/desktop-robot/current/portfolio-page-01.png",
  "./assets/legacy/desktop-robot/current/prototype-closeup.jpeg",
  "./assets/legacy/desktop-robot/current/exhibition-view.jpeg",
  "./assets/legacy/37-latte/home.png",
  "./assets/brain-office/brain-office-hero.png",
  "./assets/brain-office/focus-time.png",
  "./assets/brain-office/mood-thinking.png",
  "./assets/small-works/emotional-artwall-2.png",
  "./assets/small-works/liquid-metal-evtol-1.png",
  "./assets/small-works/mclaren-motorbike-1.png",
];

Object.entries(windows).forEach(([name, win]) => {
  if (win) {
    windowNames.set(win, name);
  }
});

function updateClock() {
  const now = new Date();
  const lockTime = document.querySelector("[data-lock-time]");
  const desktopTime = document.querySelector("[data-desktop-time]");
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
  const day = now.toLocaleDateString("en-US", { weekday: "short" });
  if (lockTime) lockTime.textContent = time;
  if (desktopTime) desktopTime.textContent = `${day} ${time}`;
}

function markReady() {
  if (!bootScreen || bootScreen.classList.contains("is-ready")) return;
  bootScreen.classList.add("is-ready");
  unlockPanel?.setAttribute("aria-hidden", "false");
  if (bootStatus) bootStatus.textContent = "Ready";
}

function setBootStatus(text) {
  if (bootStatus && !bootScreen?.classList.contains("is-ready")) {
    bootStatus.textContent = text;
  }
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function resolveAsset(src) {
  return new URL(src, document.baseURI).href;
}

function imageReady(src) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = "async";
    image.loading = "eager";
    image.onload = async () => {
      try {
        if (image.decode) await image.decode();
      } catch {
        // A decoded image is ideal, but a loaded image is still good enough to proceed.
      }
      resolve(src);
    };
    image.onerror = () => resolve(src);
    image.src = src;
  });
}

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}

async function prewarmImages(urls, { label = "Loading images", timeout = 5200 } = {}) {
  const list = unique(urls);
  if (!list.length) return;
  let done = 0;
  setBootStatus(`${label} 0/${list.length}`);
  await withTimeout(
    Promise.allSettled(
      list.map(async (src) => {
        await imageReady(src);
        done += 1;
        setBootStatus(`${label} ${done}/${list.length}`);
      })
    ),
    timeout
  );
}

function scheduleIdleTask(task) {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(task, { timeout: 1200 });
  } else {
    setTimeout(task, 180);
  }
}

function prewarmRemainingImages(criticalUrls) {
  const allImageUrls = unique([...document.querySelectorAll(".window img")].map((image) => image.currentSrc || image.src));
  const criticalSet = new Set(criticalUrls);
  const remaining = allImageUrls.filter((src) => !criticalSet.has(src));
  let index = 0;

  function warmNextBatch() {
    const batch = remaining.slice(index, index + 3);
    index += batch.length;
    batch.forEach((src) => imageReady(src));
    if (index < remaining.length) scheduleIdleTask(warmNextBatch);
  }

  scheduleIdleTask(warmNextBatch);
}

async function prepareWorkspace() {
  document.querySelectorAll(".window img").forEach((image) => {
    image.loading = "lazy";
    image.decoding = "async";
  });

  const projectCoverUrls = [...document.querySelectorAll(".project-file-grid img, .gallery-main, .gallery-strip img")]
    .map((image) => image.currentSrc || image.src);
  const criticalUrls = unique([
    ...criticalAssetPaths.map(resolveAsset),
    ...projectCoverUrls,
  ]);

  await prewarmImages(criticalUrls, { label: "Preparing visuals", timeout: 5600 });
  markReady();
  prewarmRemainingImages(criticalUrls);
}

function unlockDesktop() {
  bootScreen?.classList.add("is-unlocked");
  document.body.classList.remove("is-locked");
  setTimeout(() => bootScreen?.remove(), 620);
}

function setUnlockProgress(value) {
  const max = Math.max(0, unlockTrack.clientWidth - unlockThumb.clientWidth - 10);
  const next = Math.min(Math.max(value, 0), max);
  unlockTrack.style.setProperty("--progress", `${next}px`);
  return { next, max };
}

if (unlockTrack && unlockThumb) {
  let drag = null;
  let mouseDrag = null;

  unlockThumb.addEventListener("pointerdown", (event) => {
    if (!bootScreen.classList.contains("is-ready")) return;
    const current = Number.parseFloat(getComputedStyle(unlockTrack).getPropertyValue("--progress")) || 0;
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      current,
    };
    unlockThumb.setPointerCapture(event.pointerId);
  });

  unlockThumb.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { next } = setUnlockProgress(drag.current + event.clientX - drag.startX);
    event.preventDefault();
    return next;
  });

  function finishUnlockDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    unlockThumb.releasePointerCapture(event.pointerId);
    const current = Number.parseFloat(getComputedStyle(unlockTrack).getPropertyValue("--progress")) || 0;
    const max = Math.max(0, unlockTrack.clientWidth - unlockThumb.clientWidth - 10);
    drag = null;

    if (current > max * 0.72) {
      setUnlockProgress(max);
      unlockDesktop();
      return;
    }

    unlockTrack.animate(
      [{ "--progress": `${current}px` }, { "--progress": "0px" }],
      { duration: 160, easing: "cubic-bezier(.2,.8,.2,1)" }
    );
    setUnlockProgress(0);
  }

  unlockThumb.addEventListener("pointerup", finishUnlockDrag);
  unlockThumb.addEventListener("pointercancel", finishUnlockDrag);

  unlockThumb.addEventListener("mousedown", (event) => {
    if (!bootScreen.classList.contains("is-ready")) return;
    const current = Number.parseFloat(getComputedStyle(unlockTrack).getPropertyValue("--progress")) || 0;
    mouseDrag = {
      startX: event.clientX,
      current,
    };
    event.preventDefault();
  });

  window.addEventListener("mousemove", (event) => {
    if (!mouseDrag) return;
    setUnlockProgress(mouseDrag.current + event.clientX - mouseDrag.startX);
  });

  window.addEventListener("mouseup", () => {
    if (!mouseDrag) return;
    const current = Number.parseFloat(getComputedStyle(unlockTrack).getPropertyValue("--progress")) || 0;
    const max = Math.max(0, unlockTrack.clientWidth - unlockThumb.clientWidth - 10);
    mouseDrag = null;

    if (current > max * 0.72) {
      setUnlockProgress(max);
      unlockDesktop();
      return;
    }

    setUnlockProgress(0);
  });
}

function bringToFront(win) {
  win.style.zIndex = String(++topZ);
  document.querySelectorAll(".window.is-active-window").forEach((item) => item.classList.remove("is-active-window"));
  win.classList.add("is-active-window");
  syncDockState();
}

function syncDockState() {
  dockButtons.forEach((button) => {
    const win = windows[button.dataset.window];
    button.classList.toggle("is-running", Boolean(win && !win.hidden));
    button.classList.toggle("is-active", Boolean(win && !win.hidden && win.classList.contains("is-active-window")));
  });
}

function activateNextWindow() {
  const visible = Object.values(windows)
    .filter((win) => win && !win.hidden)
    .sort((a, b) => Number(b.style.zIndex || 0) - Number(a.style.zIndex || 0));

  document.querySelectorAll(".window.is-active-window").forEach((item) => item.classList.remove("is-active-window"));
  visible[0]?.classList.add("is-active-window");
  syncDockState();
}

function resetWindow(win) {
  cancelWindowAnimation(win);
  win.classList.remove("is-zoomed", "is-entering", "is-leaving");
  win.style.left = "50%";
  win.style.top = "50%";
  win.style.width = "";
  win.style.height = "";
  win.style.transform = "translate(-50%, -50%)";
  win.style.opacity = "";
  win.style.filter = "";
}

function cancelWindowAnimation(win) {
  const animation = windowAnimations.get(win);
  if (animation) {
    animation.cancel();
    windowAnimations.delete(win);
  }
}

function finishWindowOpen(win, animation) {
  if (windowAnimations.get(win) !== animation || win.dataset.windowState !== "opening") return;
  windowAnimations.delete(win);
  win.dataset.windowState = "idle";
  win.classList.remove("is-entering");
  win.style.opacity = "";
  revealVisibleReaderText(win);
}

function closeWindow(win) {
  if (!win || win.hidden || win.dataset.windowState === "closing") return;

  cancelWindowAnimation(win);
  const startTransform = win.style.transform || "translate(-50%, -50%)";

  if (!motionOK) {
    win.hidden = true;
    resetWindow(win);
    win.dataset.windowState = "idle";
    activateNextWindow();
    return;
  }

  bringToFront(win);
  win.dataset.windowState = "closing";
  win.classList.remove("is-entering");
  win.classList.add("is-leaving");
  win.hidden = true;
  activateNextWindow();

  const ghost = win.cloneNode(true);
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.hidden = false;
  ghost.classList.remove("is-active-window", "is-entering", "is-leaving");
  ghost.classList.add("window-ghost");
  ghost.style.left = win.style.left || "50%";
  ghost.style.top = win.style.top || "50%";
  ghost.style.width = win.style.width || "";
  ghost.style.height = win.style.height || "";
  ghost.style.transform = startTransform;
  ghost.style.zIndex = String(++topZ);
  desktop.append(ghost);

  resetWindow(win);
  win.dataset.windowState = "idle";
  const animation = ghost.animate(
    [
      { opacity: 1, transform: startTransform },
      { opacity: 0, transform: startTransform },
    ],
    { duration: 90, easing: "linear", fill: "both" }
  );

  animation.onfinish = () => {
    ghost.remove();
  };
  setTimeout(() => ghost.remove(), 140);
}

function activateDefaultTab(win) {
  const tabRoot = win.querySelector("[data-default-tab]");
  const tabName = tabRoot?.dataset.defaultTab;
  const nav = tabRoot?.querySelector("[data-tab-nav]");
  if (!tabName || !nav) return;

  const scope = nav.dataset.tabNav;
  const target = `${scope}-${tabName}`;
  nav.querySelectorAll("[data-tab]").forEach((item) => {
    item.classList.toggle("is-active", item.dataset.tab === tabName);
  });
  tabRoot.querySelectorAll(`[data-tab-panel^="${scope}-"]`).forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.tabPanel === target);
  });
}

function openWindow(name, options = {}) {
  const win = windows[name];
  if (!win) return;
  const trigger = options.trigger || document.querySelector(`[data-window="${name}"]`);
  cancelWindowAnimation(win);
  win.dataset.windowState = "opening";
  win.classList.remove("is-leaving");
  win.style.opacity = "";
  win.style.filter = "";

  if (!win.hidden) {
    bringToFront(win);
    win.dataset.windowState = "idle";
    win.classList.remove("is-entering", "is-leaving");
    return;
  }

  document.querySelectorAll(".desk-icon.is-selected").forEach((icon) => icon.classList.remove("is-selected"));
  trigger?.closest(".desk-icon")?.classList.add("is-selected");

  win.hidden = false;
  if (options.reset !== false) resetWindow(win);
  activateDefaultTab(win);
  bringToFront(win);
  if (motionOK) {
    win.classList.add("is-entering");
    const animation = win.animate(
      [
        { opacity: 0, transform: win.style.transform || "translate(-50%, -50%)" },
        { opacity: 1, transform: win.style.transform || "translate(-50%, -50%)" },
      ],
      { duration: 95, easing: "linear" }
    );
    windowAnimations.set(win, animation);
    animation.onfinish = () => {
      finishWindowOpen(win, animation);
    };
    setTimeout(() => finishWindowOpen(win, animation), 150);
  } else {
    win.dataset.windowState = "idle";
    revealVisibleReaderText(win);
  }
}

function zoomWindow(win) {
  bringToFront(win);
  win.classList.add("is-zoomed");
  win.style.transform = "none";
  win.style.left = "0";
  win.style.top = "29px";
  win.style.width = "100%";
  win.style.height = "calc(100% - 29px)";
}

document.querySelectorAll("[data-window]").forEach((trigger) => {
  trigger.addEventListener("dblclick", (event) => {
    event.preventDefault();
    openWindow(trigger.dataset.window, { trigger });
  });

  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    openWindow(trigger.dataset.window, { trigger });
  });
});

desktop?.addEventListener("click", (event) => {
  const isBlankDesktop =
    event.target === desktop ||
    event.target.classList.contains("desktop-wallpaper") ||
    event.target.classList.contains("desktop-vignette");

  if (isBlankDesktop) {
    document.querySelectorAll(".desk-icon.is-selected").forEach((icon) => icon.classList.remove("is-selected"));
  }
});

document.querySelectorAll(".window").forEach((win) => {
  const bar = win.querySelector(".window-bar");
  const traffic = win.querySelector(".traffic");
  let drag = null;

  traffic.addEventListener("pointerdown", (event) => {
    drag = null;
    event.stopPropagation();
  });

  traffic.addEventListener("click", (event) => {
    const button = event.target.closest(".dot");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();

    if (button.classList.contains("close") || button.classList.contains("min")) {
      closeWindow(win);
      return;
    }

    if (button.classList.contains("max")) {
      if (win.classList.contains("is-zoomed")) {
        resetWindow(win);
        bringToFront(win);
      } else {
        zoomWindow(win);
      }
    }
  });

  win.addEventListener("pointerdown", () => bringToFront(win));

  bar.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    win.classList.remove("is-zoomed");
    const desktopBox = desktop.getBoundingClientRect();
    const winBox = win.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      offsetX: event.clientX - winBox.left,
      offsetY: event.clientY - winBox.top,
      desktopBox,
    };
    win.style.transform = "none";
    bar.setPointerCapture(event.pointerId);
  });

  bar.addEventListener("dblclick", (event) => {
    if (event.target.closest("button")) return;
    if (win.classList.contains("is-zoomed")) {
      resetWindow(win);
      bringToFront(win);
    } else {
      zoomWindow(win);
    }
  });

  bar.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const winBox = win.getBoundingClientRect();
    const minX = drag.desktopBox.left + 8;
    const minY = drag.desktopBox.top + 36;
    const maxX = drag.desktopBox.right - winBox.width - 8;
    const maxY = drag.desktopBox.bottom - winBox.height - 88;
    const nextX = Math.min(Math.max(event.clientX - drag.offsetX, minX), Math.max(minX, maxX));
    const nextY = Math.min(Math.max(event.clientY - drag.offsetY, minY), Math.max(minY, maxY));

    win.style.left = `${nextX - drag.desktopBox.left}px`;
    win.style.top = `${nextY - drag.desktopBox.top}px`;
  });

  function stopDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    bar.releasePointerCapture(event.pointerId);
    drag = null;
  }

  bar.addEventListener("pointerup", stopDrag);
  bar.addEventListener("pointercancel", stopDrag);
  bar.addEventListener("lostpointercapture", () => {
    drag = null;
  });
});

document.querySelectorAll("[data-tab-nav]").forEach((nav) => {
  const scope = nav.dataset.tabNav;
  nav.addEventListener("click", (event) => {
    const button = event.target.closest("[data-tab]");
    if (!button) return;
    const target = `${scope}-${button.dataset.tab}`;
    const current = document.querySelector(`[data-tab-panel^="${scope}-"].is-active`);
    const next = document.querySelector(`[data-tab-panel="${target}"]`);
    if (!next || current === next) return;

    nav.querySelectorAll("[data-tab]").forEach((item) => item.classList.toggle("is-active", item === button));
    document.querySelectorAll(`[data-tab-panel^="${scope}-"]`).forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.tabPanel === target);
    });
    const content = next.closest(".project-content");
    content?.scrollTo({ top: 0, behavior: motionOK ? "smooth" : "auto" });
    resetReaderText(next);
    requestAnimationFrame(() => revealVisibleReaderText(content || next));
  });
});

const dock = document.querySelector(".dock");
const dockItems = [...document.querySelectorAll(".dock-item")];

const aboutDocument = document.querySelector(".about-document");
const aboutLinks = [...document.querySelectorAll(".about-sidebar a")];
if (aboutDocument && aboutLinks.length) {
  const aboutSections = aboutLinks
    .map((link) => document.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  function setActiveAboutLink() {
    const maxScroll = Math.max(1, aboutDocument.scrollHeight - aboutDocument.clientHeight);
    aboutDocument.style.setProperty("--about-progress", (aboutDocument.scrollTop / maxScroll).toFixed(3));

    const current = aboutSections.reduce((active, section) => {
      return section.offsetTop <= aboutDocument.scrollTop + 130 ? section : active;
    }, aboutSections[0]);

    aboutLinks.forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${current.id}`);
    });
  }

  aboutLinks.forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      const target = document.querySelector(link.getAttribute("href"));
      if (!target) return;
      aboutDocument.scrollTo({
        top: Math.max(0, target.offsetTop - 28),
        behavior: motionOK ? "smooth" : "auto",
      });
      setTimeout(() => replayReaderText(target), motionOK ? 220 : 0);
    });
  });

  aboutDocument.addEventListener("scroll", setActiveAboutLink, { passive: true });
  setActiveAboutLink();
}

function splitReaderText(text, preferredLength = 18) {
  const value = String(text || "").replace(/\s+/g, " ").trim();
  if (!value) return [];
  if (value.includes("|")) return value.split("|").map((line) => line.trim()).filter(Boolean);
  if (value.length <= preferredLength) return [value];

  const parts = value.match(/[^。！？；.!?;]+[。！？；.!?;]?/g) || [value];
  const lines = [];
  let current = "";

  parts.forEach((part) => {
    const next = `${current}${part}`.trim();
    if (next.length > preferredLength && current) {
      lines.push(current.trim());
      current = part.trim();
    } else {
      current = next;
    }
  });

  if (current) lines.push(current.trim());

  return lines.flatMap((line) => {
    return splitLongReaderLine(line, preferredLength);
  });
}

function splitLongReaderLine(line, preferredLength) {
  const chars = Array.from(line);
  const maxLineLength = preferredLength * 1.18;
  if (chars.length <= maxLineLength) return [line];

  const breakChars = new Set(["，", "、", "；", "：", "。", "！", "？", ",", ";", ":", ".", "!", "?"]);
  const chunks = [];
  let rest = chars;

  while (rest.length > maxLineLength) {
    const target = Math.min(preferredLength, rest.length);
    const searchEnd = Math.min(Math.max(0, rest.length - 8), target + 8);
    const softMin = Math.max(8, Math.floor(preferredLength * 0.45));
    let breakAt = -1;

    for (let index = searchEnd; index >= softMin; index -= 1) {
      if (breakChars.has(rest[index])) {
        breakAt = index + 1;
        break;
      }
    }

    if (breakAt < 0) {
      breakAt = target;
    }

    chunks.push(rest.slice(0, breakAt).join("").trim());
    rest = rest.slice(breakAt);
  }

  if (rest.length) {
    chunks.push(rest.join("").trim());
  }

  const last = chunks[chunks.length - 1];
  if (chunks.length > 1 && Array.from(last || "").length < 7) {
    chunks[chunks.length - 2] = `${chunks[chunks.length - 2]}${last}`;
    chunks.pop();
  }

  return chunks.filter(Boolean);
}

function appendReaderLine(element, line, index, mode) {
  const wrap = document.createElement("span");
  const inner = document.createElement("span");
  wrap.className = "reader-line";
  inner.className = "reader-line__inner";
  wrap.style.setProperty("--reader-delay", `${mode === "body-copy" ? 0 : index * (mode === "copy" ? 92 : 74)}ms`);

  if (mode === "body-copy") {
    Array.from(line).forEach((char, charIndex) => {
      const span = document.createElement("span");
      span.className = "reader-char";
      span.style.setProperty("--char-delay", `${Math.min(charIndex * 18, 720)}ms`);
      span.textContent = char === " " ? "\u00a0" : char;
      inner.append(span);
    });
  } else {
    inner.textContent = line;
  }

  wrap.append(inner);
  element.append(wrap);
}

function buildReaderText(element) {
  if (!element || element.dataset.readerBuilt === "true") return;
  const original = element.textContent.trim();
  if (!original) return;
  const isBodyCopy = element.matches(
    ".about-section p, .about-document blockquote p, .copy-flow p, .copy-columns p"
  );
  const mode = isBodyCopy ? "body-copy" : "title";
  const lines = splitReaderText(original, mode === "body-copy" ? 34 : 18);

  element.dataset.readerBuilt = "true";
  element.dataset.readerMode = mode;
  element.dataset.readerVisible = "false";
  element.setAttribute("aria-label", original);
  element.textContent = "";

  lines.forEach((line, index) => {
    appendReaderLine(element, line, index, mode);
  });
}

function resetReaderText(root) {
  root.querySelectorAll("[data-reader-built='true']").forEach((element) => {
    element.dataset.readerVisible = "false";
    element.querySelectorAll(".reader-line").forEach((line) => {
      line.dataset.readerLineVisible = "false";
    });
  });
}

function replayReaderText(root) {
  root.querySelectorAll("[data-reader-built='true']").forEach((element) => {
    element.dataset.readerVisible = "false";
    requestAnimationFrame(() => {
      element.dataset.readerVisible = "true";
    });
  });
}

const readerTargets = [
  ...document.querySelectorAll(
    ".about-document__cover h1, .about-section h2, .about-section p, .about-document blockquote p, .page-title h1, .project-hero-card h1, .project-hero-card h2, .section-head h1, .copy-flow p, .copy-columns p, .small-work-hero h1, .small-work-hero h2"
  ),
];

readerTargets.forEach(buildReaderText);

function isElementVisibleIn(container, element) {
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const containerRect =
    container === document || container === document.documentElement || container === document.body
      ? { top: 0, bottom: window.innerHeight }
      : container.getBoundingClientRect();

  return rect.bottom > containerRect.top + 18 && rect.top < containerRect.bottom - 24;
}

function revealVisibleReaderText(root = document) {
  const scope = root instanceof Element ? root : document;
  const scrollContainer = scope.matches?.(".about-document, .project-content, .finder-main")
    ? scope
    : scope.querySelector?.(".about-document, .project-content, .finder-main") || (scope.matches?.(".window-body") ? scope : document);

  scope.querySelectorAll?.("[data-reader-built='true']").forEach((element) => {
    if (element.dataset.readerMode === "body-copy") {
      element.querySelectorAll(".reader-line").forEach((line) => {
        if (isElementVisibleIn(scrollContainer, line)) {
          line.dataset.readerLineVisible = "true";
        } else {
          line.dataset.readerLineVisible = "false";
        }
      });
      return;
    }

    if (element.dataset.readerVisible === "true") return;
    if (isElementVisibleIn(scrollContainer, element)) {
      element.dataset.readerVisible = "true";
    }
  });
}

function watchReaderContainer(container) {
  let frame = null;
  const update = () => {
    frame = null;
    revealVisibleReaderText(container);
  };

  container.addEventListener(
    "scroll",
    () => {
      if (!frame) frame = requestAnimationFrame(update);
    },
    { passive: true }
  );
  update();
}

document.querySelectorAll(".window-body, .about-document, .project-content, .finder-main").forEach(watchReaderContainer);
requestAnimationFrame(() => revealVisibleReaderText(document));

const projectGrid = document.querySelector(".project-file-grid");
const projectStatus = document.querySelector(".finder-toolbar span");
if (projectGrid && projectStatus) {
  const baseStatus = projectStatus.textContent;
  projectGrid.querySelectorAll("button").forEach((button) => {
    const title = button.querySelector("strong")?.getAttribute("aria-label") || button.querySelector("strong")?.textContent?.trim();
    const meta = button.querySelector("span")?.textContent?.trim();

    button.addEventListener("pointerenter", () => {
      projectGrid.querySelectorAll(".is-previewed").forEach((item) => item.classList.remove("is-previewed"));
      button.classList.add("is-previewed");
      if (title && meta) projectStatus.textContent = `${title} / ${meta}`;
    });

    button.addEventListener("focus", () => {
      button.classList.add("is-previewed");
      if (title && meta) projectStatus.textContent = `${title} / ${meta}`;
    });

    button.addEventListener("pointerleave", () => {
      button.classList.remove("is-previewed");
      projectStatus.textContent = baseStatus;
    });

    button.addEventListener("blur", () => {
      button.classList.remove("is-previewed");
      projectStatus.textContent = baseStatus;
    });
  });
}

const galleryMain = document.querySelector(".gallery-main");
const galleryThumbs = [...document.querySelectorAll(".gallery-strip img")];
galleryThumbs[0]?.classList.add("is-active");
galleryThumbs.forEach((thumb) => {
  thumb.addEventListener("click", () => {
    if (!galleryMain || galleryMain.src === thumb.src) return;
    const nextSrc = thumb.currentSrc || thumb.src;
    const nextAlt = thumb.alt || "";
    galleryThumbs.forEach((item) => item.classList.toggle("is-active", item === thumb));

    if (motionOK) {
      galleryMain.animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0.35, transform: "scale(0.995)" },
        ],
        { duration: 80, easing: "ease-out" }
      ).onfinish = () => {
        galleryMain.src = nextSrc;
        galleryMain.alt = nextAlt;
        galleryMain.animate(
          [
            { opacity: 0.35, transform: "scale(1.004)" },
            { opacity: 1, transform: "scale(1)" },
          ],
          { duration: 110, easing: "cubic-bezier(.2,.8,.2,1)" }
        );
      };
    } else {
      galleryMain.src = nextSrc;
      galleryMain.alt = nextAlt;
    }
  });
});

const lightbox = document.createElement("div");
lightbox.className = "lightbox";
lightbox.hidden = true;
lightbox.innerHTML = `
  <button class="lightbox__close" type="button" aria-label="Close image preview">×</button>
  <img alt="" />
`;
document.body.append(lightbox);

function openLightbox(image) {
  const preview = lightbox.querySelector("img");
  preview.src = image.currentSrc || image.src;
  preview.alt = image.alt || "";
  lightbox.hidden = false;
  requestAnimationFrame(() => lightbox.classList.add("is-open"));
}

function closeLightbox() {
  lightbox.classList.remove("is-open");
  setTimeout(() => {
    lightbox.hidden = true;
    lightbox.querySelector("img").removeAttribute("src");
  }, motionOK ? 150 : 0);
}

document.addEventListener("dblclick", (event) => {
  const image = event.target.closest(".window-body img");
  if (image && !event.target.closest(".dock, .desk-icon, button, a")) {
    openLightbox(image);
  }
});

lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox || event.target.closest(".lightbox__close")) {
    closeLightbox();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !lightbox.hidden) {
    closeLightbox();
    return;
  }

  if (event.key === "Escape") {
    const visible = Object.values(windows)
      .filter((win) => win && !win.hidden)
      .sort((a, b) => Number(b.style.zIndex || 0) - Number(a.style.zIndex || 0));
    if (visible[0]) closeWindow(visible[0]);
  }
});

updateClock();
setInterval(updateClock, 30000);

window.addEventListener("load", () => {
  prepareWorkspace();
});

setTimeout(() => {
  setBootStatus("Almost ready");
  markReady();
}, 7200);
syncDockState();

globalThis.portfolioDesktop = {
  openWindow,
  closeWindow,
  unlockDesktop,
};
