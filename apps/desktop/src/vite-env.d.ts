/// <reference types="vite/client" />

// CSS module declarations
declare module "*.module.css" {
  const styles: Record<string, string>;
  export default styles;
}

// Allow importing raw CSS
declare module "*.css" {
  const css: string;
  export default css;
}

declare module "@lumi/tokens/styles.css" {
  const _default: string;
  export default _default;
}
