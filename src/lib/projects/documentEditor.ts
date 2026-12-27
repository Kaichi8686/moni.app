/** ドキュメント本文の入力補助。見出し・箇条書きの開始と、書き足す位置を扱う。 */

function blockText(block: Element): string {
  return (block.textContent ?? "").replace(/\u00a0/g, " ").replace(/\u200b/g, "").trim();
}

function closestBlock(node: Node | null, editor: HTMLElement): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== editor) {
    if (current instanceof HTMLElement && /^(P|DIV|H1|H2|H3|LI)$/.test(current.tagName)) return current;
    current = current.parentNode;
  }
  return null;
}

function placeCaretAtStart(block: HTMLElement) {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  const br = block.querySelector("br");
  if (br) range.setStartBefore(br);
  else {
    range.selectNodeContents(block);
    range.collapse(true);
  }
  sel.removeAllRanges();
  sel.addRange(range);
}

/** 行頭の「- 」「1. 」「# 」を、箇条書きや見出しに変える */
export function applyDocumentMarkdownShortcut(editor: HTMLElement): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
  const block = closestBlock(sel.anchorNode, editor);
  if (!block || block.tagName === "LI") return false;
  const text = blockText(block);
  const bullet = text === "-" || text === "*" || text === "・";
  const numbered = text === "1." || text === "1．";
  const heading = /^(#{1,3})$/.exec(text);
  if (!bullet && !numbered && !heading) return false;

  block.removeAttribute("data-doc-hint");

  if (heading) {
    const next = document.createElement(`h${heading[1].length}`);
    next.innerHTML = "<br />";
    block.replaceWith(next);
    placeCaretAtStart(next);
    return true;
  }

  const list = document.createElement(bullet ? "ul" : "ol");
  const item = document.createElement("li");
  item.innerHTML = "<br />";
  list.appendChild(item);
  block.replaceWith(list);
  placeCaretAtStart(item);
  return true;
}

/** 本文の下の余白を押したとき、最後の行の続きから書けるようにする */
export function placeCaretForContinuedWriting(editor: HTMLElement, clientY: number): boolean {
  const last = editor.lastElementChild;
  if (!(last instanceof HTMLElement)) return false;
  if (clientY <= last.getBoundingClientRect().bottom + 4) return false;

  const emptyLast =
    (last.tagName === "P" || last.tagName === "DIV") &&
    !blockText(last) &&
    !last.querySelector("img");
  if (!emptyLast) {
    const paragraph = document.createElement("p");
    paragraph.innerHTML = "<br />";
    editor.appendChild(paragraph);
    placeCaretAtStart(paragraph);
    return true;
  }
  placeCaretAtStart(last);
  return true;
}

export function firstWritableBlock(editor: HTMLElement): HTMLElement | null {
  const blocks = editor.querySelectorAll("p, li");
  for (const block of blocks) {
    if (!(block instanceof HTMLElement)) continue;
    if (blockText(block) || block.querySelector("img")) continue;
    return block;
  }
  return null;
}
