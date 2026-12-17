require("dotenv").config();
const mongoose = require("mongoose");
require("../models/User");

const migratePhoneIndex = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing from environment variables.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const collection = mongoose.connection.collection("users");
  let indexes = await collection.indexes();

  for (const index of indexes) {
    if (
      Object.keys(index.key).length === 1 &&
      index.key.phone === 1 &&
      index.unique
    ) {
      await collection.dropIndex(index.name);
    }
  }

  indexes = await collection.indexes();
  const hasPhoneIndex = indexes.some(
    (index) =>
      Object.keys(index.key).length === 1 &&
      index.key.phone === 1 &&
      !index.unique
  );
  if (!hasPhoneIndex) {
    await collection.createIndex({ phone: 1 }, { sparse: true, name: "phone_1" });
  }

  console.log("Phone index is non-unique; duplicate phone numbers are allowed.");
};

migratePhoneIndex()
  .catch((error) => {
    console.error("Phone index migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
