import os from 'node:os';

export const id = 'afm';
export const describe =
  "Apple's on-device FoundationModels LLM (@johnhenry/apple-foundation-models) — needs macOS 26 Tahoe, Apple Silicon, Apple Intelligence enabled, and the package installed here";

const PKG = '@johnhenry/apple-foundation-models';

// Lazy + cached: never import at module top level, so the companion still
// boots (and every OTHER demo still mounts) on machines/Node versions where
// this package can't even be resolved.
let libPromise = null;
function loadLib() {
  if (!libPromise) {
    libPromise = import(PKG).then(
      (mod) => ({ mod, error: null }),
      (error) => ({ mod: null, error }),
    );
  }
  return libPromise;
}

function osInfo() {
  return { platform: process.platform, arch: process.arch, release: os.release(), node: process.version };
}

function reasonFor(error) {
  const msg = String(error?.message || error || '');
  if (process.platform !== 'darwin') return 'wrong-os';
  if (process.arch !== 'arm64') return 'wrong-arch';
  if (/Cannot find (package|module)/i.test(msg)) return 'not-installed';
  return 'import-error';
}

async function statusPayload() {
  const osi = osInfo();
  if (process.platform !== 'darwin') return { available: false, reason: 'wrong-os', os: osi, error: null, availability: null };
  if (process.arch !== 'arm64') return { available: false, reason: 'wrong-arch', os: osi, error: null, availability: null };
  const { mod, error } = await loadLib();
  if (!mod) return { available: false, reason: reasonFor(error), os: osi, error: String(error?.message || error), availability: null };
  try {
    const model = mod.SystemLanguageModel.default;
    const availability = model.availability;
    return { available: model.isAvailable, reason: model.isAvailable ? null : String(availability), os: osi, error: null, availability };
  } catch (e) {
    return { available: false, reason: 'runtime-error', os: osi, error: String(e?.message || e), availability: null };
  }
}

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
}

function samplingFor(mod, name) {
  if (!name) return undefined;
  return name === 'random' ? mod.SamplingMode.Random : mod.SamplingMode.Greedy;
}

// The wrapper has no call that injects history: it joins a session's turns into one "User: ... / Assistant: ..."
// string and sends that. Build the same string from the caller's messages, so the model sees the answers the user
// saw instead of regenerated ones. The session adds the first "User: " itself.
function promptFrom(messages) {
  const turns = messages.filter((m) => m?.role === 'user' || m?.role === 'assistant');
  if (!turns.some((m) => m.role === 'user')) throw new Error('messages[] must include at least one {role:"user"}');
  if (turns.length === 1) return turns[0].content;
  return turns
    .map((m, i) => (i === 0 && m.role === 'user' ? m.content : `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`))
    .join('\n\n');
}

// One planet tab: keeps a LanguageModelSession for as long as the socket is open (and the caller asks for it).
function sessionSocket(ws) {
  let session = null;
  let instructions = '';
  let busy = false;
  const send = (payload) => ws.send(JSON.stringify(payload));
  const drop = async () => {
    const s = session;
    session = null;
    if (s) await s.close();
  };
  ws.on('close', () => void drop());
  ws.on('message', async (raw) => {
    let body;
    try { body = JSON.parse(String(raw)); } catch { send({ type: 'error', error: 'bad JSON frame' }); return; }
    if (busy) { send({ type: 'error', error: 'still answering the previous request' }); return; }
    busy = true;
    try {
      const { mod, error } = await loadLib();
      if (!mod) { send({ type: 'error', error: 'framework unavailable', reason: reasonFor(error), detail: String(error?.message || error) }); return; }
      const { SystemLanguageModel, LanguageModelSession, Instructions } = mod;
      const sys = String(body.instructions ?? '');
      if (!session || !body.keep || sys !== instructions) {
        await drop();
        instructions = sys;
        session = new LanguageModelSession(SystemLanguageModel.default, undefined, [], sys ? new Instructions(sys) : undefined);
      }
      const t0 = Date.now();
      if (body.type === 'prewarm') {
        await session.prewarm();
        send({ type: 'prewarmed', ms: Date.now() - t0 });
        return;
      }
      const prompt = String(body.prompt ?? '');
      let content = '';
      if (body.mode === 'stream') {
        for await (const chunk of session.streamResponse(prompt)) {
          content += chunk;
          send({ type: 'chunk', text: chunk });
        }
      } else {
        const options = {};
        if (body.options?.temperature != null) options.temperature = Number(body.options.temperature);
        if (body.options?.maximumResponseTokens != null) options.maximumResponseTokens = Number(body.options.maximumResponseTokens);
        const sampling = samplingFor(mod, body.options?.sampling);
        if (sampling != null) options.sampling = sampling;
        content = (await session.respond(prompt, options)).content;
      }
      send({ type: 'done', content, ms: Date.now() - t0, transcript: session.transcript });
    } catch (e) {
      // A failed turn stays in the session's history and fails every later call, so start over.
      await drop();
      send({ type: 'error', error: String(e?.message || e) });
    } finally {
      busy = false;
    }
  });
}

