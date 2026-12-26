/** Fields of a {@link TexTemplate}; all optional. */
export interface TexTemplateConfig {
    /**
     * CE `tex_compiler`: `"latex"` (default), `"pdflatex"`, `"xelatex"`,
     * `"lualatex"` or `"luatex"`. For the LaTeX renderer; MathJax needs none.
     */
    texCompiler?: string;
    /** CE `description`. */
    description?: string;
    /** CE `output_format`: what the compiler writes. Default ".dvi"; xelatex needs ".xdv" or ".pdf". */
    outputFormat?: string;
    /** CE `documentclass`. Default `\documentclass[preview]{standalone}`. */
    documentclass?: string;
    /** Text between the document class and `\begin{document}`. */
    preamble?: string;
    /** What `getTexcodeForExpression` replaces. Default "YourTextHere". */
    placeholderText?: string;
    /** Text put right after `\begin{document}`. */
    postDocCommands?: string;
    /**
     * CE `body`: the whole document as text, with the placeholder in it. It is
     * used as it is; the document class, preamble and commands above are not.
     */
    body?: string;
}
/**
 * The macro definitions in a piece of TeX (a preamble), in order: every
 * `\newcommand`, `\renewcommand`, `\providecommand`, `\def`, `\let`,
 * `\DeclareMathOperator`, `\DeclarePairedDelimiter`, `\newenvironment` and
 * `\renewenvironment` statement, each as its own string. Everything else
 * (`\usepackage`, font setup, comments) is left out.
 */
export declare function extractTexDefinitions(tex: string): string[];
/** The package names of every `\usepackage` / `\RequirePackage` in a piece of TeX. */
export declare function extractTexPackages(tex: string): string[];
/**
 * Manim CE's `TexTemplate`: a LaTeX document with a placeholder for the
 * expression. Pass one to `MathTex` / `Tex` as `texTemplate`:
 *
 * ```ts
 * const template = new TexTemplate().addToPreamble("\\newcommand{\\R}{\\mathbb{R}}");
 * new MathTex("f : \\R \\to \\R", { texTemplate: template });
 * ```
 *
 * `MathTex` typesets with MathJax, so it uses the preamble's macro definitions
 * ({@link getMathJaxDefinitions}) and nothing else from the template; they are
 * defined for that mobject only.
 */
export declare class TexTemplate {
    texCompiler: string;
    description: string;
    outputFormat: string;
    documentclass: string;
    preamble: string;
    placeholderText: string;
    postDocCommands: string;
    /** The text given as `body`; not set when the document is put together from its parts. */
    private _body?;
    constructor(config?: TexTemplateConfig);
    /**
     * Read a template from a file (CE `TexTemplate.from_file`): the whole
     * document, with the placeholder where the expression goes. Needs Node; in a
     * browser, load the text and pass it as `new TexTemplate({ body })`.
     */
    static fromFile(file?: string | URL, config?: Omit<TexTemplateConfig, "body">): TexTemplate;
    /** The whole document, with the placeholder where the expression goes (CE `body`). Assigning a text fixes it. */
    get body(): string;
    set body(value: string);
    private _warnFixed;
    /**
     * Add text to the preamble, after what is there or (with `prepend`) before it
     * (CE `add_to_preamble`). Warns and has no effect when the body is fixed.
     */
    addToPreamble(txt: string, prepend?: boolean): this;
    /** Add text right after `\begin{document}` (CE `add_to_document`). Warns and has no effect when the body is fixed. */
    addToDocument(txt: string): this;
    /** The document with `expression` in place of the placeholder (CE `get_texcode_for_expression`). */
    getTexcodeForExpression(expression: string): string;
    /** As {@link getTexcodeForExpression}, with the expression inside `\begin{environment}` ... `\end{environment}`. */
    getTexcodeForExpressionInEnv(expression: string, environment: string): string;
    /** An independent copy (CE `copy`). */
    copy(): TexTemplate;
    /** What stands before `\begin{document}`, or the preamble alone when the body is not fixed. */
    private _effectivePreamble;
    /**
     * The preamble's macro definitions as one TeX string, which is what MathJax
     * takes from a template (see {@link extractTexDefinitions}). Empty when the
     * preamble defines nothing. The names of the text fonts (`\rmdefault`,
     * `\familydefault`, ...) are left out.
     */
    getMathJaxDefinitions(): string;
    /** The names of the packages the preamble loads. */
    getPackages(): string[];
    /** The loaded packages MathJax has no counterpart for; their commands will not be known to `MathTex`. */
    getPackagesUnknownToMathJax(): string[];
}
//# sourceMappingURL=tex_template.d.ts.map