import { useElapsed } from "../../hooks/useElapsed";
import { t } from "../../i18n";

// Skeleton у формі майбутнього контенту + рядок статусу під ним. Сам
// skeleton показує, ЩО з'явиться, а рядок статусу лишає те, заради чого
// лоудер колись зробили «помітним»: підпис, що саме вантажиться, і лічильник
// секунд, щоб було видно, що запит живий. Перший запит по (year, round,
// session) без кешу на бекенді може тривати до 2 хвилин (таймаут запиту),
// тож підказки з'являються на 6с/20с/45с замість мовчазного очікування.
//
// variant: "page" (типова сторінка), "table", "charts", "tabs", "list",
// "profile". Блоки skeleton приховані від скрінрідерів, озвучується лише
// рядок статусу (role="status").
export default function Loader({ label = t("common.loading"), variant = "page", rows }) {
  const Shape = SHAPES[variant] || SHAPES.page;
  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true">
        <Shape rows={rows} />
      </div>
      <LoaderStatus label={label} />
    </div>
  );
}

function LoaderStatus({ label }) {
  const elapsed = useElapsed(true);

  let hint = null;
  if (elapsed >= 45) {
    hint = t("loader.hint45");
  } else if (elapsed >= 20) {
    hint = t("loader.hint20");
  } else if (elapsed >= 6) {
    hint = t("loader.hint6");
  }

  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-sm">
        <span
          className="w-3.5 h-3.5 shrink-0 rounded-full border-2 border-(--color-line) border-t-(--color-accent) animate-spin"
          aria-hidden="true"
        />
        <span className="text-(--color-text)">{label}</span>
        <span className="text-xs text-(--color-text-dim) font-mono-data tabular">
          {t("units.seconds", { value: elapsed })}
        </span>
      </div>
      {hint && <p className="text-xs text-(--color-text-dim) max-w-xl">{hint}</p>}
    </div>
  );
}

/** Один сірий блок, що пульсує. Розмір задається класами/стилем. */
export function Skel({ className = "", style }) {
  return <span className={`skel block ${className}`} style={style} />;
}

const box = "border border-(--color-line) rounded-md bg-(--color-surface)";

// Спільна сітка для шапки й рядків, щоб колонки skeleton-таблиці збігались.
const TABLE_GRID = { display: "grid", gridTemplateColumns: "1.5rem 3fr 2fr 1.2fr 1fr", columnGap: "1.5rem" };
// Ширина плашки в межах комірки, щоб рядки не виглядали однаковими «смугами».
const ROW_JITTER = [0, 12, 4, 18, 8, 14, 2, 10];

function TableShape({ rows = 8 }) {
  return (
    <div className={`${box} overflow-hidden`}>
      <div className="items-center px-4 py-2.5 border-b border-(--color-line) bg-(--color-surface-2)" style={TABLE_GRID}>
        {[100, 35, 45, 55, 60].map((w, i) => (
          <Skel key={i} className="h-2.5" style={{ width: `${w}%` }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => {
        const j = ROW_JITTER[r % ROW_JITTER.length];
        return (
          <div key={r} className="items-center px-4 py-3 border-b last:border-b-0 border-(--color-line)" style={TABLE_GRID}>
            {[100, 85 - j, 70, 60 - j / 2, 50].map((w, i) => (
              <Skel key={i} className="h-3" style={{ width: `${w}%` }} />
            ))}
          </div>
        );
      })}
    </div>
  );
}

function ChartBlock({ height = "16rem" }) {
  return (
    <div className="flex flex-col gap-2">
      <Skel className="h-2.5 w-40" />
      <div className={`${box} p-4 flex items-end gap-2`} style={{ height }}>
        {[55, 70, 45, 80, 60, 90, 50, 75, 65, 85, 40, 70].map((h, i) => (
          <Skel key={i} className="flex-1 rounded-sm" style={{ height: `${h}%` }} />
        ))}
      </div>
    </div>
  );
}

function ChartsShape() {
  return (
    <div className="flex flex-col gap-4">
      <ChartBlock />
      <ChartBlock height="12rem" />
    </div>
  );
}

function TabsShape() {
  return (
    <div className="flex flex-wrap gap-1 bg-(--color-surface) border border-(--color-line) rounded-full p-1 w-fit">
      {[5, 6, 4.5, 6.5, 5.5].map((w, i) => (
        <Skel key={i} className="h-7 rounded-full" style={{ width: `${w}rem` }} />
      ))}
    </div>
  );
}

function ListShape({ rows = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] items-start">
      <div className={`${box} lg:order-2 p-4 flex flex-col gap-3`}>
        <Skel className="h-2.5 w-24" />
        <Skel className="h-5 w-3/4" />
        <Skel className="h-3 w-1/2" />
        <Skel className="h-20 w-full" />
      </div>
      <div className={`${box} overflow-hidden min-w-0`}>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex items-center gap-4 px-4 py-3 border-b last:border-b-0 border-(--color-line)">
            <Skel className="h-3 w-6" />
            <Skel className="h-8 w-12 rounded-sm" />
            <div className="flex-1 flex flex-col gap-1.5">
              <Skel className="h-3" style={{ width: `${50 - ROW_JITTER[r % ROW_JITTER.length]}%` }} />
              <Skel className="h-2.5 w-1/4" />
            </div>
            <Skel className="h-3 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

function StatTiles({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="border border-(--color-line) rounded-md bg-(--color-surface-2) p-3 flex flex-col gap-2">
          <Skel className="h-2.5 w-2/3" />
          <Skel className="h-6 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function ProfileShape() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Skel className="w-16 h-16 rounded-full shrink-0" />
        <div className="flex flex-col gap-2 flex-1">
          <Skel className="h-6 w-56 max-w-full" />
          <Skel className="h-3 w-32" />
        </div>
      </div>
      <StatTiles />
      <ChartBlock />
    </div>
  );
}

function PageShape() {
  return (
    <div className="flex flex-col gap-5">
      <Skel className="h-6 w-64 max-w-full" />
      <StatTiles />
      <TableShape rows={5} />
    </div>
  );
}

const SHAPES = {
  page: PageShape,
  table: TableShape,
  charts: ChartsShape,
  tabs: TabsShape,
  list: ListShape,
  profile: ProfileShape,
};
