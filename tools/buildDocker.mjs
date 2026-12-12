import dotenv from "dotenv";
import { spawnSync } from "node:child_process";

dotenv.config();

if (!process.env.OPENROUTER_API_KEY) {
  console.error("OPENROUTER_API_KEY is required for the Docker build.");
  process.exitCode = 1;
} else {
  const argumentsList = [
    "build",
    "--secret",
    "id=OPENROUTER_API_KEY,env=OPENROUTER_API_KEY",
  ];
  if (process.env.OPENROUTER_EMBEDDING_MODEL) {
    argumentsList.push("--build-arg", "OPENROUTER_EMBEDDING_MODEL");
  }
  argumentsList.push("-t", "andrewford-blog", ".");
  const result = spawnSync("docker", argumentsList, { stdio: "inherit" });
  if (result.error) {
    console.error("Docker build failed:", result.error.message);
  }
  process.exitCode = result.status ?? 1;
}
