/**
 * True when the keyboard event should go to a normal form field / editor,
 * not global shortcuts (POS, calculator hotkeys, etc.).
 */
export function isKeyboardEventFromEditableField(e: KeyboardEvent): boolean {
  const t = e.target;
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  const name = t.tagName;
  if (name === "INPUT" || name === "TEXTAREA" || name === "SELECT") return true;
  if (t.closest('[contenteditable="true"]')) return true;
  return false;
}
