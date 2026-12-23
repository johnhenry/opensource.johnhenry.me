import { McpServer } from "@modelcontextprotocol/server";
import { SkillsExtension } from "@modelcontextprotocol/server/ext/skills";
/** The skills folder shipped with the package. src/mcp/ and dist/mcp/ are both two levels below the package root. */
export declare const skillsDir: string;
export type SkillsCatalog = Awaited<ReturnType<typeof SkillsExtension.load>>;
/** Load the bundled skills. Strict: a malformed skill fails loudly instead of being skipped. */
export declare function loadSkillCatalog(): Promise<SkillsCatalog>;
/** Hard limits. Not configurable by the agent; the person running the server can only turn the whole feature on or off. */
export declare const LIMITS: {
    readonly maxWidth: 1280;
    readonly maxHeight: 720;
    readonly minDimension: 16;
    readonly defaultWidth: 640;
    readonly defaultHeight: 360;
    readonly maxFps: 30;
    readonly defaultFps: 15;
    readonly maxTimeoutSeconds: 300;
    readonly defaultTimeoutSeconds: 120;
    readonly maxOutputBytes: number;
    readonly maxTimelineBytes: number;
    /** A PNG still at or under this size is returned inline as MCP image content; larger files are returned by path only. */
    readonly maxInlineImageBytes: number;
};
/** The only directory renders write to, directly under the project root. */
export declare const OUTPUT_DIR = "ecmanim-mcp-out";
export interface EcmanimMcpOptions {
    /** The project directory every path is confined to (required). */
    root: string;
    /** Allow tools that run scene code. Default: ECMANIM_MCP_ALLOW_RENDER=1 in `env`, else off. */
    allowRender?: boolean;
    /** The environment the server reads its opt-in and coordinator settings from. Default: process.env. */
    env?: NodeJS.ProcessEnv;
    /** Lower the inline-image cap for PNG stills (bytes). Cannot exceed LIMITS.maxInlineImageBytes (1 MiB). */
    maxInlineImageBytes?: number;
    /** A catalog from loadSkillCatalog() to reuse across servers; loaded when omitted. */
    skills?: SkillsCatalog;
}
export declare function createEcmanimMcpServer(opts: EcmanimMcpOptions): Promise<McpServer>;
/** Serve over stdio (both protocol eras). Resolves when the connection ends. */
export declare function serveEcmanimMcpStdio(opts: EcmanimMcpOptions): Promise<void>;
//# sourceMappingURL=server.d.ts.map