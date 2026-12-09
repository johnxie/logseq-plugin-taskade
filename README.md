# Taskade for Logseq

Import the open tasks of a [Taskade](https://www.taskade.com) project as TODO blocks, and send a block to a Taskade project as a task.

Taskade is an AI-native workspace where Taskade Genesis turns one prompt into a live, hosted app with AI agents and automations.

![Open tasks of a Taskade project imported as TODO blocks](./screenshots/demo.png)

The image shows the output of the import command, made with placeholder data and shown in the Logseq web demo with a file graph. It is not a screenshot of the desktop app.

## Commands

- **Slash command `/Taskade: Import open tasks`** inserts the open tasks of a project as TODO blocks under the current block.
- **Block context menu item "Send to Taskade"** (right-click a bullet) adds the text of the block to a project as a new task.
- **Command palette "Taskade: Refresh project list"** loads your Taskade projects into the plugin settings again.

### Import

1. Choose a project in the plugin settings, or put a Taskade project link in a block, such as `https://www.taskade.com/d/<project ID>`.
2. In that block, type `/Taskade: Import open tasks`.

Result:

- The open tasks become TODO blocks under the current block. Subtasks become child blocks.
- If the current block is empty, it becomes a link to the project, with the project name.
- If the block holds a project link, the plugin imports that project, not the project in the settings.
- The plugin leaves out the project title, completed tasks and blank lines. If a parent task is complete, its open subtasks move up to the next open parent, or to the top level.

Example result:

```
- [Launch plan](https://www.taskade.com/d/<project ID>)
	- TODO Write the brief
		- TODO Collect notes from calls
	- TODO Send the invites
```

### Send

Right-click the bullet of a block and choose **Send to Taskade**. The plugin adds a task at the end of the project in the plugin settings.

- The task gets the first line of the block. Property lines (`key:: value`), `SCHEDULED` and `DEADLINE` lines are left out.
- The plugin removes the task marker (`TODO`, `LATER`, `DONE` and the others) and the priority (`[#A]`).
- Page links become plain text: `[[Ana]]` becomes `Ana`. Block references are removed.
- Other Markdown, such as `**bold**`, is sent as Markdown.

## Setup

1. In Taskade, open [Settings > API](https://www.taskade.com/settings/api) and create a personal access token.
2. In Logseq, open **Settings > Plugins > Taskade**, or the plugin's gear icon.
3. Paste the token in **Personal access token**. The project list loads a few seconds later.
4. Close and open the settings again, then choose a project in **Project**.

If the list is empty, run **Taskade: Refresh project list** from the command palette.

## Requirements and disclosures

- **Account:** you need a Taskade account. The Taskade API works on every Taskade plan, including Free.
- **Logseq desktop and file graphs:** the plugin sends its requests through the Logseq desktop app. The web version of Logseq is not supported. The plugin is tested with file graphs (Markdown), not with DB graphs.
- **Network use:** the plugin sends requests to the Taskade API at `https://www.taskade.com/api/v1` and `https://www.taskade.com/api/v2`. It loads the project list when Logseq starts, when the token changes and when you run the refresh command. It also sends a request when you import or send. A request carries your token. Send also sends the text of the block. The plugin sends nothing to any other service.
- **Token storage:** Logseq keeps plugin settings, the token included, in a plain text file on your computer. The plugin never writes the token to the console.
- **No telemetry:** the plugin collects no usage data.
- **Rate limit:** the Taskade API accepts about 40 requests in 60 seconds for each IP address. The project list makes one request, plus one request for each workspace.

## Development

```bash
npm install
npm run build     # type check, then bundle src/index.ts into dist/ with esbuild
npm test          # unit tests (Node 22.18 or later)
npm run package   # build, then write logseq-plugin-taskade-<version>.zip
```

To test in Logseq, turn on **Settings > Advanced > Developer mode**, then choose **Load unpacked plugin** on the Plugins page and select this folder.

`scripts/live-test.ts` runs the real command code against the live Taskade API, outside Logseq. It puts a stand-in for the `logseq` object in place, creates a scratch project in the workspace that you name, checks the results, and archives the project at the end:

```bash
TASKADE_TOKEN=<token> TASKADE_WORKSPACE_ID=<workspace ID> npm run live-test
```

The script prints each request and its status. It never prints the token.

## Links

- Taskade API documentation: https://www.taskade.com/docs
- Taskade API reference (OpenAPI): https://www.taskade.com/api/documentation/v1/json

## License

[MIT](LICENSE)
