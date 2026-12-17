const test = require("node:test");
const assert = require("node:assert/strict");
const LocalBody = require("../src/models/LocalBody");
const {
  localBodies,
  assertUniqueInput,
  getLocalBodyType,
} = require("../src/scripts/seedMalappuramLocalBodies");

test("seed input contains 122 unique local bodies with supported types", () => {
  assert.equal(localBodies.length, 122);
  assert.equal(assertUniqueInput().size, 122);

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
