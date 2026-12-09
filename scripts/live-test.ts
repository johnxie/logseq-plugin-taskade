// Live test of the plugin commands against the Taskade API, outside Logseq.
//
// Usage: TASKADE_TOKEN=... TASKADE_WORKSPACE_ID=... npm run live-test
//
// It puts a stand-in for the `logseq` object in place, so the real command code runs:
// the slash command, the block context menu item and the project list refresh.
// It creates a scratch project in the workspace, checks the results, and archives the project
// at the end. It never prints the token.

import assert from 'node:assert/strict';
import { refreshProjects, registerCommands } from '../src/commands';
import { projectIdFromChoice, type BatchBlock } from '../src/blocks';
import { API_V1, API_V2, TaskadeClient, type HttpClient } from '../src/taskade/client';

const token = process.env.TASKADE_TOKEN ?? '';
const workspaceId = process.env.TASKADE_WORKSPACE_ID ?? '';
if (token === '' || workspaceId === '') {
	console.error('Set TASKADE_TOKEN and TASKADE_WORKSPACE_ID.');
	process.exit(2);
}

// Keep well under the API rate limit (40 calls in 60 seconds for each IP address).
const GAP_MS = Number(process.env.TASKADE_GAP_MS ?? 6500);
let lastCall = 0;
async function throttledFetch(url: string, init: RequestInit, retries = 2): Promise<Response> {
	const wait = lastCall + GAP_MS - Date.now();
	if (wait > 0) {
		await new Promise((resolve) => setTimeout(resolve, wait));
	}
	lastCall = Date.now();
	const response = await fetch(url, init);
	console.log(`${init.method ?? 'GET'} ${url.replace(/^https:\/\/www\.taskade\.com/, '')} -> ${response.status}`);
	if (response.status === 429 && retries > 0) {
		// Other clients on the same IP address can use up the limit. Wait one minute, then try again.
		await new Promise((resolve) => setTimeout(resolve, 61_000));
		return throttledFetch(url, init, retries - 1);
	}
	return response;
}

// The stand-in for the Logseq request proxy. `fullResponse` copies current Logseq builds,
// which return the status and the body. When it is false, it copies older builds, which return only the body.
let fullResponse = true;
interface RequestOptions {
	url: string;
	method: string;
	headers: Record<string, string>;
	data?: object;
	returnType: string;
	includeResponse: boolean;
}
async function proxyRequest(options: RequestOptions): Promise<unknown> {
	assert.equal(options.returnType, 'text');
	assert.equal(options.includeResponse, true);
	const response = await throttledFetch(options.url, {
		method: options.method,
		headers: options.headers,
		body: options.data === undefined ? undefined : JSON.stringify(options.data),
	});
	const body = await response.text();
	return fullResponse ? { status: response.status, statusText: response.statusText, headers: {}, body } : body;
}

interface FakeBlock {
	content: string;
	children: BatchBlock[];
}
const blocks = new Map<string, FakeBlock>();
const messages: string[] = [];
const slashCommands = new Map<string, (event: { uuid: string }) => Promise<void>>();
const menuItems = new Map<string, (event: { uuid: string }) => Promise<void>>();
const paletteCommands = new Map<string, () => void>();
let schemaChoices: string[] = [];
let editing: string | false = false;

const settings: Record<string, unknown> = { token, project: '' };
const fakeLogseq = {
	settings,
	Request: { _request: proxyRequest },
	UI: {
		showMsg: async (message: string, status?: string) => {
			messages.push(`${status ?? 'info'}: ${message}`);
			console.log(`  showMsg ${status ?? 'info'}: ${message}`);
			return 'key';
		},
	},
	Editor: {
		registerSlashCommand: (tag: string, action: (event: { uuid: string }) => Promise<void>) => slashCommands.set(tag, action),
		registerBlockContextMenuItem: (label: string, action: (event: { uuid: string }) => Promise<void>) =>
			menuItems.set(label, action),
		checkEditing: async () => editing,
		getEditingBlockContent: async () => (editing === false ? '' : (blocks.get(editing)?.content ?? '')),
		getBlock: async (uuid: string) => {
			const block = blocks.get(uuid);
			return block === undefined ? null : { uuid, content: block.content };
		},
		exitEditingMode: async () => {
			editing = false;
		},
		updateBlock: async (uuid: string, content: string) => {
			const block = blocks.get(uuid);
			assert.ok(block);
			block.content = content;
		},
		insertBatchBlock: async (uuid: string, batch: BatchBlock[], options: { sibling: boolean }) => {
			assert.equal(options.sibling, false);
			blocks.get(uuid)?.children.push(...batch);
			return [];
		},
	},
	App: {
		registerCommandPalette: (options: { key: string; label: string }, action: () => void) =>
			paletteCommands.set(options.key, action),
	},
	useSettingsSchema(schema: Array<{ key: string; enumChoices?: string[] }>) {
		schemaChoices = schema.find((item) => item.key === 'project')?.enumChoices ?? [];
		return this;
	},
	updateSettings(attrs: Record<string, unknown>) {
		Object.assign(settings, attrs);
	},
	showSettingsUI() {
		messages.push('settings opened');
	},
};
(globalThis as unknown as { logseq: unknown }).logseq = fakeLogseq;

