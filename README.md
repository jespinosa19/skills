# Skills

Agent skills by [Jordi Espinosa](https://jordiespinosa.com/skills): design engineering, UI and product design workflows for Claude Code, Cursor, Codex and any agent that reads `SKILL.md`.

## Install

All skills:

```sh
npx skills add jespinosa19/skills
```

One skill:

```sh
npx skills add jespinosa19/skills --skill koala-poc-canvas
```

Add `-g` to install for your user instead of the current project.

## Skills

| Skill | What it does |
| --- | --- |
| [koala-poc-canvas](skills/koala-poc-canvas/SKILL.md) | Explore design options as live variants side by side on a local canvas, and take the decision with the owner. Needs the [`koala-poc-canvas`](https://github.com/jespinosa19/koala-poc-canvas) CLI. |
| [product-bento](skills/product-bento/SKILL.md) | Build a bento that sells a product with its real pages and components: what to show, where to crop, when to fade, live or still. Includes a screenshot script and a checker (Node 22+ and Chrome). |

## Writing a skill

Each skill is one folder under `skills/`, named like the skill:

```
skills/
└── my-skill/
    ├── SKILL.md        required: frontmatter + instructions
    └── references.md   optional: files SKILL.md links to, read on demand
```

`SKILL.md` starts with frontmatter:

```md
---
name: my-skill
description: What it does, then "Use when …" with the phrases that should trigger it.
---
```

- `name` matches the folder, in kebab-case.
- `description` is what the agent reads to decide whether to load the skill: say what it does and when to use it, in one or two sentences.
- Keep `SKILL.md` short and decisive; move long references into sibling files and link them.
- Written in English. No secrets, private paths or client data.

When a skill is added, list it in the table above and in `lib/skills.ts` of the portfolio.

## License

[MIT](LICENSE)
