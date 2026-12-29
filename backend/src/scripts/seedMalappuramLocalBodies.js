const mongoose = require("mongoose");
const Area = require("../models/Area");
const LocalBody = require("../models/LocalBody");
const { buildWardSyncOperations } = require("../services/localBodyWardSync");

const DISTRICT = "Malappuram";
const STATE = "Kerala";

const localBodies = [
  { name: "Alamkode Grama Panchayat", wardCount: 1 },
  { name: "Aliparamba Grama Panchayat", wardCount: 2 },
  { name: "Amarambalam Grama Panchayat", wardCount: 3 },
  { name: "Anakkayam Grama Panchayat", wardCount: 4 },
  { name: "Angadippuram Grama Panchayat", wardCount: 5 },
  { name: "Areacode Block Panchayat", wardCount: 6 },
  { name: "Areacode Grama Panchayat", wardCount: 7 },
  { name: "ARNagar Grama Panchayat", wardCount: 8 },
  { name: "Athavanad Grama Panchayat", wardCount: 9 },
  { name: "Chaliyar Grama Panchayat", wardCount: 10 },
  { name: "Cheacode Grama Panchayat", wardCount: 11 },
  { name: "Chelembra Grama Panchayat", wardCount: 12 },
  { name: "Cheriyamundam Grama Panchayat", wardCount: 13 },
  { name: "Cherukavu Grama Panchayat", wardCount: 14 },
  { name: "Chokkad Grama Panchayat", wardCount: 15 },
  { name: "Chungathara Grama Panchayat", wardCount: 16 },
  { name: "Edakkara Grama Panchayat", wardCount: 17 },
  { name: "Edapal Grama Panchayat", wardCount: 18 },
  { name: "Edappatta Grama Panchayat", wardCount: 19 },
  { name: "Edarikode Grama Panchayat", wardCount: 20 },
  { name: "Edavanna Grama Panchayat", wardCount: 21 },
  { name: "Edayur Grama Panchayat", wardCount: 22 },
  { name: "Elamkulam Grama Panchayat", wardCount: 23 },
  { name: "Irimbiliyam Grama Panchayat", wardCount: 24 },
  { name: "Kaladi Grama Panchayat", wardCount: 25 },
  { name: "Kalikavu Block Panchayat", wardCount: 26 },
  { name: "Kalikavu Grama Panchayat", wardCount: 27 },
  { name: "Kalpakanchery Grama Panchayat", wardCount: 28 },
  { name: "Kannamangalam Grama Panchayat", wardCount: 29 },
  { name: "Karulai Grama Panchayat", wardCount: 30 },
  { name: "Karuvarakundu Grama Panchayat", wardCount: 31 },
  { name: "Kavanur Grama Panchayat", wardCount: 32 },
  { name: "Keezhattur Grama Panchayat", wardCount: 33 },
  { name: "Keezhuparamba Grama Panchayat", wardCount: 34 },
  { name: "Kodur Grama Panchayat", wardCount: 35 },
  { name: "Kondotty Block Panchayat", wardCount: 36 },
  { name: "Kondotty Municipality", wardCount: 37 },
  { name: "Koottilangadi Grama Panchayat", wardCount: 38 },
  { name: "Kottakkal Municipality", wardCount: 39 },
  { name: "Kuruva Grama Panchayat", wardCount: 40 },
  { name: "Kuttippuram Block Panchayat", wardCount: 41 },
  { name: "Kuttippuram Grama Panchayat", wardCount: 42 },
  { name: "Kuzhimanna Grama Panchayat", wardCount: 43 },
  { name: "Makkaraparamba Grama Panchayat", wardCount: 44 },
  { name: "Malappuram Block Panchayat", wardCount: 45 },
  { name: "Malappuram District Panchayat", wardCount: 46 },
  { name: "Malappuram Municipality", wardCount: 47 },
  { name: "Mampad Grama Panchayat", wardCount: 48 },
  { name: "Mangalam Grama Panchayat", wardCount: 49 },
  { name: "Manjeri Municipality", wardCount: 50 },
  { name: "Mankada Block Panchayat", wardCount: 51 },
  { name: "Mankada Grama Panchayat", wardCount: 52 },
  { name: "Marakkara Grama Panchayat", wardCount: 53 },
  { name: "Maranchery Grama Panchayat", wardCount: 54 },
  { name: "Melattur Grama Panchayat", wardCount: 55 },
  { name: "Moonniyur Grama Panchayat", wardCount: 56 },
  { name: "Moorkkanad Grama Panchayat", wardCount: 57 },
  { name: "Moothedam Grama Panchayat", wardCount: 58 },
  { name: "Morayur Grama Panchayat", wardCount: 59 },
  { name: "Muthuvalloor Grama Panchayat", wardCount: 60 },
  { name: "Nannambra Grama Panchayat", wardCount: 61 },
  { name: "Nannammukku Grama Panchayat", wardCount: 62 },
  { name: "Nilambur Municipality", wardCount: 63 },
  { name: "Nilambur Block Panchayat", wardCount: 64 },
  { name: "Niramaruthur Grama Panchayat", wardCount: 65 },
  { name: "Oorakam Grama Panchayat", wardCount: 66 },
  { name: "Othukkungal Grama Panchayat", wardCount: 67 },
  { name: "Ozhur Grama Panchayat", wardCount: 68 },
  { name: "Pallikkal Grama Panchayat", wardCount: 69 },
  { name: "Pandikkad Grama Panchayat", wardCount: 70 },
  { name: "Parappanangadi Municipality", wardCount: 71 },
  { name: "Parappur Grama Panchayat", wardCount: 72 },
  { name: "Perinthalmanna Block Panchayat", wardCount: 73 },
  { name: "Perinthalmanna Municipality", wardCount: 74 },
  { name: "Perumanna Klari Grama Panchayat", wardCount: 75 },
  { name: "Perumpadappa Block Panchayat", wardCount: 76 },
  { name: "Perumpadappa Grama Panchayat", wardCount: 77 },
  { name: "Peruvalloor Grama Panchayat", wardCount: 78 },
  { name: "Ponmala Grama Panchayat", wardCount: 79 },
  { name: "Ponmundam Grama Panchayat", wardCount: 80 },
  { name: "Ponnani Block Panchayat", wardCount: 81 },
  { name: "Ponnani Municipality", wardCount: 82 },
  { name: "Pookkottur Grama Panchayat", wardCount: 83 },
  { name: "Porur Grama Panchayat", wardCount: 84 },
  { name: "Pothukallu Grama Panchayat", wardCount: 85 },
  { name: "Pulamanthole Grama Panchayat", wardCount: 86 },
  { name: "Pulikkal Grama Panchayat", wardCount: 87 },
  { name: "Pulpatta Grama Panchayat", wardCount: 88 },
  { name: "Purathur Grama Panchayat", wardCount: 89 },
  { name: "Puzhakkattiri Grama Panchayat", wardCount: 90 },
  { name: "Tanalur Grama Panchayat", wardCount: 91 },
  { name: "Tanur Block Panchayat", wardCount: 92 },
  { name: "Tanur Municipality", wardCount: 93 },
  { name: "Tavanur Grama Panchayat", wardCount: 94 },
  { name: "Thalakkad Grama Panchayat", wardCount: 95 },
  { name: "Thazhekkode Grama Panchayat", wardCount: 96 },
  { name: "Thenhipalam Grama Panchayat", wardCount: 97 },
  { name: "Thennala Grama Panchayat", wardCount: 98 },
  { name: "Thirunavaya Grama Panchayat", wardCount: 99 },
  { name: "Thiruvali Grama Panchayat", wardCount: 100 },
  { name: "Thrikkalangodu Grama Panchayat", wardCount: 101 },
  { name: "Tirur Block Panchayat", wardCount: 102 },
  { name: "Tirur Municipality", wardCount: 103 },
  { name: "Tirurangadi Block Panchayat", wardCount: 104 },
  { name: "Tirurangadi Municipality", wardCount: 105 },
  { name: "Triprangode Grama Panchayat", wardCount: 106 },
  { name: "Tuvvur Grama Panchayat", wardCount: 107 },
  { name: "Urangattiri Grama Panchayat", wardCount: 108 },
  { name: "Valanchery Municipality", wardCount: 109 },
  { name: "Valavannur Grama Panchayat", wardCount: 110 },
  { name: "Vallikkunnu Grama Panchayat", wardCount: 111 },
  { name: "Vattamkulam Grama Panchayat", wardCount: 112 },
  { name: "Vazhakkad Grama Panchayat", wardCount: 113 },
  { name: "Vazhayur Grama Panchayat", wardCount: 114 },
  { name: "Vazhikkadavu Grama Panchayat", wardCount: 115 },
  { name: "Veliancode Grama Panchayat", wardCount: 116 },
  { name: "Vengara Block Panchayat", wardCount: 117 },
  { name: "Vengara Grama Panchayat", wardCount: 118 },
  { name: "Vettathur Grama Panchayat", wardCount: 119 },
  { name: "Vettom Grama Panchayat", wardCount: 120 },
  { name: "Wandoor Block Panchayat", wardCount: 121 },
  { name: "Wandoor Grama Panchayat", wardCount: 122 },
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
    if (
      !localBody.name ||
      !Number.isSafeInteger(localBody.wardCount) ||
      localBody.wardCount < 1
    ) {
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
  await Area.init();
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
                isActive: true,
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

      const seededLocalBodies = await LocalBody.find({
        district: new RegExp(`^${DISTRICT}$`, "i"),
        state: new RegExp(`^${STATE}$`, "i"),
        name: { $in: [...uniqueInput.values()].map(({ name }) => name) },
      })
        .session(session)
        .select("_id name wardCount district state isActive")
        .lean();
      if (seededLocalBodies.length !== uniqueInput.size) {
        throw new Error("Could not resolve every seeded local body for ward generation.");
      }

      const wardOperations = seededLocalBodies.flatMap((localBody) =>
        buildWardSyncOperations(localBody._id, localBody)
      );
      const wardResult = wardOperations.length
        ? await Area.bulkWrite(wardOperations, { session, ordered: true })
        : { upsertedCount: 0, modifiedCount: 0 };

      summary = {
        inputRecords: localBodies.length,
        distinctInputRecords: uniqueInput.size,
        inserted: result.insertedCount,
        existingUpdated: updates.length,
        existingRetained: retained,
        wardsCreated: wardResult.upsertedCount,
        wardsUpdated: wardResult.modifiedCount,
        duplicateRecordsSkipped,
        failed: 0,
      };
    });

    const stored = await LocalBody.find({
      district: DISTRICT,
      state: STATE,
      name: { $in: [...uniqueInput.values()].map(({ name }) => name) },
    })
      .select("_id name wardCount type isActive")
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

    const wardRecords = await Area.find({
      localBodyId: { $in: stored.map(({ _id }) => _id) },
    })
      .select("localBodyId wardNumber isActive")
      .lean();
    const wardsByLocalBody = new Map();
    for (const ward of wardRecords) {
      const key = String(ward.localBodyId);
      const wards = wardsByLocalBody.get(key) || [];
      wards.push(ward);
      wardsByLocalBody.set(key, wards);
    }
    const wardMismatches = stored
      .flatMap((localBody) => {
        const wards = wardsByLocalBody.get(String(localBody._id)) || [];
        const wardNumbers = new Set(wards.map(({ wardNumber }) => wardNumber));
        const missingWardNumbers = [];
        for (let wardNumber = 1; wardNumber <= localBody.wardCount; wardNumber += 1) {
          if (!wardNumbers.has(wardNumber)) missingWardNumbers.push(wardNumber);
        }
        const activeStatusMismatches = wards
          .filter(
            ({ wardNumber, isActive }) =>
              isActive !==
              (localBody.isActive !== false &&
                wardNumber <= localBody.wardCount)
          )
          .map(({ wardNumber }) => wardNumber);
        const duplicateWardNumbers = wards.length - wardNumbers.size;
        if (
          missingWardNumbers.length === 0 &&
          activeStatusMismatches.length === 0 &&
          duplicateWardNumbers === 0
        ) {
          return [];
        }
        return [
          {
            name: localBody.name,
            expectedWardCount: localBody.wardCount,
            storedWardRecords: wards.length,
            missingWardNumbers,
            activeStatusMismatches,
            duplicateWardNumbers,
          },
        ];
      });

    if (
      stored.length !== uniqueInput.size ||
      mismatches.length ||
      wardMismatches.length
    ) {
      throw new Error("Post-seed verification did not match all input records.");
    }

    console.log(JSON.stringify({
      success: true,
      ...summary,
      mismatches,
      wardMismatches,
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
