// One-off, run manually at deploy time: creates the lookup index for the
// additive `portalmessages` collection. The app itself never creates
// indexes (autoIndex:false, existing rule), so this is explicit and
// idempotent — running it again is a no-op. It touches no other
// collection and reads/writes no customer data.
import mongoose from "mongoose";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27018/cranfield_local";
await mongoose.connect(uri, { autoIndex: false });
const collection = mongoose.connection.collection("portalmessages");
await collection.createIndex({ UserId: 1, DeletedAt: 1, CreatedAt: 1 });
console.log(`portalmessages index ready in database "${mongoose.connection.name}"`);
await mongoose.disconnect();
