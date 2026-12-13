function saveBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function downloadText(filename: string, content: string, mime: string) {
  saveBlob(filename, new Blob([content], { type: mime }));
}

export function downloadBytes(filename: string, bytes: Uint8Array, mime: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  saveBlob(filename, new Blob([copy], { type: mime }));
}

export function fileStamp(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function safeFilePart(value: string): string {
  const cleaned = value.replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40);
  return cleaned || "request";
}
