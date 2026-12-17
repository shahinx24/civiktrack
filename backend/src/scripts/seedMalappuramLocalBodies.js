const mongoose = require("mongoose");
const LocalBody = require("../models/LocalBody");

const DISTRICT = "Malappuram";
const STATE = "Kerala";

const localBodies = [
  { name: "Alamkode Grama Panchayat", wardCount: 19 },
  { name: "Aliparamba Grama Panchayat", wardCount: 21 },
  { name: "Amarambalam Grama Panchayat", wardCount: 19 },
  { name: "Anakkayam Grama Panchayat", wardCount: 23 },
  { name: "Angadippuram Grama Panchayat", wardCount: 23 },
  { name: "Areacode Block Panchayat", wardCount: 16 },
  { name: "Areacode Grama Panchayat", wardCount: 18 },
  { name: "ARNagar Grama Panchayat", wardCount: 21 },
  { name: "Athavanad Grama Panchayat", wardCount: 22 },
  { name: "Chaliyar Grama Panchayat", wardCount: 14 },
  { name: "Cheacode Grama Panchayat", wardCount: 18 },
  { name: "Chelembra Grama Panchayat", wardCount: 18 },
  { name: "Cheriyamundam Grama Panchayat", wardCount: 18 },
  { name: "Cherukavu Grama Panchayat", wardCount: 19 },
  { name: "Chokkad Grama Panchayat", wardCount: 18 },
  { name: "Chungathara Grama Panchayat", wardCount: 20 },
  { name: "Edakkara Grama Panchayat", wardCount: 16 },
  { name: "Edapal Grama Panchayat", wardCount: 19 },
  { name: "Edappatta Grama Panchayat", wardCount: 15 },
  { name: "Edarikode Grama Panchayat", wardCount: 16 },
  { name: "Edavanna Grama Panchayat", wardCount: 22 },
  { name: "Edayur Grama Panchayat", wardCount: 19 },
  { name: "Elamkulam Grama Panchayat", wardCount: 16 },
  { name: "Irimbiliyam Grama Panchayat", wardCount: 17 },
  { name: "Kaladi Grama Panchayat", wardCount: 16 },
  { name: "Kalikavu Block Panchayat", wardCount: 14 },
  { name: "Kalikavu Grama Panchayat", wardCount: 19 },
  { name: "Kalpakanchery Grama Panchayat", wardCount: 19 },
  { name: "Kannamangalam Grama Panchayat", wardCount: 20 },
  { name: "Karulai Grama Panchayat", wardCount: 15 },
  { name: "Karuvarakundu Grama Panchayat", wardCount: 21 },
  { name: "Kavanur Grama Panchayat", wardCount: 19 },
  { name: "Keezhattur Grama Panchayat", wardCount: 19 },
  { name: "Keezhuparamba Grama Panchayat", wardCount: 14 },
  { name: "Kodur Grama Panchayat", wardCount: 19 },
  { name: "Kondotty Block Panchayat", wardCount: 17 },
  { name: "Kondotty Municipality", wardCount: 40 },
  { name: "Koottilangadi Grama Panchayat", wardCount: 19 },
  { name: "Kottakkal Municipality", wardCount: 32 },
  { name: "Kuruva Grama Panchayat", wardCount: 22 },
  { name: "Kuttippuram Block Panchayat", wardCount: 16 },
  { name: "Kuttippuram Grama Panchayat", wardCount: 23 },
  { name: "Kuzhimanna Grama Panchayat", wardCount: 18 },
  { name: "Makkaraparamba Grama Panchayat", wardCount: 13 },
  { name: "Malappuram Block Panchayat", wardCount: 15 },
  { name: "Malappuram District Panchayat", wardCount: 32 },
  { name: "Malappuram Municipality", wardCount: 40 },
  { name: "Mampad Grama Panchayat", wardCount: 22 },
  { name: "Mangalam Grama Panchayat", wardCount: 20 },
  { name: "Manjeri Municipality", wardCount: 50 },
  { name: "Mankada Block Panchayat", wardCount: 13 },
  { name: "Mankada Grama Panchayat", wardCount: 18 },
  { name: "Marakkara Grama Panchayat", wardCount: 20 },
  { name: "Maranchery Grama Panchayat", wardCount: 19 },
  { name: "Melattur Grama Panchayat", wardCount: 16 },
  { name: "Moonniyur Grama Panchayat", wardCount: 23 },
  { name: "Moorkkanad Grama Panchayat", wardCount: 19 },
  { name: "Moothedam Grama Panchayat", wardCount: 15 },
  { name: "Morayur Grama Panchayat", wardCount: 18 },
  { name: "Muthuvalloor Grama Panchayat", wardCount: 15 },
  { name: "Nannambra Grama Panchayat", wardCount: 21 },
  { name: "Nannammukku Grama Panchayat", wardCount: 17 },
  { name: "Nilambur Municipality", wardCount: 33 },
  { name: "Nilambur Block Panchayat", wardCount: 13 },
  { name: "Niramaruthur Grama Panchayat", wardCount: 17 },
  { name: "Oorakam Grama Panchayat", wardCount: 17 },
  { name: "Othukkungal Grama Panchayat", wardCount: 20 },
  { name: "Ozhur Grama Panchayat", wardCount: 18 },
  { name: "Pallikkal Grama Panchayat", wardCount: 22 },
  { name: "Pandikkad Grama Panchayat", wardCount: 23 },
  { name: "Parappanangadi Municipality", wardCount: 45 },
  { name: "Parappur Grama Panchayat", wardCount: 19 },
  { name: "Perinthalmanna Block Panchayat", wardCount: 17 },
  { name: "Perinthalmanna Municipality", wardCount: 34 },
  { name: "Perumanna Klari Grama Panchayat", wardCount: 16 },
  { name: "Perumpadappa Block Panchayat", wardCount: 13 },
  { name: "Perumpadappa Grama Panchayat", wardCount: 18 },
  { name: "Peruvalloor Grama Panchayat", wardCount: 19 },
  { name: "Ponmala Grama Panchayat", wardCount: 18 },
  { name: "Ponmundam Grama Panchayat", wardCount: 16 },
  { name: "Ponnani Block Panchayat", wardCount: 13 },
  { name: "Ponnani Municipality", wardCount: 51 },
  { name: "Pookkottur Grama Panchayat", wardCount: 19 },
  { name: "Porur Grama Panchayat", wardCount: 17 },
  { name: "Pothukallu Grama Panchayat", wardCount: 17 },
  { name: "Pulamanthole Grama Panchayat", wardCount: 20 },
  { name: "Pulikkal Grama Panchayat", wardCount: 21 },
  { name: "Pulpatta Grama Panchayat", wardCount: 21 },
  { name: "Purathur Grama Panchayat", wardCount: 20 },
  { name: "Puzhakkattiri Grama Panchayat", wardCount: 17 },
  { name: "Tanalur Grama Panchayat", wardCount: 23 },
  { name: "Tanur Block Panchayat", wardCount: 16 },
  { name: "Tanur Municipality", wardCount: 44 },
  { name: "Tavanur Grama Panchayat", wardCount: 19 },
  { name: "Thalakkad Grama Panchayat", wardCount: 19 },
  { name: "Thazhekkode Grama Panchayat", wardCount: 21 },
  { name: "Thenhipalam Grama Panchayat", wardCount: 17 },
  { name: "Thennala Grama Panchayat", wardCount: 17 },
  { name: "Thirunavaya Grama Panchayat", wardCount: 23 },
  { name: "Thiruvali Grama Panchayat", wardCount: 16 },
  { name: "Thrikkalangodu Grama Panchayat", wardCount: 23 },
  { name: "Tirur Block Panchayat", wardCount: 15 },
  { name: "Tirur Municipality", wardCount: 38 },
  { name: "Tirurangadi Block Panchayat", wardCount: 15 },
  { name: "Tirurangadi Municipality", wardCount: 39 },
  { name: "Triprangode Grama Panchayat", wardCount: 21 },
  { name: "Tuvvur Grama Panchayat", wardCount: 17 },
  { name: "Urangattiri Grama Panchayat", wardCount: 21 },
  { name: "Valanchery Municipality", wardCount: 33 },
  { name: "Valavannur Grama Panchayat", wardCount: 19 },
  { name: "Vallikkunnu Grama Panchayat", wardCount: 23 },
  { name: "Vattamkulam Grama Panchayat", wardCount: 19 },
  { name: "Vazhakkad Grama Panchayat", wardCount: 19 },
  { name: "Vazhayur Grama Panchayat", wardCount: 17 },
  { name: "Vazhikkadavu Grama Panchayat", wardCount: 23 },
  { name: "Veliancode Grama Panchayat", wardCount: 18 },
  { name: "Vengara Block Panchayat", wardCount: 15 },
  { name: "Vengara Grama Panchayat", wardCount: 23 },
  { name: "Vettathur Grama Panchayat", wardCount: 16 },
  { name: "Vettom Grama Panchayat", wardCount: 22 },
  { name: "Wandoor Block Panchayat", wardCount: 15 },
  { name: "Wandoor Grama Panchayat", wardCount: 24 },
];

