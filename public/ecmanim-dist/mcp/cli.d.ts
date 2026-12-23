export declare const MCP_USAGE = "Usage: ecmanim mcp --project <dir> [--allow-render]\n\nServe ecmanim to an MCP client over stdio.\n\n  --project <dir>   Required. The only directory the server reads from or writes to.\n  --allow-render    Let the agent run scene code (inspect and render tools). Off by default.\n                    Same as ECMANIM_MCP_ALLOW_RENDER=1. Scene code is not sandboxed.\n\nEnvironment (read by the server, never by tool arguments):\n  ECMANIM_MCP_ALLOW_RENDER=1    same as --allow-render\n  ECMANIM_COORDINATOR_URL       render coordinator for the job tools (`ecmanim serve`)\n  ECMANIM_API_TOKEN             bearer token for that coordinator\n\nNeeds the optional packages: npm install @modelcontextprotocol/server zod";
export declare const INSTALL_HINT: string;
export interface ParsedMcpArgs {
    project?: string;
    allowRender: boolean;
    help: boolean;
}
/** Strict parser: an unknown flag is an error, so a typo never silently changes what the server allows. */
export declare function parseMcpArgs(argv: string[]): ParsedMcpArgs | {
    error: string;
};
/** Returns the process exit code (the server itself runs until stdin closes). */
export declare function runMcpCommand(argv: string[]): Promise<number>;
//# sourceMappingURL=cli.d.ts.map