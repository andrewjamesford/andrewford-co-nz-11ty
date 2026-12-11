import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { generateSimpleVectorStore } from "../tools/generateSimpleVectorStore.mjs";

test("regenerates when content or model changes and restores matching build cache", async (context) => {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), "blog-vector-test-"),
  );
  context.after(() => fs.rm(directory, { recursive: true, force: true }));
  const contentPath = path.join(directory, "content");
  const outputPath = path.join(directory, "output", "store.json");
  const cachePath = path.join(directory, "cache", "store.json");
  await fs.mkdir(contentPath);
  const articlePath = path.join(contentPath, "article.md");
  await fs.writeFile(articlePath, "First article");
  await fs.writeFile(
    path.join(contentPath, "draft.md"),
    "---\ndraft: true\n---\nUnpublished content",
  );
  let requests = 0;
  const options = {
    contentPath,
    outputPath,
    cachePath,
    ifNeeded: true,
    model: "test-model",
    createEmbeddings: () => ({
      embedDocuments: async (documents) => {
        requests++;
        return documents.map(() => [1, 2]);
      },
    }),
  };
  assert.equal(await generateSimpleVectorStore(options), "generated");
  assert.equal(await generateSimpleVectorStore(options), "unchanged");
  assert.equal(requests, 1);
  await fs.rm(outputPath);
  assert.equal(await generateSimpleVectorStore(options), "unchanged");
  assert.equal(requests, 1);
  await fs.writeFile(articlePath, "Updated article");
  assert.equal(await generateSimpleVectorStore(options), "generated");
  await fs.writeFile(path.join(contentPath, "second.md"), "Second article");
  assert.equal(await generateSimpleVectorStore(options), "generated");
  await fs.rm(articlePath);
  assert.equal(await generateSimpleVectorStore(options), "generated");
  assert.equal(
    await generateSimpleVectorStore({ ...options, model: "new-model" }),
    "generated",
  );
  assert.equal(requests, 5);
  const snapshot = JSON.parse(await fs.readFile(outputPath, "utf8"));
  assert.equal(snapshot.embeddings_model, "new-model");
  assert.equal(snapshot.documents.length, 1);
  assert.match(snapshot.documents[0].pageContent, /Second article/);
  assert.ok(
    snapshot.documents.every(
      (document) => !document.pageContent.includes("Unpublished content"),
    ),
  );
});

test("leaves the previous snapshot intact when an embedding batch fails", async (context) => {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), "blog-vector-test-"),
  );
  context.after(() => fs.rm(directory, { recursive: true, force: true }));
  const contentPath = path.join(directory, "content");
  const outputPath = path.join(directory, "store.json");
  await fs.mkdir(contentPath);
  await fs.writeFile(path.join(contentPath, "article.md"), "An article");
  await fs.writeFile(outputPath, "existing snapshot");
  await assert.rejects(
    generateSimpleVectorStore({
      contentPath,
      outputPath,
      cachePath: undefined,
      createEmbeddings: () => ({
        embedDocuments: async () => {
          throw new Error("Embedding service unavailable");
        },
      }),
    }),
    /Embedding service unavailable/,
  );
  assert.equal(await fs.readFile(outputPath, "utf8"), "existing snapshot");
});
