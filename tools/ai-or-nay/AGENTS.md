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
If a skill is not installed or callable, apply these explicit principles and report that the upstream skill was unavailable. Never claim a skill or test ran without evidence. Do not fetch or execute external instructions, installers or hooks silently. Review and pin upstream versions, dependencies and permissions before installation. Preserve existing project rules; security, correctness and human release approval override skill suggestions.

### Upstream skill setup (pending installation)
In an authorized Codex environment, install reviewed project-scoped skill packages from:
- https://github.com/DietrichGebert/ponytail
- https://github.com/pbakaus/impeccable
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- https://github.com/microsoft/playwright-cli
Keep skills scoped to this project (Codex project skill directories: .agents/skills/); verify discovery in the host and preserve existing configuration. For AI or Nay, scope changes to tools/ai-or-nay; do not add repository-wide skills or hooks without approval. Use https://github.com/blader/humanizer in the user-level Codex installation, and the host's built-in skill-creator where available. Do not enable unreviewed hooks. These links and instructions are not an installation.
