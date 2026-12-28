Title: ADR 14: Continuous Delivery (CD) Architecture and First Store Deployment

Status: Proposed

Date: 2026-12-18

Decision Makers: PrithviPathania (Repository Maintainer)

---

## Context & Problem Statement

Native Sound is an offline-first, cross-platform mobile music player built with **Expo SDK 58** (`expo@58.1.3`), **React Native `0.88.2`**, **Expo Router `58.1.0`**, and **TypeScript `6.0.3`** under `CODE/` (see [ADR 01](ADR%20%2001.md)–[ADR 04](ADR%2004.md)). The repository is public on GitHub under a personal account (`PrithviPathania/Native-Sound`), MIT-licensed at the root (`LICENSE`), and uses **Continuous Native Generation (CNG)** via Expo Prebuild (`CODE/ios` and `CODE/android` are gitignored in `CODE/.gitignore`).

Current release readiness state:

- **Target platforms:** Apple App Store (iOS, `bundleIdentifier: com.nativesound.app`) and Google Play Store (Android, `package: com.nativesound.app`).
- **Versioning baseline:** `CODE/package.json` and `CODE/app.json` are both at `1.0.0`, with no `ios.buildNumber` (`CFBundleVersion`) or `android.versionCode` defined yet.
- **Missing CD infrastructure:** No `eas.json`, no `extra.eas.projectId`, no release workflow, no GitHub Secrets, and no release GitHub Environments exist yet (only `github-pages` is configured, which can conveniently host the Privacy Policy and Support URLs).
- **CI separation:** Continuous Integration is now established in `.github/workflows/ci.yml` (TypeScript type-check, Vitest unit/component suite, `npm run license:check`, secret scanning / production dependency audit, Expo config/bundle/prebuild verification) and `.github/workflows/native-sanity.yml` (unsigned Android debug build on native-impacting changes; opt-in unsigned iOS Simulator build on `workflow_dispatch`).
- **Constraints & roadmap:**
  - Solo/small maintainer setup requiring low operational overhead and predictable cost (\$0/month baseline for tooling, aside from Apple Developer Program \$99/year and Google Play \$25 one-time fees).
  - Strong separation between public PR CI (unprivileged, unsigned, no secrets) and privileged store releases.
  - Upcoming ADRs reinforce CNG/custom native builds: [ADR 09](ADR%2009.md) notes `whisper.rn` requires Expo Development Builds rather than Expo Go, [ADR 12](ADR%2012.md) introduces opt-in AI clustering network calls, and [ADR 13](ADR%2013.md) adds `react-native-webview` / `expo-web-browser` and an optional backend proxy.

We need a repeatable, secure CD architecture and a concrete Day-0 plan to ship Native Sound `1.0.0` to both stores for the first time without committing signing credentials or burning unnecessary macOS runner minutes.

---

## Decision Drivers

1. **Signing credential security:** Zero certificates, keystores, `.p8` keys, or Play Service Account JSON files committed to Git or exposed to pull request workflows.
2. **Repeatability & CNG alignment:** Deterministic signed `.ipa` and `.aab` builds generated cleanly from `CODE/app.json`, config plugins, and `CODE/package-lock.json` — including future native modules (`whisper.rn`, `react-native-webview`).
3. **Low maintenance overhead:** Minimal Ruby/Fastlane/Xcode/CocoaPods boilerplate for a solo maintainer to keep healthy across Expo SDK upgrades (e.g., SDK 58 / iOS 27 `SceneDelegate` changes).
4. **Cost efficiency:** Stay within free tiers while the app launches, and preserve predictable scaling if the repo becomes private or release frequency grows.
5. **Clear CI vs. CD separation:** Public PRs never touch signing credentials or store APIs; store releases require an explicit version tag or manual dispatch plus GitHub Environment approval gates.
6. **Local reproducibility & escape hatch:** Ability to build locally (`--local` or native Xcode/Gradle) if a cloud queue or monthly quota is ever exhausted.

---

## Considered CD Options

