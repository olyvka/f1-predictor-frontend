import { parseAnswer } from "./formatAnswer";
import { t } from "../../i18n";

function Inline({ parts }) {
  return parts.map((p, i) =>
    p.bold ? (
      <strong key={i} className="font-semibold text-(--color-text)">
        {p.text}
      </strong>
    ) : p.italic ? (
      <em key={i}>{p.text}</em>
    ) : (
      <span key={i}>{p.text}</span>
    )
  );
}

function AnswerText({ text }) {
  return (
    <div className="flex flex-col gap-2">
      {parseAnswer(text).map((block, i) => {
        if (block.type === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={i} className={`flex flex-col gap-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"}`}>
              {block.items.map((item, j) => (
                <li key={j} className="marker:text-(--color-text-dim)">
                  <Inline parts={item} />
                </li>
              ))}
            </List>
          );
        }
        return (
          <p key={i}>
            <Inline parts={block.parts} />
          </p>
        );
      })}
    </div>
  );
}

// Одна репліка: питання користувача праворуч, відповідь асистента ліворуч
// з джерелами (посилання відкриваються в новій вкладці).
export default function ChatMessage({ message }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg rounded-br-sm bg-(--color-accent)/15 border border-(--color-accent)/30 px-3 py-2 text-sm text-(--color-text)">
          {message.text}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 max-w-[95%]">
      <div className="rounded-lg rounded-bl-sm bg-(--color-surface-2) border border-(--color-line) px-3 py-2 text-sm leading-relaxed text-(--color-text) break-words">
        <AnswerText text={message.text} />
      </div>
      {message.sources?.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pl-1">
          <span className="text-[10px] uppercase tracking-widest text-(--color-text-dim)">{t("chat.sources")}</span>
          {message.sources.map((s) => (
            <a
              key={s.url}
              href={s.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] px-2 py-0.5 rounded-full border border-(--color-line) text-(--color-text-dim) hover:text-(--color-text) hover:border-(--color-accent) transition-colors"
            >
              {s.title}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
