import { app, ensureServerReady } from "../backend/server.js";

export default async function handler(req, res) {
  try {
    await ensureServerReady();
    return app(req, res);
  } catch (error) {
    console.error("Serverless API initialization failed:", error.message);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    return res.end(
      JSON.stringify({
        success: false,
        message: "Database connection is unavailable. Please try again shortly.",
      })
    );
  }
}
