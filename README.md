# Team changes without a terminal

A self-initiated concept by Abhijit Paul. Git collaboration in plain language for people who never open a terminal.

Live demo: https://abhpaul-personal.github.io/team-changes-concept/

Pushing to `main` runs the tests and deploys to GitHub Pages. The build is static, so Vercel also works with its default Vite settings.

## Quick start

```bash
npm install     # Node 22 or newer
npm run dev     # open the address it prints
npm test        # format, merge and repository tests
npm run build   # static files in dist/
npm run preview # serve the build
```

## Main flow

Start a change, edit a request and save a version.

![Editing a request on a change](docs/screenshots/1-edit.jpg)

When a teammate changed the same field, pick a value. No merge markers.

![Choosing between your value and your teammate's](docs/screenshots/2-conflict.jpg)

Share for review with a suggested description you can edit.

![The review draft](docs/screenshots/3-share.jpg)

## Mocked and real

| Real | Mocked or not built |
| --- | --- |
| Git repository, branches, commits and merge commits, in your browser (IndexedDB) | The teammate, "Sam", is a script you trigger with a demo button |
| Field-level three-way merge and field comparison | Sharing for review: no push, no pull request, no provider connection |
| Plain text `.req` files and their parser | "Suggested" messages and descriptions are local rules, not a model |
| Branch and commit log under "Show Git" | The command list under "Show Git" is written by the app. Those commands are not executed as typed |
| Reset to the same seed data | The Pet Store API. Requests are never sent |

## Docs

* [PRD](docs/PRD.md)
* [Case study](docs/WRITEUP.md)
* [Test cases](docs/TEST_CASES.md)
* [Changelog](CHANGELOG.md)
