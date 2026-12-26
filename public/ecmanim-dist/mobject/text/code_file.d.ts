import { Code } from "./code.ts";
import type { CodeConfig } from "./code.ts";
/** A `Code` of a file's text, for `loadCode()`: line ends as `\n`, no empty last line, language from the name. */
export declare function codeFromFile(text: string, name: string, config: CodeConfig): Code;
/** Fetch a source file into a `Code`. An error response throws. `base` is what a relative `url` starts from. */
export declare function codeFromUrl(url: string | URL, config: CodeConfig, base?: string): Promise<Code>;
//# sourceMappingURL=code_file.d.ts.map