# Releasing

**Status:** one release so far. `0.1.0` is tagged `v0.1.0` (commit `1e13ebb`), has a GitHub release and is on npm as
`@zuhairhalawa/readmeproof`; the npm metadata records the same commit (`gitHead`). It was uploaded from a personal
machine, so it has no provenance. npm also lists a placeholder version `0.0.0-stage` ("Temporary package placeholder for
staged publishing"), created a minute before `0.1.0`.

From the next version on, a version tag (`v<version>`) runs [`release.yml`](../.github/workflows/release.yml). Its
`check` job runs the full checks, including the real-container isolation tests, and packs the tarball. Its `stage` job
uploads that tarball to npm's stage queue through [trusted publishing](https://docs.npmjs.com/trusted-publishers), so
the version gets provenance and no npm token is stored anywhere. The `stage` job is skipped unless the repository
variable `NPM_PUBLISH` is `true`, and it can only authenticate after a trusted publisher has been configured on
npmjs.com. Nothing becomes public until a maintainer approves the staged version with 2FA.

The upload step has never run. The first release through it is also its first real test.

Requirements from npm's documentation (read 2026-12-16): trusted publishing needs npm 11.5.1 or later and Node.js
22.14.0 or later on a GitHub-hosted runner, and the workflow needs `id-token: write`; `repository.url` in
`package.json` must match this repository exactly (`git+https://github.com/zuhairhalawa/ReadmeProof.git`, which it
does); a new trusted publisher that has no successful publish within 2 days expires; provenance is generated
automatically for a public package published this way. The workflow uses Node.js 24 and npm 11.21.3.

## 1. Prepare the version

In a pull request:

- set the version with `npm version <version> --no-git-tag-version --ignore-scripts`;
- move the entries under `Unreleased` in `CHANGELOG.md` to a `## [<version>] - <date>` section;
- set `version` and `date-released` in `CITATION.cff`.

Merge it once CI passes.

## 2. Allow the workflow to upload (once, in one sitting with step 3)

A new trusted publisher expires if it has no successful publish within 2 days, so do this right before tagging.

On npmjs.com open `@zuhairhalawa/readmeproof`, then Settings, then Trusted Publisher, then GitHub Actions:

| Field | Value |
| --- | --- |
| Organization or user | `zuhairhalawa` |
| Repository | `ReadmeProof` |
| Workflow filename | `release.yml` |
| Environment name | `npm-release` |
| Allowed actions | Leave `npm publish` and `npm dist-tag` unticked, so only staging is allowed |

Or, with npm 11.15.0 or later (2FA required):

```sh
npm trust github @zuhairhalawa/readmeproof --file release.yml --repo zuhairhalawa/ReadmeProof --env npm-release --allow-stage-publish
```

npm does not check these values when they are saved. A mistake only shows up when the workflow runs.

In this repository's settings, under Secrets and variables, Actions, Variables, add the repository variable
`NPM_PUBLISH` with the value `true`. Optionally, under Environments, open `npm-release` (GitHub creates it on the first
run that uses it) and restrict it to tags matching `v*`.

## 3. Tag, approve, check

```sh
git fetch origin
git tag -a v<version> <merge-commit> -m "ReadmeProof v<version>"
git push origin refs/tags/v<version>
```

The workflow stops if the tag does not match `package.json`, if the commit is not on `main`, or if that version is
already on npm. Do not move a tag or reuse a version.

The `check` job's summary shows the tarball's sha1 and integrity. Compare them with the staged entry, then approve it:

```sh
npm stage list @zuhairhalawa/readmeproof
npm stage view <stage-id>
npm stage approve <stage-id>   # prompts for 2FA
```

Then check the result:

```sh
npm view @zuhairhalawa/readmeproof@<version> version dist.shasum dist.integrity dist.attestations
```

`dist.attestations` is present only for a version uploaded by the workflow. Create the GitHub release for the tag and
paste the changelog section as the notes.

After the first successful upload through the workflow, npm recommends setting the package's Publishing access to
"Require two-factor authentication and disallow tokens". Trusted publishing keeps working, because it does not use a
token.

## Release without npm

Not recommended for this project: the package is on npm, and a tag without the matching npm version makes the two
disagree. If it is ever needed, push the tag with `NPM_PUBLISH` unset; the `check` job runs and attaches the tarball to
the workflow run, and the `stage` job is skipped.

## If something goes wrong

- **The `stage` job is skipped:** the repository variable `NPM_PUBLISH` is not `true`.
- **The upload fails with an authentication error:** the trusted publisher is missing, expired or has a wrong value.
  Fix it and re-run the failed job. The tag does not need to change.
- **The checks fail:** fix the problem under a new version. Do not move the tag.
- **The staged package is wrong:** `npm stage reject <stage-id>` (2FA) and release a new version.