const getLocalBodyType = (name) => {
  if (name.endsWith("Block Panchayat")) return "Block Panchayat";
  if (name.endsWith("District Panchayat")) return "District Panchayat";
  if (name.endsWith("Municipality")) return "Municipality";
  if (name.endsWith("Municipal Corporation")) return "Municipal Corporation";
  if (name.endsWith("Grama Panchayat")) return "Grama Panchayat";
  throw new Error(`Unsupported local body type in input: ${name}`);
};

const normalizeName = (name) => name.trim().toLocaleLowerCase("en-IN");

const assertUniqueInput = () => {
  const seen = new Map();
  for (const localBody of localBodies) {
    if (!localBody.name || !Number.isInteger(localBody.wardCount) || localBody.wardCount < 1) {
      throw new Error("Input contains a local body with an invalid name or ward count.");
    }
    const key = normalizeName(localBody.name);
    if (seen.has(key)) {
      const previous = seen.get(key);
      if (previous.wardCount !== localBody.wardCount) {
        throw new Error(`Input has conflicting ward counts for ${localBody.name}.`);
      }
      continue;
    }
    seen.set(key, localBody);
    getLocalBodyType(localBody.name);
  }
  return seen;
};

class SeedConflictError extends Error {
  constructor(conflicts) {
    super("Existing LocalBody records conflict with the supplied data.");
    this.conflicts = conflicts;
  }
}

