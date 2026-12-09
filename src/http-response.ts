import type { HttpResponse } from './taskade/client';

const STATUS_BY_MESSAGE: Record<string, number> = {
	Unauthorized: 401,
	'Payment Required': 402,
	Forbidden: 403,
	'Not Found': 404,
	'Too Many Requests': 429,
};

function parseJson(body: unknown): unknown {
	if (typeof body !== 'string') {
		return body ?? null;
	}
	try {
		return JSON.parse(body) as unknown;
	} catch {
		return null;
	}
}

/**
 * Reads the result of the Logseq request proxy. Current Logseq builds return the status and the body.
 * Older builds return only the body, so the status comes from the Taskade error body when there is one.
 */
export function toHttpResponse(result: unknown): HttpResponse {
	if (typeof result === 'object' && result !== null && 'status' in result && typeof result.status === 'number') {
		return { status: result.status, json: parseJson('body' in result ? result.body : null) };
	}
	const json = parseJson(result);
	if (typeof json === 'object' && json !== null && 'ok' in json && json.ok === false) {
		const message = 'statusMessage' in json && typeof json.statusMessage === 'string' ? json.statusMessage : '';
		return { status: STATUS_BY_MESSAGE[message] ?? 400, json };
	}
	return { status: 200, json };
}
