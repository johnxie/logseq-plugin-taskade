import {
	blockToTaskContent,
	findProjectLink,
	formatProjectChoice,
	projectIdFromChoice,
	projectNameFromChoice,
	toTodoBlocks,
} from './blocks';
import { logseqHttp } from './http';
import { readSettings, settingsSchema } from './settings';
import { TaskadeApiError, TaskadeClient } from './taskade/client';
import { buildOpenTaskTree, countTasks, projectUrl } from './taskade/tasks';

const client = new TaskadeClient(logseqHttp, () => readSettings(logseq.settings).token);

function plural(count: number, word: string): string {
	return `${count} ${word}${count === 1 ? '' : 's'}`;
}

async function showError(error: unknown): Promise<void> {
	const message = error instanceof TaskadeApiError ? error.message : 'The Taskade request failed.';
	await logseq.UI.showMsg(message, 'error');
}

/** Loads the projects of the token into the project list of the settings form. */
export async function refreshProjects(notify: boolean): Promise<void> {
	const { token, project } = readSettings(logseq.settings);
	if (token === '') {
		logseq.useSettingsSchema(settingsSchema(project === '' ? [] : [project]));
		if (notify) {
			await logseq.UI.showMsg('Add your Taskade personal access token in the plugin settings.', 'warning');
		}
		return;
	}
	try {
		const choices = (await client.listProjects()).map(formatProjectChoice);
		const selectedId = projectIdFromChoice(project);
		const current = choices.find((choice) => projectIdFromChoice(choice) === selectedId);
		if (current !== undefined && current !== project) {
			logseq.updateSettings({ project: current });
		} else if (current === undefined && project !== '') {
			choices.unshift(project);
		}
		logseq.useSettingsSchema(settingsSchema(choices));
		if (notify) {
			await logseq.UI.showMsg(`Loaded ${plural(choices.length, 'Taskade project')}.`, 'success');
		}
	} catch (error) {
		if (notify) {
			await showError(error);
		}
	}
}

async function blockContent(uuid: string): Promise<string> {
	const editing = await logseq.Editor.checkEditing();
	if (editing === uuid) {
		return logseq.Editor.getEditingBlockContent();
	}
	const block = await logseq.Editor.getBlock(uuid);
	return block?.content ?? block?.title ?? '';
}

function escapeLinkText(text: string): string {
	return text.replace(/([[\]])/g, '\\$1');
}

/** Imports the open tasks of the project as TODO blocks under the current block. */
async function importOpenTasks(uuid: string): Promise<void> {
	const content = await blockContent(uuid);
	const linkedId = findProjectLink(content);
	const { project } = readSettings(logseq.settings);
	const projectId = linkedId ?? projectIdFromChoice(project);
	if (projectId === null) {
		await logseq.UI.showMsg(
			'Choose a Taskade project in the plugin settings, or put a Taskade project link in the block.',
			'warning',
		);
		logseq.showSettingsUI();
		return;
	}
	try {
		const tasks = await client.listTasks(projectId);
		const title = tasks.find((task) => task.parentId === undefined)?.text.trim() ?? '';
		const name = title !== '' ? title : linkedId === null ? projectNameFromChoice(project) : 'the project';
		const tree = buildOpenTaskTree(tasks);
		if (tree.length === 0) {
			await logseq.UI.showMsg(`No open tasks in ${name}.`, 'warning');
			return;
		}
		await logseq.Editor.exitEditingMode();
		if (content.trim() === '') {
			await logseq.Editor.updateBlock(uuid, `[${escapeLinkText(name)}](${projectUrl(projectId)})`);
		}
		await logseq.Editor.insertBatchBlock(uuid, toTodoBlocks(tree), { sibling: false });
		await logseq.UI.showMsg(`Imported ${plural(countTasks(tree), 'open task')} from ${name}.`, 'success');
	} catch (error) {
		await showError(error);
	}
}

/** Sends the text of a block to the project as a new task. */
async function sendBlock(uuid: string): Promise<void> {
	const text = blockToTaskContent(await blockContent(uuid));
	if (text === null) {
		await logseq.UI.showMsg('This block has no text to send.', 'warning');
		return;
	}
	const { project } = readSettings(logseq.settings);
	const projectId = projectIdFromChoice(project);
	if (projectId === null) {
		await logseq.UI.showMsg('Choose a Taskade project in the plugin settings first.', 'warning');
		logseq.showSettingsUI();
		return;
	}
	try {
		await client.createTasks(projectId, [text]);
		await logseq.UI.showMsg(`Sent to Taskade: ${projectNameFromChoice(project)}.`, 'success');
	} catch (error) {
		await showError(error);
	}
}

export function registerCommands(): void {
	logseq.Editor.registerSlashCommand('Taskade: Import open tasks', async (event) => {
		await importOpenTasks(event.uuid);
	});
	logseq.Editor.registerBlockContextMenuItem('Send to Taskade', async (event) => {
		await sendBlock(event.uuid);
	});
	logseq.App.registerCommandPalette(
		{ key: 'taskade-refresh-projects', label: 'Taskade: Refresh project list' },
		() => {
			void refreshProjects(true);
		},
	);
}
