const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const videoPlatforms = require("../video-platforms.js");
const bilibili = require("../bilibili-content.js");
const sidepanelSource = fs.readFileSync(path.join(root, "sidepanel.js"), "utf8");

function responseJson(payload, status = 200) {
  const text = JSON.stringify(payload);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => String(Buffer.byteLength(text)) },
    text: async () => text,
  };
}

function createElement() {
  return {
    style: {},
    dataset: {},
    textContent: "",
    innerHTML: "",
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    appendChild() {},
    insertBefore() {},
    remove() {},
    querySelector() { return createElement(); },
    querySelectorAll() { return []; },
    parentElement: { insertBefore() {} },
  };
}

function loadSidepanelHarness(cacheEntries = {}) {
  const storageWrites = [];
  const storageRemovals = [];
  const event = { addListener() {} };
  const document = {
    addEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getElementById() { return createElement(); },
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
    setInterval() { return 1; },
    clearInterval() {},
    IntersectionObserver: class { observe() {} disconnect() {} },
    CSS: { escape: (value) => value },
    window: { getSelection: () => null, close() {} },
    document,
    navigator: { clipboard: { writeText: async () => {} } },
    chrome: {
      runtime: { onMessage: event, sendMessage: async () => ({ success: true }) },
      storage: {
        local: {
          async get(key) { return { [key]: cacheEntries[key] }; },
          async set(value) { storageWrites.push(value); },
          async remove(key) { storageRemovals.push(key); },
        },
      },
      windows: { getCurrent: async () => ({ id: 1 }) },
      tabs: { onUpdated: event, onActivated: event },
    },
    YTD_SETTINGS: {},
    YTD_VIDEO: videoPlatforms,
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(sidepanelSource, sandbox);
  return {
    api: sandbox.__YTD_DIGEST_TESTING__,
    storageWrites,
    storageRemovals,
  };
}

test("rejects the reported long subtitle for the 89-second Bilibili video", async () => {
  const ref = videoPlatforms.bilibiliRef("BV16dux6AEoA", 1);
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("/x/web-interface/view")) {
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          title: "Jagwar Twin",
          duration: 89,
          pages: [{ page: 1, cid: 40676622472, duration: 89 }],
        },
      });
    }
    if (String(url).includes("/x/player/v2")) {
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          cid: 40676622472,
          subtitle: {
            subtitles: [{ lan: "zh-CN", subtitle_url: "//aisubtitle.hdslb.com/wrong.json?auth_key=fresh" }],
          },
        },
      });
    }
    return responseJson({
      body: [
        { from: 0, to: 2, content: "wrong beginning" },
        { from: 1224.5, to: 1225.79, content: "wrong ending" },
      ],
    });
  };

  try {
    await assert.rejects(
      () => bilibili.fetchTranscript(ref),
      (error) =>
        error.code === "BILIBILI_SUBTITLE_DURATION_MISMATCH" &&
        /1225\.79 seconds/.test(error.message),
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("falls back to the next ranked track when the preferred track has the wrong duration", async () => {
  const ref = videoPlatforms.bilibiliRef("BV1Q541167Qh", 1);
  const requests = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/x/web-interface/view")) {
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          title: "Fallback example",
          pages: [{ page: 1, cid: 444, duration: 89 }],
        },
      });
    }
    if (String(url).includes("/x/player/v2")) {
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          cid: 444,
          subtitle: {
            lan: "zh-CN",
            subtitles: [
              { lan: "zh-CN", subtitle_url: "//aisubtitle.hdslb.com/wrong.json" },
              { lan: "en-US", subtitle_url: "//aisubtitle.hdslb.com/good.json" },
            ],
          },
        },
      });
    }
    if (String(url).includes("wrong.json")) {
      return responseJson({ body: [{ from: 799, to: 800, content: "wrong" }] });
    }
    return responseJson({ body: [{ from: 70, to: 80, content: "correct" }] });
  };

  try {
    const result = await bilibili.fetchTranscript(ref);
    assert.equal(result.transcriptText, "correct");
    assert.equal(result.language, "en-US");
    assert.equal(result.transcriptSource.language, "en-US");
    assert.ok(requests.some(({ url }) => url.includes("wrong.json")));
    assert.ok(requests.some(({ url }) => url.includes("good.json")));
    assert.ok(requests.every(({ options }) => options.cache === "no-store"));
  } finally {
    global.fetch = originalFetch;
  }
});

test("retries player metadata when Bilibili returns another part's AI track", async () => {
  const ref = videoPlatforms.bilibiliRef("BV1Q541167Qh", 1);
  let playerRequests = 0;
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("/x/web-interface/view")) {
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          title: "Retry example",
          pages: [{ page: 1, cid: 444, duration: 120 }],
        },
      });
    }
    if (String(url).includes("/x/player/v2")) {
      playerRequests += 1;
      const subtitleUrl =
        playerRequests === 1
          ? "//aisubtitle.hdslb.com/bfs/ai_subtitle/prod/other-cid.json"
          : "//aisubtitle.hdslb.com/bfs/ai_subtitle/prod/current-444.json";
      return responseJson({
        code: 0,
        data: {
          bvid: ref.id,
          cid: 444,
          subtitle: {
            subtitles: [{ lan: "ai-zh", type: 1, subtitle_url: subtitleUrl }],
          },
        },
      });
    }
    return responseJson({
      body: [{ from: 100, to: 115, content: "correct after retry" }],
    });
  };

  try {
    const result = await bilibili.fetchTranscript(ref);
    assert.equal(playerRequests, 2);
    assert.equal(result.transcriptText, "correct after retry");
    assert.equal(result.transcriptSource.cid, 444);
  } finally {
    global.fetch = originalFetch;
  }
});

test("allows normal subtitle tail tolerance and missing video duration", () => {
  const transcript = [{ start: 99, duration: 1, text: "tail" }];
  assert.equal(bilibili.transcriptEndTime(transcript), 100);
  assert.doesNotThrow(() => bilibili.validateTranscriptDuration(transcript, 89));
  assert.doesNotThrow(() => bilibili.validateTranscriptDuration(transcript, 0));
  assert.throws(
    () =>
      bilibili.validateTranscriptDuration(
        [{ start: 10, duration: 1, text: "short wrong track" }],
        120,
      ),
    (error) =>
      error.code === "BILIBILI_SUBTITLE_DURATION_MISMATCH" &&
      /stop at 11\.00 seconds/.test(error.message),
  );
});

test("invalidates older caches and refuses to save a duration-mismatched snapshot", async () => {
  const video = videoPlatforms.bilibiliRef("BV16dux6AEoA", 1);
  const key = `digest_${video.cacheKey}`;
  const source = {
    platform: "bilibili",
    id: video.id,
    part: video.part,
    cacheKey: video.cacheKey,
    cid: 40676622472,
  };
  const wrongTranscript = [{ start: 1224.5, duration: 1.29, text: "wrong" }];
  const harness = loadSidepanelHarness({
    [key]: {
      video,
      transcriptSource: source,
      transcriptCacheVersion: 4,
      transcript: wrongTranscript,
      videoDuration: 89,
      timestamp: Date.now(),
    },
  });

  assert.equal(await harness.api.loadFromCache(video.cacheKey, video), null);
  assert.deepEqual(harness.storageRemovals, [key]);

  await harness.api.saveToCache(video.cacheKey, {
    video,
    transcriptSource: source,
    transcript: wrongTranscript,
    videoDuration: 89,
  });
  assert.deepEqual(harness.storageWrites, []);
});
