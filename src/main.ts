type Status = "todo" | "progress" | "done";
type Priority = "low" | "medium" | "high";

interface Task {
    id: string;
    title: string;
    priority: Priority;
    date: string;
    desc: string;
    status: Status;
    createdAt: number;
}

const statuses: Status[] = ["todo", "progress", "done"];

// get an element by id with its type
function getEl<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

const modal = getEl<HTMLDialogElement>("modal");
const taskForm = getEl<HTMLFormElement>("taskForm");
const titleInput = getEl<HTMLInputElement>("title");
const priorityInput = getEl<HTMLSelectElement>("priority");
const dateInput = getEl<HTMLInputElement>("date");
const descInput = getEl<HTMLTextAreaElement>("desc");
const counter = getEl<HTMLElement>("counter");
const modalTitle = getEl<HTMLHeadingElement>("modalTitle");
const saveBtn = getEl<HTMLButtonElement>("saveBtn");
const titleError = getEl("titleError");
const dateError = getEl("dateError");
let tasks: Task[] = loadTasks();
let editId: string | null = null;

// read tasks from local storage
function loadTasks(): Task[] {
    try {
        return JSON.parse(localStorage.getItem("kanban-tasks") || "[]") as Task[];
    } catch {
        return [];
    }
}

const colors: Record<Priority, string> = {
    low: "bg-blue-50 text-blue-600",
    medium: "bg-amber-50 text-amber-600",
    high: "bg-red-50 text-red-600"
};

function getToday(): string {
    return new Date().toLocaleDateString("en-CA");
}

// save then show the new data
function saveTasks(): void {
    localStorage.setItem("kanban-tasks", JSON.stringify(tasks));
    showTasks();
}

function makeEl(tag: string, text: string, className: string = ""): HTMLElement {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = className;
    return el;
}

function makeButton(icon: string, text: string, className: string, action: () => void): HTMLButtonElement {
    const btn = makeEl("button", "", className) as HTMLButtonElement;
    btn.type = "button";
    btn.append(makeEl("i", "", "fa-solid fa-" + icon), text);
    btn.addEventListener("click", action);
    return btn;
}

// button that moves the task to another column
function makeMoveButton(task: Task, status: Status): HTMLButtonElement {
    const info = {
        todo: { icon: "rotate-left", text: "To Do", color: "bg-slate-100 text-slate-600" },
        progress: { icon: "play", text: "Start", color: "bg-amber-100 text-amber-700" },
        done: { icon: "check", text: "Complete", color: "bg-emerald-100 text-emerald-700" }
    }[status];

    return makeButton(info.icon, info.text, "flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold hover:brightness-95 " + info.color, () => moveTask(task.id, status));
}

function timeAgo(time: number): string {
    const minutes = Math.floor((Date.now() - time) / 60000);
    if (minutes < 1) return "Just now";
    if (minutes < 60) return minutes + "m ago";
    if (minutes < 1440) return Math.floor(minutes / 60) + "h ago";
    return Math.floor(minutes / 1440) + "d ago";
}

function makeInfo(icon: string, text: string, className: string = ""): HTMLElement {
    const span = makeEl("span", "", className);
    span.append(makeEl("i", "", "fa-regular fa-" + icon), " " + text);
    return span;
}

