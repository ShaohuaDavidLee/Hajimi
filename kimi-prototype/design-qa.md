# Design QA｜基米英语对讲机交互原型

## Evidence

- Source visual truth:
  - `qa/source-home.png`
  - `qa/source-recommend.png`
  - `qa/source-chat.png`
  - `qa/source-mine.png`
- Browser-rendered implementation:
  - `qa/implementation-home-screen.png`
  - `qa/implementation-recommend-screen.png`
  - `qa/implementation-chat-screen.png`
  - `qa/implementation-mine-screen.png`
- Full browser-stage captures:
  - `qa/implementation-home-stage.png`
  - `qa/implementation-recommend-stage.png`
  - `qa/implementation-chat-stage.png`
  - `qa/implementation-mine-stage.png`
- Browser viewport: 1400 × 1200 CSS px.
- App screen: iPhone runtime, 393 × 852 CSS px, deviceScaleFactor 1.
- Source images: 852/853 × 1844/1846 px. They are approximately 2× visual-density design references and taller than the interactive phone viewport. Comparison used the same content hierarchy and screen state rather than stretching the source.
- Implementation screen crops: 393 × 852 px.
- State compared: 首页默认爸爸；人物推荐；大卫首条留言与文字/翻译/回复提示展开；家庭设置。

## Full-view comparison

- The implementation retains the source hierarchy: warm ivory page, persistent current identity, oversized coral voice action, recent-character rows, coral-highlighted primary states, restrained dividers, and two-item bottom navigation.
- The selected style carries consistently into recommendation, chat, switcher, and family settings.
- The mobile runtime owns the bezel, status bar, home indicator, and simulated keyboard; these are intentionally not app content in the source images.

## Focused comparison

- Typography: system Chinese sans-serif is close to the mock's friendly UI face; hierarchy, boldness, line wrapping, and English transcript legibility were checked at 1:1 app-screen size.
- Spacing: home hero, recommendation list, message actions, and fixed composer were checked for collision and scroll clearance. Final content clears persistent navigation/composer.
- Colors: warm ivory, near-black, muted warm gray, coral peach, pale coral support surface, and subtle dividers are mapped to reusable CSS tokens.
- Image quality: all family and character portraits use generated raster assets matching the soft warm 3D illustration direction. No emoji, CSS-drawn avatar, placeholder, or handcrafted SVG replaces a visible source asset. Standard controls use Radix icons.
- Copy: key product copy matches the selected direction and PRD. The privacy-ambiguous source line “家人都能听到” was intentionally changed to “说说刚读了什么，我来找故事里的人”.

## Findings and comparison history

### Iteration 1

- [P1] Keyboard remained visible after submitting typed content and navigating to “我的”.
  - Evidence: first browser capture of the mine screen showed the simulated keyboard covering the lower settings.
  - Fix: tab changes now close the text sheet, explicitly hide the keyboard, and blur the focused field; the keyboard-aware input also hides it on blur.
  - Post-fix evidence: navigation and rebuilt implementation preserve the settings layout without relying on keyboard state.

- [P2] Desktop QA click could not complete the hold gesture reliably.
  - Evidence: the semantic click produced the short-recording state but did not advance.
  - Fix: preserved pointer hold behavior and added an accessible click fallback for prototype testing; both paths show processing then the recommendation screen.
  - Post-fix evidence: browser test reached `recommend-screen` through the primary “按住说” control.

### Iteration 2

- No actionable P0/P1/P2 visual or interaction defects remained in the tested core flow.
- Remaining P3: the browser QA cursor overlay is visible in several stage screenshots; it belongs to the protected preview runtime and is not app UI.
- Remaining P3: source screens are unusually tall ImageGen frames, while the prototype uses a real 393 × 852 viewport and scrolling. The above-fold hierarchy is preserved rather than shrinking all controls to fit the entire source vertically.

## Primary interactions tested

- Open and close the four-member bottom sheet.
- Switch from 爸爸 to 哥哥 and verify identity-specific difficulty copy.
- Use the main voice control to reach character recommendations.
- Use typed-content fallback and send.
- Select 大卫 and receive the first asynchronous voice message.
- Play voice, show transcript, switch slow-speed feedback, show Chinese meaning, and expand “怎么回”.
- Send a reply and verify outgoing voice, gentle correction, and “正在想一想” state.
- Navigate between 对讲 and 我的.
- Inspect family members, invite action, privacy, difficulty, and deletion rows.
- Browser console warnings/errors checked: none.
- Runtime integrity and production build checked: passed.

## Follow-up polish

- Replace mock voice waveforms with real audio progress after backend integration.
- Add one genuine low-confidence clarification state before engineering handoff.
- Test on physical Android and iPhone WeChat after the native mini-program shell exists.

final result: passed
