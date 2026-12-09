import '@logseq/libs';
import { refreshProjects, registerCommands } from './commands';
import { readSettings, settingsSchema } from './settings';

let tokenTimer: number | undefined;

async function main(): Promise<void> {
	const { project } = readSettings(logseq.settings);
	logseq.useSettingsSchema(settingsSchema(project === '' ? [] : [project]));
	registerCommands();

	// Load the project list again when the token changes. Wait until the user stops typing.
	logseq.onSettingsChanged((next: unknown, previous: unknown) => {
		if (readSettings(next).token === readSettings(previous).token) {
			return;
		}
		window.clearTimeout(tokenTimer);
		tokenTimer = window.setTimeout(() => {
			void refreshProjects(false);
		}, 2000);
	});

	await refreshProjects(false);
}

logseq.ready(main).catch(() => {
	// Logseq shows its own message when a plugin fails to load.
});
