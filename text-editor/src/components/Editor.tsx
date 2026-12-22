import React, { useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor';
import FindInPageIcon from '@mui/icons-material/FindInPage';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import CenterFocusStrongIcon from '@mui/icons-material/CenterFocusStrong';
import WrapTextIcon from '@mui/icons-material/WrapText';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import HighlightIcon from '@mui/icons-material/Highlight';
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered';
import PrintIcon from '@mui/icons-material/Print';
import { MainMenu, useEventListener } from '../../../common/extension-ui';
import { sendMessageToHost } from '../utils';
import { useTranslation } from 'react-i18next';

/** Suggestions popping up while typing; Ctrl+Space still opens them on demand. */
function autocompletionOptions(enabled: boolean): monaco.editor.IEditorOptions {
  return {
    quickSuggestions: enabled
      ? monaco.editor.EditorOptions.quickSuggestions.defaultValue
      : false,
    suggestOnTriggerCharacters: enabled,
  };
}

/** Highlighting of the other occurrences of the selection or the word at the cursor. */
function wordHighlightOptions(enabled: boolean): monaco.editor.IEditorOptions {
  return {
    selectionHighlight: enabled,
    occurrencesHighlight: enabled
      ? monaco.editor.EditorOptions.occurrencesHighlight.defaultValue
      : 'off',
  };
}

export const Editor: React.FC = () => {
  const { t } = useTranslation();
  const [editor, setEditor] =
    useState<monaco.editor.IStandaloneCodeEditor | null>(null);
  // on/off state of the toggles in the menu (shown there as checkboxes)
  const [lineNumbersOn, setLineNumbersOn] = useState(
    () => getSettings('lineNumbers') !== 'off'
  );
  const [wordWrapOn, setWordWrapOn] = useState(
    () => getSettings('wordWrap') === 'on'
  );
  // autocompletion and word highlighting default to on: only `false` disables them
  const [autocompletionOn, setAutocompletionOn] = useState(
    () => getSettings('autocompletion') !== false
  );
  const [wordHighlightOn, setWordHighlightOn] = useState(
    () => getSettings('wordHighlight') !== false
  );
  const monacoEl = useRef<HTMLDivElement | null>(null);
  const changeListener = useRef<monaco.IDisposable | null>(null);
  //const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  //const modelRef = useRef<monaco.editor.ITextModel | null>(null);
  // @ts-ignore
  const readOnly = () => !window.editMode;
  // @ts-ignore
  const getContent = () => window.fileContent || '';
  //const [ignored, forceUpdate] = useReducer(x => x + 1, 0);
  // @ts-ignore
  const isDarkMode = window.theme && window.theme === 'dark';
  // @ts-ignore
  const filePath = window.filePath;

  function attachChangeListener(
    targetEditor: monaco.editor.IStandaloneCodeEditor
  ) {
    changeListener.current?.dispose();
    changeListener.current = targetEditor.onDidChangeModelContent(() => {
      const model = targetEditor.getModel();
      if (!model) return;
      const updated = model.getValue();
      if (updated !== getContent()) {
        // @ts-ignore
        window.fileContent = updated;
        // @ts-ignore
        window.editMode = true;
        sendMessageToHost({ command: 'contentChangedInEditor' });
      }
    });
  }

  useEventListener('contentLoaded', () => {
    console.log('contentLoaded: event triggered');

    if (!editor) return;
    initEditor();
  });

  useEventListener('themeChanged', () => {
    // @ts-ignore
    monaco.editor.setTheme(window.theme === 'dark' ? 'vs-dark' : 'vs');
  });

  useEventListener('keydown', (event: Event) => {
    // Type assertion to tell TypeScript that it's a KeyboardEvent
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.ctrlKey || keyboardEvent.metaKey) {
      if (keyboardEvent.key.toLowerCase() === 's') {
        keyboardEvent.stopPropagation();
        keyboardEvent.preventDefault();
        if (!readOnly()) {
          sendMessageToHost({ command: 'saveDocument' });
        }
      } else if (keyboardEvent.key.toLowerCase() === 'p') {
        keyboardEvent.stopPropagation();
        keyboardEvent.preventDefault();
        window.print();
      }
    }
    // if (event.key.toLowerCase() === 'escape') {
    //   setFilterVisible(false);
    // }
  });

  useEventListener('dblclick', () => {
    if (readOnly()) {
      sendMessageToHost({ command: 'editDocument' });
    }
  });

  function saveSettings(key: string, value: any) {
    const items = localStorage.getItem('textEditorSettings');
    const settings = items ? JSON.parse(items) : {};
    localStorage.setItem(
      'textEditorSettings',
      JSON.stringify({ ...settings, [key]: value })
    );
  }

  function getSettings(key: string) {
    const item = localStorage.getItem('textEditorSettings');
    if (item) {
      const settings = JSON.parse(item);
      return settings[key];
    }
    return undefined;
  }

  function initEditor() {
    if (!editor) return;
    //ensure readOnly flag
    setReadOnly();

    // load content
    const raw = getContent();
    // const clean = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
    editor.setValue(raw);
  }

  function setReadOnly() {
    if (editor) {
      const isReadOnly = editor
        .getOptions()
        .get(monaco.editor.EditorOption.readOnly);
      if (isReadOnly !== readOnly()) {
        editor.updateOptions({ readOnly: readOnly() });
      }
    }
  }

  /* function setLanguage(){
    if(modelRef.current && filePath) {

      monaco.editor.setModelLanguage(modelRef.current as monaco.editor.ITextModel, getLanguage());
    }
  }*/

  function cleanFilePath() {
    if (filePath.startsWith('http')) {
      return filePath.split('?')[0];
    }
    return filePath;
  }

  function getLanguage() {
    const path = cleanFilePath();
    if (path.endsWith('.js') || path.endsWith('.jsx')) {
      return 'javascript';
    } else if (path.endsWith('.ts') || path.endsWith('.tsx')) {
      return 'typescript';
    } else if (
      path.endsWith('.css') ||
      path.endsWith('.scss') ||
      path.endsWith('.less')
    ) {
      return 'css';
    } else if (path.endsWith('.py')) {
      return 'python';
    } else if (path.endsWith('.java')) {
      return 'java';
    } else if (
      path.endsWith('.h') ||
      path.endsWith('.c') ||
      path.endsWith('.cpp')
    ) {
      return 'cpp';
    } else if (path.endsWith('.rb')) {
      return 'ruby';
    } else if (path.endsWith('.php')) {
      return 'php';
    } else if (path.endsWith('.pl')) {
      return 'perl';
    } else if (path.endsWith('.sql')) {
      return 'sql';
    } else if (path.endsWith('.ml')) {
      return 'fsharp';
    } else if (
      path.endsWith('.md') ||
      path.endsWith('.mdown') ||
      path.endsWith('.mmdown') ||
      path.endsWith('.mmd') ||
      path.endsWith('.marp') ||
      path.endsWith('.mdx')
    ) {
      return 'markdown';
    } else if (
      path.endsWith('.yaml') ||
      path.endsWith('.yml') ||
      path.endsWith('.cff') ||
      path.endsWith('.frontmatter') ||
      path.endsWith('.fm')
    ) {
      return 'yaml';
    } else if (path.endsWith('.xml')) {
      return 'xml';
    } else if (path.endsWith('.sh')) {
      return 'shell';
    } else if (
      path.endsWith('.ps1') ||
      path.endsWith('.psm1') ||
      path.endsWith('.pssc') ||
      path.endsWith('.psrc') ||
      path.endsWith('.psd1')
    ) {
      return 'powershell';
    } else if (path.endsWith('.cs')) {
      return 'csharp';
    } else if (path.endsWith('.dart')) {
      return 'dart';
    } else if (path.endsWith('.go')) {
      return 'go';
    } else if (path.endsWith('.dockerfile')) {
      return 'dockerfile';
    } else if (
      path.endsWith('.html') ||
      path.endsWith('.xhtml') ||
      path.endsWith('.handlebars') ||
      path.endsWith('.razor')
    ) {
      return 'html';
    } else if (
      path.endsWith('.json') ||
      path.endsWith('.jsonl') ||
      path.endsWith('.canvas')
    ) {
      return 'json';
    }
    return 'plaintext';
  }

  const editorOption = {
    automaticLayout: true,
    scrollBeyondLastLine: false,
    fixedOverflowWidgets: true,
    theme: isDarkMode ? 'vs-dark' : 'vs',
    language: getLanguage(), //'javascript',
    minimap: {
      enabled: false,
    },
    readOnly: readOnly(),
    lineNumbers: lineNumbersOn ? 'on' : 'off',
    fontSize: getSettings('fontSize'),
    wordWrap: wordWrapOn ? 'on' : 'off',
    ...autocompletionOptions(autocompletionOn),
    ...wordHighlightOptions(wordHighlightOn),
  } as monaco.editor.IEditorConstructionOptions;

  useEffect(() => {
    if (monacoEl.current) {
      setEditor((editor) => {
        if (editor) {
          initEditor();
          return editor;
        }

        const model = monaco.editor.createModel(getContent(), getLanguage());
        const monacoEditor = monaco.editor.create(monacoEl.current!, {
          model,
          // model: modelRef.current,
          ...editorOption,
        });
        // Preserve original line endings
        //model.setEOL(monaco.editor.EndOfLineSequence.LF);

        // Attach the change listener as soon as the editor exists, so it does
        // not depend on the one-shot 'contentLoaded' event winning the race
        // against editor creation (which it loses on slower devices, e.g. iOS).
        attachChangeListener(monacoEditor);

        return monacoEditor;
      });
    }

    // Cleanup on component unmount
    return () => {
      editor?.dispose();
      //changeListener.current?.dispose();
      //modelRef.current?.dispose();
    };
  }, [monacoEl.current]);

  const toggleLineNumbers = () => {
    if (editor) {
      const on = !lineNumbersOn;
      editor.updateOptions({ lineNumbers: on ? 'on' : 'off' });
      saveSettings('lineNumbers', on ? 'on' : 'off');
      setLineNumbersOn(on);
    }
  };

  const openFindWidget = () => {
    if (editor) {
      editor.trigger('keyboard', 'actions.find', null);
    }
  };

  const toggleWordWrap = () => {
    if (editor) {
      const on = !wordWrapOn;
      editor.updateOptions({ wordWrap: on ? 'on' : 'off' });
      saveSettings('wordWrap', on ? 'on' : 'off');
      setWordWrapOn(on);
    }
  };

  const toggleAutocompletion = () => {
    if (editor) {
      const on = !autocompletionOn;
      editor.updateOptions(autocompletionOptions(on));
      saveSettings('autocompletion', on);
      setAutocompletionOn(on);
    }
  };

  const toggleWordHighlight = () => {
    if (editor) {
      const on = !wordHighlightOn;
      editor.updateOptions(wordHighlightOptions(on));
      saveSettings('wordHighlight', on);
      setWordHighlightOn(on);
    }
  };

  const zoomIn = () => {
    if (editor) {
      const fontSize = editor
        .getOptions()
        .get(monaco.editor.EditorOption.fontSize);
      saveSettings('fontSize', fontSize);
      editor.updateOptions({
        fontSize: fontSize + 1,
      });
    }
  };

  const zoomOut = () => {
    if (editor) {
      const fontSize = editor
        .getOptions()
        .get(monaco.editor.EditorOption.fontSize);
      saveSettings('fontSize', fontSize);
      editor.updateOptions({
        fontSize: fontSize - 1,
      });
    }
  };

  const resetZoom = () => {
    if (editor) {
      saveSettings('fontSize', undefined);
      editor.updateOptions({
        fontSize: 12,
      });
    }
  };

  function printMonacoEditorContent(content: string) {
    // Step 2: Create an iframe for printing
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0px';
    iframe.style.height = '0px';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    // Step 3: Write content into the iframe document
    const iframeDoc = iframe.contentWindow?.document;
    if (iframeDoc) {
      iframeDoc.open();
      iframeDoc.write(`
        <html>
            <head>
                <title>TagSpaces Editor Content</title>
                <style>
                    body {
                        font-family: monospace;
                        white-space: pre-wrap; /* Keeps formatting like line breaks */
                        margin: 20px;
                    }
                </style>
            </head>
            <body>${content.replace(/\n/g, '<br>')}</body>
        </html>
    `);
      iframeDoc.close();
    }

    // Step 4: Trigger the print and clean up the iframe
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    document.body.removeChild(iframe);
  }

  return (
    <>
      <div
        id="monaco_editor"
        style={{ width: '100vw', height: '100vh' }}
        ref={monacoEl}
      ></div>
      <MainMenu
        helpLink="https://docs.tagspaces.org/extensions/text-editor/"
        menuItems={[
          {
            id: 'findId',
            icon: <FindInPageIcon />,
            name: t('findInDocument'),
            action: openFindWidget,
          },
          {
            id: 'lineNumbersID',
            icon: <FormatListNumberedIcon />,
            name: t('toggleLineNumbers'),
            action: toggleLineNumbers,
            checked: lineNumbersOn,
          },
          {
            id: 'zoomInID',
            icon: <ZoomInIcon />,
            name: t('zoomIn'),
            action: zoomIn,
          },
          {
            id: 'zoomOutID',
            icon: <ZoomOutIcon />,
            name: t('zoomOut'),
            action: zoomOut,
          },
          {
            id: 'resetZoomID',
            icon: <CenterFocusStrongIcon />,
            name: t('zoomReset'),
            action: resetZoom,
          },
          {
            id: 'wordWrapId',
            icon: <WrapTextIcon />,
            name: t('toggleWordWrap'),
            action: toggleWordWrap,
            checked: wordWrapOn,
          },
          {
            id: 'autocompletionId',
            icon: <LightbulbIcon />,
            name: t('toggleAutocompletion'),
            action: toggleAutocompletion,
            checked: autocompletionOn,
          },
          {
            id: 'wordHighlightId',
            icon: <HighlightIcon />,
            name: t('toggleWordHighlight'),
            action: toggleWordHighlight,
            checked: wordHighlightOn,
          },
          {
            id: 'print',
            icon: <PrintIcon />,
            name: t('print'),
            action: () => printMonacoEditorContent(getContent()),
          },
        ]}
      />
    </>
  );
};
