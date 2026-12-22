"use client";

import { useCallback, useEffect, useState } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function Home() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ title: "", description: "", status: "pending" });
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/tasks`);
      if (!res.ok) throw new Error(`API error: ${res.status}`);
      setTasks(await res.json());
      setError("");
    } catch (err) {
      setError(
        "Could not reach the backend API. Make sure the Express server is running on " +
          API_URL
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const url = editingId
        ? `${API_URL}/api/tasks/${editingId}`
        : `${API_URL}/api/tasks`;
      const res = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          (data.errors && data.errors.join(", ")) || data.error || "Save failed"
        );
      }
      setForm({ title: "", description: "", status: "pending" });
      setEditingId(null);
      await loadTasks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(task) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      description: task.description || "",
      status: task.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleDelete(task) {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/tasks/${task.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      if (editingId === task.id) {
        setEditingId(null);
        setForm({ title: "", description: "", status: "pending" });
      }
      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>Test CRUD App</h1>
      <p className="sub">
        Next.js frontend → Express.js API → MySQL database. Add, edit and
        delete tasks below.
      </p>

      {error && <div className="error">{error}</div>}

      <div className="card">
        <form onSubmit={handleSubmit}>
          <input
            placeholder="Task title (required)"
            value={form.title}
            maxLength={200}
            required
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <textarea
            placeholder="Description (optional)"
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm({ ...form, description: e.target.value })
            }
          />
          <div className="row">
            <select
              style={{ width: "auto", marginBottom: 0 }}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="pending">Pending</option>
              <option value="done">Done</option>
            </select>
            <button type="submit" disabled={saving}>
              {saving
                ? "Saving…"
                : editingId
                  ? "Update task"
                  : "Add task"}
            </button>
            {editingId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm({ title: "", description: "", status: "pending" });
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>

      {loading ? (
        <p className="empty">Loading tasks…</p>
      ) : tasks.length === 0 ? (
        <div className="card empty">
          No tasks yet. Add your first task above.
        </div>
      ) : (
        tasks.map((task) => (
          <div className="card task" key={task.id}>
            <div>
              <h3>
                {task.title}
                <span className={`badge ${task.status === "done" ? "done" : ""}`}>
                  {task.status}
                </span>
              </h3>
              {task.description && <p>{task.description}</p>}
              <p style={{ marginTop: 6, fontSize: 12 }}>
                ID {task.id} · created{" "}
                {new Date(task.created_at).toLocaleString()}
              </p>
            </div>
            <div className="actions">
              <button
                type="button"
                className="secondary"
                onClick={() => startEdit(task)}
              >
                Edit
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => handleDelete(task)}
              >
                Delete
              </button>
            </div>
          </div>
        ))
      )}
    </main>
  );
}
