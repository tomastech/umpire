# Notes workspace instructions

Read [README.md](README.md) for setup and the check commands. Use the
existing framework and generators for this workspace. Limit `apps/notes` to
startup, styles and feature mounting. Delegate save orchestration to
`feature-notes` and persistence to `data-access`. Import another project
through its public entry point and keep dependencies aligned with its
Nx scope and layer tags.

For verification, follow the [project profile](.umpire/project.md) and the
[Notes verification skill](.agents/skills/verify-notes/SKILL.md). Check the
resolved Nx targets before changing the test workflow.
