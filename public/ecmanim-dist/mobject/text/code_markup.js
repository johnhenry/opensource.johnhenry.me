// The html, xml and css tokenizers of Code. The other languages are a list of
// words and marks (LANGUAGES in code.ts); these depend on where in the file
// they are: in a tag or in text, in a selector or in a value.
class Scanner {
    line;
    tokens = [];
    at = 0;
    constructor(line) {
        this.line = line;
    }
    get done() {
        return this.at >= this.line.length;
    }
    /** What `re` (sticky) matches here, without taking it. */
    peek(re) {
        re.lastIndex = this.at;
        return re.exec(this.line)?.[0] || null;
    }
    take(text, kind) {
        if (text)
            this.tokens.push({ text, kind });
        this.at += text.length;
    }
    /** Take what `re` matches here, if it does. */
    match(re, kind) {
        const text = this.peek(re);
        if (text)
            this.take(text, kind);
        return text !== null;
    }
    /** Take everything up to and including `end`, or the rest of the line. Whether `end` was there. */
    through(end, kind, from = 0) {
        const found = this.line.indexOf(end, this.at + from);
        this.take(this.line.slice(this.at, found < 0 ? undefined : found + end.length), kind);
        return found >= 0;
    }
    /** Spaces one by one: a token that starts with spaces is placed by its first glyph, which would lose them. */
    spaces() {
        const from = this.at;
        while (/\s/.test(this.line[this.at] ?? ""))
            this.take(this.line[this.at], "default");
        return this.at > from;
    }
}
class CssReader {
    comment = false;
    quote = "";
    value = false; // after the colon of a declaration
    depth = 0;
    end = -1; // the next `{`, `}` or `;` of this line, once looked for
    read(line) {
        const s = new Scanner(line);
        this.end = -1;
        while (!s.done) {
            if (this.comment) {
                this.comment = !s.through("*/", "comment");
                continue;
            }
            if (this.quote) {
                this.string(s);
                continue;
            }
            if (s.spaces())
                continue;
            if (s.peek(/\/\*/y)) {
                this.comment = !s.through("*/", "comment", 2);
                continue;
            }
            const mark = s.line[s.at];
            if (mark === '"' || mark === "'") {
                this.quote = mark;
                this.string(s, 1);
                continue;
            }
            if (mark === "{") {
                this.depth++;
                this.value = false;
                s.take(mark, "default");
                continue;
            }
            if (mark === "}") {
                this.depth = Math.max(0, this.depth - 1);
                this.value = false;
                s.take(mark, "default");
                continue;
            }
            if (mark === ";") {
                this.value = false;
                s.take(mark, "default");
                continue;
            }
            if (s.match(/@[\w-]+/y, "keyword") || s.match(/!\s*important\b/iy, "keyword"))
                continue;
            if (s.match(/url\((?!\s*["'])[^)]*\)?/iy, "string"))
                continue;
            if (!this.value && this.depth > 0 && this.declares(s)) {
                s.match(/[\w-]+/y, "keyword");
                s.spaces();
                s.take(":", "default");
                this.value = true;
                continue;
            }
            if (this.value && s.match(/#[0-9a-fA-F]{3,8}\b/y, "number"))
                continue;
            if (s.match(/[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?(?:%|[a-z]+)?(?![\w-])/iy, "number"))
                continue;
            if (s.match(/[.#]?-*[A-Za-z_][\w-]*/y, "default"))
                continue;
            // Digits or dashes that are neither, whole: tried again from each of its
            // characters, a long run would take time that grows with its square.
            if (s.match(/[\w-]+/y, "default"))
                continue;
            s.take(mark, "default");
        }
        return s.tokens;
    }
    // `color:` starts a declaration; `a:hover {`, a rule nested in another, does not.
    declares(s) {
        const name = s.peek(/[\w-]+\s*:/y);
        if (!name)
            return false;
        if (name.startsWith("--"))
            return true;
        if (this.end < s.at) {
            const next = s.line.slice(s.at).search(/[{};]/);
            this.end = next < 0 ? s.line.length : s.at + next;
        }
        return s.line[this.end] !== "{";
    }
    string(s, from = 0) {
        let end = s.at + from;
        while (end < s.line.length && s.line[end] !== this.quote)
            end += s.line[end] === "\\" ? 2 : 1;
        const closed = end < s.line.length;
        // Only a backslash at its end carries a string over to the next line.
        const goesOn = !closed && s.line.endsWith("\\");
        s.take(s.line.slice(s.at, closed ? end + 1 : undefined), "string");
        if (!goesOn)
            this.quote = "";
    }
}
export function cssReader() {
    const css = new CssReader();
    return (line) => css.read(line);
}
/**
 * HTML, or XML when `script` is not given. `script` splits a line of what is
 * inside `<script>`; `<style>` is read as CSS.
 */
export function markupReader(script) {
    // Where the last line ended: in text, in a tag, before an attribute's value
    // (after its `=`), in the value (its quote), in a comment or CDATA (its end), or in a <script> or <style>.
    let tag = "", beforeValue = false, quote = "", block = null;
    let raw = null;
    return (line) => {
        const s = new Scanner(line);
        while (!s.done) {
            if (block) {
                if (s.through(block.end, block.kind))
                    block = null;
                continue;
            }
            if (quote) {
                if (s.through(quote, "string"))
                    quote = "";
                continue;
            }
            if (raw && !tag) {
                const close = raw.name === "script" ? /<\/script/gi : /<\/style/gi;
                close.lastIndex = s.at;
                const end = close.exec(line)?.index ?? -1;
                for (const t of raw.read(line.slice(s.at, end < 0 ? undefined : end)))
                    s.take(t.text, t.kind);
                if (end >= 0)
                    raw = null;
                else
                    break;
            }
            if (s.spaces())
                continue;
            if (tag) {
                if (beforeValue) {
                    beforeValue = false;
                    const mark = s.line[s.at];
                    if (mark === '"' || mark === "'") {
                        if (!s.through(mark, "string", 1))
                            quote = mark;
                    }
                    else
                        s.match(/[^\s>]+/y, "string");
                    continue;
                }
                if (s.peek(/\/?>/y)) {
                    const name = tag;
                    tag = "";
                    const closed = s.peek(/\//y);
                    s.match(/\/?>/y, "default");
                    if (script && !closed && name === "script")
                        raw = { name, read: script };
                    if (script && !closed && name === "style")
                        raw = { name, read: cssReader() };
                    continue;
                }
                if (s.match(/=/y, "default")) {
                    beforeValue = true;
                    continue;
                }
                if (s.match(/[^\s=>\/"']+/y, "default"))
                    continue;
                s.take(s.line[s.at], "default");
                continue;
            }
            if (s.peek(/<!--/y)) {
                if (!s.through("-->", "comment", 4))
                    block = { end: "-->", kind: "comment" };
                continue;
            }
            if (s.peek(/<!\[CDATA\[/y)) {
                if (!s.through("]]>", "string", 9))
                    block = { end: "]]>", kind: "string" };
                continue;
            }
            const open = s.peek(/<[\/!?]?[A-Za-z][^\s>\/]*/y);
            if (open) {
                const mark = /^<[\/!?]?/.exec(open)[0];
                s.take(mark, "default");
                s.take(open.slice(mark.length), "keyword");
                // Only an opening tag can start a script.
                tag = mark === "<" ? open.slice(1).toLowerCase() : mark;
                continue;
            }
            if (s.match(/&(?:#\d+|#x[0-9a-f]+|\w+);/iy, "number"))
                continue;
            if (s.match(/[^\s<&]+/y, "default"))
                continue;
            s.take(s.line[s.at], "default");
        }
        return s.tokens;
    };
}
//# sourceMappingURL=code_markup.js.map