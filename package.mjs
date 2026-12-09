// Zip the files that Logseq needs into logseq-plugin-taskade-<version>.zip (top folder logseq-plugin-taskade/).
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';

const name = 'logseq-plugin-taskade';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
rmSync('.pkg', { recursive: true, force: true });
mkdirSync(`.pkg/${name}`, { recursive: true });
for (const file of ['package.json', 'README.md', 'LICENSE', 'icon.png', 'dist']) {
	cpSync(file, `.pkg/${name}/${file}`, { recursive: true });
}
const zip = `${name}-${version}.zip`;
rmSync(zip, { force: true });
execFileSync('zip', ['-qr', `../${zip}`, name], { cwd: '.pkg', stdio: 'inherit' });
rmSync('.pkg', { recursive: true, force: true });
console.log(`wrote ${zip}`);