export function mount(app) {
  app.ws('/afm/session', sessionSocket);

  app.route('GET', '/afm/status', async () => json(await statusPayload()));

  app.route('POST', '/afm/chat', async (request) => {
    let body = {};
    try { body = await request.json(); } catch { /* empty body */ }
    const { messages = [], options = {} } = body || {};

    const { mod, error } = await loadLib();
    if (!mod) return json({ error: 'framework unavailable', reason: reasonFor(error), detail: String(error?.message || error) }, 503);

    const { SystemLanguageModel, LanguageModelSession, Instructions } = mod;
    const model = SystemLanguageModel.default;
    if (!model.isAvailable) return json({ error: 'model unavailable', availability: model.availability }, 503);

    const sys = messages.find((m) => m?.role === 'system')?.content ?? options.instructions;
    const session = new LanguageModelSession(model, undefined, [], sys ? new Instructions(sys) : undefined);
    const genOptions = {};
    if (options.temperature != null) genOptions.temperature = Number(options.temperature);
    if (options.maximumResponseTokens != null) genOptions.maximumResponseTokens = Number(options.maximumResponseTokens);
    const sampling = samplingFor(mod, options.sampling);
    if (sampling != null) genOptions.sampling = sampling;
    const hasOptions = Object.keys(genOptions).length > 0;

    try {
      const prompt = promptFrom(messages);
      const response = hasOptions ? await session.respond(prompt, genOptions) : await session.respond(prompt);
      return json({ content: response.content, transcriptEntries: response.transcriptEntries, transcript: session.transcript });
    } catch (e) {
      return json({ error: String(e?.message || e) }, 500);
    } finally {
      await session.close();
    }
  });

  app.ws('/afm/stream', (ws) => {
    ws.on('message', async (raw) => {
      let body = {};
      try { body = JSON.parse(String(raw)); } catch { ws.send(JSON.stringify({ type: 'error', error: 'bad JSON frame' })); return; }
      const { messages = [], options = {} } = body || {};

      const { mod, error } = await loadLib();
      if (!mod) { ws.send(JSON.stringify({ type: 'error', error: 'framework unavailable', reason: reasonFor(error), detail: String(error?.message || error) })); return; }

      const { SystemLanguageModel, LanguageModelSession, Instructions } = mod;
      const model = SystemLanguageModel.default;
      if (!model.isAvailable) { ws.send(JSON.stringify({ type: 'error', error: 'model unavailable', availability: model.availability })); return; }

      const sys = messages.find((m) => m?.role === 'system')?.content ?? options.instructions;
      const session = new LanguageModelSession(model, undefined, [], sys ? new Instructions(sys) : undefined);
      try {
        const prompt = promptFrom(messages);
        ws.send(JSON.stringify({ type: 'start' }));
        for await (const chunk of session.streamResponse(prompt)) {
          ws.send(JSON.stringify({ type: 'chunk', text: chunk }));
        }
        ws.send(JSON.stringify({ type: 'done', transcript: session.transcript }));
      } catch (e) {
        ws.send(JSON.stringify({ type: 'error', error: String(e?.message || e) }));
      } finally {
        await session.close();
      }
    });
  });
}
