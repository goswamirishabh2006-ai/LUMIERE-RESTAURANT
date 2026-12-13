import { mkdir } from "node:fs/promises";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import { logger } from "../utils/logger.js";

let developmentMemoryServer = null;
let activeConnectionPromise = null;
const developmentDatabasePath = fileURLToPath(new URL("../.data/mongodb/", import.meta.url));

export function resolveMongoUri(env = process.env) {
  const isProduction = env.NODE_ENV === "production";
  const variable = isProduction ? "MONGODB_URI_PRODUCTION" : "MONGODB_URI_DEVELOPMENT";
  const uri = env[variable];

  if (!uri) {
    throw new Error(`${variable} is not set for the ${isProduction ? "production" : "development"} environment`);
  }

  return uri;
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (activeConnectionPromise) {
    return activeConnectionPromise;
  }

  mongoose.set("strictQuery", true);

  if (mongoose.connection.listenerCount("connected") === 0) {
    mongoose.connection.on("connected", () => {
      logger.info("MongoDB connected", { database: mongoose.connection.name });
    });
    mongoose.connection.on("error", (error) => {
      logger.error("MongoDB connection error", { message: error.message });
    });
    mongoose.connection.on("disconnected", () => {
      logger.warn("MongoDB disconnected");
    });
  }

  activeConnectionPromise = (async () => {
    let uri;
    try {
      uri = resolveMongoUri();
    } catch (error) {
      if (process.env.NODE_ENV === "production") throw error;
    }

    if (uri) {
      try {
        await mongoose.connect(uri, {
          dbName: "lumiere_restaurant",
          serverSelectionTimeoutMS: 10000,
        });
        return mongoose.connection;
      } catch (error) {
        if (process.env.NODE_ENV === "production") throw error;
        logger.warn("Configured development MongoDB is unavailable; using a persistent local database", {
          message: error.message,
        });
      }
    }

    await mkdir(developmentDatabasePath, { recursive: true });
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    developmentMemoryServer = await MongoMemoryServer.create({
      instance: { dbPath: developmentDatabasePath },
    });
    await mongoose.connect(developmentMemoryServer.getUri(), {
      dbName: "lumiere_restaurant",
    });
    logger.warn("Persistent local development database is active; configure MongoDB Atlas for a shared database");

    return mongoose.connection;
  })();

  try {
    return await activeConnectionPromise;
  } finally {
    activeConnectionPromise = null;
  }
}

export function isDevelopmentMemoryDB() {
  return Boolean(developmentMemoryServer);
}

export async function closeDevelopmentMemoryDB() {
  if (developmentMemoryServer) {
    await developmentMemoryServer.stop();
    developmentMemoryServer = null;
  }
}
