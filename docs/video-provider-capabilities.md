# Video Provider Capability Matrix

Supported resolutions for both normalized Grok modes are `480p` and `720p`. ClipCraft defaults new video generations and omitted API resolution fields to `480p`; users can still select `720p` from advanced settings. Kie pricing supplied for Grok Imagine Video 1.5 is 1.6 credits/second at 480p and 3 credits/second at 720p. The application shows a non-binding estimate before generation; provider billing remains authoritative.

| Model normalized | Mode | Image references | Native audio input | Provider audio output | Duration | Ratios | Final audio strategy |
| --- | --- | ---: | --- | --- | --- | --- | --- |
| `grok-imagine/text-to-video` | text-to-video | 0 | No | May generate audio | 6–30s | 9:16, 16:9, 1:1 | Discard provider audio; mux approved fitted audio |
| `grok-imagine/image-to-video` | image-to-video | 1 storyboard sheet | No | May generate audio | 6–30s | 9:16, 16:9, 1:1 | Discard provider audio; mux approved fitted audio |

Seedance 2.0 (`bytedance/seedance-2`) supports up to four ordered continuity images in ClipCraft and 480P/720P at 5–60 seconds. Since ClipCraft sends images rather than a source video, its estimate uses Kie's **no video input** rate: 19 credits/second at 480P and 41 credits/second at 720P. The model choice is stored in immutable generation context and verified again during submit and runner execution.

Unknown models fail closed at the capability boundary until their media contract is documented. Grok and Seedance preserve the audio generated together with the provider video. Fitted audio from `/audio` remains reference context for script and pacing, but it is not muxed over the provider output.

ClipCraft memilih mode Grok image-to-video dan mengirim satu storyboard aktif sebagai reference provider. Character, product, dan environment tetap menjadi sumber immutable prompt context. Seedance mengirim keempat reference secara berurutan karena capability provider-nya mendukung maksimal empat gambar.

The legacy fitted-audio mux utility remains available for manual fallback, using AAC 192 kbps, 48 kHz stereo, EBU R128 loudness normalization (`I=-16`, `LRA=11`, `TP=-1.5`), and fingerprint threshold 0.90. It is no longer the default video finalization path.

## Aspect-ratio integrity

Storyboard generation must send an explicit `9:16`, `16:9`, or `1:1` ratio; `auto` is not allowed for Storyboards used as video continuity input. The downloaded Storyboard binary is dimension-checked before it can become a reviewable asset. Video preflight independently checks the active Storyboard file against the requested ratio, including legacy assets without dimension metadata.

Provider Video output is accepted only when its coded MP4 dimensions match the requested ratio within the model capability tolerance. The default remains 3%. Grok 480p uses a documented 4% tolerance because its provider output can use a 400×736 coded frame for a requested 9:16 video (about 3.38% relative deviation); Grok 720p and Seedance remain at 3%. Container validity, MIME, size, and extension checks remain mandatory. A mismatch is recorded as `validation_failed` and never becomes a `needs_review` video asset; ClipCraft does not silently crop provider output because that could remove approved talent or product content.
