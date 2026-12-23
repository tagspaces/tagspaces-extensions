/* Copyright (c) 2013-present The TagSpaces Authors.
 * Use of this source code is governed by the MIT license which can be found in the LICENSE.txt file. */

/* globals Jodit DOMPurify sendMessageToHost getParameterByName getBase64Image registerTagSpacesButtons */

let htmlEditor;
// true while a file is loaded into the editor, so this is not reported as an edit
let isLoading = false;
let currentFilePath;

// Sanitize untrusted HTML before it is inserted into the live DOM (on load) or
// written back to disk (on save). A regex `<script>` strip is NOT enough — it
// leaves inline event handlers (e.g. `<img onerror=...>`), which execute under
// the extension CSP's `script-src 'unsafe-inline'`. DOMPurify removes scripts,
// event handlers and javascript: URLs while keeping the data-* web-clip metadata
// and media tags. Fragment mode (no WHOLE_DOCUMENT) so the result can be
// appended directly. base64 `data:image` sources are preserved by DOMPurify's
// default data-URI handling for img/video/source.
function sanitizeEditorHtml(htmlFragment) {
  if (typeof DOMPurify !== 'undefined' && DOMPurify.sanitize) {
    return DOMPurify.sanitize(htmlFragment, {
      ADD_ATTR: [
        'target',
        'data-sourceurl',
        'data-screenshot',
        'data-scrappedon',
        'data-createdon',
        'data-createdwith',
      ],
      ADD_TAGS: ['video', 'audio', 'source'],
      // DOMPurify's default protocols plus ts: and file:, otherwise the href of
      // TagSpaces links is removed
      ALLOWED_URI_REGEXP:
        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix|ts|file):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
      // Keeps a <style> which is the first element of the content
      FORCE_BODY: true,
    });
  }
  // Fallback if DOMPurify failed to load: strip scripts AND inline handlers.
  return htmlFragment
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

// Maps the locales of TagSpaces to the ones supported by Jodit
function getEditorLanguage() {
  const locale = (getParameterByName('locale') || 'en')
    .toLowerCase()
    .replace('-', '_');
  const aliases = {
    nb: 'no',
    uk: 'ua',
    cs: 'cs_cz',
    pt: 'pt_br',
    zh: 'zh_cn',
    zh_hant: 'zh_tw',
    zh_hk: 'zh_tw',
  };
  const lang = locale.split('_')[0];
  return (
    [aliases[locale], locale, aliases[lang], lang].find(
      (l) => l && Jodit.lang[l],
    ) || 'en'
  );
}

function escapeText(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r?\n/g, '<br>');
}

function insertImageFile(editor, file) {
  const reader = new FileReader();
  reader.onload = () => {
    const img = editor.createInside.element('img');
    img.src = reader.result;
    editor.s.insertNode(img);
  };
  reader.readAsDataURL(file);
}

function registerShortcuts(editor) {
  const add = (keys, command, value) => {
    const name = 'ts' + command + (value || '');
    editor.registerCommand(name, {
      exec: () => {
        editor.execCommand(command, false, value);
        return false;
      },
      hotkeys: keys.flatMap((key) => ['ctrl+' + key, 'cmd+' + key]),
    });
  };
  add(['0'], 'formatBlock', 'p');
  ['1', '2', '3', '4', '5', '6'].forEach((level) =>
    add([level], 'formatBlock', 'h' + level),
  );
  add(['shift+l'], 'justifyLeft');
  add(['shift+e'], 'justifyCenter');
  add(['shift+r'], 'justifyRight');
  add(['shift+j'], 'justifyFull');
  add(['enter'], 'insertHorizontalRule');
  add(['\\'], 'removeFormat');
}

