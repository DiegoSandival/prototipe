export function createAxisGizmo(container, currentAxis, onChange) {
  const axes = ["x", "y", "z"];
  container.replaceChildren();

  for (const axis of axes) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = axis.toUpperCase();
    button.classList.toggle("is-active", axis === currentAxis);
    button.addEventListener("click", () => onChange(axis));
    container.appendChild(button);
  }
}