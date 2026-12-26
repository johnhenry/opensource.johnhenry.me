import { TexTemplate } from "./tex_template.ts";
/** The templates of {@link TexTemplateLibrary}. */
export interface TexTemplates {
    /** The preamble 3Blue1Brown uses (CE `TexTemplateLibrary.default`). Not what `new TexTemplate()` gives. */
    readonly default: TexTemplate;
    /** The same as `default`. */
    readonly threeb1b: TexTemplate;
    /** `threeb1b` for Chinese text, compiled with xelatex. */
    readonly ctex: TexTemplate;
    /** Only babel, amsmath and amssymb. */
    readonly simple: TexTemplate;
}
/** Manim CE's `TexTemplateLibrary`. Every read gives a new {@link TexTemplate}. */
export declare const TexTemplateLibrary: TexTemplates;
/** The templates of {@link TexFontTemplates}. */
export interface TexFonts {
    /** American Typewriter */
    readonly americanTypewriter: TexTemplate;
    /** Antykwa Półtawskiego (TX Fonts for Greek and math symbols) */
    readonly antykwa: TexTemplate;
    /** Apple Chancery */
    readonly appleChancery: TexTemplate;
    /** Auriocus Kalligraphicus (Symbol Greek) */
    readonly auriocusKalligraphicus: TexTemplate;
    /** Baskervald ADF with Fourier */
    readonly baskervaldAdfFourier: TexTemplate;
    /** Baskerville (Italic) */
    readonly baskervilleIt: TexTemplate;
    /** Biolinum */
    readonly biolinum: TexTemplate;
    /** BrushScriptX-Italic (PX math and Greek) */
    readonly brushscriptx: TexTemplate;
    /** Chalkboard SE */
    readonly chalkboardSe: TexTemplate;
    /** Chalkduster */
    readonly chalkduster: TexTemplate;
    /** Comfortaa */
    readonly comfortaa: TexTemplate;
    /** Comic Sans MS */
    readonly comicSans: TexTemplate;
    /** Droid Sans */
    readonly droidSans: TexTemplate;
    /** Droid Sans (Italic) */
    readonly droidSansIt: TexTemplate;
    /** Droid Serif */
    readonly droidSerif: TexTemplate;
    /** Droid Serif (PX math symbols) (Italic) */
    readonly droidSerifPxIt: TexTemplate;
    /** ECF Augie (Euler Greek) */
    readonly ecfAugie: TexTemplate;
    /** ECF JD (with TX fonts) */
    readonly ecfJd: TexTemplate;
    /** ECF Skeetch (CM Greek) */
    readonly ecfSkeetch: TexTemplate;
    /** ECF Tall Paul (with Symbol font) */
    readonly ecfTallPaul: TexTemplate;
    /** ECF Webster (with TX fonts) */
    readonly ecfWebster: TexTemplate;
    /** Electrum ADF (CM Greek) */
    readonly electrumAdf: TexTemplate;
    /** Epigrafica */
    readonly epigrafica: TexTemplate;
    /** Fourier Utopia (Fourier upright Greek) */
    readonly fourierUtopia: TexTemplate;
    /** French Cursive (Euler Greek) */
    readonly frenchCursive: TexTemplate;
    /** GFS Bodoni */
    readonly gfsBodoni: TexTemplate;
    /** GFS Didot (Italic) */
    readonly gfsDidot: TexTemplate;
    /** GFS NeoHellenic */
    readonly gfsNeoHellenic: TexTemplate;
    /** GNU FreeSerif (and TX fonts symbols) */
    readonly gnuFreesansTx: TexTemplate;
    /** GNU FreeSerif and FreeSans */
    readonly gnuFreeserifFreesans: TexTemplate;
    /** Helvetica with Fourier (Italic) */
    readonly helveticaFourierIt: TexTemplate;
    /** Latin Modern Typewriter Proportional (CM Greek) (Italic) */
    readonly latinModernTwIt: TexTemplate;
    /** Latin Modern Typewriter Proportional */
    readonly latinModernTw: TexTemplate;
    /** Libertine */
    readonly libertine: TexTemplate;
    /** Libris ADF with Fourier */
    readonly librisAdfFourier: TexTemplate;
    /** Minion Pro and Myriad Pro (and TX fonts symbols) */
    readonly minionProMyriadPro: TexTemplate;
    /** Minion Pro (and TX fonts symbols) */
    readonly minionProTx: TexTemplate;
    /** New Century Schoolbook (Symbol Greek) */
    readonly newCenturySchoolbook: TexTemplate;
    /** New Century Schoolbook (Symbol Greek, PX math symbols) */
    readonly newCenturySchoolbookPx: TexTemplate;
    /** Noteworthy Light */
    readonly noteworthyLight: TexTemplate;
    /** Palatino (Symbol Greek) */
    readonly palatino: TexTemplate;
    /** Papyrus */
    readonly papyrus: TexTemplate;
    /** Romande ADF with Fourier (Italic) */
    readonly romandeAdfFourierIt: TexTemplate;
    /** SliTeX (Euler Greek) */
    readonly slitex: TexTemplate;
    /** Times with Fourier (Italic) */
    readonly timesFourierIt: TexTemplate;
    /** URW Avant Garde (Symbol Greek) */
    readonly urwAvantGarde: TexTemplate;
    /** URW Zapf Chancery (CM Greek) */
    readonly urwZapfChancery: TexTemplate;
    /** Venturis ADF with Fourier (Italic) */
    readonly venturisAdfFourierIt: TexTemplate;
    /** Verdana (Italic) */
    readonly verdanaIt: TexTemplate;
    /** Vollkorn with Fourier (Italic) */
    readonly vollkornFourierIt: TexTemplate;
    /** Vollkorn (TX fonts for Greek and math symbols) */
    readonly vollkorn: TexTemplate;
    /** Zapf Chancery */
    readonly zapfChancery: TexTemplate;
}
/**
 * Manim CE's `TexFontTemplates`: templates that typeset formulas in other
 * fonts, for the LaTeX renderer. The fonts must be installed. Every read gives
 * a new {@link TexTemplate}.
 */
export declare const TexFontTemplates: TexFonts;
//# sourceMappingURL=tex_template_library.d.ts.map