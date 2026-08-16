const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const sidepanelSource = fs.readFileSync(
  path.join(root, "sidepanel.js"),
  "utf8",
);
const videoPlatforms = require("../video-platforms.js");

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });
  return { promise, resolve };
}

function createElement() {
  return {
    style: {},
    dataset: {},
    textContent: "",
    innerHTML: "",
    disabled: false,
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() {
        return false;
      },
    },
    addEventListener() {},
    appendChild() {},
    insertBefore() {},
    remove() {},
    querySelector() {
      return createElement();
    },
    querySelectorAll() {
      return [];
    },
    parentElement: { insertBefore() {} },
  };
}

function loadDigestHarness({ cacheEntries = {} } = {}) {
  const elements = new Map();
  const pendingTranscripts = new Map();
  const storageWrites = [];
  const storageRemovals = [];
  const event = { addListener() {} };
  const document = {
    addEventListener() {},
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, createElement());
      return elements.get(id);
    },
    createElement,
    body: createElement(),
  };
  const sandbox = {
    console: { ...console, error() {}, warn() {} },
    URL,
    TextDecoder,
    TextEncoder,
    setTimeout,
    clearTimeout,
    setInterval() {
      return 1;
    },
    clearInterval() {},
    IntersectionObserver: class {
      observe() {}
      disconnect() {}
    },
    CSS: { escape: (value) => value },
    window: { getSelection: () => null, close() {} },
    document,
    navigator: { clipboard: { writeText: async () => {} } },
    chrome: {
      runtime: {
        onMessage: event,
        sendMessage(message) {
          if (message.action === "fetchTranscript") {
            const request = deferred();
            pendingTranscripts.set(message.video.cacheKey, request);
            return request.promise;
          }
          return Promise.resolve({ success: true, notes: [] });
        },
      },
      storage: {
        local: {
          async get(key) {
            return { [key]: cacheEntries[key] };
          },
          async set(value) {
            storageWrites.push(value);
          },
          async remove(key) {
            storageRemovals.push(key);
          },
        },
      },
      windows: { getCurrent: () => Promise.resolve({ id: 1 }) },
      tabs: {
        onUpdated: event,
        onActivated: event,
      },
    },
    YTD_SETTINGS: {},
    YTD_VIDEO: videoPlatforms,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(sidepanelSource, sandbox);
  return {
    api: sandbox.__YTD_DIGEST_TESTING__,
    pendingTranscripts,
    storageRemovals,
    storageWrites,
  };
}

async function waitForRequest(pendingTranscripts, videoId) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (pendingTranscripts.has(videoId)) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail(`Transcript request did not start for ${videoId}`);
}

test("an older transcript response cannot overwrite a newer Bilibili video", async () => {
  const harness = loadDigestHarness();
  const first = videoPlatforms.bilibiliRef("BV1Q541167Qg", 1);
  const second = videoPlatforms.bilibiliRef("BV1xx411c7mD", 1);

  const firstDigest = harness.api.startDigest(first, first.canonicalUrl, 11);
  await waitForRequest(harness.pendingTranscripts, first.cacheKey);
  const secondDigest = harness.api.startDigest(second, second.canonicalUrl, 11);
  await waitForRequest(harness.pendingTranscripts, second.cacheKey);

  harness.pendingTranscripts.get(first.cacheKey).resolve({
    success: true,
    transcript: [{ start: 0, text: "stale transcript" }],
    transcriptText: "stale transcript",
    transcriptTextTimestamped: "[0:00] stale transcript",
    language: "en-US",
  });
  await firstDigest;

  const stateAfterStaleResponse = harness.api.getState();
  assert.equal(stateAfterStaleResponse.currentVideoId, second.cacheKey);
  assert.equal(stateAfterStaleResponse.currentTranscript, null);
  assert.deepEqual(harness.storageWrites, []);

  harness.pendingTranscripts.get(second.cacheKey).resolve({
    success: false,
    error: "NO_TRANSCRIPT",
    message: "No transcript",
  });
  await secondDigest;
});

test("legacy Bilibili digest caches are removed before use", async () => {
  const video = videoPlatforms.bilibiliRef("BV1Q541167Qg", 1);
  const key = `digest_${video.cacheKey}`;
  const harness = loadDigestHarness({
    cacheEntries: {
      [key]: {
        transcript: [{ start: 0, text: "old English cache" }],
        timestamp: Date.now(),
      },
    },
  });

  const cached = await harness.api.loadFromCache(video.cacheKey, video);
  assert.equal(cached, null);
  assert.deepEqual(harness.storageRemovals, [key]);
});
