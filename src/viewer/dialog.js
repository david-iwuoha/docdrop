// Small in-app dialogs that replace the browser's confirm() and prompt() pop-ups.
// They match DocDrop's look, work with the keyboard, and never block the page.

let open = null;

/**
 * ask({ title, text, ok, cancel, danger, input, value, password })
 * Resolves to true/false, or to the typed text (or null) when `input` is set.
 */
export function ask({ title, text = '', ok = 'OK', cancel = 'Cancel', danger = false, input = false, value = '', password = false, placeholder = '' }) {
  open?.(null);
  return new Promise((resolve) => {
    const back = document.createElement('div');
    back.className = 'dd-dialog-back';
    back.innerHTML = `
      <div class="dd-dialog" role="dialog" aria-modal="true" aria-labelledby="dd-dialog-title">
        <h2 id="dd-dialog-title"></h2>
        <p class="dd-dialog-text"></p>
        <form>
          <input class="dd-dialog-input" autocomplete="off" spellcheck="false" hidden>
          <div class="dd-dialog-actions">
            <button type="button" class="dd-cancel"></button>
            <button type="submit" class="dd-ok"></button>
          </div>
        </form>
      </div>`;
    back.querySelector('h2').textContent = title;
    const p = back.querySelector('.dd-dialog-text');
    p.textContent = text;
    p.hidden = !text;
    const field = back.querySelector('.dd-dialog-input');
    const okBtn = back.querySelector('.dd-ok');
    const cancelBtn = back.querySelector('.dd-cancel');
    okBtn.textContent = ok;
    okBtn.classList.toggle('danger', danger);
    cancelBtn.textContent = cancel;
    cancelBtn.hidden = cancel === null;
    if (input) {
      field.hidden = false;
      field.type = password ? 'password' : 'text';
      field.value = value;
      field.placeholder = placeholder;
    }

    const previous = document.activeElement;
    const finish = (result) => {
      if (open !== finish) return;
      open = null;
      back.remove();
      document.removeEventListener('keydown', onKey, true);
      try { previous?.focus?.(); } catch { /* element gone */ }
      resolve(result);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(input ? null : false); }
      if (e.key === 'Tab') {
        // Keep focus inside the dialog.
        const items = [...back.querySelectorAll('input:not([hidden]), button:not([hidden])')];
        const i = items.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); items[items.length - 1].focus(); }
        else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
      }
    };
    open = finish;

    back.querySelector('form').onsubmit = (e) => { e.preventDefault(); finish(input ? field.value : true); };
    cancelBtn.onclick = () => finish(input ? null : false);
    back.addEventListener('mousedown', (e) => { if (e.target === back) finish(input ? null : false); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(back);
    (input ? field : danger ? cancelBtn : okBtn).focus();
    if (input) field.select();
  });
}
