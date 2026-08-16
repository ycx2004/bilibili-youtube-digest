const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const videoPlatforms = require("../video-platforms.js");
const buttonScript = fs.readFileSync(
  path.resolve(__dirname, "..", "bilibili-buttons.js"),
  "utf8",
);

class FakeElement {
  constructor(tagName = "div", options = {}) {
    this.nodeType = 1;
    this.tagName = tagName.toUpperCase();
    this.id = options.id || "";
    this.className = options.className || "";
    this.href = options.href || "";
    this.width = options.width ?? 100;
    this.height = options.height ?? 36;
    this.display = options.display || "block";
    this.visibility = options.visibility || "visible";
    this.isConnected = false;
    this.parentElement = null;
    this.children = [];
    this.style = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.textContent = "";
    this.disabled = false;
    this.tabIndex = 0;
  }

  get nextElementSibling() {
    if (!this.parentElement) return null;
    const index = this.parentElement.children.indexOf(this);
    return this.parentElement.children[index + 1] || null;
  }

  getBoundingClientRect() {
    return { width: this.width, height: this.height };
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    listeners.push(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    const listeners = this.listeners.get(type) || [];
    this.listeners.set(
      type,
      listeners.filter((candidate) => candidate !== listener),
    );
  }

  closest(selector) {
    let candidate = this;
    while (candidate) {
      if (candidate.matches(selector)) return candidate;
      candidate = candidate.parentElement;
    }
    return null;
  }

  async dispatch(type) {
    const event = {
      preventDefault() {},
      stopPropagation() {},
      target: this,
    };
    for (const listener of this.listeners.get(type) || []) {
      await listener(event);
    }
  }

  setConnected(connected) {
    this.isConnected = connected;
    this.children.forEach((child) => child.setConnected(connected));
  }

  appendChild(child) {
    child.parentElement?.removeChild(child);
    this.children.push(child);
    child.parentElement = this;
    child.setConnected(this.isConnected);
    return child;
  }

  insertBefore(child, before) {
    child.parentElement?.removeChild(child);
    const index = before ? this.children.indexOf(before) : -1;
    if (index >= 0) this.children.splice(index, 0, child);
    else this.children.push(child);
    child.parentElement = this;
    child.setConnected(this.isConnected);
    return child;
  }

  removeChild(child) {
    const index = this.children.indexOf(child);
    if (index < 0) return child;
    this.children.splice(index, 1);
    child.parentElement = null;
    child.setConnected(false);
    return child;
  }

  remove() {
    this.parentElement?.removeChild(this);
    this.setConnected(false);
  }

  matches(selector) {
    return selector
      .split(",")
      .map((candidate) => candidate.trim())
      .filter(Boolean)
      .some((candidate) => this.matchesSelector(candidate));
  }

  matchesSelector(selector) {
    const parts = selector.split(/\s+/).filter(Boolean);
    if (!this.matchesCompound(parts.at(-1))) return false;
    let ancestor = this.parentElement;
    for (let index = parts.length - 2; index >= 0; index -= 1) {
      while (ancestor && !ancestor.matchesCompound(parts[index])) {
        ancestor = ancestor.parentElement;
      }
      if (!ancestor) return false;
      ancestor = ancestor.parentElement;
    }
    return true;
  }

  matchesCompound(selector) {
    const hrefMatch = selector.match(/\[href\*=['"]([^'"]+)['"]\]/);
    if (hrefMatch && !this.href.includes(hrefMatch[1])) return false;
    const withoutAttribute = selector.replace(/\[[^\]]+\]/g, "");
    const tagMatch = withoutAttribute.match(/^[A-Za-z][\w-]*/);
    if (tagMatch && this.tagName !== tagMatch[0].toUpperCase()) return false;
    const idMatch = withoutAttribute.match(/#([\w-]+)/);
    if (idMatch && this.id !== idMatch[1]) return false;
    const classes = Array.from(withoutAttribute.matchAll(/\.([\w-]+)/g)).map(
      (match) => match[1],
    );
    const ownClasses = new Set(this.className.split(/\s+/).filter(Boolean));
    return classes.every((className) => ownClasses.has(className));
  }

  querySelectorAll(selector) {
    const matches = [];
    const visit = (element) => {
      for (const child of element.children) {
        if (child.matches(selector)) matches.push(child);
        visit(child);
      }
    };
    visit(this);
    return Array.from(new Set(matches));
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] || null;
  }
}

