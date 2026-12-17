require("dotenv").config();
const mongoose = require("mongoose");

const removeIssueCoordinates = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing from environment variables.");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const result = await mongoose.connection.collection("issues").updateMany(
    {
      $or: [
        { coordinates: { $exists: true } },
        { latitude: { $exists: true } },
        { longitude: { $exists: true } },
      ],
    },
    {
      $unset: {
        coordinates: "",
        latitude: "",
        longitude: "",
      },
    }
  );

  console.log(
    `Removed legacy coordinate fields from ${result.modifiedCount} issue(s).`
  );
};

removeIssueCoordinates()
  .catch((error) => {
    console.error("Issue coordinate cleanup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
