# Contributing

Thanks for helping make READMEs more trustworthy. This project treats README contents as **untrusted input**; please
keep that in mind with every change. Everyone taking part is expected to follow the
[code of conduct](CODE_OF_CONDUCT.md).

## Reporting problems and proposing changes

- **Bugs, wrong findings, feature ideas:** open an issue at <https://github.com/zuhairhalawa/ReadmeProof/issues>.
  Include the readmeproof version (`readmeproof --version`), your OS, Node.js and Docker versions, the command you ran
  and the smallest README that shows the problem. Remove anything private first.
- **Security problems in readmeproof itself:** do not open an issue. Follow [SECURITY.md](SECURITY.md).
- **Changes:** this project uses GitHub pull requests against `main`. For anything larger than a small fix, open an
  issue first so the approach can be agreed before you write code. The requirements for a pull request are listed
  under [Pull requests](#pull-requests) below.

## Setup

```console
$ git clone https://github.com/zuhairhalawa/ReadmeProof.git
$ cd readmeproof
$ npm install
$ npm run typecheck
$ npm test
$ npm run build
```

Requirements: Node.js 20 or later (CI tests 20, 22, 24 and 26). Docker is optional (only the isolation tests need it).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` over `src/` and `test/` (strict, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`) |
| `npm test` | Compile everything to `.test-build/` and run the `node:test` suite |
| `npm run build` | Compile `src/` to `dist/` |
| `npm run pack:smoke` | Pack, install into a fresh temp project, run the installed executable, inspect the tarball |
| `npm run coverage` | Run the suite with Node's built-in coverage over `src/` (Node 22 or later); writes `coverage/lcov.info` and `coverage/coverage-summary.json` |

Run a compact failure-only view of an already compiled test run with `node scripts/run-tests.mjs --compact`.

Coverage is measured and shown in the CI run summary. There is no coverage threshold; the number is information, not a
gate. It only counts modules that a test loads, and it is lower without Docker because the real-container tests skip.

## Layout

| Path | Contents |
| --- | --- |
| `src/markdown.ts`, `src/annotations.ts` | Parsing, line numbers, annotation grammar |
| `src/checks.ts`, `src/shell.ts` | Static checks and a non-evaluating shell tokenizer |
| `src/workspace.ts`, `src/tar.ts` | Sanitized project copy and tar writer |
| `src/docker.ts`, `src/verify.ts` | Container settings, runtime, result markers, assertions |
| `src/report.ts`, `src/cli.ts`, `src/bin.ts` | Output, exit codes, CLI |
| `test/` | Tests; `test/fixtures/` holds realistic READMEs |

## Rules that must not regress

1. `check` and `list` never execute anything and never use the network.
2. Execution only ever happens in a container built by `buildRunArgs` in `src/docker.ts`. Do not add a host fallback.
3. Do not add privileges, mounts, environment variables or network access to containers. `test/docker.simulated.test.ts` lists
   forbidden flags; extend that list rather than weakening it.
4. Annotations may assert and constrain only. A README must not be able to loosen any security setting.
5. Missing Docker is `UNAVAILABLE`. Zero executed examples is `NOTHING VERIFIED`. Never report either as a pass.
6. Anything printed that came from a README or container goes through `sanitizeForTerminal`.
7. Every read of untrusted files is size-bounded, and every resolved path is contained to the project root.
8. No telemetry, no uploads, no required AI service, no new runtime dependency without a strong reason.

## Tests

- Add a unit test for every behaviour change; use hostile inputs where relevant.
- Prefer realistic Markdown in `test/fixtures/` over toy strings when testing parsing or checks. Tests copy fixtures to
  a temp directory (`copyFixture`) so the repository's own `.git` never becomes the project boundary.
- Container orchestration is tested with `FakeDocker` (a `DockerRuntime` that emulates the marker protocol). Those tests
  (`*.simulated.test.ts`, suites labelled `SIMULATED`) are **simulated**: no container starts and they prove nothing
  about isolation.
  Real isolation is tested in `test/docker.integration.test.ts` (actual containers):

```console
$ docker pull node:22-bookworm-slim
$ npm test
```

When Docker is unavailable those tests are **skipped and say so**. To make "Docker unavailable" an error (as CI does),
set `READMEPROOF_DOCKER_TESTS=1`; this also lets the tests pull the image. `READMEPROOF_TEST_IMAGE` selects another
image and `READMEPROOF_DOCKER` points at another docker binary.

`npm run test:docker` (needs Docker; sets `READMEPROOF_DOCKER_TESTS=1`) runs only the real tests and fails unless every
declared test executed and passed, the daemon logged the container starts and none was left behind. `npm run pack:smoke`
with `READMEPROOF_DOCKER_TESTS=1` also requires real-container verification of the installed executable.

Never describe isolation as verified in a PR unless the integration tests actually ran against a daemon.

## Pull requests

- Keep changes focused; update README, SECURITY.md and CHANGELOG.md when behaviour or guarantees change.
- `npm run typecheck`, `npm test`, `npm run build` and `npm run pack:smoke` must pass on Linux, macOS and Windows
  (CI runs the matrix on Node 20, 22, 24 and 26).
- Source files are ASCII; use escape sequences for special characters.

By contributing you agree that your contributions are licensed under the MIT License.

