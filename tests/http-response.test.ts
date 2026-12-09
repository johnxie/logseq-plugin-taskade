import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toHttpResponse } from '../src/http-response.ts';

void test('a full response keeps its status and parses the body', () => {
	assert.deepEqual(toHttpResponse({ status: 200, statusText: 'OK', headers: {}, body: '{"ok":true,"items":[]}' }), {
		status: 200,
		json: { ok: true, items: [] },
	});
	assert.deepEqual(toHttpResponse({ status: 401, body: '{"ok":false,"message":"Unauthorized"}' }), {
		status: 401,
		json: { ok: false, message: 'Unauthorized' },
	});
	assert.deepEqual(toHttpResponse({ status: 502, body: '<html>Bad gateway</html>' }), { status: 502, json: null });
});

void test('a bare body from an older Logseq build gets its status from the error body', () => {
	assert.deepEqual(toHttpResponse('{"ok":true,"items":[]}'), { status: 200, json: { ok: true, items: [] } });
	const unauthorized = { ok: false, message: 'Unauthorized', code: 'UNAUTHORIZED', statusMessage: 'Unauthorized' };
	assert.equal(toHttpResponse(JSON.stringify(unauthorized)).status, 401);
	assert.equal(toHttpResponse(JSON.stringify({ ok: false, statusMessage: 'Not Found' })).status, 404);
	assert.equal(toHttpResponse(JSON.stringify({ ok: false, statusMessage: 'Too Many Requests' })).status, 429);
	assert.equal(toHttpResponse(JSON.stringify({ ok: false, statusMessage: 'Teapot' })).status, 400);
	assert.deepEqual(toHttpResponse({ ok: true, items: [] }), { status: 200, json: { ok: true, items: [] } });
});
