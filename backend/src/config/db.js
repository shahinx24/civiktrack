const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from environment variables");
    }

    const mongoUri = process.env.MONGO_URI;
    const hostname = new URL(mongoUri).hostname.toLowerCase();
    const isLocalMongo = [
      "localhost",
      "127.0.0.1",
      "::1",
      "[::1]",
    ].includes(hostname);
    const connection = await mongoose.connect(
      mongoUri,
      isLocalMongo ? { replicaSet: "rs0" } : {}
    );
    const topology = connection.connection.client.topology.description;

    if (
      isLocalMongo &&
      (topology.type !== "ReplicaSetWithPrimary" || topology.setName !== "rs0")
    ) {
      await mongoose.disconnect();
      throw new Error("Local MongoDB must be initialized as replica set rs0.");
    }

    console.log(`MongoDB Connected: ${connection.connection.host}`);

  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
