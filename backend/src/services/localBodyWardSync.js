const Area = require("../models/Area");

const buildWardSyncOperations = (localBodyId, localBody) => {
  const { wardCount, district, state } = localBody;
  const isActive = localBody.isActive !== false;
  if (!Number.isSafeInteger(wardCount) || wardCount < 1) {
    throw new Error("Local body ward count must be a positive integer.");
  }

  const operations = [];
  for (let wardNumber = 1; wardNumber <= wardCount; wardNumber += 1) {
    operations.push({
      updateOne: {
        filter: { localBodyId, wardNumber },
        update: {
          $set: { district, state, isActive },
          $setOnInsert: {
            name: `Ward ${wardNumber}`,
            localBodyId,
            wardNumber,
          },
        },
        upsert: true,
      },
    });
  }
  operations.push({
    updateMany: {
      filter: { localBodyId, wardNumber: { $gt: wardCount }, isActive: true },
      update: { $set: { isActive: false } },
    },
  });
  return operations;
};

const syncLocalBodyWards = async (localBody, session) => {
  const operations = buildWardSyncOperations(localBody._id, localBody);
  return Area.bulkWrite(operations, { session, ordered: true });
};

module.exports = { buildWardSyncOperations, syncLocalBodyWards };
