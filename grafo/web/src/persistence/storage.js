const STORAGE_KEY = "supergrafo-document";

export function loadDocument() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    console.warn("No se pudo restaurar el documento", error);
    return null;
  }
}

export function saveDocument(document) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(document, null, 2));
}

export function downloadDocument(documentState) {
  const blob = new Blob([JSON.stringify(documentState, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = "supergrafo.json";
  anchor.click();
  URL.revokeObjectURL(url);
}