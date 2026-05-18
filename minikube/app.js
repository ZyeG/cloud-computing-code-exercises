const express = require("express");
const app = express();

// Middleware to parse JSON bodies
app.use(express.json());

// In-memory task storage
let tasks = [];
let nextId = 1; // Auto-incrementing ID for tasks

// Authentication middleware: checks API key for all endpoints except /stats and /instance
const authMiddleware = (req, res, next) => {
  if (req.path === '/stats' || req.path === '/instance' || req.path === '/reset') {
    return next();
  }

  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "API key not configured on server" });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || authHeader !== `Bearer ${apiKey}`) {
    return res.status(401).json({ error: "Invalid or missing API key" });
  }

  next();
};

// Apply authentication middleware to all routes
app.use(authMiddleware);

// POST /reset: Reset the in-memory task storage (for autograding)
// DO NOT MODIFY THIS ENDPOINT
app.post("/reset", (_req, res) => {
  tasks = [];
  nextId = 1;
  res.status(204).send();
});

// POST /tasks: Create a new task
app.post("/tasks", (req, res) => {
  try {
    const { title, description = "", status = "" } = req.body;
    
    if (!title) {
      return res.status(400).json({ error: "Title is required" });
    }

    const newTask = {
      id: nextId++,
      title,
      description,
      status
    };

    tasks.push(newTask);
    res.status(201).json({ id: newTask.id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /tasks: Retrieve all tasks
app.get("/tasks", (req, res) => {
  try {
    res.status(200).json(tasks);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /tasks/:id: Retrieve a task by ID
app.get("/tasks/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const task = tasks.find(t => t.id === id);

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    res.status(200).json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// PUT /tasks/:id: Update a task by ID (supports partial update)
app.put("/tasks/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const taskIndex = tasks.findIndex(t => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found" });
    }

    const task = tasks[taskIndex];
    const { title, description, status } = req.body;

    if (title !== undefined) task.title = title;
    if (description !== undefined) task.description = description;
    if (status !== undefined) task.status = status;

    tasks[taskIndex] = task;

    res.status(200).json(task);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /tasks/:id: Delete a task by ID
app.delete("/tasks/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const taskIndex = tasks.findIndex(t => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: "Task not found" });
    }

    tasks.splice(taskIndex, 1);
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /stats: Retrieve task count
app.get("/stats", (req, res) => {
  try {
    res.status(200).json({ taskCount: tasks.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /instance: Return the pod’s hostname
app.get("/instance", (req, res) => {
  try {
    const hostname = process.env.HOSTNAME;
    res.status(200).json({ instance: hostname });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Start the server
const port = process.env.PORT || 3000;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});