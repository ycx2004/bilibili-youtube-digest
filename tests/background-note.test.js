const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const backgroundSource = fs.readFileSync(
  path.join(root, "background.js"),
  "utf8",
);
const settingsHelpers = require("../settings.js");
const videoPlatforms = require("../video-platforms.js");

function createBackgroundHarness(tabUrl) {
  const event = { addListener() {} };
  const storageReads = [];
  const storageWrites = [];
  const runtimeMessages = [];
  const requestedTabIds = [];
  const tabUrls = Array.isArray(tabUrl) ? [...tabUrl] : [tabUrl];
  let runtimeMessageListener;

  const sandbox = {
    console: { ...console, error() {}, warn() {} },
    URL,
    TextDecoder,
    TextEncoder,
    AbortController,
    setTimeout,
    clearTimeout,
    fetch: async () => {
      throw new Error("A stale note request must not reach the network.");
    },
    importScripts() {},
    chrome: {
      storage: {
        local: {
          setAccessLevel: async () => {},
          async get(key) {
            storageReads.push(key);
            if (key === settingsHelpers.STORAGE_KEY) {
              return { [key]: settingsHelpers.DEFAULTS };
            }
            if (key === "ytd_notes") return { ytd_notes: [] };
            return {
              [key]: {
                transcript: [
                  { start: 0, text: "Cached text that must not be saved." },
                ],
              },
            };
          },
          async set(value) {
            storageWrites.push(value);
          },
        },
      },
      action: { onClicked: event },
      sidePanel: {
        setPanelBehavior() {},
        setOptions: async () => {},
      },
      runtime: {
        onInstalled: event,
        onMessage: {
          addListener(listener) {
            runtimeMessageListener = listener;
          },
        },
        openOptionsPage() {},
        getURL: (resourcePath) => `chrome-extension://test/${resourcePath}`,
        async sendMessage(message) {
          runtimeMessages.push(message);
        },
      },
      tabs: {
        onUpdated: event,
        onActivated: event,
        async get(tabId) {
          requestedTabIds.push(tabId);
          const index = Math.min(requestedTabIds.length - 1, tabUrls.length - 1);
          return { id: tabId, url: tabUrls[index] };
        },
      },
    },
    YTD_SETTINGS: settingsHelpers,
    YTD_VIDEO: videoPlatforms,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(backgroundSource, sandbox);

  assert.equal(typeof runtimeMessageListener, "function");
  return {
    runtimeMessageListener,
    runtimeMessages,
    storageReads,
    storageWrites,
    requestedTabIds,
  };
}

function sendRuntimeMessage(listener, message, sender) {
  return new Promise((resolve, reject) => {
    const keepChannelOpen = listener(message, sender, resolve);
    if (keepChannelOpen !== true) {
      reject(new Error("Expected saveNote to keep the response channel open."));
    }
  });
}

test("stale Bilibili parts cannot save notes from the digest cache", async () => {
  const requestedVideo = videoPlatforms.bilibiliRef("BV1Q541167Qg", 1);
  const harness = createBackgroundHarness(
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2",
  );

  const result = await sendRuntimeMessage(
    harness.runtimeMessageListener,
    {
      action: "saveNote",
      video: requestedVideo,
      timestamp: 42,
      videoTitle: "Part one",
      channelName: "Test channel",
    },
    {
      tab: {
        id: 27,
        url: "https://www.bilibili.com/video/BV1Q541167Qg?p=2",
      },
    },
  );

  assert.equal(result.success, false);
  assert.match(result.error, /video tab changed/i);
  assert.deepEqual(harness.requestedTabIds, [27]);
  assert.deepEqual(harness.storageReads, []);
  assert.deepEqual(harness.storageWrites, []);
  assert.deepEqual(harness.runtimeMessages, []);
});

test("a Bilibili part change during note processing prevents the storage write", async () => {
  const requestedVideo = videoPlatforms.bilibiliRef("BV1Q541167Qg", 1);
  const harness = createBackgroundHarness([
    "https://www.bilibili.com/video/BV1Q541167Qg",
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2",
  ]);

  const result = await sendRuntimeMessage(
    harness.runtimeMessageListener,
    {
      action: "saveNote",
      video: requestedVideo,
      timestamp: 42,
      videoTitle: "Part one",
      channelName: "Test channel",
    },
    {
      tab: {
        id: 27,
        url: "https://www.bilibili.com/video/BV1Q541167Qg",
      },
    },
  );

  assert.equal(result.success, false);
  assert.match(result.error, /video tab changed/i);
  assert.deepEqual(harness.requestedTabIds, [27, 27]);
  assert.deepEqual(harness.storageWrites, []);
  assert.deepEqual(harness.runtimeMessages, []);
});
