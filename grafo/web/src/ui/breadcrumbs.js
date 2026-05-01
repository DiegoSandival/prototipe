import { getNodePath } from "../graph/model.js";

export function renderBreadcrumbs(container, document) {
  container.textContent = document.selectedId ? getNodePath(document, document.selectedId) : "/";
}