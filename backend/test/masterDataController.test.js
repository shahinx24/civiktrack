const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getAreas,
  getCategories,
  getLocalBodies,
} = require("../src/controllers/masterDataController");

const createResponse = () => ({
  statusCode: null,
  payload: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.payload = payload;
    return this;
  },
});

test("location lookups reject missing or malformed parent IDs", async () => {
  const cases = [
    [getLocalBodies, {}, /constituency ID/i],
    [getLocalBodies, { constituencyId: "invalid" }, /constituency ID/i],
    [getAreas, {}, /local body ID/i],
    [getAreas, { localBodyId: "invalid" }, /local body ID/i],
  ];

  for (const [handler, query, expectedMessage] of cases) {
    const response = createResponse();
    await handler({ query }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(response.payload.success, false);
    assert.match(response.payload.message, expectedMessage);
  }
});

test("category lookup rejects malformed department IDs", async () => {
  const response = createResponse();
  await getCategories({ query: { departmentId: "invalid" } }, response);
  assert.equal(response.statusCode, 400);
  assert.equal(response.payload.success, false);
  assert.match(response.payload.message, /department ID/i);
});
