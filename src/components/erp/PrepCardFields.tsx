"use client";

import { useRef, useState } from "react";
import { contentLangLabel, shownContentLangs } from "@/lib/erp/contentLang";
import type { ErpUnit } from "@/lib/erp/costing";
import type { RecipeStepDraft } from "@/lib/erp/recipeCard";
import {
  addLangToSteps,
  emptyRecipeStep,
  langsUsedInSteps,
  removeLangFromSteps,
} from "@/lib/erp/recipeCard";
import { ContentLangBar } from "./ContentLangBar";
import { ExtraNameFields } from "./ExtraNameFields";
import { erpLang } from "./i18n";
import { Field, T } from "./ui";

async function downscaleImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 2_500_000) return file;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), "image/jpeg", 0.86),
  );
}

export async function uploadPrepPhoto(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", await downscaleImage(file), "photo.jpg");
  const response = await fetch("/api/erp/photo", { method: "POST", body: form });
  const data = (await response.json().catch(() => null)) as { url?: string } | null;
  if (!response.ok || typeof data?.url !== "string" || !data.url) {
    throw new Error("photo");
  }
  return data.url;
}

function PhotoField({
  url,
  disabled,
  small,
  cover,
  onChange,
}: {
  url: string;
  disabled: boolean;
  small?: boolean;
  cover?: boolean;
  onChange: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file || disabled) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await uploadPrepPhoto(file));
    } catch {
      setError(T("Не удалось загрузить фото", "Could not upload the photo", "Không tải được ảnh"));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  const openPicker = () => {
    if (disabled || busy) return;
    input.current?.click();
  };

  return (
    <div className={`erpPhotoField ${small ? "small" : ""} ${cover ? "cover" : ""}`}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        disabled={disabled || busy}
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      <button
        type="button"
        className="erpPhotoPreview"
        disabled={disabled || busy}
        onClick={openPicker}
        aria-label={T("Обложка", "Cover", "Ảnh bìa")}
      >
        {url ? <img src={url} alt="" /> : <span className="erpPhotoPlaceholder">{cover ? "📷" : "+"}</span>}
      </button>
      <div className="erpPhotoActs">
        {!disabled ? (
          <button
            type="button"
            className="erpBtn"
            disabled={busy}
            onClick={openPicker}
            data-testid={cover ? "prep-cover-add" : undefined}
          >
            {busy
              ? T("Загрузка…", "Uploading…", "Đang tải…")
              : url
                ? T("Заменить фото", "Replace photo", "Đổi ảnh")
                : T("Добавить фото", "Add photo", "Thêm ảnh")}
          </button>
        ) : null}
        {url && !disabled ? (
          <button type="button" className="erpBtn ghost" onClick={() => onChange("")}>
            {T("Убрать фото", "Remove photo", "Bỏ ảnh")}
          </button>
        ) : null}
      </div>
      {error ? <p className="erpHint warn">{error}</p> : null}
    </div>
  );
}

export function PrepCoverField({
  url,
  disabled,
  onChange,
}: {
  url: string;
  disabled?: boolean;
  onChange: (url: string) => void;
}) {
  return (
    <div className="erpField wide" data-testid="prep-cover">
      <span>{T("Обложка", "Cover", "Ảnh bìa")}</span>
      <PhotoField url={url} disabled={Boolean(disabled)} cover onChange={onChange} />
      <small>
        {T(
          "Картинка блюда в списке и карточке Recipes",
          "Dish photo on the Recipes list and card",
          "Ảnh món trên danh sách và thẻ Recipes",
        )}
      </small>
    </div>
  );
}

export type PrepCardKind = string;

export type PrepTabOption = {
  code: string;
  name_en: string;
  name_vn?: string;
  name_ru?: string;
};

const DEFAULT_PREP_TABS: PrepTabOption[] = [
  { code: "sauce", name_en: "Sauces", name_vn: "Sốt", name_ru: "Соусы" },
  { code: "prep", name_en: "Semi-finished", name_vn: "Bán thành phẩm", name_ru: "Полуфабрикаты" },
];

function tabOptionLabel(tab: PrepTabOption): string {
  const lang = erpLang();
  if (lang === "ru") return tab.name_ru || tab.name_en || tab.code;
  if (lang === "vn") return tab.name_vn || tab.name_en || tab.code;
  return tab.name_en || tab.name_ru || tab.code;
}

