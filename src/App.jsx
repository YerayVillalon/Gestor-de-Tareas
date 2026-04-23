import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  Search,
  Plus,
  Trash2,
  Pencil,
  Calendar,
  Moon,
  Sun,
  Download,
  Upload,
  BarChart3,
  AlertCircle,
  ListTodo,
  X,
} from "lucide-react";

const STORAGE_KEY = "task-manager-pro-v1";
const THEME_KEY = "task-manager-pro-theme";

const PRIORITY_META = {
  low: { label: "Baja", score: 1, className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200" },
  medium: { label: "Media", score: 2, className: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" },
  high: { label: "Alta", score: 3, className: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300" },
  urgent: { label: "Urgente", score: 4, className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" },
};

const STATUS_OPTIONS = [
  { value: "all", label: "Todas" },
  { value: "pending", label: "Pendientes" },
  { value: "completed", label: "Completadas" },
  { value: "overdue", label: "Vencidas" },
  { value: "today", label: "Para hoy" },
];

const SORT_OPTIONS = [
  { value: "created-desc", label: "Más recientes" },
  { value: "created-asc", label: "Más antiguas" },
  { value: "due-asc", label: "Fecha límite" },
  { value: "priority-desc", label: "Mayor prioridad" },
  { value: "priority-asc", label: "Menor prioridad" },
  { value: "alphabetical", label: "A-Z" },
];

const initialForm = {
  title: "",
  description: "",
  dueDate: "",
  priority: "medium",
  tags: "",
  subtasks: "",
};

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function normalizeDate(dateString) {
  if (!dateString) return null;
  const date = new Date(dateString + "T23:59:59");
  return Number.isNaN(date.getTime()) ? null : date;
}

function isToday(dateString) {
  if (!dateString) return false;
  const today = new Date();
  const d = new Date(dateString + "T12:00:00");
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

function isOverdue(task) {
  if (task.completed || !task.dueDate) return false;
  const due = normalizeDate(task.dueDate);
  if (!due) return false;
  return due.getTime() < Date.now();
}

function formatDate(dateString) {
  if (!dateString) return "Sin fecha";
  const date = new Date(dateString + "T12:00:00");
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function parseCSV(value) {
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function buildTask(form) {
  return {
    id: uid(),
    title: form.title.trim(),
    description: form.description.trim(),
    dueDate: form.dueDate || "",
    priority: form.priority,
    completed: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tags: parseCSV(form.tags),
    subtasks: parseCSV(form.subtasks).map((text) => ({
      id: uid(),
      text,
      completed: false,
    })),
  };
}

function getCompletionPercent(tasks) {
  if (!tasks.length) return 0;
  const done = tasks.filter((t) => t.completed).length;
  return Math.round((done / tasks.length) * 100);
}

function exportData(tasks) {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "task-manager-backup.json";
  anchor.click();
  URL.revokeObjectURL(url);
}

function SectionCard({ children, className = "" }) {
  return (
    <div
      className={`rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-200/40 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20 ${className}`}
    >
      {children}
    </div>
  );
}

function ProgressBar({ value, thin = false }) {
  return (
    <div className={`${thin ? "h-2" : "h-3"} w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800`}>
      <div
        className="h-full rounded-full bg-slate-900 transition-all duration-300 dark:bg-slate-100"
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

function Modal({ open, title, children, onClose, onConfirm, confirmText }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-2xl p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {children}

        <div className="mt-6 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function TaskForm({ form, setForm, error }) {
  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium">Título</label>
          <input
            value={form.title}
            onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="Ej: Preparar portfolio para entrevistas"
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium">Descripción</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Añade contexto, pasos o detalles útiles"
            className="min-h-[120px] w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Fecha límite</label>
          <input
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Prioridad</label>
          <select
            value={form.priority}
            onChange={(e) => setForm((prev) => ({ ...prev, priority: e.target.value }))}
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="low">Baja</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Etiquetas</label>
          <input
            value={form.tags}
            onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))}
            placeholder="trabajo, java, portfolio"
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium">Subtareas</label>
          <input
            value={form.subtasks}
            onChange={(e) => setForm((prev) => ({ ...prev, subtasks: e.target.value }))}
            placeholder="crear diseño, conectar datos, probar app"
            className="w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [theme, setTheme] = useState("light");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("created-desc");
  const [selectedTag, setSelectedTag] = useState("all");
  const [view, setView] = useState("list");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [form, setForm] = useState(initialForm);
  const [editForm, setEditForm] = useState(initialForm);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setTasks(parsed);
      }
      const savedTheme = localStorage.getItem(THEME_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      }
    } catch {
      setTasks([]);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const allTags = useMemo(() => {
    return [...new Set(tasks.flatMap((task) => task.tags || []))].sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const stats = useMemo(() => {
    const completed = tasks.filter((t) => t.completed).length;
    const pending = tasks.length - completed;
    const overdue = tasks.filter((t) => isOverdue(t)).length;
    const dueToday = tasks.filter((t) => !t.completed && isToday(t.dueDate)).length;
    return { completed, pending, overdue, dueToday };
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    let list = [...tasks];

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((task) => {
        const haystack = [
          task.title,
          task.description,
          ...(task.tags || []),
          ...(task.subtasks || []).map((s) => s.text),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(q);
      });
    }

    if (statusFilter === "pending") list = list.filter((task) => !task.completed);
    if (statusFilter === "completed") list = list.filter((task) => task.completed);
    if (statusFilter === "overdue") list = list.filter((task) => isOverdue(task));
    if (statusFilter === "today") list = list.filter((task) => !task.completed && isToday(task.dueDate));

    if (priorityFilter !== "all") list = list.filter((task) => task.priority === priorityFilter);
    if (selectedTag !== "all") list = list.filter((task) => task.tags?.includes(selectedTag));

    list.sort((a, b) => {
      switch (sortBy) {
        case "created-asc":
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case "due-asc": {
          const da = normalizeDate(a.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
          const db = normalizeDate(b.dueDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
          return da - db;
        }
        case "priority-desc":
          return PRIORITY_META[b.priority].score - PRIORITY_META[a.priority].score;
        case "priority-asc":
          return PRIORITY_META[a.priority].score - PRIORITY_META[b.priority].score;
        case "alphabetical":
          return a.title.localeCompare(b.title);
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    return list;
  }, [tasks, query, statusFilter, priorityFilter, selectedTag, sortBy]);

  function resetForms() {
    setForm(initialForm);
    setEditForm(initialForm);
    setEditingTaskId(null);
    setError("");
  }

  function validateForm(data) {
    if (!data.title.trim()) return "El título es obligatorio.";
    if (data.title.trim().length < 3) return "El título debe tener al menos 3 caracteres.";
    if (data.description.trim().length > 500) return "La descripción no puede superar 500 caracteres.";
    return "";
  }

  function handleCreateTask() {
    const validationError = validateForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    const newTask = buildTask(form);
    setTasks((prev) => [newTask, ...prev]);
    resetForms();
    setIsCreateOpen(false);
  }

  function openEdit(task) {
    setEditingTaskId(task.id);
    setEditForm({
      title: task.title,
      description: task.description,
      dueDate: task.dueDate || "",
      priority: task.priority,
      tags: (task.tags || []).join(", "),
      subtasks: (task.subtasks || []).map((s) => s.text).join(", "),
    });
    setError("");
    setIsEditOpen(true);
  }

  function handleEditTask() {
    const validationError = validateForm(editForm);
    if (validationError) {
      setError(validationError);
      return;
    }

    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== editingTaskId) return task;
        const existingSubtasksMap = new Map((task.subtasks || []).map((s) => [s.text.toLowerCase(), s]));
        const nextSubtasks = parseCSV(editForm.subtasks).map((text) => {
          const existing = existingSubtasksMap.get(text.toLowerCase());
          return existing || { id: uid(), text, completed: false };
        });

        return {
          ...task,
          title: editForm.title.trim(),
          description: editForm.description.trim(),
          dueDate: editForm.dueDate || "",
          priority: editForm.priority,
          tags: parseCSV(editForm.tags),
          subtasks: nextSubtasks,
          updatedAt: new Date().toISOString(),
        };
      })
    );

    resetForms();
    setIsEditOpen(false);
  }

  function toggleTask(taskId) {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === taskId
          ? { ...task, completed: !task.completed, updatedAt: new Date().toISOString() }
          : task
      )
    );
  }

  function deleteTask(taskId) {
    setTasks((prev) => prev.filter((task) => task.id !== taskId));
  }

  function clearCompleted() {
    setTasks((prev) => prev.filter((task) => !task.completed));
  }

  function toggleSubtask(taskId, subtaskId) {
    setTasks((prev) =>
      prev.map((task) => {
        if (task.id !== taskId) return task;
        return {
          ...task,
          subtasks: task.subtasks.map((subtask) =>
            subtask.id === subtaskId
              ? { ...subtask, completed: !subtask.completed }
              : subtask
          ),
          updatedAt: new Date().toISOString(),
        };
      })
    );
  }

  function importData(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error();
        setTasks(parsed);
      } catch {
        setError("El archivo no es válido. Importa un JSON exportado por la app.");
        setIsCreateOpen(false);
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  }

  const completion = getCompletionPercent(tasks);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 text-slate-900 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
        >
          <div>
            <h1 className="text-3xl font-bold tracking-tight md:text-5xl">Task Manager Pro</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400 md:text-base">
              Gestor de tareas completo con prioridades, subtareas, filtros avanzados,
              persistencia local y experiencia lista para portfolio.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              className="inline-flex items-center rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => setTheme((prev) => (prev === "light" ? "dark" : "light"))}
            >
              {theme === "light" ? <Moon className="mr-2 h-4 w-4" /> : <Sun className="mr-2 h-4 w-4" />}
              {theme === "light" ? "Oscuro" : "Claro"}
            </button>

            <button
              className="inline-flex items-center rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              onClick={() => exportData(tasks)}
            >
              <Download className="mr-2 h-4 w-4" />
              Exportar
            </button>

            <label className="inline-flex cursor-pointer items-center rounded-2xl border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <input type="file" accept="application/json" className="hidden" onChange={importData} />
              <Upload className="mr-2 h-4 w-4" />
              Importar
            </label>

            <button
              className="inline-flex items-center rounded-2xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              onClick={() => {
                resetForms();
                setIsCreateOpen(true);
              }}
            >
              <Plus className="mr-2 h-4 w-4" />
              Nueva tarea
            </button>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            { title: "Total", value: tasks.length, icon: ListTodo },
            { title: "Completadas", value: stats.completed, icon: CheckCircle2 },
            { title: "Vencidas", value: stats.overdue, icon: AlertCircle },
            { title: "Para hoy", value: stats.dueToday, icon: Calendar },
          ].map((item) => (
            <SectionCard key={item.title}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-500 dark:text-slate-400">{item.title}</p>
                  <p className="mt-2 text-3xl font-bold">{item.value}</p>
                </div>
                <div className="rounded-2xl bg-slate-100 p-3 dark:bg-slate-800">
                  <item.icon className="h-6 w-6" />
                </div>
              </div>
            </SectionCard>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.2fr_2fr]">
          <SectionCard>
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <BarChart3 className="h-5 w-5" />
              Progreso general
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <div className="mb-2 flex items-center justify-between text-sm text-slate-600 dark:text-slate-400">
                  <span>{completion}% completado</span>
                  <span>{stats.completed}/{tasks.length || 0}</span>
                </div>
                <ProgressBar value={completion} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
                  <p className="text-slate-500">Pendientes</p>
                  <p className="mt-1 text-2xl font-semibold">{stats.pending}</p>
                </div>
                <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
                  <p className="text-slate-500">Etiquetas</p>
                  <p className="mt-1 text-2xl font-semibold">{allTags.length}</p>
                </div>
              </div>
            </div>
          </SectionCard>

          <SectionCard>
            <h2 className="text-xl font-bold">Controles</h2>
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
                <div className="relative xl:col-span-2">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar por título, descripción o etiqueta..."
                    className="w-full rounded-2xl border border-slate-300 py-3 pl-10 pr-4 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">Todas las prioridades</option>
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                  <option value="urgent">Urgente</option>
                </select>

                <select
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                  className="rounded-2xl border border-slate-300 px-4 py-3 outline-none transition focus:border-slate-500 dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="all">Todas las etiquetas</option>
                  {allTags.map((tag) => (
                    <option key={tag} value={tag}>{tag}</option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  className="rounded-2xl bg-slate-100 px-4 py-2 text-sm font-medium hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                  onClick={() => {
                    setQuery("");
                    setStatusFilter("all");
                    setPriorityFilter("all");
                    setSelectedTag("all");
                    setSortBy("created-desc");
                  }}
                >
                  Limpiar filtros
                </button>

                <button
                  className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                  onClick={clearCompleted}
                >
                  Eliminar completadas
                </button>
              </div>
            </div>
          </SectionCard>
        </div>

        <SectionCard className="mt-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <h2 className="text-xl font-bold">Tareas ({filteredTasks.length})</h2>
            <div className="inline-flex rounded-2xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                onClick={() => setView("list")}
                className={`rounded-2xl px-4 py-2 text-sm font-medium ${view === "list" ? "bg-white shadow dark:bg-slate-950" : ""}`}
              >
                Lista
              </button>
              <button
                onClick={() => setView("board")}
                className={`rounded-2xl px-4 py-2 text-sm font-medium ${view === "board" ? "bg-white shadow dark:bg-slate-950" : ""}`}
              >
                Resumen
              </button>
            </div>
          </div>

          {view === "list" ? (
            <div className="mt-6">
              {filteredTasks.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 p-10 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  <ListTodo className="mx-auto mb-4 h-10 w-10" />
                  <p className="text-lg font-medium">No hay tareas que coincidan.</p>
                  <p className="mt-1 text-sm">Prueba a cambiar los filtros o crea una nueva tarea.</p>
                </div>
              ) : (
                <div className="max-h-[900px] space-y-4 overflow-y-auto pr-2">
                  <AnimatePresence>
                    {filteredTasks.map((task) => {
                      const doneSubtasks = task.subtasks.filter((s) => s.completed).length;
                      const subtaskProgress = task.subtasks.length
                        ? Math.round((doneSubtasks / task.subtasks.length) * 100)
                        : 0;

                      return (
                        <motion.div
                          key={task.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                        >
                          <div className={`rounded-3xl border p-5 transition-all dark:border-slate-800 ${task.completed ? "opacity-70" : ""} ${isOverdue(task) ? "border-red-300 dark:border-red-900" : "border-slate-200"}`}>
                            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                              <div className="flex min-w-0 flex-1 gap-4">
                                <button
                                  className="mt-1"
                                  onClick={() => toggleTask(task.id)}
                                  aria-label={task.completed ? "Marcar pendiente" : "Marcar completada"}
                                >
                                  {task.completed ? (
                                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                                  ) : (
                                    <Circle className="h-6 w-6 text-slate-400" />
                                  )}
                                </button>

                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className={`text-lg font-semibold ${task.completed ? "line-through text-slate-400" : ""}`}>
                                      {task.title}
                                    </h3>
                                    <span className={`rounded-xl px-3 py-1 text-xs font-semibold ${PRIORITY_META[task.priority].className}`}>
                                      {PRIORITY_META[task.priority].label}
                                    </span>
                                    {isOverdue(task) && (
                                      <span className="rounded-xl bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                                        Vencida
                                      </span>
                                    )}
                                    {!task.completed && isToday(task.dueDate) && (
                                      <span className="rounded-xl bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                        Para hoy
                                      </span>
                                    )}
                                  </div>

                                  {task.description && (
                                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-400">
                                      {task.description}
                                    </p>
                                  )}

                                  <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-500 dark:text-slate-400">
                                    <span className="inline-flex items-center gap-1">
                                      <Calendar className="h-4 w-4" /> {formatDate(task.dueDate)}
                                    </span>
                                    <span>Creada: {formatDate(task.createdAt.slice(0, 10))}</span>
                                  </div>

                                  {!!task.tags?.length && (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                      {task.tags.map((tag) => (
                                        <span
                                          key={tag}
                                          className="rounded-xl bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                        >
                                          #{tag}
                                        </span>
                                      ))}
                                    </div>
                                  )}

                                  {!!task.subtasks?.length && (
                                    <div className="mt-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950">
                                      <div className="mb-3 flex items-center justify-between">
                                        <p className="text-sm font-medium">Subtareas</p>
                                        <span className="text-xs text-slate-500">
                                          {doneSubtasks}/{task.subtasks.length}
                                        </span>
                                      </div>

                                      <ProgressBar value={subtaskProgress} thin />

                                      <div className="mt-3 space-y-2">
                                        {task.subtasks.map((subtask) => (
                                          <label key={subtask.id} className="flex items-center gap-3 text-sm">
                                            <input
                                              type="checkbox"
                                              checked={subtask.completed}
                                              onChange={() => toggleSubtask(task.id, subtask.id)}
                                              className="h-4 w-4"
                                            />
                                            <span className={subtask.completed ? "line-through text-slate-400" : ""}>
                                              {subtask.text}
                                            </span>
                                          </label>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 gap-2 xl:flex-col">
                                <button
                                  className="rounded-2xl border border-slate-300 p-3 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                                  onClick={() => openEdit(task)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  className="rounded-2xl border border-slate-300 p-3 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                                  onClick={() => deleteTask(task.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {[
                { title: "Pendientes", data: tasks.filter((t) => !t.completed && !isOverdue(t)) },
                { title: "Vencidas", data: tasks.filter((t) => isOverdue(t)) },
                { title: "Completadas", data: tasks.filter((t) => t.completed) },
              ].map((column) => (
                <div key={column.title} className="rounded-3xl bg-slate-50 p-4 dark:bg-slate-950">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-semibold">{column.title}</h3>
                    <span className="rounded-xl bg-slate-200 px-3 py-1 text-xs font-semibold dark:bg-slate-800">
                      {column.data.length}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {column.data.length ? column.data.slice(0, 6).map((task) => (
                      <div key={task.id} className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900">
                        <p className="font-medium">{task.title}</p>
                        <p className="mt-1 text-xs text-slate-500">{formatDate(task.dueDate)}</p>
                      </div>
                    )) : (
                      <div className="rounded-2xl border border-dashed border-slate-300 p-4 text-sm text-slate-500 dark:border-slate-700">
                        Sin tareas.
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      <Modal
        open={isCreateOpen}
        title="Crear nueva tarea"
        onClose={() => {
          setIsCreateOpen(false);
          resetForms();
        }}
        onConfirm={handleCreateTask}
        confirmText="Guardar tarea"
      >
        <TaskForm form={form} setForm={setForm} error={error} />
      </Modal>

      <Modal
        open={isEditOpen}
        title="Editar tarea"
        onClose={() => {
          setIsEditOpen(false);
          resetForms();
        }}
        onConfirm={handleEditTask}
        confirmText="Guardar cambios"
      >
        <TaskForm form={editForm} setForm={setEditForm} error={error} />
      </Modal>
    </div>
  );
}
