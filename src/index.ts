import express from "express";
import type { Request, Response } from "express";
import db from "./db.js";
import { run as runPipeline } from "./run.js";
import cors from "cors";
import multer from "multer";
import { initCaddy } from "./configure-candy.js";
import { logsHandler } from "./logs.js";

const upload = multer();
const app = express();
const PORT = 3000;


app.use(cors());

app.use(express.json());

app.post('/deployments',  (req, res) => {
  console.log("Received deployment request with body:", req.body);
  const { git_url, image_tag } = req.body;

  const result = db.prepare(
    "INSERT INTO deployments (git_url, status, image_tag) VALUES (?, ?, ?)"
  ).run(git_url, 'PENDING', image_tag);

  const id = result.lastInsertRowid;

  res.status(202).json({ message: 'Build started', id });

  setImmediate(() => {
    runPipeline(id, git_url).catch(err => {
      console.error("Pipeline failed:", err);
    });
  });
});

app.get("/deployments", (req: Request, res: Response) => {
  const deployments = db
    .prepare("SELECT * FROM deployments ORDER BY created_at DESC")
    .all();

  res.json(deployments);
});

app.get('/deployments/:id/logs', logsHandler);

app.get('/logs/', (req, res) => {
  const logs = db.prepare("SELECT * FROM logs").all();
  res.json(logs);
});

await initCaddy();


app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});