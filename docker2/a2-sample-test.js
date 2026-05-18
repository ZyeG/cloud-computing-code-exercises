// Assignment 2 Sample Test Script
// Run with: node a2-sample-test.js
// Ensure services are running: docker compose up --build -d

const axios = require("axios");
const { Client } = require("pg");
const { createClient } = require("redis");
const { execSync } = require("child_process");

const API_URL = "http://localhost:3000";
let passedTests = 0;
let totalTests = 0;

// Utility to run a test and log results (async-safe)
async function test(description, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`✅ PASS: ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`❌ FAIL: ${description}`);
    console.error(err.message);
  }
}

// Utility to execute shell commands
function execCommand(command) {
  return execSync(command, { encoding: "utf8" }).trim();
}

// PostgreSQL client setup
const pgClient = new Client({
  host: "127.0.0.1", // Use IPv4 to avoid macOS IPv6 issues
  port: 5432,
  user: "user",
  password: "password",
  database: "tasksdb",
});

// Redis client setup
const redisClient = createClient({ url: "redis://localhost:6379" });

// Run tests sequentially
async function runTests() {
  try {
    await pgClient.connect();
    await redisClient.connect();

    // Reset database and Redis
    await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
    await redisClient.set("taskCount", 0);

    // 1. PostgreSQL: Table Schema
    await test("PostgreSQL tasks table exists with correct schema", async () => {
      const res = await pgClient.query(
        "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = 'tasks'"
      );
      const columns = res.rows;
      if (columns.length !== 2)
        throw new Error("Incorrect number of columns in tasks table");
      const idCol = columns.find((c) => c.column_name === "id");
      const dataCol = columns.find((c) => c.column_name === "data");
      if (!idCol || idCol.data_type !== "integer")
        throw new Error("Missing or incorrect id column");
      if (
        !dataCol ||
        dataCol.data_type !== "jsonb" ||
        dataCol.is_nullable !== "NO"
      )
        throw new Error("Missing or incorrect data column or not NOT NULL");
    });

    // 2. PostgreSQL: Initialization
    await test("Tasks table created after docker compose up", async () => {
      const res = await pgClient.query(
        "SELECT table_name FROM information_schema.tables WHERE table_name = 'tasks'"
      );
      if (res.rows.length !== 1) throw new Error("Tasks table not created");
    });

    // 3. Docker Compose: Configuration
    await test("Docker Compose services and configuration", async () => {
      const output = execCommand("docker compose config");
      if (!output.includes("api")) throw new Error("API service not defined");
      if (!output.includes("image: postgres:latest"))
        throw new Error("DB service not using postgres:latest");
      if (!output.includes("image: redis:latest"))
        throw new Error("Redis service not using redis:latest");
      if (!output.includes("app-network"))
        throw new Error("app-network not defined");
      if (!output.includes("db-data"))
        throw new Error("db-data volume not defined");
      if (!output.includes("/docker-entrypoint-initdb.d/init.sql"))
        throw new Error("init.sql not mounted");
    });

    // 4. Docker: Container Setup
    await test("API accessible on port 3000 and Dockerfile correct", async () => {
      try {
        await axios.get(`${API_URL}/tasks`);
      } catch (err) {
        throw new Error("API not accessible on http://localhost:3000");
      }
      const dockerfile = execCommand("cat Dockerfile");
      if (!dockerfile.includes("FROM node:22"))
        throw new Error("Dockerfile does not use node:22");
      if (
        !dockerfile.includes("COPY package*.json") ||
        !dockerfile.includes("npm install")
      )
        throw new Error(
          "Dockerfile does not copy package*.json or run npm install"
        );
      if (!dockerfile.includes("COPY ."))
        throw new Error("Dockerfile does not copy remaining files");
      if (!dockerfile.includes("EXPOSE 3000"))
        throw new Error("Dockerfile does not expose port 3000");
      if (!dockerfile.includes('CMD ["npm", "start"]'))
        throw new Error('Dockerfile does not define CMD ["npm", "start"]');
    });

    // 5. Node.js REST API: POST /tasks
    await test("POST /tasks valid input", async () => {
      const res = await axios.post(
        `${API_URL}/tasks`,
        {
          title: "Task 1",
          description: "Do something",
          status: "pending",
        },
        { headers: { "Content-Type": "application/json" } }
      );
      if (res.status !== 201) throw new Error("Expected 201 status");
      if (!res.data.id || typeof res.data.id !== "number")
        throw new Error("Missing or invalid id");
      const pgRes = await pgClient.query(
        "SELECT data FROM tasks WHERE id = $1",
        [res.data.id]
      );
      if (pgRes.rows.length !== 1)
        throw new Error("Task not stored in PostgreSQL");
      if (
        pgRes.rows[0].data.title !== "Task 1" ||
        pgRes.rows[0].data.description !== "Do something" ||
        pgRes.rows[0].data.status !== "pending"
      )
        throw new Error("Incorrect task data in PostgreSQL");
      const taskCount = await redisClient.get("taskCount");
      if (parseInt(taskCount) !== 1)
        throw new Error("taskCount not incremented in Redis");
    });

    await test("POST /tasks invalid input", async () => {
      try {
        await axios.post(
          `${API_URL}/tasks`,
          {
            description: "Do something",
            status: "pending",
          },
          { headers: { "Content-Type": "application/json" } }
        );
        throw new Error("Expected 400 error");
      } catch (err) {
        if (err.response.status !== 400) throw new Error("Expected 400 status");
        if (err.response.data.error !== "Title is required")
          throw new Error("Incorrect error message");
      }
    });

    // 6. Node.js REST API: GET /tasks
    await test("GET /tasks returns correct tasks", async () => {
      await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
      await redisClient.set("taskCount", 0);
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 1",
        description: "D1",
        status: "pending",
      });
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 2",
      });
      const res = await axios.get(`${API_URL}/tasks`);
      if (!Array.isArray(res.data)) throw new Error("Response not an array");
      if (res.data.length !== 2) throw new Error("Incorrect number of tasks");
      if (!res.data[0].id || !res.data[0].data)
        throw new Error("Missing id or data for task 1");
      if (!res.data[1].id || !res.data[1].data)
        throw new Error("Missing id or data for task 2");
      if (
        res.data[0].data.title !== "Task 1" ||
        res.data[0].data.description !== "D1" ||
        res.data[0].data.status !== "pending"
      )
        throw new Error("Incorrect data for task 1");
      if (
        res.data[1].data.title !== "Task 2" ||
        res.data[1].data.description !== "" ||
        res.data[1].data.status !== ""
      )
        throw new Error("Incorrect data for task 2");
    });

    // 7. Node.js REST API: GET /tasks/:id
    await test("GET /tasks/:id existing ID", async () => {
      await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
      const postRes = await axios.post(`${API_URL}/tasks`, {
        title: "Task 1",
        description: "D1",
        status: "pending",
      });
      const id = postRes.data.id;
      const res = await axios.get(`${API_URL}/tasks/${id}`);
      if (res.status !== 200) throw new Error("Expected 200 status");
      if (res.data.id !== id || !res.data.data)
        throw new Error("Incorrect id or missing data");
      if (
        res.data.data.title !== "Task 1" ||
        res.data.data.description !== "D1" ||
        res.data.data.status !== "pending"
      )
        throw new Error("Incorrect data values");
    });

    await test("GET /tasks/:id non-existent ID", async () => {
      try {
        await axios.get(`${API_URL}/tasks/999`);
        throw new Error("Expected 404 error");
      } catch (err) {
        if (err.response.status !== 404) throw new Error("Expected 404 status");
        if (err.response.data.error !== "Task not found")
          throw new Error("Incorrect error message");
      }
    });

    // 8. Node.js REST API: PUT /tasks/:id
    await test("PUT /tasks/:id partial update title", async () => {
      await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
      const postRes = await axios.post(`${API_URL}/tasks`, {
        title: "Task 1",
        description: "D1",
        status: "pending",
      });
      const id = postRes.data.id;
      const res = await axios.put(
        `${API_URL}/tasks/${id}`,
        { title: "New Title" },
        { headers: { "Content-Type": "application/json" } }
      );
      if (res.status !== 200) throw new Error("Expected 200 status");
      if (res.data.id !== id || !res.data.data)
        throw new Error("Incorrect id or missing data");
      if (res.data.data.title !== "New Title")
        throw new Error("Title not updated");
      if (res.data.data.description !== "D1")
        throw new Error("Description not preserved");
      if (res.data.data.status !== "pending")
        throw new Error("Status not preserved");
    });

    await test("PUT /tasks/:id non-existent ID", async () => {
      try {
        await axios.put(
          `${API_URL}/tasks/999`,
          { title: "New Title" },
          { headers: { "Content-Type": "application/json" } }
        );
        throw new Error("Expected 404 error");
      } catch (err) {
        if (err.response.status !== 404) throw new Error("Expected 404 status");
        if (err.response.data.error !== "Task not found")
          throw new Error("Incorrect error message");
      }
    });

    // 9. Node.js REST API: DELETE /tasks/:id
    await test("DELETE /tasks/:id successful", async () => {
      await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
      await redisClient.set("taskCount", 0);
      const postRes = await axios.post(`${API_URL}/tasks`, {
        title: "Task 1",
        description: "D1",
        status: "pending",
      });
      const id = postRes.data.id;
      const res = await axios.delete(`${API_URL}/tasks/${id}`);
      if (res.status !== 204) throw new Error("Expected 204 status");
      const pgRes = await pgClient.query("SELECT * FROM tasks WHERE id = $1", [
        id,
      ]);
      if (pgRes.rows.length !== 0)
        throw new Error("Task not removed from PostgreSQL");
      const taskCount = await redisClient.get("taskCount");
      if (parseInt(taskCount) !== 0)
        throw new Error("taskCount not decremented in Redis");
    });

    await test("DELETE /tasks/:id non-existent ID", async () => {
      try {
        await axios.delete(`${API_URL}/tasks/999`);
        throw new Error("Expected 404 error");
      } catch (err) {
        if (err.response.status !== 404) throw new Error("Expected 404 status");
        if (err.response.data.error !== "Task not found")
          throw new Error("Incorrect error message");
      }
    });

    // 10. Node.js REST API: GET /stats
    await test("GET /stats after adding and deleting tasks", async () => {
      await pgClient.query("TRUNCATE tasks RESTART IDENTITY");
      await redisClient.set("taskCount", 0);
      // Add 4 tasks
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 1",
        description: "D1",
        status: "pending",
      });
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 2",
        description: "D2",
        status: "done",
      });
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 3",
        description: "D3",
        status: "pending",
      });
      await axios.post(`${API_URL}/tasks`, {
        title: "Task 4",
        description: "D4",
        status: "done",
      });
      let res = await axios.get(`${API_URL}/stats`);
      if (res.status !== 200)
        throw new Error("Expected 200 status after adding tasks");
      if (res.data.taskCount !== 4)
        throw new Error("Expected taskCount of 4 after adding 4 tasks");
      // Delete 2 tasks
      const tasks = await axios.get(`${API_URL}/tasks`);
      await axios.delete(`${API_URL}/tasks/${tasks.data[0].id}`);
      await axios.delete(`${API_URL}/tasks/${tasks.data[1].id}`);
      res = await axios.get(`${API_URL}/stats`);
      if (res.status !== 200)
        throw new Error("Expected 200 status after deleting tasks");
      if (res.data.taskCount !== 2)
        throw new Error("Expected taskCount of 2 after deleting 2 tasks");
    });

    // Print summary
    console.log(`\nTest Summary: ${passedTests}/${totalTests} passed`);
    console.log(
      `Tests cover approximately 80% of the assignment requirements.`
    );
    if (passedTests === totalTests) {
      console.log(
        "🎉 All tests passed! You are likely to score at least 80/100 points."
      );
      console.log(
        "Note: Autograder includes additional cases (e.g., PUT full update, additional partial updates)."
      );
      process.exit(0);
    } else {
      console.log(
        "⚠️ Some tests failed. Debug using `docker compose logs` and manual curl requests."
      );
      console.log(
        'Example: curl -X POST http://localhost:3000/tasks -d \'{"title":"Task 1","description":"Do something","status":"pending"}\' -H "Content-Type: application/json"'
      );
      process.exit(1);
    }
  } finally {
    await pgClient.end();
    await redisClient.quit();
  }
}

// Execute tests
runTests().catch((err) => {
  console.error("Test suite error:", err);
  process.exit(1);
});
