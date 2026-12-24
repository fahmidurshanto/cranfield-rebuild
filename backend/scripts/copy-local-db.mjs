// Copy the OLD local fake DB into the rebuild's own local Mongo, preserving
// collection names, _ids and every field. Read-only on the source.
// Usage: node scripts/copy-local-db.mjs [sourceUri] [destUri]
import mongoose from "mongoose";

const sourceUri = process.argv[2] || "mongodb://127.0.0.1:27017/cranfield_local";
const destUri = process.argv[3] || "mongodb://127.0.0.1:27018/cranfield_local";
const COLLECTIONS = ["users", "fileinfos", "contacts", "userloginlogs", "featureendpointmaps"];

const src = await mongoose.createConnection(sourceUri).asPromise();
const dst = await mongoose.createConnection(destUri).asPromise();

for (const name of COLLECTIONS) {
  const docs = await src.db.collection(name).find({}).toArray();
  const existing = await dst.db.collection(name).countDocuments({});
  if (existing > 0) {
    console.log(`${name}: destination already has ${existing} docs, skipping (no overwrite)`);
    continue;
  }
  if (docs.length) await dst.db.collection(name).insertMany(docs, { ordered: false });
  const after = await dst.db.collection(name).countDocuments({});
  console.log(`${name}: source=${docs.length} destination=${after}`);
}

await src.close();
await dst.close();
console.log("copy done — source untouched");