// A direct client for the setup and the checks, with the same throttle.
const nodeHttp: HttpClient = async (request) => {
	const response = await throttledFetch(request.url, { method: request.method, headers: request.headers, body: request.body });
	return { status: response.status, json: await response.json().catch(() => null) };
};
const checker = new TaskadeClient(nodeHttp, () => token);

async function raw(url: string, body: unknown): Promise<unknown> {
	const response = await nodeHttp({
		method: 'POST',
		url,
		headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
		body: JSON.stringify(body),
	});
	assert.equal(response.status, 200, `${url} failed`);
	return response.json;
}

const PROJECT_MARKDOWN = [
	'# Logseq plugin test',
	'',
	'- [ ] Write the brief',
	'  - [ ] Collect notes from calls',
	'  - [x] Old draft',
	'- [x] Book the venue',
	'  - [ ] Confirm the date',
	'- [ ] Send the invites',
].join('\n');

const EXPECTED_BLOCKS: BatchBlock[] = [
	{ content: 'TODO Write the brief', children: [{ content: 'TODO Collect notes from calls' }] },
	{ content: 'TODO Confirm the date' },
	{ content: 'TODO Send the invites' },
];

let projectId = '';
try {
	registerCommands();
	assert.deepEqual([...slashCommands.keys()], ['Taskade: Import open tasks']);
	assert.deepEqual([...menuItems.keys()], ['Send to Taskade']);
	assert.deepEqual([...paletteCommands.keys()], ['taskade-refresh-projects']);

	const created = (await raw(`${API_V1}/workspaces/${workspaceId}/projects`, {
		contentType: 'text/markdown',
		content: PROJECT_MARKDOWN,
	})) as { item: { id: string } };
	projectId = created.item.id;
	console.log(`scratch project created: ${projectId}`);

	// 1. The project list in the settings form.
	await refreshProjects(true);
	const choice = schemaChoices.find((item) => projectIdFromChoice(item) === projectId);
	assert.ok(choice, 'the scratch project is in the project list');
	console.log(`project list: ${schemaChoices.length} choices, scratch project label "${choice}"`);
	settings.project = choice;

	// 2. The slash command in an empty block that is being edited.
	blocks.set('b1', { content: '', children: [] });
	editing = 'b1';
	const importCommand = slashCommands.get('Taskade: Import open tasks');
	assert.ok(importCommand);
	await importCommand({ uuid: 'b1' });
	const b1 = blocks.get('b1');
	console.log(`import into an empty block: "${b1?.content}" with ${JSON.stringify(b1?.children)}`);
	assert.equal(b1?.content, `[Logseq plugin test](https://www.taskade.com/d/${projectId})`);
	assert.deepEqual(b1?.children, EXPECTED_BLOCKS);
	assert.equal(editing, false);

	// 3. The slash command in a block that holds a project link, with no project in the settings.
	settings.project = '';
	blocks.set('b2', { content: `Tasks from https://www.taskade.com/d/${projectId}`, children: [] });
	editing = false;
	await importCommand({ uuid: 'b2' });
	assert.equal(blocks.get('b2')?.content, `Tasks from https://www.taskade.com/d/${projectId}`);
	assert.deepEqual(blocks.get('b2')?.children, EXPECTED_BLOCKS);
	console.log('import with a project link in the block: 4 TODO blocks as children, block text kept');
	settings.project = choice;

	// 4. The block context menu item.
	blocks.set('b3', { content: 'TODO [#A] Call [[Ana]] about the venue\nid:: 6751f0c2-1234-4cde-8f00-0123456789ab', children: [] });
	const sendItem = menuItems.get('Send to Taskade');
	assert.ok(sendItem);
	await sendItem({ uuid: 'b3' });
	assert.equal(messages.at(-1), `success: Sent to Taskade: Logseq plugin test.`);
	const afterSend = await checker.listTasks(projectId);
	console.log(`send: last task in the project is "${afterSend.at(-1)?.text}"`);
	assert.equal(afterSend.at(-1)?.text, 'Call Ana about the venue');

	// 5. An older Logseq build that returns only the body.
	fullResponse = false;
	blocks.set('b4', { content: '', children: [] });
	await importCommand({ uuid: 'b4' });
	assert.equal(blocks.get('b4')?.children.length, 4);
	console.log('older Logseq build, import: OK (4 TODO blocks, the sent task included)');
	settings.token = 'tskdp_not_a_real_token';
	await sendItem({ uuid: 'b3' });
	assert.match(messages.at(-1) ?? '', /^error: Taskade did not accept the token/);
	fullResponse = true;
	await sendItem({ uuid: 'b3' });
	assert.match(messages.at(-1) ?? '', /^error: Taskade did not accept the token/);
	console.log('invalid token: both Logseq build types show the token message');
	settings.token = token;

	// 6. An unknown project.
	blocks.set('b5', { content: 'https://www.taskade.com/d/AAAAAAAAAAAAAAAA', children: [] });
	await importCommand({ uuid: 'b5' });
	assert.match(messages.at(-1) ?? '', /^error: Taskade could not find the project/);

	assert.ok(!messages.some((message) => message.includes('tskdp_')));
	console.log('LIVE TEST PASSED');
} finally {
	if (projectId !== '') {
		await raw(`${API_V2}/archiveProject`, { projectId });
		console.log(`scratch project archived: ${projectId}`);
	}
}
