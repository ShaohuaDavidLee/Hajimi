# Design QA — 首页录音区重排

- Source visual truth: `/Users/aroma/Downloads/IMG_3242.PNG`, supplemented by the user's explicit direction to move “最近的对讲” above and “按住说” to the bottom thumb zone.
- Implementation screenshot: `/Users/aroma/Desktop/学英语小程序/audit/kimi-ui-2026-08-24/home-record-bottom-after.png`
- Combined comparison: `/Users/aroma/Desktop/学英语小程序/audit/kimi-ui-2026-08-24/home-order-comparison.png`
- Source pixels: 1179 × 2556.
- Implementation pixels: 353 × 765, captured from WeChat DevTools using the iPhone 14 Pro Max simulator.
- CSS viewport reported by WeChat DevTools: 430 × 850, device pixel ratio 3. The DevTools screenshot is stage-scaled; both images were normalized to 765 px height for the combined visual comparison.
- State: 首页、爸爸身份、存在一条最近对讲、文字输入收起。

## Findings

No actionable P0/P1/P2 differences remain for the requested layout change.

- Fonts and typography: existing PingFang/system typography, weights, hierarchy, wrapping, and muted text treatment are preserved.
- Spacing and layout rhythm: the content order is now prompt → recent conversations → recording composer. The record control occupies y=674–800 of the 850 px page viewport, with the typing entry at y=804–844, placing the primary press target immediately above the native tab bar.
- Colors and visual tokens: existing warm background, coral CTA, line, and muted tokens are unchanged.
- Image quality and asset fidelity: all existing family and character avatar assets are reused without resampling or replacement.
- Copy and content: all app-specific text is unchanged.

## Full-view comparison evidence

The combined comparison shows the former high recording control on the left and the revised layout on the right. The recent conversation block has moved into the upper content area, while the recording control is anchored to the lower thumb zone. No content overlaps or horizontal overflow are visible.

## Focused-region comparison

A separate crop was not needed because the reordered sections, CTA position, list width, labels, and spacing are all clearly readable in the full-height 706 × 765 combined comparison.

## Comparison history

1. Initial implementation: the recent row shrank to its content width inside `scroll-view`, causing the name to wrap.
2. Fix: replaced the recent item root `button` with a full-width tappable `view`, retained the interaction handler, and enforced full-width list layout plus non-wrapping names.
3. Post-fix evidence: `home-record-bottom-after.png` shows a full-width recent row and the bottom recording control with no overlap.

## Interaction and runtime checks

- WeChat DevTools successfully loaded `pages/talk/talk`.
- Recent conversation row remains tappable through the existing `openRecent` handler.
- Recording touch handlers and text-entry handlers remain unchanged.
- JavaScript syntax and whitespace checks passed.

## Follow-up polish

- P3: minor header/capsule and typography differences between simulator chrome and real devices are intentionally deferred per the user's request.

final result: passed
