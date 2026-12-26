// Personal organization is independent of workflow state and publish approvals.
const storageKey = "self-media-workbench:folders:v1";
const stages = { research: "选题", writing: "文案", editing: "剪辑", analytics: "发布" };
const labels = { research: "热点选题", writing: "文案制作", editing: "视频剪辑", analytics: "发布复盘" };
const active = task => !["ARCHIVED", "REJECTED"].includes(task.status);
const paths = {
  research: "M13 2c1 5-4 5-1 10 2-1 3-3 3-5 7 6 6 15-3 15C3 22 2 13 7 8c0 3 1 4 2 4-2-6 3-7 4-10Z M12 22c-5-1-3-5 0-8 2 2 5 6 0 8Z",
  writing: "m3 21 3-8L17 2l5 5-11 11-8 3Z M14 5l5 5M6 13l5 5M14 21h8",
  editing: "M3 10h18v11H3zM3 10 2 5l18-3 1 5-18 3ZM7 4l4 4m2-5 4 4m-7 6 5 2.5-5 2.5Z",
  analytics: "M3 3v18h18M7 17v-4m6 4V9m6 8V5M6 9l5-5 3 1 5-3",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l6 6",
  folder: "M2 6q0-2 2-2h5l2 3h9q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z M3 10h18",
  star: "m12 2 3.1 6.3 7 1-5.1 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5.1-5 7-1Z"
};
function readIndex() {
  const raw = localStorage.getItem(storageKey);
  const data = raw === null ? { names: [], groups: {}, stars: [] } : JSON.parse(raw);
  if (!Array.isArray(data.names) || !data.names.every(name => typeof name === "string") ||
      !Array.isArray(data.stars) || !data.groups || typeof data.groups !== "object" || Array.isArray(data.groups)) throw Error();
  data.aliases ??= {};
  if (typeof data.aliases !== "object" || Array.isArray(data.aliases)) throw Error();
  return { raw, data };
}
export function readFolders() {
  try { return readIndex().data; }
  catch { return { names: [], groups: {}, stars: [], aliases: {}, broken: true }; }
}
export function searchableTasks(tasks, index) {
  return tasks.map(task => {
    const alias = index.aliases[task.id];
    return alias ? { ...task, title:alias, nextAction:[task.title, task.nextAction].join(" ") } : task;
  });
}
export function matchesFolder(task, key, data) {
  if (!key) return true;
  if (key === "active") return active(task);
  if (key === "pending") return ["AWAITING_TOPIC_CONFIRMATION","AWAITING_PUBLISH_CONFIRMATION"].includes(task.status);
  if (key === "archived") return task.status === "ARCHIVED";
  if (key === "stars") return data.stars.includes(task.id);
  if (key === "none") return !data.groups[task.id];
  return data.groups[task.id] === key.slice(2);
}