const dropLegacyCodeIndex = async () => {
  const indexes = await LocalBody.collection.indexes();
  const legacyCodeIndexes = indexes.filter(
    (index) =>
      index.unique &&
      !index.sparse &&
      Object.keys(index.key).length === 1 &&
      index.key.code === 1
  );
  for (const index of legacyCodeIndexes) {
    await LocalBody.collection.dropIndex(index.name);
  }
};

const seed = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required.");
  }
  const uniqueInput = assertUniqueInput();
  const duplicateRecordsSkipped = localBodies.length - uniqueInput.size;
  const mongoUri = process.env.MONGO_URI;
  const hostname = new URL(mongoUri).hostname.toLowerCase();
  const isLocalMongo = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(hostname);

  const connection = await mongoose.connect(mongoUri, {
    ...(isLocalMongo ? { replicaSet: "rs0" } : {}),
    serverSelectionTimeoutMS: 10000,
  });
  if (
    isLocalMongo &&
    (connection.connection.client.topology.description.type !== "ReplicaSetWithPrimary" ||
      connection.connection.client.topology.description.setName !== "rs0")
  ) {
    await mongoose.disconnect();
    throw new Error("Local MongoDB must be initialized as replica set rs0.");
  }
  await LocalBody.init();
  await dropLegacyCodeIndex();

  const session = await mongoose.startSession();
  let summary;
  try {
    await session.withTransaction(async () => {
      const existing = await LocalBody.find({
        district: new RegExp(`^${DISTRICT}$`, "i"),
        state: new RegExp(`^${STATE}$`, "i"),
      })
        .session(session)
        .lean();
      const byName = new Map();
      for (const record of existing) {
        const key = normalizeName(record.name);
        const matches = byName.get(key) || [];
        matches.push(record);
        byName.set(key, matches);
      }

      const conflicts = [];
      const updates = [];
      const inserts = [];
      let retained = 0;
      for (const localBody of uniqueInput.values()) {
        const matches = byName.get(normalizeName(localBody.name)) || [];
        if (matches.length > 1) {
          conflicts.push({ name: localBody.name, reason: "Duplicate existing records." });
          continue;
        }

        const existingRecord = matches[0];
        const type = getLocalBodyType(localBody.name);
        if (existingRecord) {
          if (existingRecord.type !== type) {
            conflicts.push({
              name: localBody.name,
              existingType: existingRecord.type,
              suppliedType: type,
              reason: "Local body type differs.",
            });
          } else if (
            existingRecord.wardCount !== undefined &&
            existingRecord.wardCount !== null &&
            existingRecord.wardCount !== localBody.wardCount
          ) {
            conflicts.push({
              name: localBody.name,
              existingWardCount: existingRecord.wardCount,
              suppliedWardCount: localBody.wardCount,
              reason: "Ward count differs.",
            });
          } else if (existingRecord.wardCount === localBody.wardCount) {
            retained += 1;
          } else {
            updates.push({
              updateOne: {
                filter: { _id: existingRecord._id },
                update: { $set: { wardCount: localBody.wardCount } },
              },
            });
          }
        } else {
          inserts.push({
            insertOne: {
              document: {
                name: localBody.name,
                type,
                district: DISTRICT,
                state: STATE,
                wardCount: localBody.wardCount,
              },
            },
          });
        }
      }

      if (conflicts.length) throw new SeedConflictError(conflicts);

      const operations = [...updates, ...inserts];
      const result = operations.length
        ? await LocalBody.bulkWrite(operations, { session, ordered: true })
        : { insertedCount: 0, modifiedCount: 0 };

      summary = {
        inputRecords: localBodies.length,
        distinctInputRecords: uniqueInput.size,
        inserted: result.insertedCount,
        existingUpdated: updates.length,
        existingRetained: retained,
        duplicateRecordsSkipped,
        failed: 0,
      };
    });

    const stored = await LocalBody.find({
      district: DISTRICT,
      state: STATE,
      name: { $in: [...uniqueInput.values()].map(({ name }) => name) },
    })
      .select("name wardCount type")
      .sort({ name: 1 })
      .lean();
    const storedByName = new Map(stored.map((record) => [normalizeName(record.name), record]));
    const mismatches = [...uniqueInput.values()]
      .filter((record) => storedByName.get(normalizeName(record.name))?.wardCount !== record.wardCount)
      .map((record) => ({
        name: record.name,
        expectedWardCount: record.wardCount,
        storedWardCount: storedByName.get(normalizeName(record.name))?.wardCount ?? null,
      }));

    if (stored.length !== uniqueInput.size || mismatches.length) {
      throw new Error("Post-seed verification did not match all input records.");
    }

    console.log(JSON.stringify({
      success: true,
      ...summary,
      mismatches,
      records: stored.map(({ name, wardCount }) => ({ name, wardCount })),
    }, null, 2));
  } finally {
    await session.endSession();
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  require("dotenv").config();
  seed().catch((error) => {
    const result = error instanceof SeedConflictError
      ? { success: false, conflicts: error.conflicts }
      : {
          success: false,
          errorName: error.name,
          errorCode: error.code || null,
          message: error instanceof Error ? error.message : "Seed failed.",
        };
    console.error(JSON.stringify(result, null, 2));
    process.exitCode = 1;
  });
}

module.exports = {
  localBodies,
  getLocalBodyType,
  assertUniqueInput,
};
