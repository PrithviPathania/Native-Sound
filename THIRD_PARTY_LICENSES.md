# Third-Party Licenses & Notices

Native Sound's original source code and documentation are licensed under the **MIT License** (see [LICENSE](LICENSE)).

Third-party fonts, icons, starter template files, and software dependencies bundled with or used by Native Sound are **not** relicensed under Native Sound's MIT License. Each third-party component remains governed by its own license terms and copyright notices set out below.

---

## 1. Bundled Fonts

All bundled fonts used across Native Sound's 7 themes are unmodified upstream fonts:

| Font Family | Source / File | License | Copyright & Reserved Font Name Notice |
| --- | --- | --- | --- |
| **Inter** | `@expo-google-fonts/inter` (`0.4.2`) | `OFL-1.1` (fonts) & `MIT` (JS wrapper) | Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter); JS wrapper Copyright (c) 2020 Expo |
| **Junge** | [CODE/assets/fonts/Junge-Regular.ttf](CODE/assets/fonts/Junge-Regular.ttf) | `OFL-1.1` | Copyright (c) 2011, Cyreal (www.cyreal.org) with Reserved Font Name `"Junge"` |
| **Cinzel** | [CODE/assets/fonts/Cinzel-VariableFont_wght.ttf](CODE/assets/fonts/Cinzel-VariableFont_wght.ttf) | `OFL-1.1` | Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel) |
| **Special Elite** | [CODE/assets/fonts/SpecialElite-Regular.ttf](CODE/assets/fonts/SpecialElite-Regular.ttf) | `Apache-2.0` | Copyright (c) 2010 by Brian J. Bonislawsky DBA Astigmatic (AOETI). All rights reserved. |
| **IM Fell English** | [CODE/assets/fonts/IMFellEnglish-Regular.ttf](CODE/assets/fonts/IMFellEnglish-Regular.ttf) | `OFL-1.1` | © 2007 Igino Marini (www.iginomarini.com) with Reserved Font Name `IM FELL English Roman` |
| **Pirata One** | [CODE/assets/fonts/PirataOne-Regular.ttf](CODE/assets/fonts/PirataOne-Regular.ttf) | `OFL-1.1` | Copyright (c) 2012, Rodrigo Fuenzalida, Nicolas Massi (www.taip.com.ar / abc.taip.com.ar), with Reserved Font Name `'Pirata'` |
| **Syne** | [CODE/assets/fonts/Syne-VariableFont_wght.ttf](CODE/assets/fonts/Syne-VariableFont_wght.ttf) | `OFL-1.1` | Copyright 2019 The Syne Project Authors (https://gitlab.com/bonjour-monde/fonderie/syne-typeface) |

Full standalone font license files are also included alongside the `.ttf` assets in [CODE/assets/fonts/OFL-1.1.txt](CODE/assets/fonts/OFL-1.1.txt), [CODE/assets/fonts/APACHE-2.0.txt](CODE/assets/fonts/APACHE-2.0.txt), and [CODE/assets/fonts/FONTS_LICENSE.md](CODE/assets/fonts/FONTS_LICENSE.md), and reproduced in Sections 5 and 6 below.

---

## 2. Project Template, Icons & Vendored Runtime Notices

- **Expo Project Template & SDK Packages (`expo`, `expo-*`)** — `MIT`
  - Copyright (c) 2015-present 650 Industries, Inc. (aka Expo).
  - Portions of the initial project scaffold in `CODE/` were generated from `create-expo-app` under the MIT License.
- **Ionicons (`@expo/vector-icons/Ionicons`)** — `MIT`
  - Wrapper: Copyright (c) 2015 Joel Arvidsson; Copyright (c) 2020 650 Industries.
  - Ionicons icon set: Copyright (c) Ionic / Drifty Co., MIT License.
- **Vendored `react-helmet-async` inside `expo-router`** — `Apache-2.0`
  - `expo-router` (`58.1.0`) vendors a modified fork of `react-helmet-async` (`vendor/react-helmet-async`), licensed under the Apache License, Version 2.0 (`Copyright 2018 The New York Times Company`).

---

## 3. Direct Runtime npm Dependencies

Resolved versions from [CODE/package-lock.json](CODE/package-lock.json):

| Package | Version | License | Copyright Notice |
| --- | --- | --- | --- |
| `@expo-google-fonts/inter` | `0.4.2` | `MIT AND OFL-1.1` | Copyright (c) 2020 Expo; Copyright 2020 The Inter Project Authors |
| `@expo/vector-icons` | `15.1.1` | `MIT` | Copyright (c) 2015 Joel Arvidsson; Copyright (c) 2020 650 Industries |
| `expo` | `58.1.3` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-asset` | `58.0.21` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-audio` | `58.0.12` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-constants` | `58.0.16` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-document-picker` | `58.0.5` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-file-system` | `58.0.18` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-font` | `58.0.12` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-linking` | `58.0.17` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-music-info-2` | `2.0.0` | `MIT` | Copyright (c) 2020 Antonina Stefanowska |
| `expo-router` | `58.1.0` | `MIT` (+ vendored `Apache-2.0`) | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo); vendored `react-helmet-async` Copyright 2018 The New York Times Company |
| `expo-sqlite` | `58.0.19` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `expo-status-bar` | `58.0.6` | `MIT` | Copyright (c) 2015-present 650 Industries, Inc. (aka Expo) |
| `react` | `19.3.0` | `MIT` | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `react-dom` | `19.3.0` | `MIT` | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `react-native` | `0.88.2` | `MIT` | Copyright (c) Meta Platforms, Inc. and affiliates. |
| `react-native-safe-area-context` | `5.11.1` | `MIT` | Copyright (c) 2019 Th3rd Wave |
| `react-native-screens` | `4.31.0` | `MIT` | Copyright (c) 2018 Software Mansion |
| `react-native-svg` | `15.16.0` | `MIT` | Copyright (c) 2015-2016 Horcrux |
| `react-native-web` | `0.21.4` | `MIT` | Copyright (c) Nicolas Gallagher |

