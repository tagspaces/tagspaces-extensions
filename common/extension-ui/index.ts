/**
 * Shared React/MUI building blocks for the Vite-built extensions
 * (text-editor, md-editor, media-player). Imported as source, so a consuming extension needs:
 *  - vite.config.ts: resolve.dedupe for react, react-i18next, @mui/*, @emotion/*
 *    (these imports must resolve from the extension's own node_modules)
 *  - tsconfig.json: a matching "paths" entry for the same packages
 */
export { default as MainMenu } from './MainMenu';
export type { MainMenuItem } from './MainMenu';
export { default as MUIThemeProvider } from './MUIThemeProvider';
export { default as DialogCloseButton } from './DialogCloseButton';
export { default as useEventListener } from './useEventListener';
export { sendMessageToHost } from './host';
