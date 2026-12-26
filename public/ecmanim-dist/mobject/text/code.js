// Code: render source code as monospaced Text lines with optional line numbers
// and a background Rectangle / window frame. Mirrors manim.mobject.text.code_mobject
// (loosely). Syntax highlighting is done by a small built-in tokenizer that
// colors keywords / strings / comments / numbers for common languages — no
// heavy highlighter dependency.
import { VGroup } from "../VMobject.js";
import { Text } from "./Text.js";
import { Rectangle, Dot } from "../geometry.js";
import { RoundedRectangle } from "../polygram.js";
import * as V from "../../core/math/vector.js";
import { Transform, Animation, FadeOut } from "../../animation/Animation.js";
import { AnimationGroup, sceneOf } from "../../animation/composition.js";
import { activeSwap, setSwap } from "../../animation/hand_over.js";
import { TransformMatchingAuto } from "../../animation/auto_matching.js";
import { cssReader, markupReader } from "./code_markup.js";
// Lightweight per-language keyword sets. Enough for js/ts and python coloring.
const KEYWORDS = {
    js: [
        "const", "let", "var", "function", "return", "if", "else", "for", "while",
        "class", "extends", "new", "import", "export", "from", "async", "await",
        "true", "false", "null", "undefined", "this", "super", "typeof", "instanceof",
        "throw", "try", "catch", "finally", "switch", "case", "break", "continue", "of", "in",
    ],
    ts: [
        "const", "let", "var", "function", "return", "if", "else", "for", "while",
        "class", "extends", "new", "import", "export", "from", "async", "await",
        "true", "false", "null", "undefined", "this", "super", "typeof", "instanceof",
        "interface", "type", "enum", "public", "private", "readonly", "as",
        "throw", "try", "catch", "finally", "switch", "case", "break", "continue", "of", "in",
    ],
    python: [
        "def", "return", "if", "elif", "else", "for", "while", "class", "import",
        "from", "as", "with", "try", "except", "finally", "raise", "lambda", "pass",
        "True", "False", "None", "and", "or", "not", "in", "is", "print", "yield", "async", "await",
    ],
    py: [
        "def", "return", "if", "elif", "else", "for", "while", "class", "import",
        "from", "as", "with", "try", "except", "finally", "raise", "lambda", "pass",
        "True", "False", "None", "and", "or", "not", "in", "is", "print", "yield", "async", "await",
    ],
};
// Default token palette (Monokai-ish).
const DEFAULT_STYLE = {
    keyword: "#66D9EF",
    string: "#E6DB74",
    comment: "#75715E",
    number: "#AE81FF",
    default: "#F8F8F2",
};
// Named color sets, with the names and colors of the styles of the same name in
// Pygments 2.21.1, which Manim CE uses.
const THEMES = {
    monokai: { keyword: "#66D9EF", string: "#E6DB74", comment: "#959077", number: "#AE81FF", default: "#F8F8F2", lineNumber: "#F8F8F2", background: "#272822" },
    "github-dark": { keyword: "#FF7B72", string: "#A5D6FF", comment: "#8B949E", number: "#A5D6FF", default: "#E6EDF3", lineNumber: "#6E7681", background: "#0D1117" },
    dracula: { keyword: "#FF79C6", string: "#BD93F9", comment: "#6272A4", number: "#FFB86C", default: "#F8F8F2", lineNumber: "#F1FA8C", background: "#282A36" },
    nord: { keyword: "#81A1C1", string: "#A3BE8C", comment: "#616E87", number: "#B48EAD", default: "#D8DEE9", lineNumber: "#D8DEE9", background: "#2E3440" },
    "one-dark": { keyword: "#C678DD", string: "#98C379", comment: "#7F848E", number: "#D19A66", default: "#ABB2BF", lineNumber: "#ABB2BF", background: "#282C34" },
    "gruvbox-dark": { keyword: "#FB4934", string: "#B8BB26", comment: "#928374", number: "#D3869B", default: "#DDDDDD", lineNumber: "#DDDDDD", background: "#282828" },
    "solarized-dark": { keyword: "#859900", string: "#2AA198", comment: "#586E75", number: "#2AA198", default: "#839496", lineNumber: "#586E75", background: "#002B36" },
    material: { keyword: "#BB80B3", string: "#C3E88D", comment: "#546E7A", number: "#F78C6C", default: "#EEFFFF", lineNumber: "#37474F", background: "#263238" },
    vim: { keyword: "#CDCD00", string: "#CD0000", comment: "#000080", number: "#CD00CD", default: "#CCCCCC", lineNumber: "#CCCCCC", background: "#000000" },
    default: { keyword: "#008000", string: "#BA2121", comment: "#3D7B7B", number: "#666666", default: "#000000", lineNumber: "#000000", background: "#F8F8F8" },
    "solarized-light": { keyword: "#859900", string: "#2AA198", comment: "#93A1A1", number: "#2AA198", default: "#657B83", lineNumber: "#93A1A1", background: "#FDF6E3" },
    "gruvbox-light": { keyword: "#9D0006", string: "#79740E", comment: "#928374", number: "#8F3F71", default: "#000000", lineNumber: "#000000", background: "#FBF1C7" },
    friendly: { keyword: "#007020", string: "#4070A0", comment: "#60A0B0", number: "#40A070", default: "#000000", lineNumber: "#666666", background: "#F0F0F0" },
    vs: { keyword: "#0000FF", string: "#A31515", comment: "#008000", number: "#000000", default: "#000000", lineNumber: "#000000", background: "#FFFFFF" },
    xcode: { keyword: "#A90D91", string: "#C41A16", comment: "#177500", number: "#1C01CE", default: "#000000", lineNumber: "#000000", background: "#FFFFFF" },
};
/** The language a file name or URL stands for, for `Code`'s `language` option: `"main.rs"` is `rust`. `undefined` for an unknown extension. */
export function codeLanguageOf(fileName) {
    const of = (name) => {
        const extension = /\.([^./\\]+)$/.exec(name)?.[1].toLowerCase();
        return extension !== undefined && Object.hasOwn(EXTENSIONS, extension) ? EXTENSIONS[extension] : undefined;
    };
    // In a file name `#` and `?` are letters like any other; in a URL the path ends there.
    const path = fileName.split(/[?#]/)[0];
    return /^[a-z][a-z\d+.-]+:\/\//i.test(fileName) ? of(path) : of(fileName) ?? of(path);
}
const EXTENSIONS = {
    js: "js", mjs: "js", cjs: "js", jsx: "js", ts: "ts", mts: "ts", cts: "ts", tsx: "ts", py: "python", pyi: "python", json: "json",
    sh: "bash", bash: "bash", zsh: "bash", rs: "rust", c: "c", h: "c", cc: "cpp", cpp: "cpp", cxx: "cpp", hpp: "cpp", hh: "cpp",
    go: "go", java: "java", sql: "sql", html: "html", htm: "html", xml: "xml", svg: "xml", css: "css",
};
function normalizeLang(lang) {
    const l = (lang ?? "js").toLowerCase();
    if (l === "javascript")
        return "js";
    if (l === "typescript")
        return "ts";
    if (l === "python")
        return "python";
    return l;
}
const wordSet = (list) => new Set(list.split(/\s+/).filter(Boolean));
const WORD = /^[A-Za-z_][A-Za-z0-9_]*/;
const DOUBLE_QUOTED = /^"(?:\\.|[^"\\])*(?:"|\\?$)/;
const CHAR_LITERAL = /^'(?:\\.[^']*|[^'\\])'/;
// 42, 1_000, 0xff, 0b1010, 1.5, 6.02e23, each with a type suffix (1u8, 2.0f, 10UL).
const NUMBER = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.\d[\d_]*)?(?:[eE][+-]?\d+)?)[A-Za-z0-9_]*/;
const C_NUMBER = /^(?:0[xX][0-9a-fA-F']+|0[bB][01']+|\d(?:'?\d)*(?:\.\d+)?(?:[eE][+-]?\d+)?)[A-Za-z0-9_]*/;
const SLASH_COMMENT = /^\/\/.*/;
const C_BLOCK = { open: "/*", close: "*/", kind: "comment" };
const C_KEYWORDS = `
  auto break case char const continue default do double else enum extern float for goto if inline int long
  register restrict return short signed sizeof static struct switch typedef union unsigned void volatile while
  _Bool _Alignas _Alignof _Atomic _Generic _Noreturn _Static_assert _Thread_local bool true false NULL`;
const LANGUAGES = {
    json: {
        keywords: wordSet("true false null"),
        strings: [DOUBLE_QUOTED],
        word: WORD,
        number: /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/,
    },
    bash: {
        keywords: wordSet(`
      if then elif else fi for while until do done case esac in select function time return exit break continue
      local export readonly declare typeset unset shift source alias eval exec set trap true false echo printf read cd test`),
        // Only at the start of a word: `$#`, `${#a}` and `a#b` are not comments.
        comments: [/^#.*/],
        strings: [DOUBLE_QUOTED, /^'[^']*(?:'|$)/],
        plain: [/^\$(?:\w+|[#?$!@*-])/, /^\$\{[^}]*\}?/],
        // Paths, flags and file names are one word, so `./do` and `--if` hold no keyword.
        word: /^[A-Za-z_.\/~-][\w.\/~:-]*/,
        number: /^\d+(?:\.\d+)?/,
    },
    rust: {
        keywords: wordSet(`
      as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod
      move mut pub ref return self Self static struct super trait true type union unsafe use where while
      bool char str i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64`),
        comments: [SLASH_COMMENT],
        strings: [/^b?"(?:\\.|[^"\\])*(?:"|\\?$)/, /^b?'(?:\\.[^']*|[^'\\])'/u],
        blocks: [{ ...C_BLOCK, nested: true }],
        rawString: { open: /^b?r(#*)"/, close: (m) => `"${m[1]}` },
        plain: [/^'[A-Za-z_]\w*/, /^r#[A-Za-z_]\w*/],
        word: WORD,
        number: NUMBER,
    },
    c: {
        keywords: wordSet(C_KEYWORDS),
        comments: [SLASH_COMMENT],
        strings: [DOUBLE_QUOTED, CHAR_LITERAL],
        blocks: [C_BLOCK],
        directive: /^#\s*[a-z]+/,
        word: WORD,
        number: C_NUMBER,
    },
    cpp: {
        keywords: wordSet(`${C_KEYWORDS}
      alignas alignof and and_eq asm bitand bitor catch char8_t char16_t char32_t class co_await co_return co_yield
      compl concept consteval constexpr constinit const_cast decltype delete dynamic_cast explicit export final
      friend mutable namespace new noexcept not not_eq nullptr operator or or_eq override private protected public
      reinterpret_cast requires static_assert static_cast template this thread_local throw try typeid typename
      using virtual wchar_t xor xor_eq`),
        comments: [SLASH_COMMENT],
        strings: [DOUBLE_QUOTED, CHAR_LITERAL],
        blocks: [C_BLOCK],
        rawString: { open: /^R"([^()\\\s]{0,16})\(/, close: (m) => `)${m[1]}"` },
        directive: /^#\s*[a-z]+/,
        word: WORD,
        number: C_NUMBER,
    },
    go: {
        keywords: wordSet(`
      break case chan const continue default defer else fallthrough for func go goto if import interface map
      package range return select struct switch type var true false nil iota
      any bool byte complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string
      uint uint8 uint16 uint32 uint64 uintptr`),
        comments: [SLASH_COMMENT],
        strings: [DOUBLE_QUOTED, CHAR_LITERAL],
        blocks: [C_BLOCK, { open: "`", close: "`", kind: "string" }],
        word: WORD,
        number: NUMBER,
    },
    java: {
        keywords: wordSet(`
      abstract assert boolean break byte case catch char class const continue default do double else enum extends
      final finally float for goto if implements import instanceof int interface long native new package private
      protected public record return sealed short static strictfp super switch synchronized this throw throws
      transient try var void volatile while yield true false null permits`),
        comments: [SLASH_COMMENT],
        strings: [DOUBLE_QUOTED, CHAR_LITERAL],
        blocks: [C_BLOCK, { open: '"""', close: '"""', kind: "string" }],
        word: WORD,
        number: NUMBER,
    },
    sql: {
        ignoreCase: true,
        keywords: wordSet(`
      add all alter and as asc begin between by case cast check column commit constraint create cross current_date
      current_timestamp database default delete desc distinct drop else end except exists false foreign from full
      function grant group having if in index inner insert intersect into is join key left like limit materialized
      not null offset on or order outer over partition primary references returning revoke right rollback select set
      table then true truncate union unique update using values view when where window with
      bigint blob boolean char date decimal double float int integer interval json jsonb numeric real serial smallint
      text time timestamp uuid varchar`),
        comments: [/^--.*/],
        // A quote is escaped by doubling it, which reads as two strings side by side.
        strings: [/^'[^']*(?:'|$)/, /^"[^"]*(?:"|$)/],
        blocks: [C_BLOCK],
        word: WORD,
        number: /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/,
    },
};
// Other names for the languages above.
const LANGUAGE_ALIASES = {
    sh: "bash", shell: "bash", zsh: "bash", rs: "rust", "c++": "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp", h: "c", golang: "go",
};
function languageSpec(lang) {
    const name = Object.hasOwn(LANGUAGE_ALIASES, lang) ? LANGUAGE_ALIASES[lang] : lang;
    return Object.hasOwn(LANGUAGES, name) ? LANGUAGES[name] : null;
}
// Tokenize one line of a LANGUAGES language. `inside` is the block the previous
// line ended in; the block this line ends in is returned with the tokens.
function tokenizeSpecLine(line, spec, style, inside) {
    const toks = [];
    let i = 0;
    // Read on inside `block` from `from`; returns the index after its end, or the line's end.
    const readBlock = (block, from) => {
        let j = from;
        while (j < line.length) {
            if (line.startsWith(block.close, j)) {
                j += block.close.length;
                if (--block.depth === 0) {
                    inside = null;
                    return j;
                }
            }
            else if (block.nested && line.startsWith(block.open, j)) {
                block.depth++;
                j += block.open.length;
            }
            else
                j++;
        }
        inside = block;
        return j;
    };
    const push = (end, color) => {
        if (end > i)
            toks.push({ text: line.slice(i, end), color });
        i = end;
    };
    const matchAny = (list, rest) => {
        for (const re of list ?? []) {
            const m = re.exec(rest);
            if (m && m[0])
                return m[0].length;
        }
        return 0;
    };
    // Indentation is one token per space: a token that starts with spaces is
    // placed by its first glyph, which would lose them.
    while (line[i] === " ")
        push(i + 1, style.default);
    if (inside) {
        const { kind } = inside;
        push(readBlock(inside, i), style[kind]);
    }
    else {
        const directive = spec.directive?.exec(line.slice(i));
        if (directive)
            push(i + directive[0].length, style.keyword);
    }
    while (i < line.length) {
        const rest = line.slice(i);
        // A `#` comment has to start a word.
        const comment = i > 0 && rest[0] === "#" && !/[\s;&|(]/.test(line[i - 1]) ? 0 : matchAny(spec.comments, rest);
        if (comment) {
            push(i + comment, style.comment);
            continue;
        }
        const raw = spec.rawString?.open.exec(rest);
        const block = spec.blocks?.find((b) => rest.startsWith(b.open));
        if (raw || block) {
            const opened = raw
                ? { open: raw[0], close: spec.rawString.close(raw), kind: "string", depth: 1 }
                : { ...block, depth: 1 };
            push(readBlock(opened, i + opened.open.length), style[opened.kind]);
            continue;
        }
        let n = matchAny(spec.strings, rest);
        if (n) {
            push(i + n, style.string);
            continue;
        }
        n = matchAny(spec.plain, rest);
        if (n) {
            push(i + n, style.default);
            continue;
        }
        n = matchAny([spec.number], rest);
        if (n) {
            push(i + n, style.number);
            continue;
        }
        n = matchAny([spec.word], rest);
        if (n) {
            const text = rest.slice(0, n);
            push(i + n, spec.keywords.has(spec.ignoreCase ? text.toLowerCase() : text) ? style.keyword : style.default);
            continue;
        }
        push(i + 1, style.default);
    }
    if (toks.length === 0)
        toks.push({ text: "", color: style.default });
    return { toks, inside };
}
function markupLanguage(lang) {
    if (lang === "css")
        return cssReader();
    if (lang === "xml" || lang === "svg")
        return markupReader();
    if (lang !== "html" && lang !== "htm")
        return null;
    // What is in a <script> is colored as js always was; the kinds stand in for the colors.
    const kinds = { keyword: "keyword", string: "string", comment: "comment", number: "number", default: "default" };
    return markupReader((line) => tokenizeLine(line, "js", kinds)
        .flatMap(({ text, color }) => (text ? [{ text, kind: color }] : [])));
}
// Tokenize source lines: the languages in LANGUAGES by their own syntax, any
// other (js, ts, python, and names nothing is known about) line by line.
function tokenizeLines(sourceLines, lang, style) {
    const reader = markupLanguage(lang);
    if (reader) {
        return sourceLines.map((line) => {
            const toks = reader(line).map(({ text, kind }) => ({ text, color: style[kind] }));
            return toks.length ? toks : [{ text: "", color: style.default }];
        });
    }
    const spec = languageSpec(lang);
    if (!spec)
        return sourceLines.map((line) => tokenizeLine(line, lang, style));
    let inside = null;
    return sourceLines.map((line) => {
        const result = tokenizeSpecLine(line, spec, style, inside);
        inside = result.inside;
        return result.toks;
    });
}
// Tokenize a single line into colored spans. A single-pass regex scan handles
// comments, strings, numbers, and identifiers; everything else keeps the
// default color.
function tokenizeLine(line, lang, style) {
    const keywords = new Set(KEYWORDS[lang] ?? KEYWORDS.js);
    const toks = [];
    let i = 0;
    const commentPrefix = lang === "python" || lang === "py" ? "#" : "//";
    while (i < line.length) {
        const rest = line.slice(i);
        // Comments run to end of line.
        if (rest.startsWith(commentPrefix)) {
            toks.push({ text: rest, color: style.comment });
            break;
        }
        // Strings (single/double/back quotes).
        const q = line[i];
        if (q === '"' || q === "'" || q === "`") {
            let j = i + 1;
            while (j < line.length && line[j] !== q) {
                if (line[j] === "\\")
                    j++;
                j++;
            }
            j = Math.min(j + 1, line.length);
            toks.push({ text: line.slice(i, j), color: style.string });
            i = j;
            continue;
        }
        // Numbers.
        const numMatch = /^\d+(\.\d+)?/.exec(rest);
        if (numMatch) {
            toks.push({ text: numMatch[0], color: style.number });
            i += numMatch[0].length;
            continue;
        }
        // Identifiers / keywords.
        const idMatch = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(rest);
        if (idMatch) {
            const word = idMatch[0];
            const color = keywords.has(word) ? style.keyword : style.default;
            toks.push({ text: word, color });
            i += word.length;
            continue;
        }
        // Any other single character (operators, punctuation, whitespace).
        toks.push({ text: line[i], color: style.default });
        i++;
    }
    if (toks.length === 0)
        toks.push({ text: "", color: style.default });
    return toks;
}
/** Whole-line range: `lines(2)` = line 2, `lines(1, 3)` = lines 1-3
 *  (0-based, inclusive) — MC's `lines()` selection helper. */
export function lines(from, to) {
    return { startLine: from, startCol: 0, endLine: to ?? from, endCol: Infinity };
}
/** Single-word range at (line, col) spanning `length` chars (MC's `word()`). */
export function word(line, col, length = Infinity) {
    return { startLine: line, startCol: col, endLine: line, endCol: col + length };
}
/** Marks text ADDED by a `code.edit` template (absent before, present after). */
export function insert(text) {
    return { __codeEdit: "insert", text };
}
/** Marks text REMOVED by a `code.edit` template (present before, absent after). */
export function remove(text) {
    return { __codeEdit: "remove", text };
}
/** Marks text REPLACED by a `code.edit` template (`from` before, `to` after). */
export function edit(from, to) {
    return { __codeEdit: "edit", from, to };
}
// Lerp every code token's opacity toward a per-token target (1 selected,
// dimmed otherwise). One animation for the whole token set -- begin()
// captures live start opacities so chained selections hand off smoothly.
class CodeSelectionAnimation extends Animation {
    _targets;
    _starts = [];
    constructor(tokens, targets, config = {}) {
        super(tokens, config);
        this._targets = targets;
        if (config.runTime == null)
            this.runTime = 0.3;
    }
    /** Cache-key text: this class is not exported, and its fields say all it does. */
    _hashExtra() { return ""; }
    begin() {
        this._starts = this.mobject.submobjects.map((t) => t.opacity ?? 1);
        return super.begin();
    }
    interpolateMobject(alpha) {
        const toks = this.mobject.submobjects;
        for (let i = 0; i < toks.length; i++) {
            const start = this._starts[i] ?? 1;
            toks[i].setOpacity(start + (this._targets[i] - start) * alpha);
        }
    }
}
export class Code extends VGroup {
    codeString;
    language;
    tabWidth;
    showLineNumbers;
    style;
    codeLines;
    lineNumbers;
    codeTokens; // flat group of every colored token mobject
    background;
    // Parallel to codeTokens.submobjects -- each token's (line, column) in the
    // rendered source, used by diffTo() to disambiguate repeated identical
    // tokens (autoKey() alone would otherwise match every "x" on a line to
    // the same key, since it falls back to matching by .text).
    _tokenLoc = [];
    // Construction config retained so edit()/replace()/setCode() can rebuild
    // an identically-styled Code.
    _config = {};
    /** The names `theme` takes. */
    static themes = Object.freeze(Object.keys(THEMES));
    constructor(codeOrConfig = "", config = {}) {
        super();
        // Allow Code({ code, ... }) as well as Code("src", { ... }).
        let code;
        if (typeof codeOrConfig === "object" && codeOrConfig !== null) {
            config = codeOrConfig;
            code = String(config.code ?? "");
        }
        else {
            code = String(codeOrConfig);
        }
        this._config = { ...config };
        this.language = normalizeLang(config.language);
        this.tabWidth = config.tabWidth ?? 4;
        this.showLineNumbers = config.lineNumbers ?? true;
        if (config.theme !== undefined && !Object.hasOwn(THEMES, config.theme)) {
            throw new RangeError(`Code: unknown theme ${JSON.stringify(config.theme)}. Known: ${Code.themes.join(", ")}.`);
        }
        const theme = config.theme === undefined ? null : THEMES[config.theme];
        const { background: themeBackground = undefined, ...themeStyle } = theme ?? {};
        this.style = { ...DEFAULT_STYLE, ...themeStyle, ...(config.style ?? {}) };
        this.codeString = code;
        const textConfig = { ...config, ...config.paragraphConfig };
        const lineSpacing = textConfig.lineSpacing ?? 0.1;
        const lineNumbersFrom = config.lineNumbersFrom ?? 1;
        const tab = " ".repeat(this.tabWidth);
        const rawLines = code.replace(/\t/g, tab).split("\n");
        this.codeLines = new VGroup();
        this.lineNumbers = new VGroup();
        this.codeTokens = new VGroup();
        const lineMobs = [];
        tokenizeLines(rawLines, this.language, this.style).forEach((toks, idx) => {
            const lineGroup = new VGroup();
            let prev = null;
            let col = 0;
            let lineBaseline = null;
            for (const t of toks) {
                // Render leading spaces so indentation is preserved; empty tokens skip.
                const display = t.text === "" ? " " : t.text;
                const tokMob = new Text(display, { ...textConfig, color: t.color, align: "left" });
                if (prev) {
                    tokMob.nextTo(prev, V.RIGHT, 0.05);
                    // nextTo aligns bounding-box CENTERS, so mixed-height tokens (caps
                    // vs descenders) wobble vertically. Vector Texts record their real
                    // baseline — snap every token onto the line's shared baseline.
                    if (lineBaseline != null && tokMob.baselineOffset != null) {
                        const tokBaseline = tokMob.getCenter()[1] + tokMob.baselineOffset;
                        tokMob.shift([0, lineBaseline - tokBaseline, 0]);
                    }
                }
                if (lineBaseline == null && tokMob.baselineOffset != null) {
                    lineBaseline = tokMob.getCenter()[1] + tokMob.baselineOffset;
                }
                lineGroup.add(tokMob);
                this.codeTokens.add(tokMob);
                this._tokenLoc.push({ line: idx, col });
                col += t.text.length;
                prev = tokMob;
            }
            this.codeLines.add(lineGroup);
            lineMobs.push(lineGroup);
            if (this.showLineNumbers) {
                const num = new Text(String(idx + lineNumbersFrom), { ...textConfig, color: this.style.lineNumber ?? this.style.comment, align: "left" });
                this.lineNumbers.add(num);
            }
        });
        // Stack the code lines vertically, left-aligned.
        for (let i = 1; i < lineMobs.length; i++) {
            lineMobs[i].nextTo(lineMobs[i - 1], V.DOWN, lineSpacing);
            lineMobs[i].alignTo(lineMobs[0], V.LEFT);
        }
        // Position line numbers beside their lines.
        if (this.showLineNumbers) {
            const nums = this.lineNumbers.submobjects;
            for (let i = 0; i < nums.length; i++) {
                nums[i].nextTo(lineMobs[i], V.LEFT, 0.4);
                nums[i].alignTo(lineMobs[i], V.UP);
            }
        }
        const content = new VGroup(this.codeLines);
        if (this.showLineNumbers)
            content.add(this.lineNumbers);
        // Background.
        const { buff: pad = 0.3, cornerRadius = 0, ...backgroundConfig } = config.backgroundConfig ?? {};
        const bgColor = config.backgroundColor ?? themeBackground ?? "#272822";
        const bgWidth = Math.max(content.getWidth() + 2 * pad, 1);
        const bgHeight = Math.max(content.getHeight() + 2 * pad, 1);
        const rectConfig = {
            fillColor: bgColor,
            fillOpacity: 1,
            strokeWidth: 0,
            ...backgroundConfig,
            width: bgWidth,
            height: bgHeight,
        };
        const rect = cornerRadius > 0 ? new RoundedRectangle({ ...rectConfig, cornerRadius }) : new Rectangle(rectConfig);
        rect.moveTo(content.getCenter());
        if ((config.background ?? "rectangle") === "window") {
            // A window frame: the rectangle plus three "traffic light" dots.
            const win = new VGroup(rect);
            const colors = ["#FF5F56", "#FFBD2E", "#27C93F"];
            const topLeft = rect.getCorner(V.UL);
            for (let k = 0; k < 3; k++) {
                const d = new Dot({ radius: 0.06, color: colors[k] });
                d.moveTo([topLeft[0] + 0.2 + k * 0.18, topLeft[1] - 0.18, 0]);
                win.add(d);
            }
            this.background = win;
        }
        else {
            this.background = rect;
        }
        // Order: background behind, then content.
        this.add(this.background, content);
        this.center();
    }
    // Seed each token's matchId as "text:line:col" -- autoKey() (auto_matching.ts)
    // otherwise falls back to matching by .text alone, so two instances of the
    // same identifier on one line (e.g. two "x"s) would both resolve to the
    // same key and pair arbitrarily. Position-sensitive by design: see diffTo()'s
    // own doc comment for the resulting tradeoff on inserted/removed lines.
    _seedMatchIds() {
        const toks = this.codeTokens.submobjects;
        for (let i = 0; i < toks.length; i++) {
            const loc = this._tokenLoc[i];
            toks[i].matchId = `${toks[i].text}:${loc.line}:${loc.col}`;
        }
    }
    // Be the code of `other`, whose tokens `pairs` maps to those of this one. Returns what undoes it.
    _takeOver(other, pairs) {
        const { codeString, language, tabWidth, style, _config, _tokenLoc } = this;
        const lines = this.codeLines.submobjects, tokens = this.codeTokens.submobjects, parts = lines.map((l) => l.submobjects);
        const now = other.codeTokens.submobjects.map((t) => pairs.get(t) ?? t.copy());
        this.codeTokens.submobjects = now;
        this._tokenLoc = other._tokenLoc.slice();
        this.codeLines.submobjects = other.codeLines.submobjects.map((_, n) => {
            const line = lines[n] ?? new VGroup();
            line.submobjects = now.filter((_t, i) => this._tokenLoc[i].line === n);
            return line;
        });
        Object.assign(this, { codeString: other.codeString, language: other.language, tabWidth: other.tabWidth, style: other.style });
        this._config = { ...other._config, lineNumbers: this.showLineNumbers };
        return () => {
            lines.forEach((l, n) => { l.submobjects = parts[n]; });
            this.codeLines.submobjects = lines;
            this.codeTokens.submobjects = tokens;
            Object.assign(this, { codeString, language, tabWidth, style, _config, _tokenLoc });
        };
    }
    /**
     * Morph this Code's tokens into `other`'s via TransformMatchingAuto (the
     * Reveal.js Auto-Animate / Framer Motion layoutId idea), reusing the
     * matching machinery as-is -- every token is already a `Text` mobject
     * keyed by its own literal string, so no new engine code is needed, just
     * disambiguating repeated tokens via `matchId` before matching.
     *
     * Known, deliberate limitation: because the key includes literal
     * `line:col`, inserting or removing a line shifts every later token's
     * key, so content below the change fades out/in rather than morphing --
     * the same trade-off real manim's own `TransformMatchingTex` has. This is
     * not a bug to fix here; a true diff/patience-alignment algorithm would be
     * a separate, larger feature.
     *
     * When `this` is in the scene it is the code of `other` once the animation is
     * over: it has the tokens (its own where they matched, copies of the new
     * ones), the lines, the source and the style of `other`, and the next
     * `diffTo()` starts from there. Make that one after this one was played.
     * `other` is not in the scene then, and what is done to one of the two does
     * not reach the other. The line numbers stay those of `this`.
     *
     * In one `Succession` with another diff that goes on from `other`
     * (`a.diffTo(b)`, `b.diffTo(c)`), each target takes the place of its source
     * in the scene, and the last one is there at the end.
     *
     * FadeOut-vs-nested-token bug (found via extracted golden-parity frames,
     * showcase-parity/01-hackreels -- was mistaken at first glance for a pure
     * positioning issue, since it also happened to coincide with a real
     * positioning bug fixed above): `FadeOut.finish()` (Animation.ts)
     * deliberately RESTORES a faded mobject's original opacity once its
     * animation completes, on the documented assumption that "the mobject has
     * left the scene, so this is invisible" -- true for a top-level
     * `scene.play(new FadeOut(mob))`, where `Scene.remove()` actually strips
     * `mob` from the scene. It's FALSE here: `buildMatchingFromKeyed()` (used
     * by `TransformMatchingAuto` above) `FadeOut`s individual TOKENS nested
     * inside `this.codeTokens`, but only the whole `Code` (`this`) is ever a
     * top-level scene member -- `Scene.remove(token)` on a non-top-level
     * mobject is a no-op. So right as the diff's animation completes,
     * `finish()` silently un-fades every unmatched token back to full
     * opacity, and it STAYS that way (not just during the crossfade) for as
     * long as `this` remains in the scene -- old and new content stay
     * permanently double-exposed. Undone below by re-zeroing those specific
     * tokens' opacity after the group's own `finish()` runs.
     */
    diffTo(other, config = {}) {
        // Anchor `other` to `this`'s top-left corner before matching -- same
        // technique `edit()` already uses when it builds its own `target`
        // (above). Both Code instances self-center in their own constructor, so
        // if the caller positions `before`/`after` by moving each to the SAME
        // center point (the natural thing to do), a before/after pair with a
        // DIFFERENT line count ends up with mismatched line-to-y mappings: e.g.
        // a 4-line `before` and a 6-line `after` centered on one point put their
        // lines at different absolute y-coordinates per line index. Unmatched
        // tokens (inserted/removed lines -- see the class-level doc comment
        // above for why they can't morph) are faded in/out IN PLACE, so without
        // this anchoring step they can land at nearly the same y as an unrelated
        // line from the other side purely by coincidence of the two blocks'
        // differing heights, rendering as overlapping/ghosted text. Anchoring
        // both to the same top-left corner keeps line 0 (and everything above
        // the first divergence) visually stable and makes inserted/removed
        // lines push later content down/up from a consistent reference point,
        // like a real editor diff.
        const myUL = this.getCorner(V.UL);
        const otherUL = other.getCorner(V.UL);
        other.shift(V.sub(myUL, otherUL));
        this._seedMatchIds();
        other._seedMatchIds();
        const tokenAnims = new TransformMatchingAuto(this.codeTokens, other.codeTokens, config).animations;
        const bg = new Transform(this.background, other.background);
        const group = new AnimationGroup([...tokenAnims, bg]);
        // See the FadeOut-vs-nested-token bug in this method's doc comment
        // above: force the unmatched-source tokens back to invisible once the
        // group is done, undoing FadeOut.finish()'s scene-level "it was removed"
        // assumption, which doesn't hold for these nested tokens.
        const fadeOutTokens = tokenAnims.filter((a) => a instanceof FadeOut).map((a) => a.mobject);
        const baseFinish = group.finish.bind(group), baseRemove = group.getMobjectsToRemove.bind(group), baseRewind = group._rewind.bind(group);
        let loose = []; // the new tokens of `other`, which come in one by one and leave at the end
        let undo = null;
        // hashExtra: it only hides tokens that are in the cache key as the mobjects of the fades.
        group.finish = Object.assign(() => {
            baseFinish();
            for (const tok of fadeOutTokens) {
                const fam = typeof tok.getFamily === "function" ? tok.getFamily() : [tok];
                for (const m of fam) {
                    m.fillOpacity = 0;
                    m.strokeOpacity = 0;
                    if (m.opacity != null)
                        m.opacity = 0;
                }
            }
            // With a swap, `other` takes the place of `this` as a whole.
            const scene = sceneOf(group);
            if (scene && !activeSwap(group) && scene.mobjects.some((m) => m.getFamily().includes(this))) {
                loose = group.getMobjectsToIntroduce();
                const pairs = new Map(tokenAnims.filter((a) => a instanceof Transform).map((a) => [a.target, a.mobject]));
                if (config.fadeTransformMismatches !== false)
                    undo = this._takeOver(other, pairs);
            }
            return group;
        }, { hashExtra: () => "hide faded tokens" });
        // Not enumerable: the cache key is made of the fields, and the frames are the same.
        const define = (name, value) => Object.defineProperty(group, name, { value, writable: true, configurable: true });
        define("getMobjectsToRemove", () => [...baseRemove(), ...loose]);
        define("_rewind", () => {
            undo?.();
            undo = null;
            loose = [];
            baseRewind();
        });
        // Alone, `this` stays in the scene in the shape of `other`; when another one goes on from `other`, that takes over.
        setSwap(group, { source: this, target: other, restore: true, onlyInChain: true });
        return group;
    }
    // --- MC3: tagged-template edits -----------------------------------------
    /** The source with tabs expanded — the coordinate space CodeRange,
     *  findFirstRange() and replace() all use. */
    expandedCode() {
        return this.codeString.replace(/\t/g, " ".repeat(this.tabWidth));
    }
    /**
     * Motion Canvas's `code().edit(duration)\`...\`` as a tagged template:
     * plain template text is unchanged, `${insert(x)}` appears only after,
     * `${remove(y)}` only before, `${edit(a, b)}` swaps a -> b. Returns the
     * diffTo-based animation plus the resulting Code (anchored at this
     * Code's top-left):
     *
     * ```ts
     * const { animation, target } = code.edit(0.8)\`const x = \${edit("1", "2")};\`;
     * await scene.play(animation);
     * ```
     */
    edit(duration = 1) {
        return (strings, ...subs) => {
            let before = "";
            let after = "";
            for (let i = 0; i < strings.length; i++) {
                before += strings[i];
                after += strings[i];
                const sub = subs[i];
                if (sub == null)
                    continue;
                if (typeof sub === "string") {
                    before += sub;
                    after += sub;
                }
                else if (sub.__codeEdit === "insert") {
                    after += sub.text;
                }
                else if (sub.__codeEdit === "remove") {
                    before += sub.text;
                }
                else if (sub.__codeEdit === "edit") {
                    before += sub.from;
                    after += sub.to;
                }
            }
            const target = new Code(after, { ...this._config });
            // Anchor the result where this code sits (top-left, like an editor).
            const myUL = this.getCorner(V.UL);
            const itsUL = target.getCorner(V.UL);
            target.shift(V.sub(myUL, itsUL));
            const animation = this.diffTo(target);
            animation.runTime = duration;
            // Same scene-cleanup contract as matchTex: after the morph, remove
            // this Code and the loose target tokens the child FadeIns introduced,
            // and add the real `target` (geometries coincide at alpha 1).
            const introduced = animation.getMobjectsToIntroduce();
            const self = this;
            // hashExtra: both are in the cache key already, as fields of the animation.
            delete animation.getMobjectsToRemove; // to be a field of the cache key again
            animation.getMobjectsToRemove = Object.assign(() => [...introduced, self], { hashExtra: () => "swap" });
            animation.introduced = target;
            setSwap(animation, { source: self, target, restore: true });
            return { animation, target, before };
        };
    }
    // --- MC3: selection ------------------------------------------------------
    _tokenInRange(i, r) {
        const loc = this._tokenLoc[i];
        if (!loc)
            return false;
        if (loc.line < r.startLine || loc.line > r.endLine)
            return false;
        const text = this.codeTokens.submobjects[i].text ?? "";
        const tokStart = loc.col;
        const tokEnd = loc.col + Math.max(1, text.length);
        const from = loc.line === r.startLine ? r.startCol : 0;
        const to = loc.line === r.endLine ? r.endCol : Infinity;
        return tokEnd > from && tokStart < to;
    }
    /**
     * Highlight a range (or ranges) by dimming everything else — MC's
     * `code.selection(lines(5, 8), 0.3)`. Pass `null` to clear (everything
     * back to full opacity). Returns an Animation to play():
     *
     * ```ts
     * await scene.play(code.selection(lines(1, 2)));
     * await scene.play(code.selection(code.findFirstRange("return")!));
     * await scene.play(code.selection(null)); // reset
     * ```
     */
    selection(sel, duration = 0.3, config = {}) {
        const dim = config.dimOpacity ?? 0.25;
        const ranges = sel == null ? null : Array.isArray(sel) ? sel : [sel];
        const targets = this.codeTokens.submobjects.map((_t, i) => {
            if (ranges == null)
                return 1;
            return ranges.some((r) => this._tokenInRange(i, r)) ? 1 : dim;
        });
        const anim = new CodeSelectionAnimation(this.codeTokens, targets, config);
        anim.runTime = config.runTime ?? duration;
        return anim;
    }
    /** First occurrence of `pattern` (string or RegExp) in the expanded
     *  source, as a CodeRange — MC's `findFirstRange()`. Null if absent. */
    findFirstRange(pattern) {
        const src = this.expandedCode();
        let start = -1, length = 0;
        if (typeof pattern === "string") {
            start = src.indexOf(pattern);
            length = pattern.length;
        }
        else {
            const m = pattern.exec(src);
            if (m) {
                start = m.index;
                length = m[0].length;
            }
        }
        if (start < 0)
            return null;
        const toLineCol = (offset) => {
            const pre = src.slice(0, offset);
            const line = (pre.match(/\n/g) ?? []).length;
            const col = offset - (pre.lastIndexOf("\n") + 1);
            return { line, col };
        };
        const a = toLineCol(start);
        const b = toLineCol(start + length);
        return { startLine: a.line, startCol: a.col, endLine: b.line, endCol: b.col };
    }
    // --- MC3: instant mutators -----------------------------------------------
    /**
     * Rebuild this Code IN PLACE around new source (identity-preserving, like
     * PieChart.setValues): same styling config, background top-left stays
     * anchored. The instant counterpart of edit() — use inside updaters or
     * between animations.
     */
    setCode(code) {
        const anchor = this.getCorner(V.UL);
        const fresh = new Code(code, { ...this._config });
        fresh.shift(V.sub(anchor, fresh.getCorner(V.UL)));
        this.submobjects.length = 0;
        this.points = [];
        for (const child of fresh.submobjects)
            this.add(child);
        this.codeString = fresh.codeString;
        this.codeLines = fresh.codeLines;
        this.lineNumbers = fresh.lineNumbers;
        this.codeTokens = fresh.codeTokens;
        this.background = fresh.background;
        this._tokenLoc = fresh._tokenLoc;
        return this;
    }
    replace(rangeOrMobject, textOrConfig) {
        if (rangeOrMobject == null || typeof rangeOrMobject.startLine !== "number") {
            return super.replace(rangeOrMobject, textOrConfig);
        }
        const range = rangeOrMobject;
        const text = String(textOrConfig ?? "");
        const src = this.expandedCode();
        const lineStarts = [0];
        for (let i = 0; i < src.length; i++)
            if (src[i] === "\n")
                lineStarts.push(i + 1);
        const clampCol = (line, col) => {
            const startOfLine = lineStarts[Math.min(line, lineStarts.length - 1)] ?? 0;
            const endOfLine = line + 1 < lineStarts.length ? lineStarts[line + 1] - 1 : src.length;
            return Math.min(startOfLine + Math.max(0, col), endOfLine);
        };
        const from = clampCol(range.startLine, range.startCol);
        const to = clampCol(range.endLine, range.endCol === Infinity ? Number.MAX_SAFE_INTEGER : range.endCol);
        return this.setCode(src.slice(0, from) + text + src.slice(to));
    }
    /** Prepend text to the source, instantly (MC's `code.prepend()`). */
    prepend(text) {
        return this.setCode(text + this.expandedCode());
    }
    /** Append text to the source, instantly (MC's `code.append()`). */
    append(text) {
        return this.setCode(this.expandedCode() + text);
    }
}
//# sourceMappingURL=code.js.map