export function PrepCardHeader({
  kind,
  tabs,
  nameEn,
  nameVn,
  names,
  cardNo,
  cardDate,
  photo,
  unit,
  readOnly,
  onKind,
  onUnit,
  onNameEn,
  onNameVn,
  onNames,
  onCardNo,
  onCardDate,
  onPhoto,
}: {
  kind: PrepCardKind;
  tabs?: PrepTabOption[];
  nameEn: string;
  nameVn: string;
  names: Record<string, string>;
  cardNo: string;
  cardDate: string;
  photo: string;
  unit: ErpUnit | "";
  readOnly: boolean;
  onKind: (value: PrepCardKind) => void;
  onUnit: (value: ErpUnit | "") => void;
  onNameEn: (value: string) => void;
  onNameVn: (value: string) => void;
  onNames: (value: Record<string, string>) => void;
  onCardNo: (value: string) => void;
  onCardDate: (value: string) => void;
  onPhoto: (value: string) => void;
}) {
  const options = (() => {
    const list = [...(tabs?.length ? tabs : DEFAULT_PREP_TABS)];
    if (kind && !list.some((tab) => tab.code === kind)) {
      list.push({ code: kind, name_en: kind, name_ru: kind, name_vn: kind });
    }
    return list;
  })();

  return (
    <div className="erpCard erpPrepHeader">
      <PrepCoverField url={photo} onChange={onPhoto} />
      <div className="erpGrid">
        <Field
          label={T("Вкладка", "Tab", "Mục")}
          hint={T(
            "Список из «Категории полуфабрикатов». Новые категории создавайте там.",
            "From Semi-finished categories. Create new ones on that page.",
            "Từ Nhóm bán thành phẩm. Tạo nhóm mới ở trang đó.",
          )}
        >
          <select
            value={kind || "prep"}
            data-testid="prep-kind"
            onChange={(event) => onKind(event.target.value)}
          >
            {options.map((tab) => (
              <option key={tab.code} value={tab.code}>
                {tabOptionLabel(tab)}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label={T("Единица учёта", "Stock unit", "Đơn vị")}
          hint={T(
            "Можно сменить после сохранения, пока полуфабрикат не на складе и не входит в другие рецепты.",
            "You can change it after saving, until the product is in stock or used in another recipe.",
            "Có thể đổi sau khi lưu, cho đến khi có tồn kho hoặc dùng trong công thức khác.",
          )}
        >
          <select
            value={unit}
            data-testid="prep-base-unit"
            onChange={(event) => onUnit(event.target.value as ErpUnit | "")}
          >
            {!unit ? <option value="">{T("— выберите —", "— choose —", "— chọn —")}</option> : null}
            <option value="kg">{T("килограммы (кг)", "kilograms (kg)", "kilôgam (kg)")}</option>
            <option value="l">{T("литры (л)", "litres (l)", "lít (l)")}</option>
            <option value="pcs">{T("штуки (шт)", "pieces (pcs)", "cái")}</option>
          </select>
        </Field>
      </div>
      <ExtraNameFields
        en={nameEn}
        vn={nameVn}
        names={names}
        onEn={onNameEn}
        onVn={onNameVn}
        onNames={onNames}
        enTestId="prep-name"
        vnTestId="prep-name-vn"
      />
      <div className="erpGrid two">
        <Field label={T("Карта №", "Card No.", "Số thẻ")}>
          <input value={cardNo} disabled={readOnly} maxLength={80} onChange={(event) => onCardNo(event.target.value)} />
        </Field>
        <Field label={T("Дата", "Date", "Ngày lập")}>
          <input type="date" value={cardDate} disabled={readOnly} onChange={(event) => onCardDate(event.target.value)} />
        </Field>
      </div>
    </div>
  );
}

export function PrepStepsEditor({
  steps,
  readOnly,
  onChange,
}: {
  steps: RecipeStepDraft[];
  readOnly: boolean;
  onChange: (steps: RecipeStepDraft[]) => void;
}) {
  const langs = shownContentLangs(langsUsedInSteps(steps));
  const ui = erpLang();
  const extraLangs = langs.filter((code) => code !== "en" && code !== "vn");
  const setStep = (index: number, patch: Partial<RecipeStepDraft>) =>
    onChange(steps.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  const setExtra = (index: number, code: string, patch: Partial<{ title: string; items: string }>) => {
    const current = steps[index].extra?.[code] ?? { title: "", items: "" };
    setStep(index, { extra: { ...steps[index].extra, [code]: { ...current, ...patch } } });
  };

  return (
    <div className="erpPrepSteps">
      <h2>{T("Технология приготовления", "Cooking technology", "Quy trình chế biến")}</h2>
      {!readOnly ? (
        <ContentLangBar
          langs={langs}
          onAdd={(code) => onChange(addLangToSteps(steps.length ? steps : [emptyRecipeStep()], code))}
          onRemove={(code) => onChange(removeLangFromSteps(steps, code))}
        />
      ) : extraLangs.length ? (
        <p className="erpHint">
          {T("Языки", "Languages", "Ngôn ngữ")}: {langs.map((code) => contentLangLabel(code, ui)).join(" · ")}
        </p>
      ) : null}
      {steps.map((step, index) => (
        <section key={index} className="erpCard erpPrepStep">
          <div className="erpPrepStepHead">
            <span className="erpPrepStepNum">{index + 1}</span>
            <div className="erpGrid two">
              <Field label={`${T("Заголовок шага", "Step title", "Tiêu đề bước")} (${contentLangLabel("en", ui)})`}>
                <input
                  value={step.titleEn}
                  disabled={readOnly}
                  maxLength={200}
                  onChange={(event) => setStep(index, { titleEn: event.target.value })}
                />
              </Field>
              <Field label={`${T("Заголовок шага", "Step title", "Tiêu đề bước")} (${contentLangLabel("vn", ui)})`}>
                <input
                  value={step.titleVn}
                  disabled={readOnly}
                  maxLength={200}
                  onChange={(event) => setStep(index, { titleVn: event.target.value })}
                />
              </Field>
              {extraLangs.map((code) => (
                <Field
                  key={code}
                  label={`${T("Заголовок шага", "Step title", "Tiêu đề bước")} (${contentLangLabel(code, ui)})`}
                >
                  <input
                    value={step.extra?.[code]?.title ?? ""}
                    disabled={readOnly}
                    maxLength={200}
                    onChange={(event) => setExtra(index, code, { title: event.target.value })}
                  />
                </Field>
              ))}
            </div>
            {!readOnly ? (
              <button
                type="button"
                className="erpIconBtn"
                aria-label={T("Удалить шаг", "Remove step", "Xóa bước")}
                onClick={() => onChange(steps.filter((_, i) => i !== index))}
              >
                ×
              </button>
            ) : null}
          </div>
          <PhotoField url={step.photo} disabled={readOnly} small onChange={(photo) => setStep(index, { photo })} />
          <Field
            label={`${T("Пункты", "Lines", "Các dòng")} ${contentLangLabel("en", ui)} — ${T("каждый с новой строки", "one per row", "mỗi dòng một ý")}`}
          >
            <textarea
              rows={Math.max(3, step.itemsEn.split("\n").length + 1)}
              value={step.itemsEn}
              disabled={readOnly}
              onChange={(event) => setStep(index, { itemsEn: event.target.value })}
            />
          </Field>
          <Field
            label={`${T("Пункты", "Lines", "Các dòng")} ${contentLangLabel("vn", ui)} — ${T("каждый с новой строки", "one per row", "mỗi dòng một ý")}`}
          >
            <textarea
              rows={Math.max(3, step.itemsVn.split("\n").length + 1)}
              value={step.itemsVn}
              disabled={readOnly}
              onChange={(event) => setStep(index, { itemsVn: event.target.value })}
            />
          </Field>
          {extraLangs.map((code) => (
            <Field
              key={code}
              label={`${T("Пункты", "Lines", "Các dòng")} ${contentLangLabel(code, ui)} — ${T("каждый с новой строки", "one per row", "mỗi dòng một ý")}`}
            >
              <textarea
                rows={Math.max(3, (step.extra?.[code]?.items ?? "").split("\n").length + 1)}
                value={step.extra?.[code]?.items ?? ""}
                disabled={readOnly}
                onChange={(event) => setExtra(index, code, { items: event.target.value })}
              />
            </Field>
          ))}
        </section>
      ))}
      {!readOnly ? (
        <button type="button" className="erpBtn" onClick={() => onChange([...steps, emptyRecipeStep()])}>
          + {T("Добавить шаг", "Add step", "Thêm bước")}
        </button>
      ) : null}
      {!steps.length && readOnly ? (
        <p className="erpHint">{T("Шаги пока не заполнены", "No steps yet", "Chưa có bước")}</p>
      ) : null}
    </div>
  );
}
