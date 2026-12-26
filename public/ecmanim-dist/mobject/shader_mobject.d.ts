import { Mobject } from "./Mobject.ts";
import type { CopyOptions, MobjectConfig } from "./Mobject.ts";
/** A uniform value: a float, a bool, or a vector / matrix as a flat array of numbers. */
export type ShaderUniformValue = number | boolean | number[];
export interface ShaderMobjectConfig extends MobjectConfig {
    /** GLSL fragment shader source. Required. */
    fragmentShader: string;
    /** GLSL vertex shader source. Default: none (the renderer's own full-quad vertex shader). */
    vertexShader?: string;
    /** Initial uniform values by name. Copied, so later changes to the object passed in have no effect. */
    uniforms?: Record<string, ShaderUniformValue>;
    /** Width of the rectangle in scene units. Default 4. */
    width?: number;
    /** Height of the rectangle in scene units. Default 4. */
    height?: number;
}
export declare class ShaderMobject extends Mobject {
    /** Marks the GPU-only tier for the renderers (as `_isMesh3D` does). */
    _isShader: boolean;
    fragmentShader: string;
    vertexShader: string | null;
    /** Current uniform values. Change them with `setUniform` / `setUniforms`, which validate. */
    uniforms: Record<string, ShaderUniformValue>;
    constructor(config: ShaderMobjectConfig);
    /** Set one uniform. An array value is copied. */
    setUniform(name: string, value: ShaderUniformValue): this;
    /** Set several uniforms at once. */
    setUniforms(values: Record<string, ShaderUniformValue>): this;
    /** The current value of a uniform (an array is returned as a copy), or undefined if it was never set. */
    getUniform(name: string): ShaderUniformValue | undefined;
    copy(options?: CopyOptions): this;
}
//# sourceMappingURL=shader_mobject.d.ts.map