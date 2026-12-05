const controls = new WeakMap();
let open;

function position(control) {
  const box = control.button.getBoundingClientRect();
  const viewport = window.visualViewport;
  const width = viewport?.width ?? window.innerWidth;
  const height = viewport?.height ?? window.innerHeight;
  const offset = viewport?.offsetTop ?? 0;
  const left = viewport?.offsetLeft ?? 0;
  const below = height + offset - box.bottom - 12;
  const above = box.top - offset - 12;
  const flip = below < 175 && above > below;
  const size = Math.min(width - 20, Math.max(158, box.width));
  const popupHeight = Math.max(70, Math.min(300, flip ? above : below));
  Object.assign(control.popup.style, {
    width: `${size}px`,
    maxHeight: `${popupHeight}px`,
    left: `${Math.max(left + 10, Math.min(box.left, width + left - size - 10))}px`,
    top: flip ? "auto" : `${box.bottom + 6}px`,
    bottom: flip ? `${window.innerHeight - box.top + 6}px` : "auto",
  });
}

function shut(control, returnFocus = false) {
  if (control.popup.matches(":popover-open")) control.popup.hidePopover();
  control.button.setAttribute("aria-expanded", "false");
  if (open === control) open = null;
  if (returnFocus) control.button.focus({ preventScroll: true });
}

function update(control) {
  const { select, button, label } = control;
  const content = select.selectedOptions[0]?.textContent ?? "";
  button.disabled = select.disabled;
  button.querySelector("span").textContent = content;
  button.setAttribute("aria-label", label + " · " + content);
}

function show(control, direction = 1) {
  if (open) shut(open);
  const { select, button, popup } = control;
  const options = [...select.options];
  popup.replaceChildren(
    ...options.map((option, index) => {
      const node = document.createElement("button");
      node.type = "button";
      node.setAttribute("role", "option");
      node.setAttribute("aria-selected", String(option.selected));
      node.dataset.optionIndex = index;
      node.textContent = option.textContent;
      node.disabled = option.disabled;
      node.tabIndex = -1;
      return node;
    }),
  );
  if (!options.length) return;
  position(control);
  popup.showPopover();
  open = control;
  button.setAttribute("aria-expanded", "true");
  const enabled = [...popup.querySelectorAll("button:not(:disabled)")];
  const first = direction === -1 ? enabled.at(-1) : enabled[0];
  (
    popup.querySelector('[aria-selected="true"]:not(:disabled)') ?? first
  )?.focus({ preventScroll: true });
  document.activeElement?.scrollIntoView({ block: "nearest" });
}

function enhance(select) {
  if (
    select.hidden ||
    select.multiple ||
    select.size > 1 ||
    typeof HTMLElement.prototype.showPopover !== "function"
  )
    return;
  const old = controls.get(select);
  if (old) {
    update(old);
    return;
  }
  const label =
    [...(select.labels ?? [])]
      .flatMap((node) => [...node.childNodes])
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent.trim())
      .filter(Boolean)
      .join(" ") ||
    select.name ||
    select.id;
  const wrapper = document.createElement("span");
  wrapper.className = "ui-select";
  wrapper.innerHTML =
    '<button class="ui-select-trigger" type="button" aria-haspopup="listbox" aria-expanded="false"><span></span><svg aria-hidden="true" viewBox="0 0 16 16"><path d="m4 6 4 4 4-4"/></svg></button><span class="ui-select-menu" popover="auto" role="listbox"></span>';
  select.after(wrapper);
  select.classList.add("ui-enhanced");
  const button = wrapper.querySelector("button");
  const popup = wrapper.querySelector("[popover]");
  popup.setAttribute("aria-label", label);
  const control = { select, button, popup, label };
  controls.set(select, control);
  update(control);
  select.addEventListener("change", () => update(control));
  button.addEventListener("click", () =>
    popup.matches(":popover-open") ? shut(control) : show(control),
  );
  button.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    show(control, e.key === "ArrowUp" ? -1 : 1);
  });
  popup.addEventListener("toggle", () => {
    if (!popup.matches(":popover-open")) {
      button.setAttribute("aria-expanded", "false");
      if (open === control) open = null;
    }
  });
  popup.addEventListener("click", (e) => {
    const option = e.target.closest("[data-option-index]");
    if (!option || option.disabled) return;
    const index = Number(option.dataset.optionIndex);
    const previous = select.selectedIndex;
    select.selectedIndex = index;
    shut(control, true);
    update(control);
    if (previous !== index) {
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  let typed = "";
  let lastKey = 0;
  popup.addEventListener("keydown", (e) => {
    if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
      shut(control, true);
      return;
    }
    const options = [...popup.querySelectorAll("button:not(:disabled)")];
    const index = options.indexOf(document.activeElement);
    let next;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      next =
        options[
          (index + (e.key === "ArrowDown" ? 1 : options.length - 1)) %
            options.length
        ];
    } else if (e.key === "Home" || e.key === "End") {
      next = e.key === "Home" ? options[0] : options.at(-1);
    } else if (
      e.key.length === 1 &&
      e.key !== " " &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      typed = (Date.now() - lastKey < 500 ? typed : "") + e.key.toLowerCase();
      lastKey = Date.now();
      next = options.find((option) =>
        option.textContent.toLowerCase().startsWith(typed),
      );
    }
    if (!next) return;
    e.preventDefault();
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
  });
}

export function syncSelects(root = document) {
  root.querySelectorAll("select").forEach(enhance);
}

window.addEventListener("resize", () => {
  if (open?.button.isConnected) position(open);
});
document.addEventListener(
  "scroll",
  (e) => {
    if (open?.button.isConnected && e.target !== open.popup) position(open);
  },
  true,
);