function makeCard(task: Task): HTMLElement {
    const card = makeEl("article", "", "card group rounded-xl border border-slate-200 bg-white p-4 hover:shadow-lg" + (task.status === "done" ? " opacity-75" : ""));

    const edit = makeButton("pen", "", "cursor-pointer rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600", () => openModal(task));
    edit.ariaLabel = "Edit";
    const remove = makeButton("trash", "", "cursor-pointer rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600", () => deleteTask(task.id));
    remove.ariaLabel = "Delete";
    const tools = makeEl("div", "", "flex gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100");
    tools.append(edit, remove);

    const top = makeEl("div", "", "flex min-h-7 items-center justify-between text-xs text-slate-400");
    top.append(makeEl("span", "● #" + String(tasks.indexOf(task) + 1).padStart(3, "0"), ""), tools);
    card.append(top, makeEl("h3", task.title, "my-2 text-base font-bold" + (task.status === "done" ? " text-slate-600 line-through" : "")));

    if (task.desc) {
        card.append(makeEl("p", task.desc, "mb-3 line-clamp-2 text-sm text-slate-500 wrap-anywhere"));
    }

    const badges = makeEl("div", "", "flex flex-wrap gap-2");
    const label = task.priority === "high" ? "high priority" : task.priority;
    badges.append(makeEl("span", label, "rounded-full px-2.5 py-1 text-xs font-bold uppercase " + colors[task.priority]));
    const isOpen = task.status !== "done" && task.date !== "";
    const soon = new Date();
    soon.setDate(soon.getDate() + 2);

    const isLate = isOpen && new Date(task.date) < new Date();

    if (isLate) {
        card.classList.add("ring-2", "ring-red-200");
        badges.append(makeEl("span", "⚠ overdue", "rounded-full px-2.5 py-1 text-xs font-bold uppercase bg-red-50 text-red-600"));
    } else if (isOpen && task.date <= soon.toLocaleDateString("en-CA")) {
        badges.append(makeEl("span", "due soon", "rounded-full px-2.5 py-1 text-xs font-bold uppercase bg-amber-50 text-amber-600"));
    }

    if (task.status === "done") {
        badges.append(makeEl("span", "✓ done", "rounded-full px-2.5 py-1 text-xs font-bold uppercase bg-emerald-100 text-emerald-600"));
    }

    const meta = makeEl("div", "", "my-3.5 flex flex-wrap gap-2 border-b border-slate-100 pb-3 text-sm text-slate-400");
    if (task.date) {
        const day = new Date(task.date + "T00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
        meta.append(makeInfo("calendar", day, isLate ? "font-bold text-red-600" : ""));
    }
    meta.append(makeInfo("clock", timeAgo(task.createdAt)));

    const actions = makeEl("div", "", "flex flex-wrap gap-2");
    actions.append(...statuses.filter((status) => status !== task.status).map((status) => makeMoveButton(task, status)));

    card.append(badges, meta, actions);
    return card;
}

function showTasks(): void {
    document.querySelectorAll<HTMLElement>(".column").forEach((column) => {
        const list = column.querySelector(".list") as HTMLElement;
        const items = tasks.filter((task) => task.status === column.dataset.status);
        list.replaceChildren(...items.map(makeCard));
        (column.querySelector(".count") as HTMLElement).textContent =
            items.length + (items.length === 1 ? " task" : " tasks");

        if (items.length === 0) {
            const empty = makeEl("div", "", "py-12 text-center text-slate-500");
            empty.append(
                makeEl("i", "", "fa-solid fa-folder-open mb-3 text-4xl text-slate-300"),
                makeEl("p", "No tasks yet"),
                makeEl("small", "Click + to add one", "block")
            );
            list.append(empty);
        }
    });
}

let toastTimer = 0;

function showToast(message: string): void {
    const toast = getEl("toast");
    toast.textContent = message;
    toast.classList.remove("opacity-0");
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.add("opacity-0"), 2500);
}

function moveTask(id: string, status: Status): void {
    tasks = tasks.map((task) => (task.id === id ? { ...task, status } : task));
    saveTasks();
}

function deleteTask(id: string): void {
    tasks = tasks.filter((task) => task.id !== id);
    saveTasks();
}

// no task means add, with a task means edit
function openModal(task?: Task): void {
    taskForm.reset();
    titleError.textContent = "";
    dateError.textContent = "";
    editId = task ? task.id : null;

    if (task) {
        titleInput.value = task.title;
        priorityInput.value = task.priority;
        dateInput.value = task.date;
        descInput.value = task.desc;
    }

    modalTitle.textContent = task ? "Edit Task" : "Create New Task";
    saveBtn.replaceChildren(
        makeEl("i", "", "fa-solid " + (task ? "fa-floppy-disk" : "fa-plus")),
        task ? " Save Changes" : " Add Task"
    );
    counter.textContent = descInput.value.length + "/500";
    modal.showModal();
}

taskForm.addEventListener("submit", (e: SubmitEvent) => {
    e.preventDefault();
    const title = titleInput.value.trim();

    titleError.textContent = "";
    dateError.textContent = "";

    if (!title) {
        titleError.textContent = "Task title is required";
    } else if (title.length < 3) {
        titleError.textContent = "Title must be at least 3 characters";
    } else if (title.length > 100) {
        titleError.textContent = "Title must be less than 100 characters";
    }

    if (dateInput.value && dateInput.value < getToday()) {
        dateError.textContent = "Due date cannot be in the past";
    }

    if (titleError.textContent || dateError.textContent) return;

    const data = {
        title,
        priority: priorityInput.value as Priority,
        date: dateInput.value,
        desc: descInput.value.trim()
    };

    if (editId) {
        tasks = tasks.map((task) => (task.id === editId ? { ...task, ...data } : task));
    } else {
        tasks.push({ id: Date.now().toString(), status: "todo", createdAt: Date.now(), ...data });
    }

    modal.close();
    saveTasks();
    showToast(editId ? "Task updated successfully" : "Task added successfully!");
});

titleInput.addEventListener("input", () => (titleError.textContent = ""));
dateInput.addEventListener("input", () => (dateError.textContent = ""));
// close when clicking outside the form
modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.close();
});
descInput.addEventListener("input", () => {
    counter.textContent = descInput.value.length + "/500";
});
getEl("newBtn").addEventListener("click", () => openModal());
getEl("closeBtn").addEventListener("click", () => modal.close());
getEl("cancelBtn").addEventListener("click", () => modal.close());

showTasks();

// update "time ago" every minute
setInterval(showTasks, 60000);
