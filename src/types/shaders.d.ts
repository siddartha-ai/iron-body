/**
 * Ambient module declarations for GLSL shader chunks.
 *
 * `next.config.ts` registers a webpack `asset/source` rule for these
 * extensions, so importing one yields its raw source as a string. This
 * declaration teaches TypeScript that contract (architecture §11 `shaders/`).
 */
declare module '*.glsl' {
  const source: string;
  export default source;
}

declare module '*.vert' {
  const source: string;
  export default source;
}

declare module '*.frag' {
  const source: string;
  export default source;
}
