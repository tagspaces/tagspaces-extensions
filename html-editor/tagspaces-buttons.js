/* Copyright (c) 2013-present The TagSpaces Authors.
 * Use of this source code is governed by the MIT license which can be found in the LICENSE.txt file. */

/* globals Jodit getParameterByName sendMessageToHost */

let filePickerReplyHandler;

// Writes the state of the checkbox in its attribute, so that it gets saved
function setChecked(checkbox, checked) {
  checkbox.checked = checked;
  if (checked) {
    checkbox.setAttribute('checked', 'checked');
  } else {
    checkbox.removeAttribute('checked');
  }
}

function insertCheckbox(editor) {
  editor.s.insertHTML('<input type="checkbox" class="tsCheckBox">&nbsp;');
}

function toggleCheckboxes(editor) {
  const checkboxes = [...editor.editor.querySelectorAll('.tsCheckBox')];
  const checked = checkboxes.some((checkbox) => !checkbox.checked);
  checkboxes.forEach((checkbox) => setChecked(checkbox, checked));
  editor.synchronizeValues();
}

/**
 * Inserts a TagSpaces link by asking the host to open the FilePicker dialog
 * via the `requestFilePicker` postMessage protocol. The host replies with
 * either `{ link, linkType, label, ... }` or `{ cancelled: true }`. On success
 * `<a href="link">label</a>` replaces the current selection.
 */
function insertTagSpacesLink(editor) {
  // The dialog of the host steals the focus, so remember the selection
  const range = editor.s.range.cloneRange();
  const selectedText = range.toString().trim();
  const eventID = getParameterByName('eventID');

  if (filePickerReplyHandler) {
    window.removeEventListener('message', filePickerReplyHandler);
  }
  filePickerReplyHandler = ({ data }) => {
    // Other messages from the host don't have an eventID with a link or
    // cancelled property
    if (
      !data ||
      typeof data !== 'object' ||
      data.eventID !== eventID ||
      (typeof data.link !== 'string' && data.cancelled !== true)
    ) {
      return;
    }
    window.removeEventListener('message', filePickerReplyHandler);
    filePickerReplyHandler = undefined;
    if (data.cancelled) {
      return;
    }

    const anchor = editor.createInside.element('a');
    anchor.setAttribute('href', data.link);
    anchor.textContent =
      (typeof data.label === 'string' && data.label.trim()) ||
      selectedText ||
      data.name ||
      data.link;

    editor.s.focus();
    editor.s.selectRange(range);
    // As string, so that it is sanitized like any other inserted content
    editor.s.insertHTML(anchor.outerHTML);
  };
  window.addEventListener('message', filePickerReplyHandler);

  const options = { mode: 'any', showLabelField: true };
  if (selectedText) {
    options.initialLabel = selectedText;
  }
  sendMessageToHost({ command: 'requestFilePicker', options });
}

function registerTagSpacesButtons() {
  const { Icon } = Jodit.modules;
  Icon.set(
    'tsCheckbox',
    '<svg viewBox="0 0 16 16"><path d="M12.736 3.97a.733.733 0 0 1 1.047 0c.286.289.29.756.01 1.05L7.88 12.01a.733.733 0 0 1-1.065.02L3.217 8.384a.757.757 0 0 1 0-1.06.733.733 0 0 1 1.047 0l3.052 3.093 5.4-6.425a.247.247 0 0 1 .02-.022Z"/></svg>',
  );
  Icon.set(
    'tsToggleCheckboxes',
    '<svg viewBox="0 0 16 16"><path d="M2 0a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2H2zm10.03 4.97a.75.75 0 0 1 .011 1.05l-3.992 4.99a.75.75 0 0 1-1.08.02L4.324 8.384a.75.75 0 1 1 1.06-1.06l2.094 2.093 3.473-4.425a.75.75 0 0 1 1.08-.022z"/></svg>',
  );
  Icon.set(
    'tsLink',
    '<svg viewBox="0 0 24 24"><path d="M8 11h8v2H8zm12.1 1H22c0-2.76-2.24-5-5-5h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1M19 12h-2v3h-3v2h3v3h2v-3h3v-2h-3z"/></svg>',
  );

  const { controls } = Jodit.defaultOptions;
  controls.tsCheckbox = {
    tooltip: 'Add Checkbox (To-do)',
    exec: insertCheckbox,
  };
  controls.tsToggleCheckboxes = {
    tooltip: 'Toggle All Checkboxes (To-dos)',
    exec: toggleCheckboxes,
  };
  controls.tsLink = {
    tooltip: 'Insert TagSpaces link',
    exec: insertTagSpacesLink,
  };

  Jodit.plugins.add('tsCheckboxes', (editor) => {
    editor.e.on('click', ({ target }) => {
      if (target.matches && target.matches('input[type="checkbox"]')) {
        setChecked(target, target.checked);
        editor.synchronizeValues();
      }
    });
  });
}
