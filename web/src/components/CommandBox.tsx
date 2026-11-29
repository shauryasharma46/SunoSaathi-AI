import { forwardRef, useState, type FormEvent } from "react";
import { useLang } from "../i18n";
import { MAX_INPUT_LENGTH } from "../engine";

interface Props {
  onSubmit: (text: string) => void;
}

/** Text input: always available, the fallback for every voice feature. */
export const CommandBox = forwardRef<HTMLInputElement, Props>(function CommandBox({ onSubmit }, ref) {
  const { t } = useLang();
  const [value, setValue] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = value.trim();
    if (!text) return;
    onSubmit(text);
    setValue("");
  };

  return (
    <form className="flex flex-col gap-2" onSubmit={submit}>
      <label htmlFor="command" className="text-lg font-semibold">
        {t.input.label}
      </label>
      {/* At large text sizes the Send button wraps below instead of squeezing the box. */}
      <div className="flex flex-wrap gap-2">
        <input
          ref={ref}
          id="command"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={MAX_INPUT_LENGTH}
          placeholder={t.input.placeholder}
          autoComplete="off"
          enterKeyHint="send"
          className="min-h-[3.5rem] min-w-0 flex-[1_1_12rem] rounded-2xl bg-surface px-4 text-lg ring-2 ring-muted placeholder:text-muted"
        />
        <button type="submit" className="min-h-[3.5rem] grow rounded-2xl bg-brand px-5 text-lg font-semibold text-brand-ink">
          {t.input.send}
        </button>
      </div>
    </form>
  );
});