### Option 1: Raw Local CLI with EAS Build & EAS Submit

Developers run `eas build --platform all --profile production` and `eas submit` manually from local machines using Expo's managed cloud builders and credential store.

- **Pros:** Fastest Day-0 setup; zero GitHub workflow maintenance; no macOS hardware needed locally for iOS builds.
- **Cons:** Releases depend on a maintainer's laptop state, uncommitted changes, or skipped CI checks; weaker audit trail and no GitHub Environment approval gate tied to a tagged commit.

### Option 2: Self-Managed GitHub Actions + Fastlane (`macos-latest` + `ubuntu-latest`)

GitHub Actions checks out the tag, runs `expo prebuild`, signs Android with Gradle/keystore secrets and iOS with Fastlane `match` + `gym`, and uploads via Fastlane `supply` / `pilot`.

- **Pros:** No Expo cloud service dependency or monthly build cap; full control over runners and build steps.
- **Cons:** High maintenance burden (Ruby/Bundler, Fastlane plugins, Xcode/CocoaPods version drift, `match` repository/passphrase management, iOS SDK upgrades); if the repo ever transitions to private, `macos-latest` consumes GitHub runner minutes at a 10× multiplier; local iOS builds require macOS hardware.

### Option 3: Hybrid — GitHub Actions Release Orchestration + EAS Build & EAS Submit (Recommended)

GitHub Actions remains the single release orchestrator (validating tags, enforcing green CI, requiring GitHub Environment approval, and tracking release provenance) while delegating signed native builds, credential storage, remote build-number counters, and store uploads to **EAS Build & EAS Submit** — with `eas build --local` (or Option 2 Fastlane) retained as an escape hatch.

- **Pros:** Ties every store submission to a verified Git tag/commit with approval gates; eliminates macOS runner minute burn and Fastlane/Xcode maintenance; supports iOS builds from Windows/Linux/WSL; leverages Expo CNG and SDK 58 cleanly; Free tier covers early release cadence at \$0/month.
- **Cons:** Introduces light vendor coupling to Expo/EAS cloud (mitigated by CNG and `eas build --local`); Free tier uses low-priority build queues and a 45-minute timeout.

### Comparison Matrix

| Criterion | Option 1: Manual EAS CLI | Option 2: GH Actions + Fastlane | Option 3: Hybrid (GH Actions + EAS) |
| --- | --- | --- | --- |
| Monthly tooling cost (launch) | \$0 (Free tier: 15 Android + 15 iOS builds/mo, Submit included) | \$0 on public repo; steep if private (10× macOS minutes) | \$0 (Free tier: 15 Android + 15 iOS builds/mo, Submit included; Starter \$19/mo later) |
| Vendor lock-in | Medium (mitigated by CNG + `--local`) | Low | Medium (mitigated by CNG + `--local` escape hatch) |
| Maintenance effort | Low | High (Ruby, Fastlane `match`, Xcode/CocoaPods) | Low (single `eas.json` + thin release workflow) |
| Release auditability & gates | Low (laptop-driven) | High | High (tagged commit + CI + Environment approval) |
| Local reproducibility | High (`eas build --local`) | Medium (iOS requires macOS) | High (`eas build --local` + CI orchestration) |
| Future native module support (ADR 09/13) | Strong (CNG dev/prod builds) | Strong (manual prebuild) | Strong (CNG dev/prod builds) |

---

## Decision Outcome

We adopt **Option 3: Hybrid — GitHub Actions Release Orchestration + EAS Build & EAS Submit**, with `eas build --local` retained as an unlimited-free escape hatch (and Option 2 reserved only if cloud build constraints ever outweigh Fastlane maintenance).

> **Note:** No `.github/workflows/cd.yml` or `eas.json` is committed in this PR because Day-0 prerequisites (`eas init`, Apple/Google developer enrollments, signing keys, and GitHub Environment secrets) have not been provisioned yet. Those files should be added in a dedicated follow-up PR once the Day-0 accounts exist.

### Release Flow Overview

