import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const source = readFileSync(new URL('../js/script.js', import.meta.url), 'utf8');

function keyboard(clipboard) {
  const input = {
    value: '',
    focus() { this.focused = true; },
    select() { this.selected = this.value; },
  };
  const status = {};
  const button = {
    addEventListener(event, callback) {
      assert.equal(event, 'click');
      this.click = callback;
    },
  };
  const elements = {
    'button#caps': button,
    'textarea#area': input,
    '.wpavk-copy-status': status,
  };
  const root = { querySelector: selector => elements[selector] };
  const document = { querySelectorAll: selector => selector === '#wpvrk_keyboard_main_wrapper' ? [root] : [] };
  const jQuery = Object.assign(ready => ready(), { noConflict() {} });
  runInNewContext(source, { document, jQuery, navigator: { clipboard } });
  return { input, button, status };
}

test('Copy reads the current text, including Arabic and line breaks', async () => {
  const writes = [];
  const { input, button, status } = keyboard({ writeText: async text => writes.push(text) });
  input.value = 'مرحبا';
  await button.click();
  input.value += '\nDubai';
  await button.click();
  assert.deepEqual(writes, ['مرحبا', 'مرحبا\nDubai']);
  assert.match(status.textContent, /Copied/);
});

test('an empty field leaves the clipboard alone', async () => {
  let written = false;
  const { input, button, status } = keyboard({ writeText() { written = true; } });
  await button.click();
  assert.equal(written, false);
  assert.equal(input.focused, true);
  assert.match(status.textContent, /Type/);
});

for (const [reason, clipboard] of [
  ['unavailable', undefined],
  ['denied', { async writeText() { throw new Error('Denied'); } }],
]) {
  test(`selects text for manual copying when clipboard access is ${reason}`, async () => {
    const { input, button, status } = keyboard(clipboard);
    input.value = 'شكرا';
    await button.click();
    assert.equal(input.selected, input.value);
    assert.match(status.textContent, /Text selected/);
  });
}
