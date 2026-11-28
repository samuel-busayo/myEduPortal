interface QuestionTileNavigatorProps {
  questions: Array<{ id: string }>;
  currentIndex: number;
  answers: Record<string, string>;
  onSelect: (index: number) => void;
  className?: string;
}

/**
 * Responsive multi-row question number grid/flex-wrap navigator.
 * Always wraps cleanly across rows so every question tile remains visible
 * without requiring horizontal side scrolling regardless of question count.
 */
export function QuestionTileNavigator({
  questions,
  currentIndex,
  answers,
  onSelect,
  className = "",
}: QuestionTileNavigatorProps) {
  return (
    <nav
      aria-label="Question navigator"
      className={`flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 py-2.5 sm:pb-4 border-b border-slate-100 ${className}`}
    >
      {questions.map((q, idx) => {
        const isCurrent = currentIndex === idx;
        const isAnswered = Boolean(answers[q.id]);

        return (
          <button
            key={q.id || idx}
            type="button"
            onClick={() => onSelect(idx)}
            aria-label={`Question ${idx + 1}`}
            aria-current={isCurrent ? "step" : undefined}
            className={`min-w-[2rem] h-8 sm:min-w-[2.25rem] sm:h-9 px-1.5 rounded-lg text-[11px] font-black tabular-nums transition-all cursor-pointer ${
              isCurrent
                ? "bg-primary text-white scale-105 ring-2 ring-primary/25 shadow-md"
                : isAnswered
                ? "bg-emerald-500 text-white hover:bg-emerald-600"
                : "bg-white border border-slate-200 text-slate-500 hover:border-primary/50 hover:text-primary"
            }`}
          >
            {idx + 1}
          </button>
        );
      })}
    </nav>
  );
}