function createHarness({ href = "https://www.bilibili.com/video/BV1Q541167Qg" } = {}) {
  const body = new FakeElement("body");
  body.setConnected(true);
  const messages = [];
  const currentRefCalls = [];
  const documentListeners = new Map();
  const windowListeners = new Map();
  const observers = [];
  const resizeObservers = [];
  const timers = new Map();
  const intervals = new Map();
  let nextTimerId = 1;
  let sendMessageResult = {
    success: true,
    note: { timestamp: "0:00", text: "Saved", timestampedUrl: "" },
  };
  let currentVideo = { currentTime: 0 };

  const document = {
    readyState: "loading",
    body,
    addEventListener(type, listener) {
      documentListeners.set(type, listener);
    },
    removeEventListener(type, listener) {
      if (documentListeners.get(type) === listener) {
        documentListeners.delete(type);
      }
    },
    createElement(tagName) {
      return new FakeElement(tagName);
    },
    querySelectorAll(selector) {
      return body.querySelectorAll(selector);
    },
    querySelector(selector) {
      return body.querySelector(selector);
    },
    getElementById(id) {
      return body.querySelector(`#${id}`);
    },
  };

  const location = { href };
  const context = vm.createContext({
    console,
    document,
    window: {
      location,
      addEventListener(type, listener) {
        const listeners = windowListeners.get(type) || [];
        listeners.push(listener);
        windowListeners.set(type, listeners);
      },
      removeEventListener(type, listener) {
        const listeners = windowListeners.get(type) || [];
        windowListeners.set(
          type,
          listeners.filter((candidate) => candidate !== listener),
        );
      },
      getComputedStyle(element) {
        return { display: element.display, visibility: element.visibility };
      },
    },
    navigator: {
      clipboard: { async writeText() {} },
    },
    chrome: {
      runtime: {
        async sendMessage(message) {
          messages.push(message);
          return typeof sendMessageResult === "function"
            ? sendMessageResult(message)
            : sendMessageResult;
        },
      },
    },
    YTD_VIDEO: videoPlatforms,
    YTD_BILIBILI: {
      currentVideoElement() {
        return currentVideo;
      },
      currentRef(ref) {
        currentRefCalls.push(ref);
        return ref;
      },
      async getVideoInfo(ref) {
        return {
          title: `Video P${ref.part}`,
          channelName: "Uploader",
        };
      },
    },
    MutationObserver: class {
      constructor(callback) {
        this.callback = callback;
        this.disconnected = false;
        observers.push(this);
      }
      observe() {}
      disconnect() {
        this.disconnected = true;
      }
    },
    ResizeObserver: class {
      constructor(callback) {
        this.callback = callback;
        this.observed = [];
        resizeObservers.push(this);
      }
      observe(element) {
        this.observed.push(element);
      }
      disconnect() {
        this.observed = [];
      }
    },
    setTimeout(callback, delay) {
      const id = nextTimerId++;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(callback, delay) {
      const id = nextTimerId++;
      intervals.set(id, { callback, delay });
      return id;
    },
    clearInterval(id) {
      intervals.delete(id);
    },
    URL,
    module: { exports: {} },
  });

  vm.runInContext(buttonScript, context);

  return {
    api: context.module.exports,
    body,
    context,
    currentRefCalls,
    document,
    location,
    messages,
    observers,
    resizeObservers,
    timers,
    windowListeners,
    setCurrentVideo(video) {
      currentVideo = video;
    },
    setSendMessageResult(result) {
      sendMessageResult = result;
    },
    flushTimers() {
      const pending = Array.from(timers.values());
      timers.clear();
      pending.forEach(({ callback }) => callback());
    },
  };
}

function addToolbar(harness, { width = 732, height = 44, id = "arc_toolbar_report" } = {}) {
  const toolbar = new FakeElement("div", {
    id,
    className: "video-toolbar-container",
    width,
    height,
  });
  const left = new FakeElement("div", { className: "video-toolbar-left" });
  const right = new FakeElement("div", { className: "video-toolbar-right" });
  toolbar.appendChild(left);
  toolbar.appendChild(right);
  harness.body.appendChild(toolbar);
  return { left, right, toolbar };
}

function addPlayer(harness, { width = 960, height = 540 } = {}) {
  const container = new FakeElement("div", {
    className: "bpx-player-container",
    width,
    height,
  });
  const host = new FakeElement("div", {
    className: "bpx-player-primary-area",
    width,
    height,
  });
  const video = new FakeElement("video", { width, height });
  video.currentTime = 0;
  video.currentSrc = "https://upos-sz-mirror.example/part-1.m4s";
  video.src = video.currentSrc;
  video.duration = 120;
  host.appendChild(video);
  container.appendChild(host);
  harness.body.appendChild(container);
  return { container, host, video };
}

test("uses the visible Bilibili toolbar and removes stale Digest duplicates", () => {
  const harness = createHarness();
  const hidden = addToolbar(harness, { width: 0, height: 0 });
  const visible = addToolbar(harness, { width: 732, id: "secondary-toolbar" });
  const stale = new FakeElement("button", { id: "ytd-bilibili-digest-button" });
  const duplicate = new FakeElement("button", { id: "ytd-bilibili-digest-button" });
  hidden.toolbar.appendChild(stale);
  hidden.toolbar.appendChild(duplicate);

  assert.equal(harness.api.findDigestButtonHost(), visible.toolbar);
  assert.equal(harness.api.reconcileDigestButton(), true);
  assert.equal(hidden.toolbar.querySelectorAll("#ytd-bilibili-digest-button").length, 0);
  assert.equal(visible.toolbar.children.at(-2).id, "ytd-bilibili-digest-button");
  assert.equal(visible.toolbar.children.at(-1), visible.right);
  assert.equal(stale.isConnected, false);
  assert.equal(duplicate.isConnected, false);
});

test("switches the Digest control between full and compact toolbar modes", () => {
  const harness = createHarness();
  const { toolbar } = addToolbar(harness, { width: 732 });

  harness.api.reconcileDigestButton();
  const button = harness.document.getElementById("ytd-bilibili-digest-button");
  const label = button.querySelector(".ytd-bilibili-digest-label");
  assert.equal(button.style.width, "90px");
  assert.equal(label.style.display, "inline");

  toolbar.width = 699;
  harness.api.reconcileDigestButton();
  assert.equal(button.style.width, "32px");
  assert.equal(label.style.display, "none");
});

test("Digest click opens the side panel through the shared message contract", async () => {
  const harness = createHarness();
  addToolbar(harness);
  harness.api.reconcileDigestButton();

  await harness.document
    .getElementById("ytd-bilibili-digest-button")
    .dispatch("click");

  assert.equal(harness.messages.length, 1);
  assert.equal(harness.messages[0].action, "openSidePanel");
});

test("places the Note control over the player and reveals it on hover", async () => {
  const harness = createHarness();
  const { host } = addPlayer(harness);

  assert.equal(harness.api.reconcileNoteButton(), true);
  const button = harness.document.getElementById("ytd-bilibili-note-button");
  assert.equal(button.parentElement, host);
  assert.match(button.style.cssText, /opacity:\s*0/);
  assert.equal(button.getAttribute("aria-hidden"), "true");

  await host.dispatch("mouseenter");
  assert.equal(button.style.opacity, "1");
  assert.equal(button.style.pointerEvents, "auto");
  assert.equal(button.getAttribute("aria-hidden"), "false");

  await host.dispatch("mouseleave");
  assert.equal(button.style.opacity, "0");
  assert.equal(button.style.pointerEvents, "none");
});

test("saves a part-aware Bilibili note three seconds before playback", async () => {
  const harness = createHarness({
    href: "https://www.bilibili.com/video/BV1Q541167Qg?p=2",
  });
  const { video } = addPlayer(harness);
  video.currentTime = 42.9;
  harness.setSendMessageResult({
    success: true,
    note: {
      timestamp: "0:39",
      text: "Part-aware note",
      timestampedUrl:
        "https://www.bilibili.com/video/BV1Q541167Qg?p=2&t=39",
    },
  });
  harness.api.reconcileNoteButton();

  const result = await harness.api.saveCurrentNote();

  assert.equal(result.success, true);
  assert.equal(harness.messages.length, 1);
  assert.equal(harness.messages[0].action, "saveNote");
  assert.equal(harness.messages[0].video.platform, "bilibili");
  assert.equal(harness.messages[0].video.id, "BV1Q541167Qg");
  assert.equal(harness.messages[0].video.part, 2);
  assert.equal(harness.messages[0].video.cacheKey, "bilibili:BV1Q541167Qg:p2");
  assert.equal(harness.messages[0].timestamp, 39);
  assert.equal(harness.messages[0].videoTitle, "Video P2");
  assert.equal(harness.messages[0].channelName, "Uploader");
  assert.equal(harness.currentRefCalls[0].part, 2);
});

test("an old part save cannot unlock or reset a newer save operation", async () => {
  const harness = createHarness();
  const player = addPlayer(harness);
  const pendingResponses = [];
  harness.setSendMessageResult(
    () =>
      new Promise((resolve) => {
        pendingResponses.push(resolve);
      }),
  );
  harness.api.reconcilePageButtons();

  const firstSave = harness.api.saveCurrentNote();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(pendingResponses.length, 1);

  harness.location.href =
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2";
  harness.api.reconcilePageButtons();
  player.video.remove();
  const nextVideo = new FakeElement("video");
  nextVideo.currentTime = 18;
  nextVideo.currentSrc = "https://upos-sz-mirror.example/part-2.m4s";
  nextVideo.src = nextVideo.currentSrc;
  nextVideo.duration = 180;
  player.host.appendChild(nextVideo);
  harness.api.reconcilePageButtons();

  const secondSave = harness.api.saveCurrentNote();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(pendingResponses.length, 2);

  pendingResponses[0]({
    success: true,
    note: { timestamp: "0:00", text: "Old part", timestampedUrl: "" },
  });
  await firstSave;
  const activeButton = harness.document.getElementById(
    "ytd-bilibili-note-button",
  );
  assert.equal(
    activeButton.querySelector(".ytd-bilibili-note-label").textContent,
    "Saving",
  );

  const repeatedSave = harness.api.saveCurrentNote();
  await Promise.resolve();
  assert.equal(pendingResponses.length, 2);

  pendingResponses[1]({
    success: true,
    note: { timestamp: "0:15", text: "New part", timestampedUrl: "" },
  });
  const [secondResult, repeatedResult] = await Promise.all([
    secondSave,
    repeatedSave,
  ]);
  assert.equal(secondResult.note.text, "New part");
  assert.equal(repeatedResult.note.text, "New part");
});

test("reinjects the Note control when Bilibili replaces the player host", () => {
  const harness = createHarness();
  const first = addPlayer(harness);
  harness.api.reconcileNoteButton();
  const oldButton = harness.document.getElementById("ytd-bilibili-note-button");

  first.container.remove();
  const second = addPlayer(harness);
  harness.api.reconcileNoteButton();
  const newButton = harness.document.getElementById("ytd-bilibili-note-button");

  assert.equal(oldButton.isConnected, false);
  assert.notEqual(newButton, oldButton);
  assert.equal(newButton.parentElement, second.host);
  assert.equal((first.host.listeners.get("mouseenter") || []).length, 0);
});

test("cleans and reinjects controls across part navigation", () => {
  const harness = createHarness();
  addToolbar(harness);
  const player = addPlayer(harness);
  harness.api.reconcilePageButtons();
  const oldDigest = harness.document.getElementById("ytd-bilibili-digest-button");
  const oldNote = harness.document.getElementById("ytd-bilibili-note-button");

  harness.location.href =
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2";
  const waiting = harness.api.reconcilePageButtons();

  assert.equal(waiting.note, false);
  assert.equal(oldDigest.isConnected, false);
  assert.equal(oldNote.isConnected, false);
  assert.equal(harness.document.getElementById("ytd-bilibili-note-button"), null);

  player.video.remove();
  const nextVideo = new FakeElement("video");
  nextVideo.currentSrc = "https://upos-sz-mirror.example/part-2.m4s";
  nextVideo.src = nextVideo.currentSrc;
  nextVideo.duration = 180;
  player.host.appendChild(nextVideo);
  harness.api.reconcilePageButtons();

  const newDigest = harness.document.getElementById("ytd-bilibili-digest-button");
  const newNote = harness.document.getElementById("ytd-bilibili-note-button");
  assert.notEqual(newDigest, oldDigest);
  assert.notEqual(newNote, oldNote);
  assert.equal(harness.api.activeVideoRef().part, 2);
});

test("does not wait forever when Bilibili swaps media before the URL event", () => {
  const harness = createHarness();
  const player = addPlayer(harness);
  harness.api.reconcilePageButtons();

  player.video.remove();
  const nextVideo = new FakeElement("video");
  nextVideo.currentSrc = "https://upos-sz-mirror.example/part-2.m4s";
  nextVideo.src = nextVideo.currentSrc;
  nextVideo.duration = 180;
  player.host.appendChild(nextVideo);
  harness.api.reconcilePageButtons();

  harness.location.href =
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2";
  const result = harness.api.reconcilePageButtons();

  assert.equal(result.note, true);
  assert.ok(harness.document.getElementById("ytd-bilibili-note-button"));
});

test("removes injected controls after leaving a supported BV page", () => {
  const harness = createHarness();
  addToolbar(harness);
  addPlayer(harness);
  harness.api.reconcilePageButtons();

  harness.location.href = "https://www.bilibili.com/";
  assert.deepEqual(
    JSON.parse(JSON.stringify(harness.api.reconcilePageButtons())),
    { digest: false, note: false },
  );
  assert.equal(harness.document.getElementById("ytd-bilibili-digest-button"), null);
  assert.equal(harness.document.getElementById("ytd-bilibili-note-button"), null);
});

test("resize lifecycle schedules a stable reconciliation delay and unregisters", () => {
  const harness = createHarness();
  addToolbar(harness);
  addPlayer(harness);
  harness.api.init();
  const resize = harness.windowListeners.get("resize")[0];

  resize({ type: "resize" });
  assert.ok(
    Array.from(harness.timers.values()).some((timer) => timer.delay === 120),
  );

  harness.api.destroy();
  assert.equal(harness.windowListeners.get("resize").length, 0);
  assert.equal(harness.observers[0].disconnected, true);
});

test("host resize observation follows Bilibili to a newly visible toolbar", () => {
  const harness = createHarness();
  const first = addToolbar(harness, { width: 732 });
  const second = addToolbar(harness, {
    width: 0,
    height: 0,
    id: "secondary-toolbar",
  });
  addPlayer(harness);
  harness.api.init();
  const button = harness.document.getElementById("ytd-bilibili-digest-button");
  assert.equal(button.parentElement, first.toolbar);

  first.toolbar.width = 0;
  first.toolbar.height = 0;
  second.toolbar.width = 732;
  second.toolbar.height = 44;
  harness.resizeObservers[0].callback();
  harness.flushTimers();

  assert.equal(button.parentElement, second.toolbar);
  harness.api.destroy();
});
