import type { SettingSchemaDesc } from '@logseq/libs/dist/LSPlugin';

export interface TaskadeSettings {
	token: string;
	project: string;
}

export function readSettings(value: unknown): TaskadeSettings {
	const settings = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
	return {
		token: typeof settings.token === 'string' ? settings.token.trim() : '',
		project: typeof settings.project === 'string' ? settings.project : '',
	};
}

/** The settings form. `projectChoices` fills the project list. */
export function settingsSchema(projectChoices: string[]): SettingSchemaDesc[] {
	return [
		{
			key: 'token',
			type: 'string',
			default: '',
			title: 'Personal access token',
			description:
				'Create a token in Taskade under Settings > API (https://www.taskade.com/settings/api). Logseq keeps it in the plugin settings on this computer. The plugin sends it only to the Taskade API.',
		},
		{
			key: 'project',
			type: 'enum',
			enumPicker: 'select',
			enumChoices: projectChoices,
			default: '',
			title: 'Project',
			description:
				'The Taskade project to import tasks from and to send blocks to. The list loads after you add a token. To load it again, run "Taskade: Refresh project list" from the command palette.',
		},
	];
}
