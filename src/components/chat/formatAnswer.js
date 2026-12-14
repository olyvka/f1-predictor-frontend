// Відповідь моделі приходить у спрощеному Markdown: абзаци, списки "* " /
// "- " / "1. ", **жирний** і *курсив*, іноді заголовки "###". Розбираємо
// лише це в структуру, яку рендерить ChatMessage, без бібліотеки й без
// вставки HTML (React сам екранує текст).

// "**VSC** на *28* колі" -> [{text:"VSC", bold:true}, {text:" на "}, {text:"28", italic:true}, {text:" колі"}]
export function parseInline(text) {
  const parts = [];
  const re = /\*\*([^*]+)\*\*|\*([^*\s][^*]*?)\*/g;
  let last = 0;
  let m;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], italic: true });
    last = re.lastIndex;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

// Текст -> [{type: "paragraph", parts} | {type: "list", ordered, items: [parts]}].
// Рядки одного абзацу склеюються, порожній рядок починає новий абзац.
export function parseAnswer(text) {
  const blocks = [];
  let paragraph = null;
  let list = null;

  for (const raw of String(text ?? "").split("\n")) {
    const line = raw.trim();
    const bullet = line.match(/^[*\-•]\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    const heading = line.match(/^#{1,6}\s+(.+)$/);

    if (bullet || numbered) {
      paragraph = null;
      const ordered = Boolean(numbered);
      if (!list || list.ordered !== ordered) {
        list = { type: "list", ordered, items: [] };
        blocks.push(list);
      }
      list.items.push(parseInline((bullet || numbered)[1]));
      continue;
    }
    list = null;

    if (!line) {
      paragraph = null;
      continue;
    }
    if (heading) {
      paragraph = null;
      blocks.push({ type: "paragraph", parts: [{ text: heading[1].replace(/\*\*/g, ""), bold: true }] });
      continue;
    }
    if (paragraph) {
      paragraph.parts.push({ text: " " }, ...parseInline(line));
    } else {
      paragraph = { type: "paragraph", parts: parseInline(line) };
      blocks.push(paragraph);
    }
  }
  return blocks;
}
