import type { TaskadeProject } from './taskade/client';
import type { TaskNode } from './taskade/tasks';

export interface BatchBlock {
	content: string;
	children?: BatchBlock[];
}

/** Turns a task tree into TODO blocks. Subtasks become child blocks. */
export function toTodoBlocks(nodes: TaskNode[]): BatchBlock[] {
	return nodes.map((node) => {
		const block: BatchBlock = { content: `TODO ${node.text}` };
		if (node.children.length > 0) {
			block.children = toTodoBlocks(node.children);
		}
		return block;
	});
}

const PROJECT_LINK_IN_TEXT = /https?:\/\/(?:www\.)?taskade\.com\/d\/([A-Za-z0-9]{16})/;

/** Returns the project ID of the first Taskade project link in the text, else null. */
export function findProjectLink(text: string): string | null {
	return PROJECT_LINK_IN_TEXT.exec(text)?.[1] ?? null;
}

const MARKER = /^(?:TODO|DOING|NOW|LATER|DONE|WAIT|WAITING|IN-PROGRESS|CANCELED|CANCELLED)(?:\s+|$)/;
const PRIORITY = /^\[#[A-Z]\]\s*/;
const PROPERTY_LINE = /^[A-Za-z0-9_-]+::/;
const PLANNING_LINE = /^(?:SCHEDULED|DEADLINE):/;
const PAGE_REF = /\[\[([^\]]+)\]\]/g;
const BLOCK_REF = /\(\(([0-9a-f-]{36})\)\)/g;

/**
 * Turns the content of a block into the text of a task: the first line that is not a property,
 * without the task marker, the priority and the brackets of page links. Returns null if no text is left.
 */
export function blockToTaskContent(content: string): string | null {
	for (const rawLine of content.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (line === '' || PROPERTY_LINE.test(line) || PLANNING_LINE.test(line)) {
			continue;
		}
		const text = line
			.replace(MARKER, '')
			.replace(PRIORITY, '')
			.replace(PAGE_REF, (_match: string, name: string) => name)
			.replace(BLOCK_REF, '')
			.replace(/\s+/g, ' ')
			.trim();
		if (text !== '') {
			return text;
		}
	}
	return null;
}

/** The label of a project in the settings list. The project ID is at the end, in parentheses. */
export function formatProjectChoice(project: TaskadeProject): string {
	const name = project.name.replace(/\s+/g, ' ').trim();
	return project.workspace === '' ? `${name} (${project.id})` : `${name} · ${project.workspace} (${project.id})`;
}

const CHOICE_ID = /\(([A-Za-z0-9]{16})\)$/;

/** Reads the project ID from a settings list label. */
export function projectIdFromChoice(choice: string): string | null {
	return CHOICE_ID.exec(choice.trim())?.[1] ?? null;
}

/** Reads the project name from a settings list label. */
export function projectNameFromChoice(choice: string): string {
	const withoutId = choice.trim().replace(CHOICE_ID, '').trim();
	const separator = withoutId.lastIndexOf(' · ');
	return separator === -1 ? withoutId : withoutId.slice(0, separator);
}
