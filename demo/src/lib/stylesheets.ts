/** Framework stylesheets as URLs, for documents that are not this app: preview frames. */
import bundle from '../../../src/scss/cybercore.scss?url';
import everything from '../styles/frame.scss?url';

/** The default bundle, as the CDN serves it. */
export const BUNDLE_CSS = bundle;

/** Core plus every module, Sass-only ones included. */
export const ALL_CSS = everything;
