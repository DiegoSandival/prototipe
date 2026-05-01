export function openContextMenu({ container, x, y, items, onClose }) {
  container.replaceChildren();
  for (const item of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.label;
    if (item.danger) {
      button.classList.add("is-danger");
    }
    button.addEventListener("click", () => {
      onClose();
      item.onSelect();
    });
    container.appendChild(button);
  }

  container.style.left = `${x}px`;
  container.style.top = `${y}px`;
  container.classList.remove("hidden");
}

export function closeContextMenu(container) {
  container.classList.add("hidden");
}