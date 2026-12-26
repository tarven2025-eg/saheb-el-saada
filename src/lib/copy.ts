/** Copies text. Some browsers (inside Facebook or WhatsApp, or without the permission) refuse the clipboard: then the old way is tried. Says whether it worked. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the old way */ }
  const t = document.createElement('textarea');
  t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;opacity:0';
  // inside an open window: it keeps the focus to itself
  (document.querySelector('[role=dialog]') ?? document.body).appendChild(t);
  t.select(); t.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { /* refused too */ }
  t.remove();
  return ok;
}
export const COPIED = 'اتنسخ', COPY_BY_HAND = 'المتصفح منع النسخ. دوس مطوّل على اللينك وانسخه.';
