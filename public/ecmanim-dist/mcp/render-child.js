var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
// Child-process entry for ecmanim_render_scene: `node render-child.{ts,js} <scene-file> <sceneName|""> <options-json>`.
// The MCP server builds the options from validated fields; nothing an agent typed reaches here as free-form argv.
// Unlike `ecmanim render`, an explicitly named scene that is not exported is an error, never a silent fallback to
// another scene. Imports nothing from the MCP SDK.
import { pathToFileURL } from "node:url";
import { render } from "../node.js";
import { isSceneLike, sceneExport } from "../scene/orchestrate.js";
const [file, sceneName, optionsJson] = process.argv.slice(2);
const o = JSON.parse(optionsJson);
const mod = await import(__rewriteRelativeImportExtension(pathToFileURL(file).href));
const exported = Object.entries(mod).filter(([, v]) => isSceneLike(v)).map(([k]) => k);
let target;
if (sceneName) {
    target = sceneExport(mod, sceneName);
    if (!target) {
        console.error(`No scene named ${sceneName} in ${file}` + (exported.length ? ` (found: ${exported.join(", ")})` : " (the file exports no scene)"));
        process.exit(2);
    }
}
else {
    target = mod.default ?? mod[exported[0]];
    if (!target) {
        console.error(`No scene found in ${file}: export a Scene class or a default function`);
        process.exit(2);
    }
}
await render(target, {
    output: o.output,
    quality: o.quality,
    format: o.format === "png" ? "mp4" : o.format,
    resolution: [o.width, o.height],
    fps: o.fps,
    saveLastFrame: o.format === "png",
    disableCaching: true,
    verbose: false,
});
process.exit(0);
//# sourceMappingURL=render-child.js.map