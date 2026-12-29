const test = require("node:test");
const assert = require("node:assert/strict");
const {
  approvePersonnelRequest,
  rejectPersonnelRequest,
} = require("../src/controllers/officialController");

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

test("personnel request actions reject malformed request IDs", async () => {
  for (const action of [approvePersonnelRequest, rejectPersonnelRequest]) {
    const response = createResponse();
    await action(
      { params: { id: "not-an-object-id" }, body: { reason: "Valid reason" }, user: { role: "authorized_official" } },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.equal(response.payload.success, false);
  }
});

test("personnel request rejection requires a non-empty reason", async () => {
  for (const reason of [undefined, "", "   "]) {
    const response = createResponse();
    await rejectPersonnelRequest(
      {
        params: { id: "507f1f77bcf86cd799439011" },
        body: { reason },
        user: { role: "authorized_official" },
      },
      response
    );
    assert.equal(response.statusCode, 400);
    assert.match(response.payload.message, /reason is required/i);
  }
});

test("personnel request rejection limits reason length", async () => {
  const response = createResponse();
  await rejectPersonnelRequest(
    {
      params: { id: "507f1f77bcf86cd799439011" },
      body: { reason: "x".repeat(501) },
      user: { role: "authorized_official" },
    },
    response
  );
  assert.equal(response.statusCode, 400);
  assert.match(response.payload.message, /cannot exceed 500/i);
});