### Transitive Runtime & Native Dependencies

- **Transitive JS runtime packages:** Licensed under `MIT`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `CC0-1.0` (`mdn-data`), and `(MIT OR CC0-1.0)` (`type-fest`), all compatible with MIT distribution.
- **Native Android / iOS runtime dependencies:**
  - `expo-audio` (Android) links `androidx.appcompat`, `androidx.core`, and `androidx.media3` (Apache License 2.0).
  - `expo-sqlite` links vendored `sqlite3` (Public Domain; `SQLCipher` is disabled by default).
  - `react-native` links native C++ dependencies including `Boost` (BSL-1.0), `Folly` (Apache-2.0), and `glog` (BSD-3-Clause).
- **Build-time / CLI / Dev-only tooling (not bundled into compiled app runtime):**
  - Includes `MPL-2.0` (`lightningcss`), `(BSD-3-Clause OR GPL-2.0)` (`node-forge`, used under `BSD-3-Clause` via `@expo/cli`), `CC-BY-4.0` (`caniuse-lite`), `Apache-2.0` (`typescript`, `xcode` — includes Apache Cordova `NOTICE`: *Copyright 2012-2020 The Apache Software Foundation*, `fb-watchman`, `bser`, `baseline-browser-mapping`, `detect-libc`, `exponential-backoff`, `aria-query`, `xml-name-validator`, `expect-type`), `Python-2.0` (`argparse`), and `BlueOak-1.0.0` (`minimatch`, `sax`).

---

## 4. Binary / App Store Distribution Note

When publishing compiled Android (APK/AAB), iOS (IPA), or Web bundles, include this `THIRD_PARTY_LICENSES.md` document (and any platform-generated Gradle/CocoaPods notices) in an accessible "Open Source Licenses" / "About" screen or distribution bundle so recipients receive all required copyright notices and full texts of SIL OFL 1.1, Apache-2.0, MIT, and BSD licenses.

---

## 5. SIL Open Font License, Version 1.1

```text
-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to remain
under this license does not apply to any document created using the Font
Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

---

## 6. Apache License, Version 2.0

```text
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS
```
