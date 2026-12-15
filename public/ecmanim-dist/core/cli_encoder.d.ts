import type { EncoderKind } from "./render_format.ts";
/** Validate `--encoder` against `--format`; throws a user-facing Error. */
export declare function cliEncoderOption(args: {
    encoder?: unknown;
    format?: unknown;
}): {
    encoder?: EncoderKind;
};
//# sourceMappingURL=cli_encoder.d.ts.map