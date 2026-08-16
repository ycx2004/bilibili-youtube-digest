const test = require("node:test");
const assert = require("node:assert/strict");

const settings = require("../settings.js");

test("AI defaults use the fixed GPT-5.6 SOL gateway", () => {
  const normalized = settings.normalize({
    provider: "unexpected",
    aiApiKey: "  example-key  ",
    aiBaseUrl: "https://api.example.com/v1",
    aiModel: "example-model",
    supadataApiKey: "  example-supadata  ",
  });

  assert.equal(normalized.provider, "vling-openai-compatible");
  assert.equal(normalized.aiBaseUrl, "https://aws2.vling.org/v1");
  assert.equal(normalized.aiModel, "gpt-5.6-sol");
  assert.equal(normalized.aiApiKey, "example-key");
  assert.equal(normalized.supadataApiKey, "example-supadata");
  assert.equal(
    settings.chatCompletionsUrl(),
    "https://aws2.vling.org/v1/chat/completions",
  );
});

test("provider migration clears only the old AI key and is idempotent", () => {
  const previousProvider = {
    provider: "deepseek",
    aiApiKey: "old-key",
    aiBaseUrl: "https://api.deepseek.com",
    aiModel: "deepseek-v4-flash",
    supadataApiKey: " supadata-secret ",
  };
  const first = settings.migrateProvider(previousProvider);

  assert.equal(first.migrated, true);
  assert.equal(first.settings.provider, "vling-openai-compatible");
  assert.equal(first.settings.aiBaseUrl, settings.DEFAULTS.aiBaseUrl);
  assert.equal(first.settings.aiModel, settings.DEFAULTS.aiModel);
  assert.equal(first.settings.aiApiKey, "");
  assert.equal(first.settings.supadataApiKey, "supadata-secret");

  const second = settings.migrateProvider(first.settings);
  assert.equal(second.migrated, false);
  assert.deepEqual(second.settings, first.settings);

  const configuredGateway = settings.normalize({
    ...first.settings,
    aiApiKey: "new-key",
  });
  assert.equal(configuredGateway.aiApiKey, "new-key");
});

test("provider migration clears an AI key with missing origin metadata", () => {
  const migration = settings.migrateProvider({
    aiApiKey: "unknown-origin-key",
    supadataApiKey: "supadata-key",
  });

  assert.equal(migration.migrated, true);
  assert.equal(migration.settings.aiApiKey, "");
  assert.equal(migration.settings.supadataApiKey, "supadata-key");
});

test("Supadata receives a canonical YouTube URL", () => {
  assert.equal(
    settings.canonicalYouTubeUrl("ydTeb_I0b94"),
    "https://www.youtube.com/watch?v=ydTeb_I0b94",
  );
  assert.throws(
    () => settings.canonicalYouTubeUrl('"><script>'),
    /Invalid YouTube video ID/,
  );
});