```mermaid
flowchart LR
    PR["Pull Request to main"] --> CI["CI Workflow (ci.yml): typecheck, test, license, security, expo-verify"]
    CI --> Merge["Merge to main"]
    Merge --> Tag["Tag vX.Y.Z or workflow_dispatch"]
    Tag --> InternalGate["GitHub Environment: staging-internal"]
    InternalGate --> EASBuild["EAS Build (ios .ipa / android .aab, remote autoIncrement)"]
    EASBuild --> Beta["TestFlight & Google Play Internal / Closed Testing"]
    Beta --> ProdGate["GitHub Environment: production-stores (manual approval)"]
    ProdGate --> Prod["App Store Phased Release & Play Staged Rollout"]
```

### 1. Release Trigger & Branching / Tagging Strategy

- **Trunk-based default branch (`main`):** All features merge via PR after green CI (`ci.yml`). Pushes to `main` **never** publish to app stores automatically.
- **Semantic version tags:**
  - Pre-release / internal QA: `vX.Y.Z-rc.N` (e.g., `v1.0.0-rc.1`) → builds with EAS `preview`/`internal` profile and submits to TestFlight Internal Testing and Google Play Internal Testing.
  - Production release candidate: `vX.Y.Z` (e.g., `v1.0.0`) → requires the Git tag to match `CODE/app.json` (`expo.version`) and `CODE/package.json` (`version`), builds with EAS `production` profile, submits to TestFlight / Play Internal first, and pauses at the `production-stores` GitHub Environment approval gate before promoting/submitting to Production.
- **Manual fallback:** `workflow_dispatch` accepts inputs (`platform`: `all | ios | android`, `track`: `internal | production`) gated by the same GitHub Environments.

### 2. Versioning & Build Numbering

- **Marketing version (`CFBundleShortVersionString` / `versionName`):** Driven by `CODE/app.json` `expo.version` (`1.0.0`), kept strictly synchronized with `CODE/package.json` `"version"` and validated against the Git tag (`vX.Y.Z`) in the future CD workflow.
- **Monotonic build numbers (`CFBundleVersion` / `versionCode`):**
  - Use EAS remote version management in the future `CODE/eas.json`: `"cli": { "appVersionSource": "remote" }` with `"autoIncrement": true` on the `production` profile (and `internal` if submitting internal store binaries).
  - EAS stores and atomically increments both counters server-side, eliminating duplicate `versionCode` / `CFBundleVersion` rejections across retries and keeping `CODE/app.json` clean under CNG.
  - If migrating to local/Fastlane builds in the future, switch to a persisted monotonic strategy (e.g., querying latest Play/ASC build numbers or maintaining dedicated counter commits) rather than resetting to `1`.

### 3. Code Signing & Secrets Management

All signing materials and API credentials stay strictly out of Git. `CODE/.gitignore` already blocks `*.jks`, `*.p8`, `*.p12`, `*.key`, `*.mobileprovision`, and `*.pem`. Before creating credentials locally, extend `.gitignore` to also ignore `*.keystore`, `*service-account*.json`, and `google-play*.json`.

