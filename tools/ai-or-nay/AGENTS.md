# AI or Nay — agent instructions
Scope: this directory. Shared portfolio assets require explicit approval before modification.

- Work from develop in feature/ai-or-nay-<issue>-<slug> or fix/ai-or-nay-<issue>-<slug>. Never push to main or develop directly. Open a PR to develop, linked to an issue.
- Preserve the existing responsive Magenta (#E20074) design, DE/EN language support, existing intro and portfolio integration.
- Preserve monthly cost normalization, input units, required/optional semantics, both time-input modes, rule-based comparison, shared platform costs and JSON import/export compatibility. Do not change formulas silently; document units, assumptions and worked examples.
- Use synthetic data only. Never commit customer data, credentials or proprietary material not approved for repository use.
- Keep changes small; avoid unrelated refactors and changes to original-v3.3.html.
- Test desktop/mobile, both languages, empty/zero inputs, monthly/annual conversions, negative ROI, shared costs and import/export as applicable. Add regression tests for changed calculations. Clearly disclose unrun tests.
- Human review is required before merging. Release only through a develop-to-main PR approved by the product owner.

## Product owner review
Use the AI or Nay PR template. Summarize changes in at most five nontechnical bullets, include interactive test steps with synthetic inputs and expected results, exact preview commit/link if available, before/after screenshots for UI changes, and actual test results. Only the product owner merges; own PRs may be merged by the owner via authorized bypass rather than self-approval. Do not expose private projects or modify Cloudflare account-level settings.

## Agent skills and quality gates
Use the relevant installed skill automatically when working on this project; do not require the user to repeat its name.
- Ponytail: for code changes, prefer the simplest correct implementation; no speculative abstractions, unnecessary dependencies, or unrelated refactors.
- UI/UX Pro Max: for new or substantially redesigned interfaces, consider design-system consistency, accessibility, responsive layouts and interaction states.
- Impeccable: review changed existing interfaces for visual hierarchy, consistency, accessibility and interaction quality; preserve the product's identity.
- Playwright: run relevant browser regression tests for changed flows; use existing test infrastructure first. Report actual results and failures; do not deploy when required checks fail.
- Humanizer: use the user-scoped skill only for appropriate user-facing prose; never silently alter technical meaning, data or calculations.
- Skill Creator: host-provided tool for reusable workflows, not a mandatory per-task step.
If a skill is not installed or callable, read the project-local .agents/skills/<name>/SKILL.md, its UPSTREAM.md, and applicable references before implementation. This is repository-based guidance, not native installation. For missing references consult the pinned upstream revision in docs/engineering/skills.md. Report actual modes of use (native, repository guidance, executed scripts), unavailable tooling and real test results. Never claim a skill or test ran without evidence. Do not execute unreviewed external installers or hooks. Security, correctness and human release approval override skill suggestions.

### Project-local skill entrypoints
Read docs/engineering/skills.md for the pinned upstream sources and limitations. All paths are relative to tools/ai-or-nay. Agents accessing GitHub remotely must explicitly read the relevant files; automatic native discovery is host-dependent. Preserve the existing QA workflow; do not introduce a duplicate Playwright pipeline. Humanizer remains user-scoped and Skill Creator remains host-provided.
