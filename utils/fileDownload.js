/**
 * Save in-memory text (CSV, JSON, ...) as a file download in the browser.
 */
export function downloadTextFile(content, filename, mimeType = "text/plain;charset=utf-8") {
  const blobUrl = URL.createObjectURL(new Blob([content], { type: mimeType }));
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}
