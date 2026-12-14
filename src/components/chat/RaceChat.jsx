import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api/client";
import { useElapsed } from "../../hooks/useElapsed";
import { t } from "../../i18n";
import ChatMessage from "./ChatMessage";

const MAX_QUESTION = 500; // ліміт бекенду (ChatRequest.question)
const HISTORY_TURNS = 8; // скільки попередніх реплік іде моделі як контекст

// Швидкі питання: на чипі коротка назва, а моделі йде повне питання. Набір
// універсальний — має сенс для будь-якої гонки, навіть без сейфті-карів.
// Для практик чипів немає: у Вікіпедії їх майже не описують.
const RACE_CHIPS = [
  { label: "chat.chip.summary", ask: "chat.ask.summary" },
  { label: "chat.chip.keyMoments", ask: "chat.ask.keyMoments" },
  { label: "chat.chip.strategy", ask: "chat.ask.strategy" },
  { label: "chat.chip.incidents", ask: "chat.ask.incidents" },
];
const SPRINT_CHIPS = [{ label: "chat.chip.sprintSummary", ask: "chat.ask.sprintSummary" }, ...RACE_CHIPS.slice(1)];
const QUALIFYING_CHIPS = [
  { label: "chat.chip.qualiSummary", ask: "chat.ask.qualiSummary" },
  { label: "chat.chip.incidents", ask: "chat.ask.qualiIncidents" },
];

function chipsFor(session) {
  if (session === "R") return RACE_CHIPS;
  if (session === "S") return SPRINT_CHIPS;
  if (session === "Q" || session === "SQ") return QUALIFYING_CHIPS;
  return [];
}

// Розмова живе в sessionStorage окремо для кожного етапу: перемикання
// вкладок сесій чи перезавантаження сторінки її не губить, а новий етап
// починається з чистого аркуша. Сховище може бути недоступне (приватний
// режим) — тоді розмова просто живе до закриття панелі.
function storageKey(year, round) {
  return `race-chat:${year}-${round}`;
}
function loadMessages(year, round) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey(year, round)) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}
function saveMessages(year, round, messages) {
  try {
    sessionStorage.setItem(storageKey(year, round), JSON.stringify(messages));
  } catch {
    /* немає доступу до сховища */
  }
}

function ChatIcon({ className }) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      <path
        d="M4 4.5h12a1.5 1.5 0 0 1 1.5 1.5v6.5A1.5 1.5 0 0 1 16 14H9l-3.5 3v-3H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M6.5 8.5h7M6.5 11h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function Thinking() {
  const elapsed = useElapsed(true);
  return (
    <div role="status" className="flex items-center gap-2 text-xs text-(--color-text-dim) pl-1">
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-(--color-accent) animate-pulse"
            style={{ animationDelay: `${i * 0.2}s` }}
          />
        ))}
      </span>
      <span>{t("chat.thinking")}</span>
      <span className="font-mono-data tabular">{t("units.seconds", { value: elapsed })}</span>
    </div>
  );
}

