import dotenv from "dotenv";
dotenv.config();

import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DirectoryLoader } from "@langchain/classic/document_loaders/fs/directory";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import { CharacterTextSplitter } from "@langchain/textsplitters";
import { OpenAIEmbeddings } from "@langchain/openai";
import matter from "gray-matter";
import { getOpenRouterConfiguration } from "../api/utils/openrouter.mjs";

const scriptPath = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(scriptPath), "..");
const defaultModel = "openai/text-embedding-3-small";

async function writeAtomically(destination, contents) {
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const temporaryPath = `${destination}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryPath, contents);
    await fs.rename(temporaryPath, destination);
  } finally {
    await fs.rm(temporaryPath, { force: true });
  }
}

async function readMatchingSnapshot(snapshotPath, fingerprint) {
  if (!snapshotPath) return null;
  try {
    const contents = await fs.readFile(snapshotPath, "utf8");
    const snapshot = JSON.parse(contents);
    return snapshot.source_fingerprint === fingerprint &&
      Array.isArray(snapshot.documents) &&
      snapshot.documents.length > 0 &&
      snapshot.total_documents === snapshot.documents.length
      ? contents
      : null;
  } catch (error) {
    if (error.code === "ENOENT" || error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function generateSimpleVectorStore({
  contentPath = path.join(projectRoot, "content"),
  outputPath = path.join(projectRoot, "vector_store/simple_vector_store.json"),
  cachePath = process.env.VECTOR_STORE_CACHE_PATH,
  model = process.env.OPENROUTER_EMBEDDING_MODEL || defaultModel,
  ifNeeded = false,
  createEmbeddings = () => {
    if (!process.env.OPENROUTER_API_KEY) {
      throw new Error(
        "OPENROUTER_API_KEY is required to regenerate the vector store",
      );
    }
    return new OpenAIEmbeddings({
      apiKey: process.env.OPENROUTER_API_KEY,
      model,
      configuration: getOpenRouterConfiguration(
        "Andrew Ford Blog Vector Store",
      ),
    });
  },
} = {}) {
  const loader = new DirectoryLoader(
    contentPath,
    { ".md": (filePath) => new TextLoader(filePath) },
    true,
    "ignore",
  );
  const documents = (await loader.load()).filter((document) => {
    const data = matter(document.pageContent).data;
    return !data.draft && data.permalink !== false;
  });
  if (documents.length === 0) throw new Error("No Markdown documents found");

  documents.sort((first, second) =>
    first.metadata.source.localeCompare(second.metadata.source, "en"),
  );
  const fingerprint = crypto.createHash("sha256");
  fingerprint.update(await fs.readFile(scriptPath));
  fingerprint.update(
    await fs.readFile(path.join(projectRoot, "package-lock.json")),
  );
  fingerprint.update(JSON.stringify(model));
  for (const document of documents) {
    fingerprint.update(
      JSON.stringify([
        path
          .relative(contentPath, document.metadata.source)
          .split(path.sep)
          .join("/"),
        document.pageContent,
      ]),
    );
  }
  const sourceFingerprint = fingerprint.digest("hex");

  if (ifNeeded) {
    for (const candidate of [outputPath, cachePath]) {
      const contents = await readMatchingSnapshot(candidate, sourceFingerprint);
      if (contents) {
        if (candidate !== outputPath)
          await writeAtomically(outputPath, contents);
        console.log("Vector store is up to date.");
        return "unchanged";
      }
    }
  }

  console.log(
    `Generating vector store for ${documents.length} Markdown files using ${model}.`,
  );
  const splitter = new CharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  const chunks = await splitter.splitDocuments(documents);
  if (chunks.length === 0) throw new Error("No document chunks generated");
  const embeddings = createEmbeddings();
  const processedDocuments = [];
  let embeddingDimension;
  for (let index = 0; index < chunks.length; index += 10) {
    const batch = chunks.slice(index, index + 10);
    console.log(
      `Embedding batch ${Math.floor(index / 10) + 1}/${Math.ceil(chunks.length / 10)}.`,
    );
    const vectors = await embeddings.embedDocuments(
      batch.map((document) => document.pageContent),
    );
    if (!Array.isArray(vectors) || vectors.length !== batch.length) {
      throw new Error(
        "Embedding response did not contain one vector per document",
      );
    }
    for (const [batchIndex, document] of batch.entries()) {
      const vector = vectors[batchIndex];
      if (
        !Array.isArray(vector) ||
        vector.length === 0 ||
        !vector.every(Number.isFinite)
      ) {
        throw new Error("Embedding response contained an invalid vector");
      }
      embeddingDimension ??= vector.length;
      if (vector.length !== embeddingDimension)
        throw new Error("Embedding dimensions do not match");
      processedDocuments.push({
        id: `doc_${index + batchIndex}`,
        pageContent: document.pageContent,
        metadata: document.metadata,
        embedding: vector,
      });
    }
  }
  const contents = JSON.stringify(
    {
      documents: processedDocuments,
      embeddings_model: model,
      source_fingerprint: sourceFingerprint,
      created_at: new Date().toISOString(),
      total_documents: processedDocuments.length,
    },
    null,
    2,
  );
  await writeAtomically(outputPath, contents);
  if (cachePath && cachePath !== outputPath)
    await writeAtomically(cachePath, contents);
  console.log(`Saved ${processedDocuments.length} documents to ${outputPath}.`);
  return "generated";
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  generateSimpleVectorStore({
    ifNeeded: process.argv.includes("--if-needed"),
  }).catch((error) => {
    console.error("Vector store generation failed:", error.message);
    process.exitCode = 1;
  });
}