function initEditor() {
  registerTagSpacesButtons();

  const buttons = [
    'tsCheckbox',
    'tsToggleCheckboxes',
    '|',
    'undo',
    'redo',
    '|',
    'paragraph',
    'brush',
    'bold',
    'italic',
    'underline',
    '|',
    'superscript',
    'subscript',
    'strikethrough',
    'eraser',
    '|',
    'font',
    'fontsize',
    'lineHeight',
    '|',
    'ul',
    'ol',
    'align',
    'outdent',
    'indent',
    '|',
    'table',
    'link',
    'tsLink',
    'image',
    'hr',
    '|',
    'find',
    'source',
  ];
  const buttonsSmall = [
    'tsCheckbox',
    'tsToggleCheckboxes',
    'undo',
    'redo',
    'brush',
    'paragraph',
    'ul',
    'ol',
    'align',
    'bold',
    'italic',
    'underline',
    'fontsize',
    'image',
    'link',
    'tsLink',
    'hr',
    'table',
  ];

  const element = document.createElement('textarea');
  document.getElementById('documentContent').appendChild(element);

  htmlEditor = Jodit.make(element, {
    height: '100%',
    theme: getParameterByName('theme') === 'dark' ? 'dark' : 'default',
    language: getEditorLanguage(),
    autofocus: true,
    showCharsCounter: false,
    showWordsCounter: false,
    showXPathInStatusbar: false,
    buttons,
    buttonsMD: buttons,
    buttonsSM: buttonsSmall,
    buttonsXS: buttonsSmall,
    // Keep the markup of the opened file as it is, only the sanitizing is needed
    cleanHTML: {
      sanitizer: sanitizeEditorHtml,
      removeEmptyElements: false,
      fillEmptyParagraph: false,
      singleQuotesInFontFamily: false,
      replaceNBSP: false,
      replaceOldTags: false,
      denyTags: false,
      safeLinksTarget: false,
      sandboxIframesInContent: false,
      convertUnsafeEmbeds: false,
    },
    disablePlugins: [
      'wrap-nodes',
      'iframe',
      'video',
      'drag-and-drop',
      'drag-and-drop-element',
      'speech-recognize',
      'ai-assistant',
      'powered-by-jodit',
    ],
    // The default ace editor and the beautifier are loaded from a CDN
    sourceEditor: 'area',
    beautifyHTML: false,
    // blob: images are blocked by the CSP
    imageProcessor: { replaceDataURIToBlobIdInView: false },
    enableDragAndDropFileToEditor: false,
    uploader: { insertImageAsBase64URI: true },
    imageDefaultWidth: null, // keep the original size
    link: { modeClassName: false, noFollowCheckbox: false },
    askBeforePasteHTML: false,
    askBeforePasteFromWord: false,
    defaultActionOnPasteFromWord: 'insert_as_text', // clean up the Word markup
  });

  // Inserted HTML (clipboard, dialogs) is parsed by Jodit in the live document
  // and does not pass the sanitizer above, so sanitize it before that.
  const insertHTML = htmlEditor.s.insertHTML.bind(htmlEditor.s);
  htmlEditor.s.insertHTML = (html, ...args) =>
    insertHTML(
      typeof html === 'string' ? sanitizeEditorHtml(html) : html,
      ...args,
    );

  htmlEditor.e.on('beforePaste', (event) => {
    const data = event.clipboardData;
    const image =
      data &&
      !data.getData('text/html') &&
      [...data.files].find((file) => file.type.startsWith('image/'));
    if (image) {
      insertImageFile(htmlEditor, image);
      return false;
    }
  });
  // Plain text containing tags is pasted as text and not as HTML
  htmlEditor.e.on('processPaste', (event, text) => {
    const data = event.clipboardData;
    if (data && !data.getData('text/html')) {
      return escapeText(text);
    }
  });

  registerShortcuts(htmlEditor);

  htmlEditor.e.on('change', () => {
    if (!isLoading) {
      sendMessageToHost({ command: 'contentChangedInEditor', filepath: '' });
    }
  });
}

document.addEventListener(
  'keydown',
  (event) => {
    if (
      (event.ctrlKey || event.metaKey) &&
      !event.shiftKey &&
      event.key.toLowerCase() === 's' &&
      currentFilePath
    ) {
      event.stopPropagation();
      event.preventDefault();
      sendMessageToHost({ command: 'saveDocument', filepath: currentFilePath });
    }
  },
  true,
);

// The iframe of the host has no allow-forms permission, so the browser blocks
// the submitting of the forms in the dialogs of Jodit (link, image URL) without
// firing the submit event. Pressing Enter in a field also clicks the button.
document.addEventListener(
  'click',
  (event) => {
    const button = event.target.closest('button[type="submit"]');
    if (button && button.form) {
      event.preventDefault();
      button.form.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    }
  },
  true,
);

