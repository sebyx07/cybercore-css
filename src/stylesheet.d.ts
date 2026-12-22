// The types of every `cybercore-css/dist/*.css` path. The bundler decides what the default export
// is: the text, a CSSStyleSheet or a map of the class names. So it can be used as any of them.
type Sheet = typeof globalThis extends { CSSStyleSheet: { prototype: infer T } } ? T : unknown;
declare const stylesheet: string & Sheet & Readonly<Record<string, string>>;
export default stylesheet;
