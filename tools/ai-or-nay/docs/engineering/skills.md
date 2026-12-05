# AI or Nay engineering skills

All adapters, original entrypoints and selected reference documents are scoped to tools/ai-or-nay. Read AGENTS.md first. A normal chat with GitHub access can read these files even without native skill installation.

| Skill | Source |
|---|---|
| ponytail | [Pinned source](https://github.com/DietrichGebert/ponytail/tree/ebd8654c2c627f721eb8f9c0d1bd4090a29f9e10/skills/ponytail) |
| impeccable | [Pinned source](https://github.com/pbakaus/impeccable/tree/fd00b34ef636a3b69b82e500b18370664dc9274e/.agents/skills/impeccable) |
| ui-ux-pro-max | [Pinned source](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/81926e821c58e2fd2072db285ff21ae68c19d01f/.claude/skills/ui-ux-pro-max) |
| playwright | [Pinned source](https://github.com/openai/skills/tree/49f948faa9258a0c61caceaf225e179651397431/skills/.curated/playwright) |

Each adapter is in .agents/skills/<name>/SKILL.md; UPSTREAM.md is the original entrypoint. Original licenses are included. Large design catalogs, additional references, assets and executable tooling are not fully vendored. Read any missing relevant reference at the pinned revision above. For full local installation, obtain the exact upstream revision and review scripts and dependencies before use; do not overwrite project adapters. Never execute installers or hooks silently. Native discovery of this nested directory is host-dependent; use explicit reads in a repository-wide session. Humanizer is not vendored and Skill Creator requires the host capability.

## Existing QA (do not duplicate)
Use the existing project test suite and .github/workflows/ai-or-nay-qa.yml. The workflow already uses Ubuntu 24.04, Node 22 and Playwright 1.56.1, with desktop/mobile browser tests, ROI tests and PR visual before/after review. For local verification, from tools/ai-or-nay/qa:

```sh
npm install --no-package-lock --no-audit --no-fund
npx playwright install chromium
npm test
```

Python 3 is required. Consult qa/README.md and the existing test cases; add focused regressions for changed behavior, not duplicate calculation implementations. Use synthetic data only. Review actual CI results and visual artifacts; never claim an unexecuted browser test passed. Preserve human product-owner approval before merge/release.

## Handoff
Record branch/commit, skills used and mode (native/read/script), commands and results, limitations, and preview commit/link if available. Preserve DE/EN, existing product design, financial units and calculation definitions. Never publish confidential client information to this public repository.
