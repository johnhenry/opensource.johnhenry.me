/* Attention tab: the weights of scaledDotProductAttention, drawn as a heat-map. */
import { Tensor, random } from '@johnhenry/math-plus-tensor-core';
import { constant, nn, noGrad } from '@johnhenry/math-plus-tensor-autograd';

const DIM = 16;
const MAX_TOKENS = 14;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * softmax(q kᵀ / √d) v with v = I is the matrix of attention weights itself.
 * Each distinct word gets one row of a seeded, untrained Embedding.
 */
function weights(tokens: string[], causal: boolean, rotary: boolean, seedValue: number): number[][] {
  const vocab = [...new Set(tokens)];
  const n = tokens.length;
  return noGrad(() => {
    const embedding = new nn.Embedding(vocab.length, DIM, { rng: random.seed(seedValue) });
    // scaled by half so the softmax over an untrained embedding is not saturated
    let x = embedding.forward(Tensor.from(tokens.map((t) => vocab.indexOf(t)), { dtype: 'i32' })).mul(0.5);
    if (rotary) x = new nn.RotaryEmbedding(DIM).forward(x);
    const identity = constant(Tensor.from(Array.from({ length: n * n }, (_, i) => (i % (n + 1) === 0 ? 1 : 0))).reshape([n, n]));
    return nn.scaledDotProductAttention(x, x, identity, { isCausal: causal }).value.toArray() as number[][];
  });
}

export function mountAttention(root: HTMLElement): () => void {
  root.innerHTML = `
    <p class="what">Self-attention from <code>math-plus-tensor-autograd</code>. The words are embedded with an <b>untrained</b> <code>nn.Embedding</code>, so the pattern shows the mechanics (which positions may attend, what rotary position embedding changes), not anything learned. Passing the identity matrix as <code>v</code> makes <code>scaledDotProductAttention</code> return its weights; <code>nn.MultiheadAttention</code> returns only its output.</p>
    <div class="panel">
      <div class="controls">
        <label class="field">tokens (up to ${MAX_TOKENS}, split on spaces)<input data-text value="the cat sat on the mat"></label>
        <label><input type="checkbox" data-causal checked> causal mask</label>
        <label><input type="checkbox" data-rotary> rotary embedding</label>
        <button class="btn" data-seed>new weights</button>
      </div>
      <div class="attn-wrap" data-map></div>
    </div>
    <pre class="code calls" data-code></pre>`;
  const text = root.querySelector<HTMLInputElement>('[data-text]')!;
  const causal = root.querySelector<HTMLInputElement>('[data-causal]')!;
  const rotary = root.querySelector<HTMLInputElement>('[data-rotary]')!;
  const map = root.querySelector<HTMLElement>('[data-map]')!;
  const code = root.querySelector<HTMLElement>('[data-code]')!;
  let seedValue = 1;

  function draw() {
    const tokens = text.value.trim().split(/\s+/).filter(Boolean).slice(0, MAX_TOKENS);
    code.textContent = `const x = embedding.forward(ids).mul(0.5);${rotary.checked ? '\nconst q = new nn.RotaryEmbedding(16).forward(x);  // used as q and k' : ''}\nnn.scaledDotProductAttention(${rotary.checked ? 'q, q' : 'x, x'}, identity, { isCausal: ${causal.checked} });`;
    if (!tokens.length) { map.innerHTML = '<p class="stat">type some words</p>'; return; }
    try {
      const w = weights(tokens, causal.checked, rotary.checked, seedValue);
      map.innerHTML = `<table class="attn" aria-label="attention weights: each row is a query token, each column a key token"><tr><th></th>${tokens.map((t) => `<th scope="col">${esc(t)}</th>`).join('')}</tr>`
        + w.map((row, i) => `<tr><th scope="row">${esc(tokens[i])}</th>${row.map((v) => `<td style="background:color-mix(in srgb, var(--accent) ${Math.round(v * 100)}%, transparent)">${v.toFixed(2)}</td>`).join('')}</tr>`).join('')
        + '</table>';
    } catch (e) {
      map.innerHTML = `<pre class="code err">${esc(String((e as Error).message ?? e))}</pre>`;
    }
  }

  text.addEventListener('input', draw);
  causal.addEventListener('change', draw);
  rotary.addEventListener('change', draw);
  root.querySelector('[data-seed]')!.addEventListener('click', () => { seedValue++; draw(); });
  draw();
  return () => {};
}
