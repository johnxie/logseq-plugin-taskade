import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	blockToTaskContent,
	findProjectLink,
	formatProjectChoice,
	projectIdFromChoice,
	projectNameFromChoice,
	toTodoBlocks,
} from '../src/blocks.ts';

void test('toTodoBlocks makes TODO blocks with child blocks for subtasks', () => {
	const blocks = toTodoBlocks([
		{ id: 'a', text: 'Write the brief', children: [{ id: 'a1', text: 'Collect notes', children: [] }] },
		{ id: 'b', text: 'Send the invites', children: [] },
	]);
	assert.deepEqual(blocks, [
		{ content: 'TODO Write the brief', children: [{ content: 'TODO Collect notes' }] },
		{ content: 'TODO Send the invites' },
	]);
});

void test('findProjectLink finds a project link anywhere in the text', () => {
	assert.equal(findProjectLink('Tasks from https://www.taskade.com/d/AbCdEf1234567890 today'), 'AbCdEf1234567890');
	assert.equal(findProjectLink('[Plan](https://taskade.com/d/AbCdEf1234567890?view=board)'), 'AbCdEf1234567890');
	assert.equal(findProjectLink('No link here'), null);
	assert.equal(findProjectLink('https://example.com/d/AbCdEf1234567890'), null);
});

void test('blockToTaskContent keeps the first line and removes Logseq syntax', () => {
	assert.equal(blockToTaskContent('TODO [#A] Call [[Ana]] about the venue'), 'Call Ana about the venue');
	assert.equal(blockToTaskContent('LATER Book the room\nSCHEDULED: <2026-12-10 Thu>\nid:: 6751f0c2-1234-4cde-8f00-0123456789ab'), 'Book the room');
	assert.equal(blockToTaskContent('collapsed:: true\nDONE Ship it'), 'Ship it');
	assert.equal(blockToTaskContent('See ((6751f0c2-1234-4cde-8f00-0123456789ab)) and **bold**'), 'See and **bold**');
	assert.equal(blockToTaskContent('Plain block'), 'Plain block');
	assert.equal(blockToTaskContent('TODO   '), null);
	assert.equal(blockToTaskContent(''), null);
});

void test('project choices keep the ID at the end', () => {
	const choice = formatProjectChoice({ id: 'AbCdEf1234567890', name: 'Q4  Plan', workspace: 'Home' });
	assert.equal(choice, 'Q4 Plan · Home (AbCdEf1234567890)');
	assert.equal(projectIdFromChoice(choice), 'AbCdEf1234567890');
	assert.equal(projectNameFromChoice(choice), 'Q4 Plan');
	const noWorkspace = formatProjectChoice({ id: 'AbCdEf1234567890', name: 'Plan (draft)', workspace: '' });
	assert.equal(noWorkspace, 'Plan (draft) (AbCdEf1234567890)');
	assert.equal(projectNameFromChoice(noWorkspace), 'Plan (draft)');
	assert.equal(projectIdFromChoice(''), null);
	assert.equal(projectIdFromChoice('Something else'), null);
});
