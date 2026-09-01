/**
 * Shader assembly helper (architecture §11 "shared shader chunks").
 *
 * Our fragment shaders reference helpers (fog, fbm, luma) that live in
 * `lib.glsl` so the math is written once. Rather than a build-time GLSL
 * `#include` transform, we do an explicit, dependency-free string splice: a
 * shader marks where it wants the library with the line `// #include ATLAS_LIB`
 * and we replace that marker with the library source. If the marker is absent we
 * prepend, so a shader can opt in simply by importing through here.
 */
import libGlsl from '@/shaders/lib.glsl';

const MARKER = '// #include ATLAS_LIB';

/** Splice the shared shader library into a shader source string. */
export function withLib(source: string): string {
  if (source.includes(MARKER)) {
    return source.replace(MARKER, libGlsl);
  }
  return `${libGlsl}\n${source}`;
}