// Кнопка «Запитати про гонку» і панель чату для сторінок етапу. Питання
// йдуть на бекенд (/api/chat) разом із year/round/session сторінки — модель
// сама дістає race control, піт-стопи, шини й звіт Вікіпедії.
//
// Рендерити з key={`${year}-${round}`}: новий етап — новий екземпляр зі
// своєю розмовою, а відповідь на питання про попередній етап, що прийде
// пізніше, потрапить у вже знятий компонент і нікуди не запишеться.
export default function RaceChat({ year, round, session = "R", eventName, sessionName }) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => loadMessages(year, round));
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(null); // {message, question, history}

  const inputRef = useRef(null);
  const endRef = useRef(null);

  useEffect(() => {
    saveMessages(year, round, messages);
  }, [year, round, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, pending, failed, open]);

  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = useCallback(
    (question, history) => {
      setPending(true);
      setFailed(null);
      api
        .askRace({ question, year, round, session, history })
        .then((res) => {
          setMessages((prev) => [...prev, { role: "assistant", text: res.answer, sources: res.sources || [] }]);
        })
        .catch((e) => setFailed({ message: e.message, question, history }))
        .finally(() => setPending(false));
    },
    [year, round, session]
  );

  const send = (text) => {
    const question = text.trim().slice(0, MAX_QUESTION);
    if (!question || pending) return;
    const history = messages.slice(-HISTORY_TURNS).map(({ role, text: body }) => ({ role, text: body }));
    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setInput("");
    ask(question, history);
  };

  const reset = () => {
    setMessages([]);
    setFailed(null);
    inputRef.current?.focus();
  };

  const chips = chipsFor(session);
  const context = [eventName || t("chart.roundN", { round }), sessionName || session].join(" · ");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-(--color-accent) text-white pl-3.5 pr-4 py-2.5 text-xs uppercase tracking-wide font-semibold shadow-lg shadow-black/40 hover:brightness-110 transition"
      >
        <ChatIcon className="w-5 h-5" />
        {t("chat.open")}
        {messages.length > 0 && (
          <span className="ml-0.5 min-w-5 h-5 px-1 rounded-full bg-white/20 text-[11px] font-mono-data flex items-center justify-center">
            {messages.filter((m) => m.role === "assistant").length}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      role="dialog"
      aria-label={t("chat.title")}
      className="fixed z-40 inset-0 sm:inset-auto sm:bottom-4 sm:right-4 sm:w-[400px] sm:h-[min(640px,calc(100vh-6rem))] flex flex-col bg-(--color-surface) sm:rounded-xl border border-(--color-line) shadow-2xl shadow-black/60"
    >
      <header className="flex items-start gap-3 px-4 py-3 border-b border-(--color-line)">
        <ChatIcon className="w-5 h-5 mt-0.5 shrink-0 text-(--color-accent)" />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-bold uppercase tracking-wide">{t("chat.title")}</h2>
          <p className="text-xs text-(--color-text-dim) truncate">{context}</p>
        </div>
        {messages.length > 0 && (
          <button
            type="button"
            onClick={reset}
            disabled={pending}
            className="text-[11px] uppercase tracking-wide font-semibold px-2 py-1 rounded-md text-(--color-text-dim) hover:text-(--color-text) hover:bg-(--color-surface-2) disabled:opacity-40"
          >
            {t("chat.reset")}
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("chat.close")}
          className="w-7 h-7 -mr-1 shrink-0 flex items-center justify-center rounded-md text-(--color-text-dim) hover:text-(--color-text) hover:bg-(--color-surface-2)"
        >
          <svg viewBox="0 0 12 12" className="w-3 h-3" aria-hidden="true">
            <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3" aria-live="polite">
        {messages.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-(--color-text-dim) leading-relaxed">{t("chat.intro")}</p>
            {chips.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {chips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => send(t(chip.ask))}
                    disabled={pending}
                    title={t(chip.ask)}
                    className="text-xs font-semibold px-3 py-1.5 rounded-full border border-(--color-line) bg-(--color-surface-2) text-(--color-text) hover:border-(--color-accent) hover:text-(--color-accent) transition-colors disabled:opacity-50"
                  >
                    {t(chip.label)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {messages.map((m, i) => (
          <ChatMessage key={i} message={m} />
        ))}

        {pending && <Thinking />}

        {failed && (
          <div
            className="flex items-start justify-between gap-3 rounded-md border border-(--color-line) bg-(--color-surface-2) px-3 py-2"
            style={{ borderLeft: "3px solid var(--color-danger)" }}
          >
            <p className="text-xs text-(--color-text)">{failed.message}</p>
            <button
              type="button"
              onClick={() => ask(failed.question, failed.history)}
              className="shrink-0 text-[11px] uppercase tracking-wide font-semibold px-2 py-1 rounded-md border border-(--color-line) text-(--color-text-dim) hover:text-(--color-text) hover:border-(--color-danger)"
            >
              {t("error.retry")}
            </button>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-(--color-line) px-3 pt-3 pb-2 flex flex-col gap-1.5"
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value.slice(0, MAX_QUESTION))}
            onKeyDown={(e) => {
              // Enter — надіслати, Shift+Enter — новий рядок.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            maxLength={MAX_QUESTION}
            placeholder={t("chat.placeholder")}
            aria-label={t("chat.placeholder")}
            className="flex-1 resize-none rounded-md border border-(--color-line) bg-(--color-bg) px-3 py-2 text-sm text-(--color-text) placeholder:text-(--color-text-dim) focus:outline-none focus:border-(--color-accent)"
          />
          <button
            type="submit"
            disabled={pending || !input.trim()}
            className="h-9 px-3 rounded-md bg-(--color-accent) text-white text-xs uppercase tracking-wide font-semibold disabled:opacity-40 hover:brightness-110 transition"
          >
            {t("chat.send")}
          </button>
        </div>
        <div className="flex items-start justify-between gap-3">
          <p className="text-[10px] leading-snug text-(--color-text-dim)">{t("chat.disclaimer")}</p>
          {input.length > MAX_QUESTION * 0.8 && (
            <span className="text-[10px] font-mono-data text-(--color-text-dim) shrink-0">
              {input.length}/{MAX_QUESTION}
            </span>
          )}
        </div>
      </form>
    </section>
  );
}