| Credential / Secret | Purpose | Storage Location | Least-Privilege Scope & Rotation |
| --- | --- | --- | --- |
| Apple Distribution Certificate (`.p12`) & Provisioning Profile | Sign iOS App Store `.ipa` for `com.nativesound.app` | **EAS Credentials** (managed & encrypted; backed up offline) | App Store distribution only; rotate before annual expiration (EAS can auto-manage) |
| App Store Connect API Key (`.p8`, Key ID, Issuer ID) | Non-interactive TestFlight & App Store submission via `eas submit` | **EAS Credentials** (preferred) or `production-stores` GitHub Environment secrets | Role: *App Manager* (or minimum needed for TestFlight/App submission); downloadable once — store offline encrypted backup; rotate annually or on exposure |
| Android Upload Keystore (`.jks`, key alias, keystore & key passwords) | Sign Android `.aab` uploaded to Google Play (Play App Signing holds the actual app signing key) | **EAS Credentials** (encrypted) + offline password-manager backup | Upload key only (resettable via Google Play support if lost, unlike the Play-managed app signing key) |
| Google Play Service Account JSON | Non-interactive `.aab` upload via `eas submit` after first manual upload | **EAS Credentials** or `production-stores` GitHub Environment secret | Dedicated GCP service account with Play Console *Release Manager* access scoped solely to `com.nativesound.app`; rotate annually |
| `EXPO_TOKEN` | Authenticate GitHub Actions CD workflow with EAS CLI | GitHub Environment secrets (`staging-internal` / `production-stores`) | Dedicated Expo robot access token scoped to the Native Sound project/account; never exposed to `pull_request` workflows |
| `ASC_APP_ID` (non-secret identifier) | Target App Store Connect numeric app ID for `eas.json` `submit.production.ios.ascAppId` | `CODE/eas.json` (public config) or repo variable | Not a secret; identifies `com.nativesound.app` in App Store Connect |

### 4. Promotion Tracks

- **Internal / Beta:**
  - **iOS:** TestFlight Internal Testing (no Beta App Review required; instant distribution to maintainer/team devices), followed by TestFlight External Testing (Beta App Review) when broader testing is needed.
  - **Android:** Google Play **Internal Testing** (fast validation, up to 100 testers), followed by **Closed Testing** (mandatory for personal accounts created after November 13, 2023: ≥12 opted-in testers continuously for 14 days before Production access).
- **Production Rollout:**
  - **iOS:** Enable **Phased Release for Automatic Updates** (7-day curve: 1% → 2% → 5% → 10% → 20% → 50% → 100%), monitoring App Store Connect crash reports and user feedback.
  - **Android:** **Staged Rollout** (10% → 25% → 50% → 100%), monitoring Google Play Android Vitals (crash rate, ANR rate) between increments.

### 5. Rollback & Hotfix Strategy

- **Store review constraints:** Neither Apple App Store nor Google Play supports pushing an older binary version downward over a newer version already installed on users' devices.
  - *Mitigation during rollout:* Immediately **pause** Apple Phased Release or **halt** the Google Play Staged Rollout to limit blast radius.
  - *Forward fix (hotfix):* Branch `hotfix/vX.Y.Z` from the release tag if `main` has unreleased breaking changes, apply the minimal fix, pass full CI, bump patch version (`vX.Y.Z+1`) with incremented build numbers, submit via expedited hotfix track, and cherry-pick/merge back to `main`. Request **Apple Expedited Review** only for critical crashes, data loss, or security issues.
