# Handoff: Taskade plugin for the Logseq marketplace

State on 2026-12-09: the plugin code is complete. The build, the unit tests and a live test of the command code against the Taskade API pass. Nobody has run the plugin inside the Logseq app yet. This repo is private. No release exists and no marketplace PR is open.

Delete this file before you make the repo public. The release zip leaves it out.

## Marketplace rules (from https://github.com/logseq/marketplace)

- The release must have a zip file from a build, in addition to "Source code (zip)".
- The README must say what the plugin does and how to use it.
- The README must have at least one image or GIF that shows the plugin in action.
- The PR adds `packages/<name>/manifest.json` (and the icon) and fills the PR template.
- The repo has no AI-assistance or disclosure rule, and the PR template asks for no disclosure.

## What a person must do

1. Read the code: `src/`, `package.json`, `README.md`.
2. Check two choices: `"author": "John Xie"` in `package.json` and `marketplace/manifest.json`, and the MIT `LICENSE`. Change them now if you want something else.
3. Test in the Logseq desktop app with a file graph (Markdown):
   1. Run `npm install && npm run build`.
   2. Turn on **Settings > Advanced > Developer mode**. On the Plugins page, choose **Load unpacked plugin** and select this folder.
   3. Add a token in the plugin settings. Wait a few seconds, close and open the settings, and choose a project.
   4. In an empty block, type `/Taskade: Import open tasks`. Then right-click a bullet and choose **Send to Taskade**.
4. Record a GIF or take a screenshot of step 3.4. Save it as `screenshots/demo.gif` (or `.png`) and add this line to `README.md` under the first paragraph:
   `![Import open tasks and send a block to Taskade](./screenshots/demo.gif)`
   The marketplace asks for this image.
5. Optional: test with a DB graph in Logseq 2.x. If the TODO blocks show as tasks there, remove `"unsupportedGraphType": "db"` from `package.json`, add `"supportsDB": true` to `marketplace/manifest.json`, and change the README line about DB graphs.
6. Delete this file, then commit and push:
   `git rm HANDOFF.md && git commit -m "Remove handoff notes" && git push`
7. Make the repo public:
   `gh repo edit johnxie/logseq-plugin-taskade --visibility public --accept-visibility-change-consequences`
8. Turn on Actions:
   `gh api -X PUT repos/johnxie/logseq-plugin-taskade/actions/permissions -F enabled=true -f allowed_actions=all`
9. Create release `v1.0.0`:
   `git tag v1.0.0 && git push origin v1.0.0`
   The workflow `Publish` runs the tests, builds, and creates release `v1.0.0` with the asset `logseq-plugin-taskade-1.0.0.zip`. The zip holds `package.json`, `README.md`, `LICENSE`, `icon.png` and `dist/`. Make sure that the asset is there:
   `gh release view v1.0.0 -R johnxie/logseq-plugin-taskade --json assets --jq '.assets[].name'`
10. Open the marketplace PR:

    ```bash
    gh repo fork logseq/marketplace --clone=false --fork-name logseq-marketplace
    git clone --depth 1 https://github.com/johnxie/logseq-marketplace.git logseq-marketplace
    cd logseq-marketplace
    git checkout -b add-taskade
    mkdir -p packages/logseq-plugin-taskade
    cp ../logseq-plugin-taskade/marketplace/manifest.json ../logseq-plugin-taskade/marketplace/icon.png packages/logseq-plugin-taskade/
    git add packages/logseq-plugin-taskade
    git commit -m "Add Taskade plugin"
    git push -u origin add-taskade
    gh pr create -R logseq/marketplace --base master --head johnxie:add-taskade --title "Add Taskade plugin" --body-file pr-body.md
    ```

    Write `pr-body.md` from the body below first. Change the paths if your folders differ. The fork gets the name `logseq-marketplace` because `johnxie/marketplace` is already a different repo.

## Marketplace file: `packages/logseq-plugin-taskade/manifest.json`

```json
{
  "title": "Taskade",
  "description": "Import the open tasks of a Taskade project as TODO blocks, and send a block to a Taskade project as a task.",
  "author": "John Xie",
  "repo": "johnxie/logseq-plugin-taskade",
  "icon": "icon.png",
  "theme": false,
  "effect": false
}
```

Also add `packages/logseq-plugin-taskade/icon.png` (copy `marketplace/icon.png`, 256 by 256 pixels). Add `"supportsDB": true` only after step 5 passes.

## PR body

```markdown
# Submit a new Plugin to Marketplace

**Plugin GitHub repo URL:** https://github.com/johnxie/logseq-plugin-taskade

Taskade for Logseq imports the open tasks of a Taskade project as TODO blocks (slash command `/Taskade: Import open tasks`), and sends a block to a Taskade project as a task (block context menu item "Send to Taskade"). The user adds a Taskade personal access token and chooses a project in the plugin settings. Requests go through `logseq.Request`, so the plugin keeps the default sandbox (`effect: false`). It has no telemetry and sends no graph content except the block that the user sends.

Tested with a file graph. The API code was tested against the live Taskade API with a test account on 2026-12-09.

## GitHub releases checklist

- [x] a legal [package.json](https://gist.github.com/xyhp915/bb9f67f5b430ac0da2629d586a3e4d69#explain-packagejson) file.
- [x] a [valid CI workflow](https://github.com/xyhp915/logseq-journals-calendar/blob/main/.github/workflows/publish.yml#L10) build action for Github releases (`.github/workflows/publish.yml`).
- [x] a release which includes a release zip pkg from a successful build (`v1.0.0`, `logseq-plugin-taskade-1.0.0.zip`).
- [x] a clear README file, ideally with an image or gif showcase. (For more friendly to users, it is recommended to have English version description).
- [x] a license in the LICENSE file (MIT).

## About Taskade

Taskade is an AI-native workspace where Taskade Genesis turns one prompt into a live, hosted app with AI agents and automations. A workspace holds three things that work together: projects and tasks that store the data, AI agents that use that data as knowledge and act with tools, and automations that run multi-step workflows across 100+ integrations. Developers reach all of it through a public REST API with OAuth 2.0 or personal access tokens, signed webhooks, and a hosted MCP server.

https://www.taskade.com · API docs https://www.taskade.com/docs · MCP server https://www.taskade.com/mcp

Disclosure: I work on Taskade.
```

Tick the README box only after step 4 adds the image.

## Questions a maintainer can ask

- DB graph support: not tested yet (step 5). `package.json` declares `"unsupportedGraphType": "db"` until then.
- Web version: not supported. The plugin sends requests through the desktop app, because the Taskade API sends no CORS headers.
- SDK version: `@logseq/libs` 0.2.12. It works with the `logseq.Request` proxy of older and current desktop builds. Version 0.3.x replaces that proxy with `logseq.Net`.
