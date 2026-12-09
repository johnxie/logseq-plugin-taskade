import type { HttpClient } from './taskade/client';
import { toHttpResponse } from './http-response';

/**
 * Sends API requests through the Logseq desktop app (logseq.Request), so the plugin frame is not
 * held back by browser CORS rules.
 */
export const logseqHttp: HttpClient = async (request) => {
	const result: unknown = await logseq.Request._request({
		url: request.url,
		method: request.method,
		headers: request.headers,
		// Pass the body as an object: every Logseq build serializes it once.
		data: request.body === undefined ? undefined : (JSON.parse(request.body) as object),
		returnType: 'text',
		includeResponse: true,
	});
	return toHttpResponse(result);
};
