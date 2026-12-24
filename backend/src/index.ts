import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { createApp } from "./app.js";

// Load backend/.env regardless of the folder the process was started from.
dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)) });

const port = Number(process.env.PORT || 4100);
const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";

await mongoose.connect(uri, { autoIndex: false });
console.log(`[db] connected to local MongoDB database "${mongoose.connection.name}"`);

createApp().listen(port, () => {
  console.log(`[backend] Cranfield rebuild API on http://localhost:${port}`);
});
