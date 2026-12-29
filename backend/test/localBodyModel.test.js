const test = require("node:test");
const assert = require("node:assert/strict");
const Area = require("../src/models/Area");
const LocalBody = require("../src/models/LocalBody");
const { buildWardSyncOperations } = require("../src/services/localBodyWardSync");
const {
  localBodies,
  assertUniqueInput,
  getLocalBodyType,
} = require("../src/scripts/seedMalappuramLocalBodies");

test("seed input contains 122 unique local bodies with supported types", () => {
  assert.equal(localBodies.length, 122);
  assert.equal(assertUniqueInput().size, 122);
  assert.deepEqual(
    localBodies.map(({ wardCount }) => wardCount),
    Array.from({ length: localBodies.length }, (_, index) => index + 1)
  );

  const typeCounts = localBodies.reduce((counts, localBody) => {
    const type = getLocalBodyType(localBody.name);
    counts[type] = (counts[type] || 0) + 1;
    return counts;
  }, {});

  assert.deepEqual(typeCounts, {
    "Grama Panchayat": 94,
    "Block Panchayat": 15,
    "District Panchayat": 1,
    Municipality: 12,
  });
});

test("supports district local bodies without guessed codes or constituency mappings", async () => {
  const localBody = new LocalBody({
    name: "Example Block Panchayat",
    type: "Block Panchayat",
    district: "Malappuram",
    state: "Kerala",
    wardCount: 16,
  });

  await assert.doesNotReject(localBody.validate());
  assert.equal(localBody.code, undefined);
  assert.equal(localBody.constituencyId, undefined);

  const ward = new Area({
    name: "Ward 1",
    wardNumber: 1,
    localBodyId: localBody._id,
    district: "Malappuram",
    state: "Kerala",
  });
  await assert.doesNotReject(ward.validate());
  assert.equal(ward.constituencyId, undefined);
});

test("supports District Panchayat local body type", async () => {
  const localBody = new LocalBody({
    name: "Example District Panchayat",
    type: "District Panchayat",
    district: "Malappuram",
    state: "Kerala",
    wardCount: 32,
  });

  await assert.doesNotReject(localBody.validate());
});

test("rejects a non-integer or non-positive ward count", async () => {
  for (const wardCount of [0, -1, 2.5]) {
    const localBody = new LocalBody({
      name: "Example Grama Panchayat",
      type: "Grama Panchayat",
      district: "Malappuram",
      state: "Kerala",
      wardCount,
    });

    await assert.rejects(localBody.validate());
  }
});

test("new local bodies require a configured ward count", async () => {
  const localBody = new LocalBody({
    name: "Example Municipality",
    type: "Municipality",
    district: "Malappuram",
    state: "Kerala",
  });
  await assert.rejects(localBody.validate(), /wardCount/i);
});

test("ward sync creates sequential upserts through configured counts without duplicates", () => {
  const localBodyId = new LocalBody()._id;
  const localBody = {
    wardCount: 80,
    district: "Malappuram",
    state: "Kerala",
  };
  const operations80 = buildWardSyncOperations(localBodyId, localBody);
  const wardUpserts80 = operations80.filter((operation) => operation.updateOne);

  assert.equal(wardUpserts80.length, 80);
  assert.deepEqual(
    wardUpserts80.map(({ updateOne }) => updateOne.filter.wardNumber),
    Array.from({ length: 80 }, (_, index) => index + 1)
  );
  assert.equal(wardUpserts80[79].updateOne.update.$setOnInsert.name, "Ward 80");

  const operations85 = buildWardSyncOperations(localBodyId, {
    ...localBody,
    wardCount: 85,
  });
  const wardUpserts85 = operations85.filter((operation) => operation.updateOne);
  const wardNumbers = wardUpserts85.map(
    ({ updateOne }) => updateOne.filter.wardNumber
  );
  const rerunWardNumbers = buildWardSyncOperations(localBodyId, {
    ...localBody,
    wardCount: 85,
  })
    .filter((operation) => operation.updateOne)
    .map(({ updateOne }) => updateOne.filter.wardNumber);

  assert.deepEqual(
    wardNumbers.slice(80),
    [81, 82, 83, 84, 85]
  );
  assert.deepEqual(rerunWardNumbers, wardNumbers);
  assert.equal(new Set(wardNumbers).size, 85);
  assert.ok(wardUpserts85.every(({ updateOne }) => updateOne.upsert));
  assert.deepEqual(
    operations85[operations85.length - 1].updateMany.filter.wardNumber,
    {
    $gt: 85,
    }
  );

  const index = Area.schema.indexes().find(
    ([fields]) => fields.localBodyId === 1 && fields.wardNumber === 1
  );
  assert.equal(index[1].unique, true);
});
