"use client";

import { useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { QT_ADDRESSEE_OPTIONS } from "@/lib/quickTranslate/addressee";
import type { TranslateContext } from "@/lib/quickTranslate/types";

type Props = { value: TranslateContext; onChange: (next: TranslateContext) => void };

/** The listener decides the Vietnamese pronouns. Nothing changes until Apply context. */
export function RecipientPicker({ value, onChange }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState(value);
  const current = QT_ADDRESSEE_OPTIONS.find((option) => option.id === value)!;

  return (
    <div>
      <p className="text-sm font-semibold text-ink" id={`${id}-label`}>
        Who are you speaking to?
      </p>
      <button
        type="button"
        id={`${id}-value`}
        className="field mt-1 !flex items-center justify-between gap-2 text-left"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-describedby={`${id}-hint`}
        aria-haspopup="dialog"
        data-recipient={value}
        onClick={() => {
          setPicked(value);
          dialog.current?.showModal();
        }}
      >
        {current.label}
        <Icon name="right" size={18} className="shrink-0 text-ink/60" />
      </button>
      <p className="mt-1 text-xs text-ink/75" id={`${id}-hint`}>
        {current.hint}
      </p>

      <dialog
        ref={dialog}
        className="mx-auto my-0 h-dvh max-h-none w-full max-w-lg flex-col bg-cream p-0 text-ink backdrop:bg-ink/40 open:flex"
        aria-labelledby={`${id}-title`}
      >
        <div className="flex min-h-[3.75rem] shrink-0 items-center gap-1 border-b border-rule px-4 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <button
            type="button"
            className="-ml-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl hover:bg-soft"
            aria-label="Back to Translate"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="back" size={22} />
          </button>
          <h2 className="font-display text-[1.0625rem]" id={`${id}-title`}>
            Who are you speaking to?
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <p className="text-sm text-ink/75">
            Vietnamese words for “you” and “I” depend on the person. If you aren’t sure, choose Not specified.
          </p>
          <div
            className="mt-3 divide-y divide-[#eee8df] overflow-hidden rounded-2xl border border-rule bg-paper"
            role="radiogroup"
            aria-labelledby={`${id}-title`}
          >
            {QT_ADDRESSEE_OPTIONS.map((option) => (
              <label
                key={option.id}
                className="flex min-h-[3.625rem] cursor-pointer items-center gap-3 px-3.5 py-2.5 hover:bg-soft/60 has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[#2774b5]"
              >
                <input
                  type="radio"
                  className="h-5 w-5 shrink-0 accent-coral"
                  name={`${id}-recipient`}
                  aria-label={option.label}
                  aria-describedby={`${id}-${option.id}`}
                  checked={picked === option.id}
                  onChange={() => setPicked(option.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{option.label}</span>
                  <span className="block text-sm text-ink/75" id={`${id}-${option.id}`}>
                    {option.hint}
                  </span>
                </span>
                {picked === option.id ? <span className="pill-green">Selected</span> : null}
              </label>
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-rule px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            className="teacher-btn-primary w-full"
            onClick={() => {
              if (picked !== value) onChange(picked);
              dialog.current?.close();
            }}
          >
            <Icon name="check" size={18} />
            Apply context
          </button>
        </div>
      </dialog>
    </div>
  );
}
