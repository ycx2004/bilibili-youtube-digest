const test = require("node:test");
const assert = require("node:assert/strict");

const videoPlatforms = require("../video-platforms.js");
const bilibili = require("../bilibili-content.js");

function responseJson(payload, status = 200) {
  const text = JSON.stringify(payload);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => String(Buffer.byteLength(text)) },
    text: async () => text,
  };
}

test("resolves Bilibili parts and prefers the active subtitle language", () => {
  const page = bilibili.resolveVideoPage(
    {
      pages: [
        { page: 1, cid: 101 },
        { page: 2, cid: 202 },
      ],
    },
    2,
  );
  assert.equal(page.cid, 202);

  const track = bilibili.selectSubtitleTrack(
    [
      { lan: "zh-CN", subtitle_url: "//i0.hdslb.com/zh.json" },
      {
        lan: "en-US",
        subtitle_url: "//aisubtitle.hdslb.com/en.json",
        is_lock: true,
      },
    ],
    "zh-CN",
  );
  assert.equal(track.lan, "zh-CN");
});

test("prefers a Chinese track when Bilibili does not report an active language", () => {
  const track = bilibili.selectSubtitleTrack([
    { lan: "en-US", subtitle_url: "//aisubtitle.hdslb.com/en.json" },
    { lan: "ai_zh", subtitle_url: "//aisubtitle.hdslb.com/zh.json" },
    { lan: "ja-JP", subtitle_url: "//i0.hdslb.com/ja.json" },
  ]);
  assert.equal(track.lan, "ai_zh");
});

test("matches the active language family across regional and AI codes", () => {
  const track = bilibili.selectSubtitleTrack(
    [
      { lan: "en-US", subtitle_url: "//aisubtitle.hdslb.com/en.json" },
      { lan: "ai-zh", subtitle_url: "//aisubtitle.hdslb.com/zh.json" },
    ],
    "zh-Hans",
  );
  assert.equal(track.lan, "ai-zh");
});

test("prefers a non-AI caption within the active language family", () => {
  const track = bilibili.selectSubtitleTrack(
    [
      {
        lan: "ai-zh",
        lan_doc: "中文（自动生成）",
        type: 1,
        ai_type: 0,
        subtitle_url: "//aisubtitle.hdslb.com/ai-zh.json",
      },
      {
        lan: "zh-Hans",
        lan_doc: "中文（简体）",
        type: 0,
        ai_type: 0,
        subtitle_url: "//i0.hdslb.com/zh.json",
      },
    ],
    "zh-CN",
  );
  assert.equal(track.lan, "zh-Hans");
});

test("without an active language, prefers original captions over an AI translation", () => {
  const track = bilibili.selectSubtitleTrack([
    {
      lan: "zh-Hans",
      lan_doc: "中文（翻译）",
      type: 0,
      ai_type: 1,
      subtitle_url: "//aisubtitle.hdslb.com/translated-zh.json",
    },
    {
      lan: "en-US",
      lan_doc: "English",
      type: 0,
      ai_type: 0,
      subtitle_url: "//i0.hdslb.com/original-en.json",
    },
  ]);
  assert.equal(track.lan, "en-US");
});

test("the active family wins even when only its translated track is available", () => {
  const track = bilibili.selectSubtitleTrack(
    [
      {
        lan: "zh-Hans",
        type: 0,
        ai_type: 1,
        subtitle_url: "//aisubtitle.hdslb.com/translated-zh.json",
      },
      {
        lan: "en-US",
        type: 0,
        ai_type: 0,
        subtitle_url: "//i0.hdslb.com/original-en.json",
      },
    ],
    "zh-CN",
  );
  assert.equal(track.lan, "zh-Hans");
});

test("uses the exact active variant after track quality tie-breaks", () => {
  const track = bilibili.selectSubtitleTrack(
    [
      {
        lan: "zh-Hans",
        type: 0,
        ai_type: 0,
        subtitle_url: "//i0.hdslb.com/hans.json",
      },
      {
        lan: "zh_Hant",
        type: 0,
        ai_type: 0,
        subtitle_url: "//i0.hdslb.com/hant.json",
      },
    ],
    "zh-Hant",
  );
  assert.equal(track.lan, "zh_Hant");
});

test("keeps Bilibili's original order when subtitle tracks tie", () => {
  const first = {
    id: "first",
    lan: "zh-CN",
    type: 0,
    ai_type: 0,
    subtitle_url: "//i0.hdslb.com/first.json",
  };
  const track = bilibili.selectSubtitleTrack([
    first,
    { ...first, id: "second", subtitle_url: "//i0.hdslb.com/second.json" },
  ]);
  assert.equal(track.id, "first");
});

test("honors an explicitly active English track", () => {
  const track = bilibili.selectSubtitleTrack(
    [
      { lan: "zh-CN", subtitle_url: "//i0.hdslb.com/zh.json" },
      { lan: "en-US", subtitle_url: "//aisubtitle.hdslb.com/en.json" },
    ],
    "en-US",
  );
  assert.equal(track.lan, "en-US");
});

