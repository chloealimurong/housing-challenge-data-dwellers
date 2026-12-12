# Software inventory

This inventory covers the [npm lock](../package-lock.json), [uv lock](../uv.lock) and [workflows](../.github/workflows). The final GitHub SPDX export remains pending. Reconcile that export with these entries before submission.

Run `uv run --frozen python -m dwellers.licenses` after setup to check this file and [NOTICE](../NOTICE). Add `--online` to compare against npm, PyPI and GitHub. After a reviewed change, add `--write` to update both files. See [Disclosures](DISCLOSURES.md) for bundled components and data rights.

## JavaScript and TypeScript

209 distinct releases across 213 locked paths, including optional platform builds. The app group covers the npm production dependency tree, including supporting types. The build and test group includes CSS generation. A lock entry alone does not mean a package ships to the browser.

| Package | Version | License | Use | Relationship |
| --- | --- | --- | --- | --- |
| [@alloc/quick-lru](https://www.npmjs.com/package/@alloc/quick-lru/v/5.3.0) | 5.3.0 | MIT | Build and test | Transitive |
| [@esbuild/aix-ppc64](https://www.npmjs.com/package/@esbuild/aix-ppc64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/android-arm](https://www.npmjs.com/package/@esbuild/android-arm/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/android-arm64](https://www.npmjs.com/package/@esbuild/android-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/android-x64](https://www.npmjs.com/package/@esbuild/android-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/darwin-arm64](https://www.npmjs.com/package/@esbuild/darwin-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/darwin-x64](https://www.npmjs.com/package/@esbuild/darwin-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/freebsd-arm64](https://www.npmjs.com/package/@esbuild/freebsd-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/freebsd-x64](https://www.npmjs.com/package/@esbuild/freebsd-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-arm](https://www.npmjs.com/package/@esbuild/linux-arm/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-arm64](https://www.npmjs.com/package/@esbuild/linux-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-ia32](https://www.npmjs.com/package/@esbuild/linux-ia32/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-loong64](https://www.npmjs.com/package/@esbuild/linux-loong64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-mips64el](https://www.npmjs.com/package/@esbuild/linux-mips64el/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-ppc64](https://www.npmjs.com/package/@esbuild/linux-ppc64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-riscv64](https://www.npmjs.com/package/@esbuild/linux-riscv64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-s390x](https://www.npmjs.com/package/@esbuild/linux-s390x/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/linux-x64](https://www.npmjs.com/package/@esbuild/linux-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/netbsd-arm64](https://www.npmjs.com/package/@esbuild/netbsd-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/netbsd-x64](https://www.npmjs.com/package/@esbuild/netbsd-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/openbsd-arm64](https://www.npmjs.com/package/@esbuild/openbsd-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/openbsd-x64](https://www.npmjs.com/package/@esbuild/openbsd-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/openharmony-arm64](https://www.npmjs.com/package/@esbuild/openharmony-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/sunos-x64](https://www.npmjs.com/package/@esbuild/sunos-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/win32-arm64](https://www.npmjs.com/package/@esbuild/win32-arm64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/win32-ia32](https://www.npmjs.com/package/@esbuild/win32-ia32/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@esbuild/win32-x64](https://www.npmjs.com/package/@esbuild/win32-x64/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [@jridgewell/gen-mapping](https://www.npmjs.com/package/@jridgewell/gen-mapping/v/0.3.13) | 0.3.13 | MIT | Build and test | Transitive |
| [@jridgewell/resolve-uri](https://www.npmjs.com/package/@jridgewell/resolve-uri/v/3.1.3) | 3.1.3 | MIT | Build and test | Transitive |
| [@jridgewell/sourcemap-codec](https://www.npmjs.com/package/@jridgewell/sourcemap-codec/v/1.6.0) | 1.6.0 | MIT | Build and test | Transitive |
| [@jridgewell/trace-mapping](https://www.npmjs.com/package/@jridgewell/trace-mapping/v/0.3.31) | 0.3.31 | MIT | Build and test | Transitive |
| [@nodelib/fs.scandir](https://www.npmjs.com/package/@nodelib/fs.scandir/v/2.1.5) | 2.1.5 | MIT | Build and test | Transitive |
| [@nodelib/fs.stat](https://www.npmjs.com/package/@nodelib/fs.stat/v/2.0.5) | 2.0.5 | MIT | Build and test | Transitive |
| [@nodelib/fs.walk](https://www.npmjs.com/package/@nodelib/fs.walk/v/1.2.8) | 1.2.8 | MIT | Build and test | Transitive |
| [@playwright/test](https://www.npmjs.com/package/@playwright/test/v/1.66.0) | 1.66.0 | Apache-2.0 | Build and test | Direct |
| [@rollup/rollup-android-arm-eabi](https://www.npmjs.com/package/@rollup/rollup-android-arm-eabi/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-android-arm64](https://www.npmjs.com/package/@rollup/rollup-android-arm64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-android-x64](https://www.npmjs.com/package/@rollup/rollup-android-x64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-darwin-arm64](https://www.npmjs.com/package/@rollup/rollup-darwin-arm64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-darwin-x64](https://www.npmjs.com/package/@rollup/rollup-darwin-x64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-freebsd-arm64](https://www.npmjs.com/package/@rollup/rollup-freebsd-arm64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-freebsd-x64](https://www.npmjs.com/package/@rollup/rollup-freebsd-x64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-arm-gnueabihf](https://www.npmjs.com/package/@rollup/rollup-linux-arm-gnueabihf/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-arm-musleabihf](https://www.npmjs.com/package/@rollup/rollup-linux-arm-musleabihf/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-arm64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-arm64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-arm64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-arm64-musl/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-loong64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-loong64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-loong64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-loong64-musl/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-ppc64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-ppc64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-ppc64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-ppc64-musl/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-riscv64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-riscv64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-riscv64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-riscv64-musl/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-s390x-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-s390x-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-x64-gnu](https://www.npmjs.com/package/@rollup/rollup-linux-x64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-linux-x64-musl](https://www.npmjs.com/package/@rollup/rollup-linux-x64-musl/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-openbsd-x64](https://www.npmjs.com/package/@rollup/rollup-openbsd-x64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-openharmony-arm64](https://www.npmjs.com/package/@rollup/rollup-openharmony-arm64/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-win32-arm64-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-arm64-msvc/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-win32-ia32-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-ia32-msvc/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-win32-x64-gnu](https://www.npmjs.com/package/@rollup/rollup-win32-x64-gnu/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@rollup/rollup-win32-x64-msvc](https://www.npmjs.com/package/@rollup/rollup-win32-x64-msvc/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [@standard-schema/spec](https://www.npmjs.com/package/@standard-schema/spec/v/1.1.0) | 1.1.0 | MIT | Build and test | Transitive |
| [@types/chai](https://www.npmjs.com/package/@types/chai/v/5.2.3) | 5.2.3 | MIT | Build and test | Transitive |
| [@types/d3-color](https://www.npmjs.com/package/@types/d3-color/v/3.1.3) | 3.1.3 | MIT | Build and test | Transitive |
| [@types/d3-geo](https://www.npmjs.com/package/@types/d3-geo/v/3.1.1) | 3.1.1 | MIT | Build and test | Direct |
| [@types/d3-interpolate](https://www.npmjs.com/package/@types/d3-interpolate/v/3.0.4) | 3.0.4 | MIT | Build and test | Transitive |
| [@types/d3-selection](https://www.npmjs.com/package/@types/d3-selection/v/3.0.14) | 3.0.14 | MIT | Build and test | Direct |
| [@types/d3-zoom](https://www.npmjs.com/package/@types/d3-zoom/v/3.0.9) | 3.0.9 | MIT | Build and test | Direct |
| [@types/deep-eql](https://www.npmjs.com/package/@types/deep-eql/v/4.0.2) | 4.0.2 | MIT | Build and test | Transitive |
| [@types/estree](https://www.npmjs.com/package/@types/estree/v/1.0.11) | 1.0.11 | MIT | Build and test | Transitive |
| [@types/geojson](https://www.npmjs.com/package/@types/geojson/v/7946.0.16) | 7946.0.16 | MIT | Build and test | Transitive |
| [@types/node](https://www.npmjs.com/package/@types/node/v/26.6.12) | 26.6.12 | MIT | Build and test | Direct |
| [@types/react](https://www.npmjs.com/package/@types/react/v/19.3.3) | 19.3.3 | MIT | App | Direct |
| [@types/react-dom](https://www.npmjs.com/package/@types/react-dom/v/19.3.0) | 19.3.0 | MIT | Build and test | Direct |
| [@types/topojson-client](https://www.npmjs.com/package/@types/topojson-client/v/3.1.5) | 3.1.5 | MIT | Build and test | Direct |
| [@types/topojson-specification](https://www.npmjs.com/package/@types/topojson-specification/v/1.0.5) | 1.0.5 | MIT | Build and test | Transitive |
| [@typescript/typescript-aix-ppc64](https://www.npmjs.com/package/@typescript/typescript-aix-ppc64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-darwin-arm64](https://www.npmjs.com/package/@typescript/typescript-darwin-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-darwin-x64](https://www.npmjs.com/package/@typescript/typescript-darwin-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-freebsd-arm64](https://www.npmjs.com/package/@typescript/typescript-freebsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-freebsd-x64](https://www.npmjs.com/package/@typescript/typescript-freebsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-arm](https://www.npmjs.com/package/@typescript/typescript-linux-arm/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-arm64](https://www.npmjs.com/package/@typescript/typescript-linux-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-loong64](https://www.npmjs.com/package/@typescript/typescript-linux-loong64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-mips64el](https://www.npmjs.com/package/@typescript/typescript-linux-mips64el/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-ppc64](https://www.npmjs.com/package/@typescript/typescript-linux-ppc64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-riscv64](https://www.npmjs.com/package/@typescript/typescript-linux-riscv64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-s390x](https://www.npmjs.com/package/@typescript/typescript-linux-s390x/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-linux-x64](https://www.npmjs.com/package/@typescript/typescript-linux-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-netbsd-arm64](https://www.npmjs.com/package/@typescript/typescript-netbsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-netbsd-x64](https://www.npmjs.com/package/@typescript/typescript-netbsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-openbsd-arm64](https://www.npmjs.com/package/@typescript/typescript-openbsd-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-openbsd-x64](https://www.npmjs.com/package/@typescript/typescript-openbsd-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-sunos-x64](https://www.npmjs.com/package/@typescript/typescript-sunos-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-win32-arm64](https://www.npmjs.com/package/@typescript/typescript-win32-arm64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@typescript/typescript-win32-x64](https://www.npmjs.com/package/@typescript/typescript-win32-x64/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Transitive |
| [@vitest/expect](https://www.npmjs.com/package/@vitest/expect/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/mocker](https://www.npmjs.com/package/@vitest/mocker/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/pretty-format](https://www.npmjs.com/package/@vitest/pretty-format/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/runner](https://www.npmjs.com/package/@vitest/runner/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/snapshot](https://www.npmjs.com/package/@vitest/snapshot/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/spy](https://www.npmjs.com/package/@vitest/spy/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [@vitest/utils](https://www.npmjs.com/package/@vitest/utils/v/4.1.12) | 4.1.12 | MIT | Build and test | Transitive |
| [any-promise](https://www.npmjs.com/package/any-promise/v/1.3.0) | 1.3.0 | MIT | Build and test | Transitive |
| [anymatch](https://www.npmjs.com/package/anymatch/v/3.1.3) | 3.1.3 | ISC | Build and test | Transitive |
| [arg](https://www.npmjs.com/package/arg/v/5.0.2) | 5.0.2 | MIT | Build and test | Transitive |
| [assertion-error](https://www.npmjs.com/package/assertion-error/v/2.0.1) | 2.0.1 | MIT | Build and test | Transitive |
| [binary-extensions](https://www.npmjs.com/package/binary-extensions/v/2.3.0) | 2.3.0 | MIT | Build and test | Transitive |
| [braces](https://www.npmjs.com/package/braces/v/3.0.3) | 3.0.3 | MIT | Build and test | Transitive |
| [camelcase-css](https://www.npmjs.com/package/camelcase-css/v/2.0.1) | 2.0.1 | MIT | Build and test | Transitive |
| [chai](https://www.npmjs.com/package/chai/v/6.3.0) | 6.3.0 | MIT | Build and test | Transitive |
| [chokidar](https://www.npmjs.com/package/chokidar/v/3.6.0) | 3.6.0 | MIT | Build and test | Transitive |
| [commander](https://www.npmjs.com/package/commander/v/2.20.3) | 2.20.3 | MIT | App | Transitive |
| [commander](https://www.npmjs.com/package/commander/v/4.1.1) | 4.1.1 | MIT | Build and test | Transitive |
| [convert-source-map](https://www.npmjs.com/package/convert-source-map/v/2.0.0) | 2.0.0 | MIT | Build and test | Transitive |
| [csstype](https://www.npmjs.com/package/csstype/v/3.2.4) | 3.2.4 | MIT | App | Transitive |
| [d3-array](https://www.npmjs.com/package/d3-array/v/3.2.5) | 3.2.5 | ISC | App | Transitive |
| [d3-color](https://www.npmjs.com/package/d3-color/v/3.1.1) | 3.1.1 | ISC | App | Transitive |
| [d3-dispatch](https://www.npmjs.com/package/d3-dispatch/v/3.0.2) | 3.0.2 | ISC | App | Transitive |
| [d3-drag](https://www.npmjs.com/package/d3-drag/v/3.0.1) | 3.0.1 | ISC | App | Transitive |
| [d3-ease](https://www.npmjs.com/package/d3-ease/v/3.0.2) | 3.0.2 | BSD-3-Clause | App | Transitive |
| [d3-geo](https://www.npmjs.com/package/d3-geo/v/3.1.2) | 3.1.2 | ISC | App | Direct |
| [d3-interpolate](https://www.npmjs.com/package/d3-interpolate/v/3.0.2) | 3.0.2 | ISC | App | Transitive |
| [d3-selection](https://www.npmjs.com/package/d3-selection/v/3.0.1) | 3.0.1 | ISC | App | Direct |
| [d3-timer](https://www.npmjs.com/package/d3-timer/v/3.0.2) | 3.0.2 | ISC | App | Transitive |
| [d3-transition](https://www.npmjs.com/package/d3-transition/v/3.0.2) | 3.0.2 | ISC | App | Transitive |
| [d3-zoom](https://www.npmjs.com/package/d3-zoom/v/3.0.1) | 3.0.1 | ISC | App | Direct |
| [didyoumean](https://www.npmjs.com/package/didyoumean/v/1.2.2) | 1.2.2 | Apache-2.0 | Build and test | Transitive |
| [dlv](https://www.npmjs.com/package/dlv/v/1.1.3) | 1.1.3 | MIT | Build and test | Transitive |
| [es-errors](https://www.npmjs.com/package/es-errors/v/1.3.0) | 1.3.0 | MIT | Build and test | Transitive |
| [es-module-lexer](https://www.npmjs.com/package/es-module-lexer/v/2.3.2) | 2.3.2 | MIT | Build and test | Transitive |
| [esbuild](https://www.npmjs.com/package/esbuild/v/0.28.2) | 0.28.2 | MIT | Build and test | Transitive |
| [estree-walker](https://www.npmjs.com/package/estree-walker/v/3.0.3) | 3.0.3 | MIT | Build and test | Transitive |
| [expect-type](https://www.npmjs.com/package/expect-type/v/1.4.0) | 1.4.0 | Apache-2.0 | Build and test | Transitive |
| [fast-glob](https://www.npmjs.com/package/fast-glob/v/3.3.3) | 3.3.3 | MIT | Build and test | Transitive |
| [fastq](https://www.npmjs.com/package/fastq/v/1.20.3) | 1.20.3 | ISC | Build and test | Transitive |
| [fdir](https://www.npmjs.com/package/fdir/v/6.5.0) | 6.5.0 | MIT | Build and test | Transitive |
| [fill-range](https://www.npmjs.com/package/fill-range/v/7.1.1) | 7.1.1 | MIT | Build and test | Transitive |
| [fsevents](https://www.npmjs.com/package/fsevents/v/2.3.3) | 2.3.3 | MIT | Build and test | Transitive |
| [function-bind](https://www.npmjs.com/package/function-bind/v/1.1.2) | 1.1.2 | MIT | Build and test | Transitive |
| [glob-parent](https://www.npmjs.com/package/glob-parent/v/5.1.2) | 5.1.2 | ISC | Build and test | Transitive |
| [glob-parent](https://www.npmjs.com/package/glob-parent/v/6.0.2) | 6.0.2 | ISC | Build and test | Transitive |
| [hasown](https://www.npmjs.com/package/hasown/v/2.0.4) | 2.0.4 | MIT | Build and test | Transitive |
| [internmap](https://www.npmjs.com/package/internmap/v/2.0.3) | 2.0.3 | ISC | App | Transitive |
| [is-binary-path](https://www.npmjs.com/package/is-binary-path/v/2.1.0) | 2.1.0 | MIT | Build and test | Transitive |
| [is-core-module](https://www.npmjs.com/package/is-core-module/v/2.18.0) | 2.18.0 | MIT | Build and test | Transitive |
| [is-extglob](https://www.npmjs.com/package/is-extglob/v/2.1.1) | 2.1.1 | MIT | Build and test | Transitive |
| [is-glob](https://www.npmjs.com/package/is-glob/v/4.0.3) | 4.0.3 | MIT | Build and test | Transitive |
| [is-number](https://www.npmjs.com/package/is-number/v/7.0.0) | 7.0.0 | MIT | Build and test | Transitive |
| [jiti](https://www.npmjs.com/package/jiti/v/1.21.7) | 1.21.7 | MIT | Build and test | Transitive |
| [lilconfig](https://www.npmjs.com/package/lilconfig/v/3.1.5) | 3.1.5 | MIT | Build and test | Transitive |
| [lines-and-columns](https://www.npmjs.com/package/lines-and-columns/v/1.2.4) | 1.2.4 | MIT | Build and test | Transitive |
| [lucide-react](https://www.npmjs.com/package/lucide-react/v/1.91.0) | 1.91.0 | ISC | App | Direct |
| [magic-string](https://www.npmjs.com/package/magic-string/v/0.30.21) | 0.30.21 | MIT | Build and test | Transitive |
| [merge2](https://www.npmjs.com/package/merge2/v/1.4.1) | 1.4.1 | MIT | Build and test | Transitive |
| [micromatch](https://www.npmjs.com/package/micromatch/v/4.0.8) | 4.0.8 | MIT | Build and test | Transitive |
| [mz](https://www.npmjs.com/package/mz/v/2.7.0) | 2.7.0 | MIT | Build and test | Transitive |
| [nanoid](https://www.npmjs.com/package/nanoid/v/3.3.20) | 3.3.20 | MIT | Build and test | Transitive |
| [normalize-path](https://www.npmjs.com/package/normalize-path/v/3.0.0) | 3.0.0 | MIT | Build and test | Transitive |
| [object-assign](https://www.npmjs.com/package/object-assign/v/4.1.1) | 4.1.1 | MIT | Build and test | Transitive |
| [object-hash](https://www.npmjs.com/package/object-hash/v/3.0.0) | 3.0.0 | MIT | Build and test | Transitive |
| [obug](https://www.npmjs.com/package/obug/v/2.2.1) | 2.2.1 | MIT | Build and test | Transitive |
| [path-parse](https://www.npmjs.com/package/path-parse/v/1.0.7) | 1.0.7 | MIT | Build and test | Transitive |
| [pathe](https://www.npmjs.com/package/pathe/v/2.0.3) | 2.0.3 | MIT | Build and test | Transitive |
| [picocolors](https://www.npmjs.com/package/picocolors/v/1.1.1) | 1.1.1 | ISC | Build and test | Transitive |
| [picomatch](https://www.npmjs.com/package/picomatch/v/2.3.2) | 2.3.2 | MIT | Build and test | Transitive |
| [picomatch](https://www.npmjs.com/package/picomatch/v/4.0.7) | 4.0.7 | MIT | Build and test | Transitive |
| [pirates](https://www.npmjs.com/package/pirates/v/4.0.7) | 4.0.7 | MIT | Build and test | Transitive |
| [playwright](https://www.npmjs.com/package/playwright/v/1.66.0) | 1.66.0 | Apache-2.0 | Build and test | Transitive |
| [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.66.0) | 1.66.0 | Apache-2.0 | Build and test | Transitive |
| [postcss](https://www.npmjs.com/package/postcss/v/8.5.34) | 8.5.34 | MIT | Build and test | Direct |
| [postcss-import](https://www.npmjs.com/package/postcss-import/v/15.1.0) | 15.1.0 | MIT | Build and test | Transitive |
| [postcss-js](https://www.npmjs.com/package/postcss-js/v/4.1.0) | 4.1.0 | MIT | Build and test | Transitive |
| [postcss-load-config](https://www.npmjs.com/package/postcss-load-config/v/6.0.1) | 6.0.1 | MIT | Build and test | Transitive |
| [postcss-nested](https://www.npmjs.com/package/postcss-nested/v/6.2.0) | 6.2.0 | MIT | Build and test | Transitive |
| [postcss-selector-parser](https://www.npmjs.com/package/postcss-selector-parser/v/6.1.6) | 6.1.6 | MIT | Build and test | Transitive |
| [postcss-value-parser](https://www.npmjs.com/package/postcss-value-parser/v/4.2.0) | 4.2.0 | MIT | Build and test | Transitive |
| [queue-microtask](https://www.npmjs.com/package/queue-microtask/v/1.2.3) | 1.2.3 | MIT | Build and test | Transitive |
| [react](https://www.npmjs.com/package/react/v/19.3.1) | 19.3.1 | MIT | App | Direct |
| [react-dom](https://www.npmjs.com/package/react-dom/v/19.3.1) | 19.3.1 | MIT | App | Direct |
| [read-cache](https://www.npmjs.com/package/read-cache/v/1.0.2) | 1.0.2 | MIT | Build and test | Transitive |
| [readdirp](https://www.npmjs.com/package/readdirp/v/3.6.0) | 3.6.0 | MIT | Build and test | Transitive |
| [resolve](https://www.npmjs.com/package/resolve/v/1.22.14) | 1.22.14 | MIT | Build and test | Transitive |
| [reusify](https://www.npmjs.com/package/reusify/v/1.1.0) | 1.1.0 | MIT | Build and test | Transitive |
| [rollup](https://www.npmjs.com/package/rollup/v/4.70.2) | 4.70.2 | MIT | Build and test | Transitive |
| [run-parallel](https://www.npmjs.com/package/run-parallel/v/1.2.0) | 1.2.0 | MIT | Build and test | Transitive |
| [scheduler](https://www.npmjs.com/package/scheduler/v/0.28.0) | 0.28.0 | MIT | App | Transitive |
| [siginfo](https://www.npmjs.com/package/siginfo/v/2.0.0) | 2.0.0 | ISC | Build and test | Transitive |
| [source-map-js](https://www.npmjs.com/package/source-map-js/v/1.3.0) | 1.3.0 | BSD-3-Clause | Build and test | Transitive |
| [stackback](https://www.npmjs.com/package/stackback/v/0.0.2) | 0.0.2 | MIT | Build and test | Transitive |
| [std-env](https://www.npmjs.com/package/std-env/v/4.3.0) | 4.3.0 | MIT | Build and test | Transitive |
| [sucrase](https://www.npmjs.com/package/sucrase/v/3.35.1) | 3.35.1 | MIT | Build and test | Transitive |
| [supports-preserve-symlinks-flag](https://www.npmjs.com/package/supports-preserve-symlinks-flag/v/1.0.0) | 1.0.0 | MIT | Build and test | Transitive |
| [tailwindcss](https://www.npmjs.com/package/tailwindcss/v/3.4.19) | 3.4.19 | MIT | Build and test | Direct |
| [thenify](https://www.npmjs.com/package/thenify/v/3.3.1) | 3.3.1 | MIT | Build and test | Transitive |
| [thenify-all](https://www.npmjs.com/package/thenify-all/v/1.6.0) | 1.6.0 | MIT | Build and test | Transitive |
| [tinybench](https://www.npmjs.com/package/tinybench/v/2.9.0) | 2.9.0 | MIT | Build and test | Transitive |
| [tinyexec](https://www.npmjs.com/package/tinyexec/v/1.5.1) | 1.5.1 | MIT | Build and test | Transitive |
| [tinyglobby](https://www.npmjs.com/package/tinyglobby/v/0.2.17) | 0.2.17 | MIT | Build and test | Transitive |
| [tinyrainbow](https://www.npmjs.com/package/tinyrainbow/v/3.2.1) | 3.2.1 | MIT | Build and test | Transitive |
| [to-regex-range](https://www.npmjs.com/package/to-regex-range/v/5.0.1) | 5.0.1 | MIT | Build and test | Transitive |
| [topojson-client](https://www.npmjs.com/package/topojson-client/v/3.1.0) | 3.1.0 | ISC | App | Direct |
| [ts-interface-checker](https://www.npmjs.com/package/ts-interface-checker/v/0.1.13) | 0.1.13 | Apache-2.0 | Build and test | Transitive |
| [typescript](https://www.npmjs.com/package/typescript/v/7.0.2) | 7.0.2 | Apache-2.0 | Build and test | Direct |
| [undici-types](https://www.npmjs.com/package/undici-types/v/8.9.0) | 8.9.0 | MIT | Build and test | Transitive |
| [util-deprecate](https://www.npmjs.com/package/util-deprecate/v/1.0.2) | 1.0.2 | MIT | Build and test | Transitive |
| [vite](https://www.npmjs.com/package/vite/v/7.3.8) | 7.3.8 | MIT | Build and test | Direct |
| [vitest](https://www.npmjs.com/package/vitest/v/4.1.12) | 4.1.12 | MIT | Build and test | Direct |
| [why-is-node-running](https://www.npmjs.com/package/why-is-node-running/v/2.3.0) | 2.3.0 | MIT | Build and test | Transitive |

## Python

The lockfile pins packages and artifacts. License names come from the corresponding PyPI releases. For Colorama the [upstream text](https://github.com/tartley/colorama/blob/0.4.6/LICENSE.txt) identifies the BSD variant.

| Package | Version | License | Use |
| --- | --- | --- | --- |
| [colorama](https://pypi.org/project/colorama/0.4.6/) | 0.4.6 | BSD-3-Clause | Tests on Windows |
| [et-xmlfile](https://pypi.org/project/et-xmlfile/2.0.0/) | 2.0.0 | MIT | Data |
| [iniconfig](https://pypi.org/project/iniconfig/2.3.1/) | 2.3.1 | MIT | Tests |
| [openpyxl](https://pypi.org/project/openpyxl/3.1.5/) | 3.1.5 | MIT | Data |
| [packaging](https://pypi.org/project/packaging/26.4/) | 26.4 | Apache-2.0 OR BSD-2-Clause | Tests |
| [pluggy](https://pypi.org/project/pluggy/1.7.0/) | 1.7.0 | MIT | Tests |
| [polars](https://pypi.org/project/polars/1.44.2/) | 1.44.2 | MIT | Data |
| [polars-runtime-32](https://pypi.org/project/polars-runtime-32/1.44.2/) | 1.44.2 | MIT | Data |
| [pygments](https://pypi.org/project/pygments/2.21.0/) | 2.21.0 | BSD-2-Clause | Tests |
| [pytest](https://pypi.org/project/pytest/9.2.0/) | 9.2.0 | MIT | Tests |

## GitHub Actions

Each workflow action is pinned to a reviewed commit. These links open the license at that commit. Service and scanner terms appear in [Disclosures](DISCLOSURES.md).

| Repository | Commit | License |
| --- | --- | --- |
| [actions/cache](https://github.com/actions/cache/blob/55cc8345863c7cc4c66a329aec7e433d2d1c52a9/LICENSE) | `55cc8345863c7cc4c66a329aec7e433d2d1c52a9` | MIT |
| [actions/checkout](https://github.com/actions/checkout/blob/3d3c42e5aac5ba805825da76410c181273ba90b1/LICENSE) | `3d3c42e5aac5ba805825da76410c181273ba90b1` | MIT |
| [actions/setup-node](https://github.com/actions/setup-node/blob/8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce/LICENSE) | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` | MIT |
| [actions/setup-python](https://github.com/actions/setup-python/blob/6d4fd22b20465ccc0f7354476588e8df7c9ca0e0/LICENSE) | `6d4fd22b20465ccc0f7354476588e8df7c9ca0e0` | MIT |
| [astral-sh/setup-uv](https://github.com/astral-sh/setup-uv/blob/36300bab3f61b84e19f32b6bd26b7897f3c7e951/LICENSE) | `36300bab3f61b84e19f32b6bd26b7897f3c7e951` | MIT |
| [github/codeql-action](https://github.com/github/codeql-action/blob/819595899d1cfe1cc8699600736abce75d59edb3/LICENSE) | `819595899d1cfe1cc8699600736abce75d59edb3` | MIT |
