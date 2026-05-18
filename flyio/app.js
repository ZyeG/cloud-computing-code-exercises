// app.js
import express from "express";

const app = express();
app.use(express.json());

// Environment variables
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || "ece1779a3apikey";

// In-memory storage
let tasks = [];
let nextId = 1;

// --- Middleware for API key authentication ---
function auth(req, res, next) {
  if (req.path === "/stats") return next(); // no auth needed
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Invalid or missing API key" });
  }
  const token = authHeader.split(" ")[1];
  if (token !== API_KEY) {
    return res.status(401).json({ error: "Invalid or missing API key" });
  }
  next();
}

app.use(auth);

// --- 1. POST /tasks ---
app.post("/tasks", (req, res) => {
  const { title, description = "", status = "" } = req.body;
  if (!title) return res.status(400).json({ error: "Title is required" });
  const newTask = { id: nextId++, title, description, status };
  tasks.push(newTask);
  res.status(201).json({ id: newTask.id });
});

// --- 2. GET /tasks ---
app.get("/tasks", (req, res) => {
  res.status(200).json(tasks);
});

// --- 3. GET /tasks/:id ---
app.get("/tasks/:id", (req, res) => {
  const task = tasks.find(t => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: "Task not found" });
  res.status(200).json(task);
});

// --- 4. PUT /tasks/:id ---
app.put("/tasks/:id", (req, res) => {
  const task = tasks.find(t => t.id === Number(req.params.id));
  if (!task) return res.status(404).json({ error: "Task not found" });
  Object.assign(task, req.body);
  res.status(200).json(task);
});

// --- 5. DELETE /tasks/:id ---
app.delete("/tasks/:id", (req, res) => {
  const idx = tasks.findIndex(t => t.id === Number(req.params.id));
  if (idx === -1) return res.status(404).json({ error: "Task not found" });
  tasks.splice(idx, 1);
  res.status(204).send();
});

// --- 6. GET /stats ---
app.get("/stats", (req, res) => {
  res.status(200).json({ taskCount: tasks.length });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));