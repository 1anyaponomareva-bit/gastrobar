"use client";

import { contentLangLabel, extraNamesOnly, shownContentLangs } from "@/lib/erp/contentLang";
import { ContentLangBar } from "./ContentLangBar";
import { erpLang } from "./i18n";
import { Field, T } from "./ui";

/** EN + VN stay on every card; RU and others are optional and removable. */
const LOCKED_LANGS = ["en", "vn"] as const;

export function ExtraNameFields({
  en,
  vn,
  names,
  onEn,
  onVn,
  onNames,
  requiredEn = true,
  readOnly = false,
  autoFocus = false,
  enTestId,
  vnTestId,
  hideBar = false,
  omitLocked = false,
}: {
  en: string;
  vn: string;
  names: Record<string, string> | undefined;
  onEn: (value: string) => void;
  onVn: (value: string) => void;
  onNames: (value: Record<string, string>) => void;
  requiredEn?: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  enTestId?: string;
  vnTestId?: string;
  hideBar?: boolean;
  omitLocked?: boolean;
}) {
  const extra = extraNamesOnly(names);
  // Only languages that actually exist in `names` (plus EN/VN). Do not force RU.
  const langs = shownContentLangs(Object.keys(extra));
  const locked = omitLocked ? [] : [...LOCKED_LANGS];
  const extraLangs = langs.filter((code) => !locked.includes(code as (typeof LOCKED_LANGS)[number]));
  const ui = erpLang();
  const label = T("Название", "Name", "Tên");

  const removeLang = (code: string) => {
    const next = { ...extra };
    delete next[code];
    onNames(next);
  };

  return (
    <div className="erpExtraNames">
      {!readOnly && !hideBar ? (
        <ContentLangBar
          langs={omitLocked ? extraLangs : langs}
          locked={locked}
          onAdd={(code) => onNames({ ...extra, [code]: extra[code] ?? "" })}
          onRemove={removeLang}
        />
      ) : null}
      <div className="erpGrid two">
        {!omitLocked ? (
          <>
            <Field label={`${label} (${contentLangLabel("en", ui)})${requiredEn ? " *" : ""}`}>
              <input
                value={en}
                disabled={readOnly}
                onChange={(event) => onEn(event.target.value)}
                autoFocus={autoFocus}
                maxLength={200}
                data-testid={enTestId}
              />
            </Field>
            <Field label={`${label} (${contentLangLabel("vn", ui)})`}>
              <input
                value={vn}
                disabled={readOnly}
                onChange={(event) => onVn(event.target.value)}
                maxLength={200}
                data-testid={vnTestId}
              />
            </Field>
          </>
        ) : null}
        {extraLangs.map((code) => (
          <div key={code} className="erpNameLangField">
            {!readOnly ? (
              <button
                type="button"
                className="erpNameLangX"
                aria-label={T("Убрать язык", "Remove language", "Xóa ngôn ngữ")}
                title={T("Убрать язык", "Remove language", "Xóa ngôn ngữ")}
                onClick={() => removeLang(code)}
              >
                ×
              </button>
            ) : null}
            <Field label={`${label} (${contentLangLabel(code, ui)})`}>
              <input
                value={extra[code] ?? ""}
                disabled={readOnly}
                onChange={(event) => onNames({ ...extra, [code]: event.target.value })}
                maxLength={200}
                data-testid={code === "ru" ? "product-name-ru" : undefined}
              />
            </Field>
          </div>
        ))}
      </div>
    </div>
  );
}
