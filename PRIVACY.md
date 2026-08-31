# Privacy

Effective: August 11, 2026

YouTube Digest is a GitHub-only, bring-your-own-key Chrome extension. It has no YouTube Digest account, developer-operated backend, analytics, advertising, or telemetry.

## Data the extension handles

Depending on the feature you use, YouTube Digest handles:

- the canonical URL, platform, video ID, and Bilibili part number of the active supported video;
- transcript text and timestamps;
- video metadata such as title, channel, description, and duration;
- text you select in the transcript and nearby transcript context;
- transcript context around a timestamped note;
- content you ask to translate;
- notes you save;
- Supadata and AI provider configuration, including API keys; and
- cached transcript, digest, and translation results.

## Where data goes

### Supadata

YouTube Digest sends the canonical YouTube video URL to `https://api.supadata.ai` with your Supadata API key. Supadata returns the transcript and timestamps. A Supadata key is required for YouTube transcript retrieval.

### Bilibili

On a standard Bilibili video page, the Bilibili content script requests video metadata and part information from `https://api.bilibili.com`, requests the available subtitle list, and downloads the selected subtitle document from a Bilibili-controlled subtitle host. These requests run in the active Bilibili tab with browser-managed Bilibili credentials so the subtitle list can reflect the user's signed-in session. The extension does not read, copy, store, log, or send the Bilibili session cookie elsewhere. Bilibili transcript retrieval does not use Supadata or an API key.

### AI provider

The default AI provider sends feature content to the OpenAI-compatible gateway with base URL `https://aws2.vling.org/v1` and Chat Completions endpoint `https://aws2.vling.org/v1/chat/completions`, using model `gpt-5.6-sol`. Settings also supports OpenAI, DeepSeek, OpenRouter, and custom OpenAI-compatible providers:

- transcript plus relevant title, channel, description, or duration for an overview;
- selected text plus nearby transcript context for an explanation;
- small semantic transcript batches currently needed for progressive Chinese
  translation, or requested overview or explanation content;
- nearby transcript context and video metadata when polishing a saved note.

The Settings page also supports OpenAI, DeepSeek, OpenRouter, and custom OpenAI-compatible providers. You provide the provider, HTTPS base URL, model, and API key. Requests use the OpenAI-compatible Chat Completions format. When a new provider domain is saved, Chrome's optional host permission flow requests only that origin. Changing the destination without entering a new key clears the previous key before it can be sent elsewhere.

Requests go directly from the extension to Supadata, Bilibili, or the configured AI provider. Supadata and AI provider requests are authenticated with keys you supply; Bilibili requests use the browser-managed website session. YouTube Digest's developer does not proxy or receive these requests.

Those services process data under their own terms, privacy policies, retention practices, and account settings. Do not send confidential, personal, or regulated content unless their terms and your obligations permit it.

## Local storage and retention

YouTube Digest uses Chrome's local extension storage, not a YouTube Digest cloud service.

- Supadata and AI provider settings and API keys remain on the device in Chrome's extension storage.
- Saved notes remain until you delete them or remove/clear the extension's data. The extension keeps up to 100 notes.
- Recent transcript, digest, and per-segment translation cache entries are stored
  locally. The cache is limited to 20 videos, and entries older than 30 days are
  removed when the side panel opens.

Chrome extension storage is not a password vault. Anyone with sufficient access to your browser profile or device may be able to recover locally stored keys or content. Use scoped keys where providers support them, set spending limits, and rotate or revoke a key if the device or browser profile is compromised.

To remove data:

- delete individual saved notes in YouTube Digest;
- use the Options page to clear cached digests, delete all notes, or reset all extension data;
- remove the extension or clear its stored data from Chrome to delete all local settings, keys, notes, and cache entries; and
- revoke keys in the Supadata or selected AI provider dashboard to stop their future use.

Clearing local data does not delete information already processed or retained by Supadata or the AI provider. Use each service's controls for service-side requests.

## Permissions

YouTube Digest uses Chrome permissions for these purposes:

- `sidePanel`: display the YouTube Digest interface beside supported YouTube and Bilibili videos.
- `storage`: store settings, keys, notes, and cached results locally.
- `tabs`: identify and interact with the active supported video tab.
- `scripting`: coordinate the extension's YouTube page controls.
- YouTube host access: read the active video's URL and metadata and provide timestamp controls.
- Bilibili host access: read the active video's URL, request its metadata and available subtitle track, and provide timestamp controls using the Bilibili tab's browser-managed session.
- Supadata host access: retrieve transcripts.
- AI provider host access: provide AI overviews, explanations, translation, and note polishing through the provider origin selected in Settings.

YouTube Digest does not use these permissions to monitor general browsing activity.

## No sale or advertising use

YouTube Digest does not sell personal information, build advertising profiles, or share data with data brokers. It does not include analytics SDKs.

## Changes

Privacy-relevant changes will be documented in this file and in the repository history. Review updates before installing a new version.

## Questions

This repository does not provide a public support or issue channel. Review this policy, the source code, and each provider's documentation before using the extension. For a vulnerability or accidental secret exposure, follow the private process in [SECURITY.md](SECURITY.md).