function setCheckboxesDisabled(html, disabled) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const checkboxes = template.content.querySelectorAll('.tsCheckBox');
  if (checkboxes.length === 0) {
    return html;
  }
  checkboxes.forEach((checkbox) => {
    if (disabled) {
      checkbox.setAttribute('disabled', 'disabled');
    } else {
      checkbox.removeAttribute('disabled');
    }
  });
  return template.innerHTML;
}

function getEditorValue() {
  if (htmlEditor.getRealMode() === Jodit.MODE_SOURCE) {
    // The source view is synchronized with a delay, so read it directly
    const source = htmlEditor.container.querySelector(
      'textarea.jodit-source__mirror',
    );
    if (source) {
      return source.value;
    }
  }
  return htmlEditor.value;
}

let currentContent;

const bodyRegex = /<body[^>]*>([^]*)<\/body>/i;

// Returns the opening body tag of the current file with its attributes, such as
// class, style or the data-* metadata of the web clips
function getBodyTag() {
  const [tag] = currentContent.match(/<body[^>]*>/i) || ['<body>'];
  const { body } = new DOMParser().parseFromString(tag, 'text/html');
  // The sanitizer drops the body tag, so its attributes are moved to a div
  const div = sanitizeEditorHtml(
    body.outerHTML.replace(/^<body/, '<div').replace(/<\/body>$/, '</div>'),
  );
  return div.replace(/^<div/, '<body').replace(/<\/div>$/, '');
}

function getContent() {
  // console.log('Getting text content from editor.');
  const content = setCheckboxesDisabled(getEditorValue(), true);

  // Clean content

  // Sanitize before persisting so injected handlers never reach disk.
  let cleanedContent = sanitizeEditorHtml(content);

  // saving all images as png in base64 format
  let match;
  const urls = [];
  let imgUrl = '';
  const rex = /<img.*?src="([^">]*\/([^">]*?))".*?>/g;

  while ((match = rex.exec(cleanedContent))) {
    imgUrl = match[1];
    // console.log('URLs: ' + imgUrl);
    if (imgUrl.indexOf('data:image') === 0) {
      // Ignore data url
    } else {
      urls.push([imgUrl, getBase64Image(imgUrl)]);
    }
  }

  urls.forEach((dataURLObject) => {
    if (dataURLObject[1].length > 7) {
      cleanedContent = cleanedContent
        .split(dataURLObject[0])
        .join(dataURLObject[1]);
    }
    return true;
    // console.log(dataURLObject[0]+" - "+dataURLObject[1]);
  });
  // end saving all images

  cleanedContent = `${getBodyTag()}
      ${cleanedContent}
    </body>`;

  if (bodyRegex.test(currentContent)) {
    // as a function, because $& and similar have a meaning in a string
    return currentContent.replace(bodyRegex, () => cleanedContent);
  }
  return cleanedContent;
}

function setContent(content, filePath) {
  currentContent = content || '';
  currentFilePath = filePath;

  let cleanedContent;
  const bodyMatch = currentContent.match(bodyRegex);
  const bodyContent = bodyMatch ? bodyMatch[1] : currentContent;

  // Sanitize untrusted file content before it ever touches the live DOM.
  cleanedContent = sanitizeEditorHtml(bodyContent);

  // saving all images as png in base64 format
  let match;
  const urls = [];
  let imgUrl = '';
  const rex = /<img.*?src="([^">]*\/([^">]*?))".*?>/g;

  while ((match = rex.exec(cleanedContent))) {
    imgUrl = match[1];
    // console.log('URLs: ' + imgUrl);
    if (imgUrl.indexOf('data:image') === 0) {
      // Ignore data url
    } else {
      urls.push([imgUrl, getBase64Image(imgUrl)]);
    }
  }

  urls.forEach((dataURLObject) => {
    if (dataURLObject[1].length > 7) {
      cleanedContent = cleanedContent
        .split(dataURLObject[0])
        .join(dataURLObject[1]);
    }
    // console.log(dataURLObject[0]+' - '+dataURLObject[1]);
  });
  // end saving all images

  cleanedContent = setCheckboxesDisabled(cleanedContent, false);

  if (!htmlEditor) {
    initEditor();
  }
  isLoading = true;
  htmlEditor.value = cleanedContent;
  // Undo should not go back to the state before the file was loaded
  htmlEditor.history.clear();
  isLoading = false;
}
