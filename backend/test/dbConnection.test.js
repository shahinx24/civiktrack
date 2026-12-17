const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const connectDB = require("../src/config/db");

test("local MongoDB connections require rs0 while remote URIs stay unchanged", async () => {
  const originalUri = process.env.MONGO_URI;
  const originalConnect = mongoose.connect;
  const originalLog = console.log;
  const connectCalls = [];
  mongoose.connect = async (uri, options) => {
    connectCalls.push({ uri, options });
    return {
      connection: {
        host: "127.0.0.1",
        client: {
          topology: {
            description: {
              type: "ReplicaSetWithPrimary",
              setName: "rs0",
            },
          },
        },
      },
    };
  };
  console.log = () => {};

  try {
    process.env.MONGO_URI = "mongodb://127.0.0.1:27017/civiktrack";
    await connectDB();
    process.env.MONGO_URI = "mongodb://db.example.test:27017/civiktrack";
    await connectDB();

    assert.deepEqual(connectCalls, [
      {
        uri: "mongodb://127.0.0.1:27017/civiktrack",
        options: { replicaSet: "rs0" },
      },
      {
        uri: "mongodb://db.example.test:27017/civiktrack",
        options: {},
      },
    ]);
  } finally {
    mongoose.connect = originalConnect;
    console.log = originalLog;
    if (originalUri === undefined) {
      delete process.env.MONGO_URI;
    } else {
      process.env.MONGO_URI = originalUri;
    }
  }
});