test("normalizes only trusted HTTPS subtitle URLs", () => {
  assert.equal(
    bilibili.normalizeSubtitleUrl("//aisubtitle.hdslb.com/bfs/subtitle/a.json"),
    "https://aisubtitle.hdslb.com/bfs/subtitle/a.json",
  );
  assert.throws(
    () => bilibili.normalizeSubtitleUrl("https://evil.example/subtitle.json"),
    /untrusted subtitle URL/,
  );
  assert.throws(
    () => bilibili.normalizeSubtitleUrl("http://i0.hdslb.com/subtitle.json"),
    /untrusted subtitle URL/,
  );
});

test("converts fractional Bilibili subtitle cues to the shared transcript shape", () => {
  const result = bilibili.parseSubtitlePayload(
    {
      body: [
        { from: 1.25, to: 3.75, content: "  Hello   world  " },
        { from: 65.5, to: 67, content: "Second cue" },
      ],
    },
    "en-US",
  );

  assert.equal(result.success, true);
  assert.deepEqual(result.transcript[0], {
    text: "Hello world",
    start: 1.25,
    duration: 2.5,
    language: "en-US",
  });
  assert.equal(result.transcriptText, "Hello world Second cue");
  assert.equal(
    result.transcriptTextTimestamped,
    "[0:01] Hello world\n[1:05] Second cue",
  );
});

test("fetches the selected Bilibili part with page credentials and CDN privacy", async () => {
  const ref = videoPlatforms.bilibiliRef("BV1Q541167Qg", 2);
  const requests = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (String(url).includes("/x/web-interface/view")) {
      return responseJson({
        code: 0,
        data: {
          bvid: "BV1Q541167Qg",
          title: "Example",
          desc: "Description",
          owner: { name: "Uploader" },
          duration: 180,
          pages: [
            { page: 1, cid: 111, part: "Intro", duration: 60 },
            { page: 2, cid: 222, part: "Details", duration: 120 },
          ],
        },
      });
    }
    if (String(url).includes("/x/player/v2")) {
      return responseJson({
        code: 0,
        data: {
          bvid: "BV1Q541167Qg",
          cid: 222,
          need_login_subtitle: false,
          subtitle: {
            lan: "zh-CN",
            subtitles: [
              {
                lan: "en-US",
                subtitle_url: "//aisubtitle.hdslb.com/bfs/subtitle/test.json",
              },
            ],
          },
        },
      });
    }
    return responseJson({ body: [{ from: 100, to: 115, content: "Caption" }] });
  };

  try {
    const result = await bilibili.fetchTranscript(ref);
    assert.equal(result.success, true);
    assert.equal(result.videoInfo.title, "Example - P2 Details");
    assert.deepEqual(result.transcriptSource, {
      platform: "bilibili",
      id: "BV1Q541167Qg",
      part: 2,
      cacheKey: "bilibili:BV1Q541167Qg:p2",
      cid: 222,
      trackId: "",
      language: "en-US",
    });
    assert.match(requests[1].url, /cid=222/);
    assert.equal(requests[0].options.credentials, "include");
    assert.equal(requests[1].options.credentials, "include");
    assert.equal(requests[2].options.credentials, "omit");
    assert.ok(requests.every(({ options }) => options.cache === "no-store"));
  } finally {
    global.fetch = originalFetch;
  }
});

test("reports when Bilibili requires a signed-in subtitle session", async () => {
  const ref = videoPlatforms.bilibiliRef("BV1xx411c7mD", 1);
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (String(url).includes("/x/web-interface/view")) {
      return responseJson({
        code: 0,
        data: {
          bvid: "BV1xx411c7mD",
          pages: [{ page: 1, cid: 333, duration: 30 }],
        },
      });
    }
    return responseJson({
      code: 0,
      data: {
        bvid: "BV1xx411c7mD",
        cid: 333,
        need_login_subtitle: true,
        subtitle: { subtitles: [] },
      },
    });
  };

  try {
    await assert.rejects(
      () => bilibili.fetchTranscript(ref),
      (error) =>
        error.code === "BILIBILI_LOGIN_REQUIRED" &&
        /Sign in to Bilibili/.test(error.message),
    );
  } finally {
    global.fetch = originalFetch;
  }
});

test("rejects player data whose BVID or CID does not match the requested part", () => {
  const ref = videoPlatforms.bilibiliRef("BV1Q541167Qg", 2);
  assert.throws(
    () =>
      bilibili.validateVideoIdentity(
        ref,
        { bvid: "BV1Q541167Qg" },
        { cid: 222 },
        { bvid: "BV1wrong000", cid: 999 },
      ),
    (error) =>
      error.code === "BILIBILI_VIDEO_MISMATCH" &&
      /different video/.test(error.message),
  );
  assert.throws(
    () =>
      bilibili.validateVideoIdentity(
        ref,
        { bvid: "BV1Q541167Qg" },
        { cid: 222 },
        { subtitle: {} },
      ),
    (error) => error.code === "BILIBILI_VIDEO_MISMATCH",
  );
});