- **SQLite migration safety:** Because Native Sound stores library metadata locally in SQLite (`CODE/db/database.ts`), every schema change (including upcoming playlists/genres/lyrics tables in PR #5 and [ADR 08](ADR%2008.md)–[ADR 13](ADR%2013.md)) must be strictly additive and backward-safe so hotfixes never corrupt existing user libraries.
- **Explicit exclusion of OTA updates (`expo-updates` / EAS Update):** **Excluded for v1.0.0.** Native Sound is intentionally 100% offline-first ([ADR 03](ADR%2003.md)) with zero remote servers or background network calls. Bundling `expo-updates` introduces network manifest polling, runtime-version compatibility complexity, privacy/security review surface, and an EAS Free tier cap of 1,000 MAU — without matching the app's offline product promise. Revisit in a dedicated ADR only if the maintainer later chooses to support remote JS patching.

---

## First Deployment Plan (Day-0 Manual Prerequisites vs. Automated Steps)

Legend: **[Manual — One-Time]**, **[Manual — Per Store Listing]**, **[Repo Follow-Up PR]**, **[Automated by CD Thereafter]**.

### A. Pre-Release Compliance & Repo Readiness (Both Stores)

1. **[Automated in CI]** Confirm `ci.yml` passes on `main` (`typecheck`, `test`, `license-check`, `security`, `expo-verify`).
2. **[Automated in CI / Manual Native Audit]** Verify third-party licenses and zero incompatible copyleft dependencies:
   - `npm run license:check` (`CODE/scripts/check-licenses.mjs`) already verifies root `LICENSE`, font notices (`FONTS_LICENSE.md`, `OFL-1.1.txt`, `APACHE-2.0.txt`), `THIRD_PARTY_LICENSES.md`, subpath `@expo/vector-icons/Ionicons` imports, and all 714 locked npm packages.
   - **Copyleft check:** Current runtime npm dependencies are strictly permissive/font-embedding (`MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `CC0-1.0`, `OFL-1.1`, `Apache-2.0`). `node-forge` (`(BSD-3-Clause OR GPL-2.0)`) is build-time only via `@expo/cli` (used under `BSD-3-Clause`). Re-audit native Gradle/CocoaPods dependencies when generating release binaries (`expo-audio` Media3 = Apache-2.0, `expo-sqlite` sqlite3 = Public Domain, React Native C++ = Boost/Folly/glog).
3. **[Repo Follow-Up PR — Required Before Public Submission]** **Add an in-app "Open Source Licenses" / "About" screen:** `THIRD_PARTY_LICENSES.md` Section 4 states that notices (SIL OFL 1.1, Apache-2.0, MIT, BSD, plus platform Gradle/CocoaPods notices) must be bundled and accessible inside the app binary. No such screen currently exists in `CODE/app/`. Add a lightweight modal/route reachable from the Library screen displaying `THIRD_PARTY_LICENSES.md` notices and `CODE/assets/fonts/FONTS_LICENSE.md` attributions.
4. **[Repo Follow-Up PR]** Resolve `CODE/app.json` and `.gitignore` store-readiness gaps:
   - Set `"ios": { "infoPlist": { "ITSAppUsesNonExemptEncryption": false } }` (Native Sound uses no encryption in v1.0.0; SQLCipher is disabled). Without this key, every TestFlight upload stalls in *"Missing Compliance"*.
   - Explicitly configure `["expo-audio", { "enableBackgroundPlayback": true }]` in `plugins` (matching `AudioContext.tsx`'s `shouldPlayInBackground: true`) and test background/lock-screen playback on physical iOS and Android devices — Apple strictly enforces Guideline 2.5.4 for `UIBackgroundModes: audio`.
   - Confirm `ios.supportsTablet`: currently `true`, which requires iPad screenshots in App Store Connect. Keep `true` and capture iPad screenshots, or explicitly change to `false` for an iPhone-only launch.
   - Confirm app icon compliance: `CODE/assets/icon.png` is already `1024×1024` RGB PNG (no alpha channel).
   - Extend `.gitignore` to ignore `*.keystore`, `*service-account*.json`, and `google-play*.json`.
5. **[Manual — One-Time]** Publish static **Privacy Policy** and **Support** pages (e.g., via the repository's existing `github-pages` environment). State clearly that v1.0.0 operates 100% offline with zero data collection, analytics, accounts, or servers — and update both policies *before* shipping optional network features from [ADR 09](ADR%2009.md), [ADR 12](ADR%2012.md), or [ADR 13](ADR%2013.md).
6. **[Repo Follow-Up PR]** Initialize EAS (`npx eas init` inside `CODE/`), commit `CODE/eas.json` (`development`, `preview`/`internal`, and `production` profiles with `appVersionSource: "remote"` and `autoIncrement: true`), add GitHub Environments (`staging-internal`, `production-stores`) with required reviewer rules, and add `.github/workflows/cd.yml`.
7. **[Manual — Device Smoke Test]** Test a real non-Expo-Go release build on both physical iOS and Android devices covering: MP3 import (`expo-document-picker`), persistent copy (`expo-file-system`), ID3 extraction (`expo-music-info-2`), SQLite restart persistence, theme/font rendering across all 7 themes, queue drag/swipe gestures, and background/lock-screen playback.

### B. Apple App Store (iOS)

1. **[Manual — One-Time]** Enroll in the **Apple Developer Program** (\$99/year; Individual or Organization — Organization requires D-U-N-S verification) and accept all Paid/Free Apps Agreements in App Store Connect.
2. **[Manual — One-Time]** Register the **App ID / Bundle Identifier** `com.nativesound.app` in Apple Developer Portal (matching `CODE/app.json` `expo.ios.bundleIdentifier`).
3. **[Manual — One-Time]** Create the app record in **App Store Connect** (`Native Sound`, primary language, SKU, bundle ID `com.nativesound.app`) and record the numeric `ASC_APP_ID`.
4. **[Manual — One-Time]** Create an **App Store Connect API Key** (`Users and Access → Integrations → Team Keys`): download the `.p8` file once, record Key ID and Issuer ID, store an encrypted offline backup, and configure it in **EAS Credentials** (alongside letting EAS create/store the Apple Distribution certificate and App Store provisioning profile).
5. **[Automated / First Run]** Trigger `production` iOS build (`eas build --platform ios --profile production`) and submit to **TestFlight** (`eas submit --platform ios --latest`). Verify `ITSAppUsesNonExemptEncryption` clears compliance automatically.
6. **[Manual — Per Store Listing]** Complete App Store Connect metadata & disclosures:
   - **App Privacy Nutrition Labels:** Select *"Data Not Collected"* for offline v1.0.0 (revisit if ADR 09 cloud fallback / ADR 12 / ADR 13 ship).
   - **Age Rating:** Complete questionnaire (likely 4+ for an offline local music player with no user-generated/network content).
   - **Screenshots:** Required iPhone sizes (e.g., 6.9"/6.5" display) — plus iPad screenshots if `ios.supportsTablet` remains `true`.
   - **Listing copy & URLs:** Name, subtitle, promotional text, description, keywords, Support URL, Privacy Policy URL, category (*Music*).
   - **App Review Information:** Note *"No login required. App is 100% offline. To test playback, tap Import Songs and select any MP3 stored in the Files app / device storage."*
7. **[Manual — First Approval]** Attach the verified TestFlight build, select **Phased Release** (7-day rollout), and click **Submit for Review**. Monitor review notes and respond to any Guideline 2.5.4 (background audio) or file-picker questions.
8. **[Automated by CD Thereafter]** Future `vX.Y.Z` tags automatically build a monotonically incremented `.ipa`, upload to TestFlight, and await `production-stores` approval for App Store submission.

### C. Google Play Store (Android)

1. **[Manual — One-Time]** Register a **Google Play Console** developer account (\$25 one-time fee) and complete identity verification.
   - **Account type check (critical):** Personal accounts created after **November 13, 2023** must complete a **Closed Testing** track with at least **12 opted-in testers continuously for 14 days** before applying for Production access (Internal Testing does **not** count; recruit 15–18 testers as a dropout buffer). Organization accounts require D-U-N-S verification instead of the 12-tester gate.
2. **[Manual — One-Time]** Create the app in Google Play Console (`Native Sound`, app vs. game, free vs. paid, default language). The application ID `com.nativesound.app` (matching `CODE/app.json` `expo.android.package`) becomes permanently locked once the first binary is uploaded.
3. **[Manual — One-Time]** Enroll in **Google Play App Signing** and generate the **Upload Keystore** (let EAS generate and encrypt it via `eas credentials`, or generate locally and upload to EAS; store an offline encrypted backup of `.jks`, alias, and passwords).
4. **[Manual — One-Time API Bootstrap]** Build the first signed release `.aab` (`eas build --platform android --profile production`), download it, and **manually upload it once in Play Console** (Internal Testing or Closed Testing). Google Play's Publishing API rejects automated uploads until a brand-new app has at least one manually uploaded bundle.
5. **[Manual — One-Time]** Create a **Google Cloud Service Account**, generate its JSON key, invite that service account email in Play Console (`Users and permissions`) with **Release Manager** access scoped strictly to `com.nativesound.app`, and upload the JSON key into **EAS Credentials** (or `production-stores` GitHub Environment secret). Do not commit the JSON file to Git.
6. **[Manual — Per Store Listing]** Complete Play Console store listing and policy declarations:
   - **Graphic assets:** 512×512 PNG app icon, 1024×500 feature graphic, phone screenshots (and tablet screenshots if targeting tablets).
   - **Listing copy & URLs:** Title, short description, full description, category (*Music & Audio*), Support email/URL, Privacy Policy URL.
   - **Data Safety Form:** Declare no data collected or shared for offline v1.0.0 (revisit before shipping ADR 09 cloud fallback / ADR 12 / ADR 13).
   - **Content Rating (IARC), Target Audience & Content, Ads (No ads), App Access (all functionality available without login), Government/Financial/Health declarations.**
   - **Foreground Service / Media Playback Declaration:** Declare media playback foreground service justification if prompted for Android 14+ (`expo-audio` background playback).
7. **[Manual — First Gate]** Promote via **Internal Testing** → **Closed Testing** (run the 12-tester × 14-day continuous opt-in window if on a post-Nov 2023 personal account, collect tester feedback, and submit the **Production access questionnaire**) → approve Production with a **Staged Rollout** (10% → 25% → 50% → 100%).
8. **[Automated by CD Thereafter]** Future `vX.Y.Z` tags automatically build a monotonically incremented `.aab`, upload to Google Play Internal Testing via `eas submit`, and promote/submit to Production after `production-stores` approval.

---

## Consequences

### Positive
- Clean separation between unprivileged PR CI (`ci.yml` / `native-sanity.yml`) and credentialed store CD (`cd.yml` follow-up).
- Zero signing credentials in Git and zero `macos-latest` runner burn for routine development and releases.
- Repeatable CNG builds directly support future native dependencies flagged in [ADR 09](ADR%2009.md) (`whisper.rn`) and [ADR 13](ADR%2013.md) (`react-native-webview`).
- Explicit Day-0 checklist catches real store-blocking gaps before the first submission (missing in-app licenses screen, missing `ITSAppUsesNonExemptEncryption`, Play's 12-tester Closed Testing rule, Play's manual first `.aab` upload).

### Negative / Trade-offs
- Modest reliance on Expo's EAS cloud service (Free tier low-priority queue, 15 builds/platform/month, 45-minute build timeout), mitigated by `eas build --local` and CNG portability.
- Adding the Open Source Licenses UI screen, Privacy Policy page, and `eas.json` requires focused follow-up work prior to public store launch.
- Without OTA updates, JS-only hotfixes must pass store review timelines (mitigated by staged rollouts, pause/halt controls, and Apple Expedited Review for urgent bugs).

---

## Follow-Up Checklist (Recommended Next PRs / Actions)

1. ~~Enable branch protection requiring the 5 `ci.yml` jobs~~ — done via the `main-prot` ruleset (`TypeScript Type-Check`, `Unit & Component Tests`, `License & Attribution Check`, `Security Hygiene`, `Expo Config, Bundle & Prebuild Check`).
2. Add an in-app **Open Source Licenses / About** screen surfacing `THIRD_PARTY_LICENSES.md` and font attributions (`CODE/assets/fonts/FONTS_LICENSE.md`).
3. Update `CODE/app.json` (`ITSAppUsesNonExemptEncryption: false`, explicit `expo-audio` `enableBackgroundPlayback: true`, confirm `ios.supportsTablet`) and extend `.gitignore` for `*.keystore` and Play Service Account JSON files.
4. Run `eas init`, commit `CODE/eas.json`, publish Privacy Policy & Support pages (GitHub Pages), complete Day-0 Apple/Google store setup, and then add `.github/workflows/cd.yml` backed by `staging-internal` and `production-stores` GitHub Environments.
5. *(Optional CI enhancement)* Add ESLint / Prettier in a dedicated PR once PR #4 and PR #5 merge, and update stale `v57.0.0` doc link in `CODE/AGENTS.md` to SDK 58.
