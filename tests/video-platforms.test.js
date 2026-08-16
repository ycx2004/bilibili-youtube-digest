const test = require("node:test");
const assert = require("node:assert/strict");

const videoPlatforms = require("../video-platforms.js");

test("parses supported YouTube URLs without changing legacy cache keys", () => {
  const watch = videoPlatforms.parseVideoUrl(
    "https://www.youtube.com/watch?v=ydTeb_I0b94&list=example&t=30s",
  );
  assert.deepEqual(watch, {
    platform: "youtube",
    id: "ydTeb_I0b94",
    part: 1,
    cacheKey: "ydTeb_I0b94",
    canonicalUrl: "https://www.youtube.com/watch?v=ydTeb_I0b94",
  });
  assert.equal(
    videoPlatforms.timestampUrl(watch, 42.9),
    "https://www.youtube.com/watch?v=ydTeb_I0b94&t=42s",
  );
});

test("parses Bilibili BV pages and isolates every part in cache", () => {
  const first = videoPlatforms.parseVideoUrl(
    "https://www.bilibili.com/video/BV1Q541167Qg/?spm_id_from=333.1",
  );
  const second = videoPlatforms.parseVideoUrl(
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2&t=99",
  );

  assert.deepEqual(first, {
    platform: "bilibili",
    id: "BV1Q541167Qg",
    part: 1,
    cacheKey: "bilibili:BV1Q541167Qg:p1",
    canonicalUrl: "https://www.bilibili.com/video/BV1Q541167Qg",
  });
  assert.equal(second.part, 2);
  assert.equal(second.cacheKey, "bilibili:BV1Q541167Qg:p2");
  assert.equal(
    videoPlatforms.timestampUrl(second, 75.8),
    "https://www.bilibili.com/video/BV1Q541167Qg?p=2&t=75",
  );
  assert.notEqual(first.cacheKey, second.cacheKey);
});

test("rejects spoofed hosts, unsupported Bilibili pages, and malformed IDs", () => {
  for (const url of [
    "https://youtube.com.evil.example/watch?v=ydTeb_I0b94",
    "https://www.bilibili.com.evil.example/video/BV1Q541167Qg",
    "https://www.bilibili.com/bangumi/play/ep123",
    "https://www.bilibili.com/video/not-a-bvid",
    "http://www.bilibili.com/video/BV1Q541167Qg",
  ]) {
    assert.equal(videoPlatforms.parseVideoUrl(url), null, url);
  }
});

test("runtime support is limited to pages with installed content scripts", () => {
  assert.equal(
    videoPlatforms.isSupportedVideoUrl(
      "https://www.youtube.com/watch?v=ydTeb_I0b94",
    ),
    true,
  );
  assert.equal(
    videoPlatforms.isSupportedVideoUrl(
      "https://www.bilibili.com/video/BV1Q541167Qg",
    ),
    true,
  );
  assert.equal(
    videoPlatforms.isSupportedVideoUrl("https://youtu.be/ydTeb_I0b94"),
    false,
  );
  assert.equal(
    videoPlatforms.isSupportedVideoUrl(
      "https://m.bilibili.com/video/BV1Q541167Qg",
    ),
    false,
  );
});

test("Bilibili digest caches require the current transcript policy and video identity", () => {
  const video = videoPlatforms.bilibiliRef("BV1Q541167Qg", 2);
  const transcriptSource = {
    platform: "bilibili",
    id: video.id,
    part: video.part,
    cacheKey: video.cacheKey,
    cid: 222,
    trackId: "track-1",
    language: "zh-CN",
  };
  const compatible = {
    video,
    transcriptSource,
    transcriptCacheVersion: videoPlatforms.BILIBILI_TRANSCRIPT_CACHE_VERSION,
    transcript: [{ start: 110, duration: 1, text: "correct" }],
    videoDuration: 120,
  };

  assert.equal(videoPlatforms.isDigestCacheCompatible(video, compatible), true);
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(video, {
      ...compatible,
      transcriptCacheVersion: 1,
    }),
    false,
  );
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(video, {
      ...compatible,
      video: videoPlatforms.bilibiliRef("BV1Q541167Qg", 1),
    }),
    false,
  );
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(video, {
      ...compatible,
      transcriptSource: { ...transcriptSource, cid: 0 },
    }),
    false,
  );
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(video, {
      ...compatible,
      transcript: [{ start: 300, duration: 1, text: "wrong video" }],
    }),
    false,
  );
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(video, {
      ...compatible,
      transcript: [{ start: 10, duration: 1, text: "short wrong video" }],
    }),
    false,
  );
  assert.equal(
    videoPlatforms.isDigestCacheCompatible(
      videoPlatforms.youtubeRef("ydTeb_I0b94"),
      { transcript: [] },
    ),
    true,
  );
});
