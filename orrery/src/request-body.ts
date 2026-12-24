/**
 * Firefox has no `Request.prototype.body`, and does not take a stream as a request body: `new Request(url, { body: stream })`
 * sends the text "[object ReadableStream]". Libraries written for Node, Deno, Bun and the other browsers rely on both. These two
 * helpers let a planet hand such a library what it expects. Both do nothing in an engine that needs no help.
 */

/**
 * The request with a `body` a library can read: null for a method that has none, else a stream over a copy of its bytes. A
 * missing `body` (undefined) is otherwise taken for an empty body by code that asks `if (request.body)`, and for a present one by
 * code that asks `request.body !== null`.
 */
export function withBodyStream(request: Request): Request {
  if (!(request instanceof Request) || 'body' in Request.prototype) return request;
  if (request.method === 'GET' || request.method === 'HEAD') {
    Object.defineProperty(request, 'body', { configurable: true, value: null });
    return request;
  }
  const copy = request.clone();
  let stream: ReadableStream<Uint8Array> | undefined;
  Object.defineProperty(request, 'body', {
    configurable: true,
    get: () => (stream ??= new ReadableStream<Uint8Array>({
      async start(controller) {
        const bytes = new Uint8Array(await copy.arrayBuffer());
        if (bytes.byteLength) controller.enqueue(bytes);
        controller.close();
      },
    })),
  });
  return request;
}

/** Does `new Request(url, { body: stream })` send the stream here? An engine that turns it into text also gives it a text content type. */
export const STREAM_REQUEST_BODIES: boolean = (() => {
  try {
    const init = { method: 'POST', body: new ReadableStream(), duplex: 'half' } as RequestInit;
    return !new Request('https://stream.example/', init).headers.has('content-type');
  } catch { return false; }
})();
