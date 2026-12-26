/** Как `IMG()` в food/app.js — корректное кодирование имён файлов. */
export function foodMenuImage(file: string | null | undefined): string {
  if (!file) return "";
  const [path, ...queryParts] = file.split("?");
  const query = queryParts.length ? `?${queryParts.join("?")}` : "";
  const posterRev = path.replace(/\\/g, "/").startsWith("poster/") ? `${query ? "&" : "?"}p=20261227g` : "";
  return `/food/menu/${encodeURIComponent(path)}${query}${posterRev}`;
}

/** Барные картинки снеков на gastrofood (public/menu/…). */
export function barMenuImage(path: string): string {
  return path;
}
