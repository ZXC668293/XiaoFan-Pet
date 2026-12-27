"use strict";

(() => {
  const api = window.appMenu;
  const root = document.getElementById("menu-root");
  const sub = document.getElementById("submenu-root");
  const sub2 = document.getElementById("submenu-root2");
  let menu = null;
  let hoverTimer = 0;
  let activeRow = null;
  let activeRow2 = null;

  function clearHoverTimer() {
    if (hoverTimer) clearTimeout(hoverTimer);
    hoverTimer = 0;
  }

  function scheduleHoverCheck(delay) {
    clearHoverTimer();
    hoverTimer = setTimeout(runHoverCheck, delay || 160);
  }

  function closeSub2() {
    if (activeRow2) activeRow2.classList.remove("open");
    activeRow2 = null;
    sub2.hidden = true;
    sub2.innerHTML = "";
  }

  function closeSub1() {
    clearHoverTimer();
    closeSub2();
    if (activeRow) activeRow.classList.remove("open");
    activeRow = null;
    sub.hidden = true;
    sub.innerHTML = "";
  }

  function hoveredDepth() {
    if (!sub2.hidden && sub2.matches(":hover")) return 2;
    if (!sub.hidden && sub.matches(":hover")) return 1;
    if (!root.hidden && root.matches(":hover")) return 0;
    return -1;
  }

  function hoveredSubmenuRow(panel) {
    return [...panel.querySelectorAll(".menu-item.has-submenu")].find((row) => row.matches(":hover")) || null;
  }

  function runHoverCheck() {
    hoverTimer = 0;
    const depth = hoveredDepth();
    if (depth === 2) return;
    if (depth === 1) {
      if (activeRow2 && !sub2.hidden && hoveredSubmenuRow(sub) === activeRow2) return;
      closeSub2();
      return;
    }
    if (depth === 0) {
      if (activeRow && !sub.hidden && hoveredSubmenuRow(root) === activeRow) {
        closeSub2();
        return;
      }
      closeSub1();
      return;
    }
    closeSub1();
  }

  function fitPoint(rect, x, y) {
    const margin = 8;
    const left = Math.max(margin, Math.min(x, innerWidth - margin - rect.width));
    const top = Math.max(margin, Math.min(y, innerHeight - margin - rect.height));
    return { x: left, y: top };
  }

  function intersects(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function positionPanel(panel, row, parentPanel, avoidPanels) {
    panel.style.visibility = "hidden";
    panel.style.left = "0px";
    panel.style.top = "0px";
    const rowRect = row.getBoundingClientRect();
    const parentRect = parentPanel.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    const avoid = avoidPanels.filter((p) => p && !p.hidden).map((p) => p.getBoundingClientRect());
    const margin = 8;
    const gap = 3;
    const raw = [
      { x: parentRect.right + gap, y: rowRect.top - 8 },
      { x: parentRect.left - rect.width - gap, y: rowRect.top - 8 },
      { x: parentRect.left, y: parentRect.bottom + gap },
      { x: parentRect.left, y: parentRect.top - rect.height - gap }
    ];
    let point = null;
    for (const candidate of raw) {
      const p = fitPoint(rect, candidate.x, candidate.y);
      if (
        p.x + rect.width <= innerWidth - margin + 0.5 &&
        p.y + rect.height <= innerHeight - margin + 0.5
      ) {
        const box = { left: p.x, top: p.y, right: p.x + rect.width, bottom: p.y + rect.height };
        if (!avoid.some((r) => intersects(box, r))) {
          point = p;
          break;
        }
      }
    }
    if (!point) point = fitPoint(rect, raw[0].x, raw[0].y);
    panel.style.left = Math.round(point.x) + "px";
    panel.style.top = Math.round(point.y) + "px";
    panel.style.visibility = "";
  }

  function updateRowToggle(row, item) {
    if (item.type === "checkbox") {
      item.checked = !item.checked;
      row.setAttribute("aria-checked", String(item.checked));
      const mark = row.querySelector(".menu-mark");
      if (mark) mark.textContent = item.checked ? "✓" : "";
      return;
    }
    if (item.type !== "radio") return;
    const scope = row.closest(".menu-grid") || row.closest(".menu-panel");
    if (scope) {
      for (const other of scope.querySelectorAll('.menu-item[data-kind="radio"]')) {
        if (other === row) continue;
        other.setAttribute("aria-checked", "false");
        const mark = other.querySelector(".menu-mark");
        if (mark) mark.textContent = "";
      }
    }
    item.checked = true;
    row.setAttribute("aria-checked", "true");
    const mark = row.querySelector(".menu-mark");
    if (mark) mark.textContent = "●";
  }

  function makeRow(item, level) {
    const row = document.createElement("div");
    row.className = "menu-item";
    row.dataset.kind = item.type || "normal";
    if (item.enabled === false) row.classList.add("disabled");
    if (item.type === "checkbox" || item.type === "radio") row.classList.add("checkable");
    if (item.type === "submenu") row.classList.add("has-submenu");
    row.setAttribute("role", "menuitem");
    row.__menuItem = item;
    if (item.type === "checkbox" || item.type === "radio") row.setAttribute("aria-checked", String(!!item.checked));

    const mark = document.createElement("span");
    mark.className = "menu-mark";
    mark.textContent =
      item.type === "checkbox" ? (item.checked ? "✓" : "") : item.type === "radio" ? (item.checked ? "●" : "") : "";

    const label = document.createElement("span");
    label.className = "menu-label";
    label.textContent = item.label || "";

    const right = document.createElement("span");
    right.className = "menu-right";
    right.textContent = item.type === "submenu" ? "›" : "";
    row.append(mark, label, right);

    if (item.type === "submenu") {
      if (item.enabled !== false && level < 2) {
        const open = () => {
          clearHoverTimer();
          if (level === 0) openSubmenu(row, item.submenu);
          else openSubmenu2(row, item.submenu);
        };
        row.addEventListener("mouseenter", open);
        row.addEventListener("click", (event) => {
          event.stopPropagation();
          open();
        });
      }
    } else if (item.enabled !== false) {
      row.addEventListener("mouseenter", () => {
        if (level === 0) scheduleHoverCheck(160);
        else if (level === 1) scheduleHoverCheck(120);
      });
      row.addEventListener("click", (event) => {
        event.stopPropagation();
        updateRowToggle(row, item);
        if (item.id) api.select(item.id);
      });
    }
    return row;
  }

  function build(items, level) {
    const fragment = document.createDocumentFragment();
    for (const item of Array.isArray(items) ? items : []) {
      if (!item) continue;
      if (item.type === "separator") {
        const separator = document.createElement("div");
        separator.className = "menu-separator";
        fragment.append(separator);
        continue;
      }
      if (item.type === "grid") {
        const grid = document.createElement("div");
        grid.className = "menu-grid";
        grid.style.setProperty("--menu-grid-cols", String(item.columns || 3));
        grid.append(build(item.items, level || 0));
        fragment.append(grid);
        continue;
      }
      fragment.append(makeRow(item, level || 0));
    }
    return fragment;
  }

  function openSubmenu(row, items) {
    clearHoverTimer();
    closeSub2();
    if (row === activeRow && !sub.hidden) return;
    if (activeRow) activeRow.classList.remove("open");
    activeRow = row;
    row.classList.add("open");
    sub.innerHTML = "";
    sub.append(build(items, 1));
    sub.hidden = false;
    positionPanel(sub, row, root, [root]);
  }

  function openSubmenu2(row, items) {
    clearHoverTimer();
    if (!activeRow || sub.hidden) return;
    if (row === activeRow2 && !sub2.hidden) return;
    if (activeRow2) activeRow2.classList.remove("open");
    activeRow2 = row;
    row.classList.add("open");
    sub2.innerHTML = "";
    sub2.append(build(items, 2));
    sub2.hidden = false;
    positionPanel(sub2, row, sub, [root, sub]);
  }

  function positionRoot() {
    const anchor = (menu && menu.anchor) || { x: 8, y: 8 };
    root.hidden = false;
    root.style.visibility = "hidden";
    root.style.left = "0px";
    root.style.top = "0px";
    const rect = root.getBoundingClientRect();
    let x = anchor.x;
    let y = anchor.y;
    if (x + rect.width + 8 > innerWidth) x -= rect.width;
    if (y + rect.height + 8 > innerHeight) y -= rect.height;
    x = Math.max(8, Math.min(x, innerWidth - rect.width - 8));
    y = Math.max(8, Math.min(y, innerHeight - rect.height - 8));
    root.style.left = Math.round(x) + "px";
    root.style.top = Math.round(y) + "px";
    root.style.visibility = "";
  }

  function closeAll() {
    api.close();
  }

  function findMenuRow(panel, label) {
    if (!panel || !label) return null;
    return (
      [...panel.querySelectorAll(".menu-item")].find(
        (row) => row.querySelector(".menu-label")?.textContent === label
      ) || null
    );
  }

  function applyMenuUpdate(data) {
    if (!data || !Array.isArray(data.items)) return;
    const rootLabel =
      activeRow && !sub.hidden ? activeRow.querySelector(".menu-label")?.textContent || "" : "";
    const subLabel =
      activeRow2 && !sub2.hidden ? activeRow2.querySelector(".menu-label")?.textContent || "" : "";
    const scroll = { root: root.scrollTop, sub: sub.scrollTop, sub2: sub2.scrollTop };
    closeSub1();
    menu = { ...data, anchor: data.anchor || (menu && menu.anchor) || { x: 8, y: 8 } };
    root.innerHTML = "";
    root.append(build(menu.items, 0));
    root.hidden = false;
    positionRoot();
    root.scrollTop = scroll.root;
    if (rootLabel) {
      const row = findMenuRow(root, rootLabel);
      const item = row && row.__menuItem;
      if (row && item && Array.isArray(item.submenu)) {
        openSubmenu(row, item.submenu);
        sub.scrollTop = scroll.sub;
        if (subLabel) {
          const row2 = findMenuRow(sub, subLabel);
          const item2 = row2 && row2.__menuItem;
          if (row2 && item2 && Array.isArray(item2.submenu)) {
            openSubmenu2(row2, item2.submenu);
            sub2.scrollTop = scroll.sub2;
          }
        }
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    api
      .getData()
      .then((data) => {
        if (!data) {
          closeAll();
          return;
        }
        menu = data;
        root.innerHTML = "";
        root.append(build(data.items, 0));
        root.hidden = false;
        positionRoot();
      })
      .catch(closeAll);
    if (typeof api.onUpdate === "function") {
      api.onUpdate((data) => applyMenuUpdate(data));
    }

    for (const panel of [root, sub, sub2]) {
      panel.addEventListener("mouseenter", () => scheduleHoverCheck(180));
      panel.addEventListener("mouseleave", () => scheduleHoverCheck(panel === root ? 260 : 180));
    }
    root.addEventListener("scroll", closeSub1, { passive: true });
    sub.addEventListener("scroll", closeSub2, { passive: true });

    window.addEventListener(
      "pointerdown",
      (event) => {
        const target = event.target;
        if (!target || typeof target.closest !== "function" || !target.closest(".menu-panel")) closeAll();
      },
      true
    );
    window.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAll();
      }
    });
    window.addEventListener("resize", () => {
      if (!menu) return;
      closeSub1();
      positionRoot();
    });
  });
})();
