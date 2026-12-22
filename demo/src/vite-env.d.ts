/// <reference types="vite/client" />

declare module 'virtual:cybercore-meta' {
  const meta: import('./lib/meta-types').CybercoreMeta;
  export default meta;
}

declare module 'virtual:cybercore-docs' {
  const bundle: import('./data/types').DocsBundle;
  export default bundle;
}

declare module 'virtual:cybercore-shell' {
  const shell: import('./lib/site-types').ShellData;
  export default shell;
}

declare module 'virtual:cybercore-hero' {
  const hero: import('./lib/site-types').HeroData;
  export default hero;
}

declare module 'virtual:cybercore-home' {
  const home: import('./lib/site-types').HomeData;
  export default home;
}

declare module 'virtual:cybercore-search' {
  const items: import('./lib/site-types').SearchItem[];
  export default items;
}

declare module 'virtual:cybercore-templates' {
  const templates: import('./lib/site-types').TemplateDoc[];
  export default templates;
}

declare module 'virtual:cybercore-theme' {
  const data: import('./lib/site-types').ThemeBuilderData;
  export default data;
}