export function contentLibrary({ el, field, localButton, selectTask, start, tasks, ready, partial, appendTaskStatus, states, filters, taskPage }) {
  const wrap = el("div", "ink-home");
  const icon = key => {
    const i = el("i", "ink-icon");
    i.setAttribute("aria-hidden", "true");
    // Only static path data from the icon table goes into markup.
    i.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="' + paths[key] + '"/></svg>';
    return i;
  };
  function portrait() {
    const art = el("span", "portrait");
    art.setAttribute("aria-hidden", "true");
    return art;
  }
  function control(label, fn, style, title) {
    const b = localButton("", fn);
    b.className = style;
    if (title) { b.title = title; b.setAttribute("aria-label", title); }
    if (label) b.append(label);
    return b;
  }
  function modal(title) {
    const dialog = el("dialog", "ink-dialog");
    const top = el("div", "ink-line");
    dialog.setAttribute("aria-label", title);
    top.append(el("h2", "", title), control("×", () => dialog.close(), "ink-close", "关闭"));
    dialog.append(top);
    dialog.addEventListener("close", () => dialog.remove());
    wrap.append(dialog);
    return dialog;
  }
  function createMenu() {
    const dialog = modal("从哪一步开始？");
    for (const key of Object.keys(stages)) {
      const b = control(icon(key), () => { dialog.close(); start(key); }, "ink-choice");
      b.dataset.stage = key;
      b.append(portrait(), labels[key], el("b", "", "↗"));
      dialog.append(b);
    }
    dialog.showModal();
  }
  const hero = el("header", "ink-hero"), intro = el("div", "ink-intro");
  const actions = el("div", "ink-line");
  actions.append(control("＋ 新建任务", createMenu, "ink-main"));
  const latest = ready && tasks.find(active);
  if (latest) actions.append(control("继续最近任务", () => selectTask(latest), "ink-secondary"));
  const title = el("h1", "", "自媒体");
  title.append(el("em", "", "工作台"));
  intro.append(el("small", "", "★　BIZARRE STUDIO　★"), title, actions);
  hero.append(intro);
  wrap.append(hero);
  appendTaskStatus(wrap);
  const lanes = el("div", "ink-lanes");
  lanes.setAttribute("aria-busy", String(!ready));
  const buttons = new Map();
  for (const [key, label] of Object.entries(labels)) {
    const number = tasks.filter(t => t.stage === key && active(t)).length;
    const count = !ready || (partial && !number) ? "—" : (partial ? "≥" : "") + number;
    const b = control(icon(key), () => {
      filters.stage = filters.stage === key ? "" : key;
      filters.status = "";
      filters.progress = filters.stage ? "active" : "";
      status.input.value = filters.status;
      refresh();
    }, "ink-lane", label + " · 进行中 " + count);
    b.disabled = !ready;
    b.dataset.stage = key;
    const text = el("strong", "", label);
    const tally = el("span", "ink-tally");
    tally.append(el("span", "ink-count", count), el("small", "", "进行中"));
    b.append(portrait(), text, tally);
    buttons.set(key, b);
    lanes.append(b);
  }
  wrap.append(lanes);
  if (!ready || (partial && !tasks.length)) return wrap;

  let index = readFolders();
  const titles = new Map();
  for (const t of tasks) titles.set(t.title, (titles.get(t.title) || 0) + 1);
  let batch = false;
  const selection = new Set();
  const library = el("section", "ink-library");
  const toolbar = el("div", "ink-tools");
  const search = field("查找任务", filters.query, { placeholder: "搜索标题、编号或下一步", type: "search" });
  search.wrap.append(icon("search"));
  const status = field("任务状态", filters.status, { choices: { "": "所有状态", active: "进行中", ...states } });
  const manage = control("分类管理", () => folders([]), "ink-outline");
  const bulk = control("批量整理", () => { batch = !batch; selection.clear(); draw(); }, "ink-outline");
  toolbar.append(el("h2", "", "内容库"), search.wrap, status.wrap, manage, bulk);
  const warning = el("p", "ink-warning");
  warning.setAttribute("role", "alert");
  warning.hidden = true;
  function warn(text) { warning.hidden = false; warning.textContent = text; }
  if (index.broken) warn("本浏览器无法读取分类，已停用分类写入。任务仍可查看。");
  const tabs = el("div", "ink-tabs"), rows = el("div", "ink-rows"), actionsBar = el("div", "ink-batch");
  const shelf = el("div", "ink-shelf");
  const foldersRow = el("div", "ink-folders");
  const receipt = el("div", "ink-receipt");
  receipt.setAttribute("role", "status");
  const addFolder = control("＋ 新建", () => folders([], true), "ink-add-folder", "新建分类");
  shelf.append(el("strong", "", "分类"), foldersRow, addFolder);
  filters.progress ??= "";
  let dragIds = [];
  const pagination = el("div", "studio-pagination");
  pagination.setAttribute("aria-live", "polite");
  library.append(toolbar, tabs, shelf, warning, receipt, actionsBar, rows, pagination);
  wrap.append(library);

  function change(update, dialog, moved) {
    try {
      const { data, raw } = readIndex();
      if (JSON.stringify(data) !== JSON.stringify(index)) {
        dialog?.close();
        receipt.replaceChildren();
        index = data;
        warn("另一个窗口更新了分类，已重新读取，请重新选择。");
        refresh();
        return;
      }
      update(data);
      if (localStorage.getItem(storageKey) !== raw) throw Error();
      localStorage.setItem(storageKey, JSON.stringify(data));
      const previous = index;
      index = data;
      receipt.replaceChildren();
      if (moved) {
        const { ids, name } = moved;
        const undo = control("撤销", () => change(current => {
          for (const id of ids) {
            if (previous.groups[id]) current.groups[id] = previous.groups[id];
            else delete current.groups[id];
          }
        }), "ink-undo");
        receipt.append(el("span", "", ids.length + " 项已移至「" + (name || "未分类") + "」"), undo,
          control("×", () => receipt.replaceChildren(), "ink-dismiss", "关闭移动提示"));
        selection.clear();
        batch = false;
      }
      warning.hidden = true;
      dialog?.close();
      if (dialog) { selection.clear(); batch = false; }
      draw();
    } catch {
      const msg = "未能保存分类，请检查浏览器存储或刷新后重试。";
      if (dialog) dialog.append(el("p", "ink-warning", msg));
      else warn(msg);
    }
  }

  function move(data, ids, name) {
    for (const id of ids) {
      if (name) data.groups[id] = name;
      else delete data.groups[id];
    }
  }
  function moveTo(ids, name, dialog) {
    change(data => move(data, ids, name), dialog, { ids, name });
  }
  function folders(ids, creating = false) {
    const dialog = modal(ids.length === 1 ? "分类与简称" : ids.length ? "移动 " + ids.length + " 项到分类" : "分类管理");
    dialog.append(el("p", "studio-muted", "分类和星标保存在当前浏览器。整理内容不会改变制作进度。"));
    if (ids.length === 1) {
      const id = ids[0];
      const alias = field("列表简称（不修改原题）", index.aliases[id] || "", { placeholder: "可留空，以原题显示" });
      alias.input.maxLength = 48;
      const aliasForm = el("form", "ink-line");
      const saveName = el("button", "ink-outline", "保存简称");
      saveName.type = "submit";
      aliasForm.append(alias.wrap, saveName);
      aliasForm.onsubmit = event => {
        event.preventDefault();
        change(data => {
          if (alias.get()) data.aliases[id] = alias.get();
          else delete data.aliases[id];
        }, dialog);
      };
      dialog.append(el("small", "studio-muted", id), aliasForm);
    }
    const edit = field("分类名", "", { placeholder: "输入新分类名称" });
    edit.input.maxLength = 24;
    const error = el("p", "ink-warning");
    error.setAttribute("role", "alert");
    let old = "";
    const form = el("form", "ink-line");
    const save = el("button", "ink-main", ids.length ? "新建并移入" : "新建分类");
    save.type = "submit";
    form.onsubmit = event => {
      event.preventDefault();
      const name = edit.get();
      if (!name || name.length > 24 || ["全部", "未分类", "星标", "进行中", "待确认", "已归档", ...index.names].includes(name)) {
        error.textContent = "请换一个不重复的名称（1–24 字）。"; return;
      }
      const renaming = old && filters.folder === "f:" + old;
      change(data => {
        if (old) {
          data.names[data.names.indexOf(old)] = name;
          for (const id of Object.keys(data.groups)) if (data.groups[id] === old) data.groups[id] = name;
        } else data.names.push(name);
        move(data, ids, name);
      }, dialog, ids.length ? { ids, name } : undefined);
      if (renaming && index.names.includes(name)) { filters.folder = "f:" + name; refresh(); }
    };
    form.append(edit.wrap, save);
    dialog.append(form, error);
    for (const name of [...index.names, ...(ids.length ? [""] : [])]) {
      const line = el("div", "ink-line ink-folder-line");
      if (ids.length) {
        const current = ids.every(id => (index.groups[id] || "") === name);
        const choose = control(name || "移出分类", () => moveTo(ids, name, dialog), "ink-choice");
        choose.append(el("small", "", current ? "当前" : "移入 ↗"));
        choose.disabled = current;
        line.append(choose);
      }
      else {
        line.append(el("strong", "", name), control("改名", () => {
          old = name; edit.input.value = name; save.textContent = "保存改名"; edit.input.select();
        }, "ink-outline"), control("删除", () => {
          if (!window.confirm("删除分类「" + name + "」？里面的任务会回到未分类，原稿保留。")) return;
          change(data => {
            data.names = data.names.filter(n => n !== name);
            for (const id of Object.keys(data.groups)) if (data.groups[id] === name) delete data.groups[id];
          }, dialog);
        }, "ink-outline"));
      }
      dialog.append(line);
    }
    dialog.showModal();
    if (creating) edit.input.focus();
  }

  function refresh() { filters.page = 1; selection.clear(); draw(); }
  search.input.addEventListener("input", () => { filters.query = search.get(); refresh(); });
  status.input.addEventListener("input", () => {
    filters.status = status.get();
    filters.progress = "";
    refresh();
  });
  function draw() {
    rows.replaceChildren(); tabs.replaceChildren(); pagination.replaceChildren(); actionsBar.replaceChildren();
    if (filters.folder.startsWith("f:") && !index.names.includes(filters.folder.slice(2))) filters.folder = "";
    for (const [key, b] of buttons) b.setAttribute("aria-pressed", String(filters.stage === key));
    bulk.textContent = batch ? "退出批量" : "批量整理";
    manage.disabled = bulk.disabled = !!index.broken;
    const base = tasks.filter(t => !filters.stage || t.stage === filters.stage);
    const searched = taskPage(searchableTasks(base, index), { query: filters.query, size: tasks.length || 1 }).rows;
    // Changing progress preserves the folder. Folder counts include the current status.
    const byFolder = searched.filter(t => matchesFolder(t, filters.folder, index));
    const hasStatus = t => !filters.status || (filters.status === "active" ? active(t) : t.status === filters.status);
    const byProgress = searched.filter(t => hasStatus(t) && matchesFolder(t, filters.progress, index));
    const matching = byProgress.filter(t => matchesFolder(t, filters.folder, index));
    const progressTabs = [["", "全部"], ["active", "进行中"], ["pending", "待确认"], ["archived", "已归档"], ["stars", "★ 星标"]];
    for (const [key, label] of progressTabs) {
      const tab = control(label, () => {
        filters.progress = key;
        if (key !== "stars") filters.status = status.input.value = "";
        refresh();
      }, "ink-tab");
      const source = key === "stars" ? byFolder.filter(hasStatus) : byFolder;
      const total = source.filter(t => matchesFolder(t, key, index)).length;
      tab.append(el("small", "", total));
      tab.setAttribute("aria-pressed", String(filters.progress === key && (!!key || !filters.status)));
      tabs.append(tab);
    }
    if (filters.stage || filters.folder || filters.query || filters.status || filters.progress) {
      tabs.append(control((labels[filters.stage] || "") + "  清空筛选 ×", () => {
        filters.stage = filters.folder = filters.progress = filters.status = filters.query = search.input.value = status.input.value = "";
        refresh();
      }, "ink-clear"));
    }
    foldersRow.replaceChildren();
    addFolder.disabled = !!index.broken;
    for (const [key, label] of [["", "不限"], ["none", "未分类"], ...index.names.map(name => ["f:" + name, name])]) {
      const chip = control(label, () => { filters.folder = key; refresh(); }, "ink-tab ink-chip");
      chip.append(el("small", "", byProgress.filter(t => matchesFolder(t, key, index)).length));
      chip.title = key ? label + " · 拖到这里归类" : "显示所有分类";
      chip.setAttribute("aria-pressed", String(filters.folder === key));
      if (key && !index.broken) {
        chip.ondragover = event => {
          if (!dragIds.length) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          chip.classList.add("over");
        };
        chip.ondragleave = () => chip.classList.remove("over");
        chip.ondrop = event => {
          event.preventDefault();
          if (!dragIds.length) return;
          const ids = dragIds;
          dragIds = [];
          moveTo(ids, key === "none" ? "" : label);
        };
      }
      foldersRow.append(chip);
      if (filters.folder === key) foldersRow.scrollLeft = chip.offsetLeft - 6;
    }

    const result = taskPage(matching, { page: filters.page, size: 12 });
    filters.page = result.page;
    actionsBar.hidden = !batch;
    if (batch) {
      for (const id of selection) if (!matching.some(t => t.id === id)) selection.delete(id);
      const all = matching.length && selection.size === matching.length;
      const move = control("移动到分类", () => folders([...selection]), "ink-main");
      move.disabled = !selection.size;
      actionsBar.append(control(all ? "取消全选" : "全选筛选结果", () => {
        selection.clear();
        if (!all) for (const t of matching) selection.add(t.id);
        draw();
      }, "ink-outline"), el("strong", "", "已选 " + selection.size + " / " + matching.length), move);
    }
    if (!result.total) {
      rows.append(el("p", "ink-empty", partial ? "已读取的任务中没有符合条件的记录。" : tasks.length ? "没有匹配的任务，试试其他关键词或状态。" : "暂无工作任务。"));
      return;
    }
    for (const task of result.rows) {
      const row = el("div", "ink-row");
      row.dataset.stage = task.stage;
      const starred = index.stars.includes(task.id);
      const first = control(batch ? (selection.has(task.id) ? "✓" : "") : icon("star"), () => {
        if (batch) {
          if (selection.has(task.id)) selection.delete(task.id); else selection.add(task.id);
          draw();
        } else change(data => {
          data.stars = starred ? data.stars.filter(id => id !== task.id) : [...data.stars, task.id];
        });
      }, batch ? "ink-check" : "ink-star", (batch ? "选择 " : starred ? "取消星标 " : "星标 ") + task.id);
      first.setAttribute("aria-pressed", String(batch ? selection.has(task.id) : starred));
      first.disabled = !!index.broken;
      const pick = control("", () => batch ? first.click() : selectTask(task), "ink-pick");
      if (!index.broken) {
        pick.draggable = true;
        pick.title = "拖到上方分类，或点击右侧文件夹";
        pick.ondragstart = event => {
          dragIds = batch && selection.has(task.id) ? [...selection] : [task.id];
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("application/x-studio-row", "move");
        };
        pick.ondragend = () => {
          dragIds = [];
          for (const chip of foldersRow.children) chip.classList.remove("over");
        };
      }
      const original = tasks.find(t => t.id === task.id);
      const duplicate = titles.get(task.title) > 1;
      const title = el("b", "", task.title || task.id);
      if (duplicate) title.append(el("small", "ink-serial", task.id.replace("CONTENT-", "")));
      title.title = (original.title || "") + " · " + task.id;
      const date = String(task.updatedAt || "").slice(0, 10);
      const state = el("span", "ink-status", states[task.status] || task.status);
      state.dataset.status = task.status;
      pick.append(el("span", "ink-tag", stages[task.stage]), title, state, el("time", "", date || task.id.slice(8)));
      const group = control(icon("folder"), () => folders([task.id]), "ink-folder", "分类与简称 " + task.id);
      group.append(el("span", "", index.groups[task.id] || "未分类"));
      group.title = (index.groups[task.id] || "未分类") + " · 点击修改分类与简称";
      group.disabled = batch || !!index.broken;
      const jump = control("↗", () => pick.click(), "ink-jump", "打开 " + task.id);
      jump.hidden = batch;
      row.append(first, pick, group, jump);
      rows.append(row);
    }
    pagination.append(el("span", "studio-muted", (partial ? "可见" : "共") + " " + result.total + " 项 · " + result.page + " / " + result.pages + " 页"));
    if (result.pages > 1) {
      const page = delta => { filters.page += delta; draw(); library.scrollIntoView?.({ block: "start" }); };
      const prev = localButton("上一页", () => page(-1)), next = localButton("下一页", () => page(1));
      prev.disabled = result.page === 1; next.disabled = result.page === result.pages;
      pagination.append(prev, next);
    }
  }
  draw();
  return wrap;
}
