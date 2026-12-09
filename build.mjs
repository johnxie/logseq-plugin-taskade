// Bundle src/index.ts to dist/index.js and write the dist/index.html that Logseq loads.
import { build } from 'esbuild';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });
await build({
	entryPoints: ['src/index.ts'],
	bundle: true,
	minify: true,
	format: 'iife',
	target: 'es2020',
	outfile: 'dist/index.js',
	logLevel: 'info',
});
writeFileSync(
	'dist/index.html',
	'<!doctype html>\n<html><head><meta charset="utf-8"><title>Taskade</title></head><body><script src="./index.js"></script></body></html>\n',
);
