const test = require("node:test");
const assert = require("node:assert/strict");
const Area = require("../src/models/Area");
const Department = require("../src/models/Department");
const LocalBody = require("../src/models/LocalBody");
const {
  getDistricts,
  getDepartments,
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

test("registration department lookup returns active Department records only", async () => {
  const originalFind = Department.find;
  let departmentFilter;
  Department.find = (filter) => {
    departmentFilter = filter;
    return {
      select() { return this; },
      sort() { return this; },
      lean: async () => [
        { _id: "507f1f77bcf86cd799439011", name: "PWD", code: "1", isActive: true },
        { _id: "507f1f77bcf86cd799439012", name: "Road Department", code: "ROAD", isActive: true },
        { _id: "507f1f77bcf86cd799439013", name: "Electrical Department", code: "ELECTRICAL", isActive: true },
      ].filter((department) => department.isActive && department.name !== departmentFilter.name.$ne && department.code !== departmentFilter.code.$ne),
    };
  };
  try {
    const response = createResponse();
    await getDepartments({}, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(departmentFilter, {
      isActive: true,
      name: { $ne: "Road Department" },
      code: { $ne: "ROAD" },
    });
    assert.deepEqual(response.payload.data.map(({ name }) => name), ["PWD", "Electrical Department"]);
  } finally {
    Department.find = originalFind;
  }
});

test("location lookups reject missing or malformed parent IDs", async () => {
  const cases = [
    [getLocalBodies, { constituencyId: "invalid" }, /district or constituency ID/i],
    [getAreas, {}, /local body ID/i],
    [
      getAreas,
      {
        localBodyId: "507f1f77bcf86cd799439011",
        constituencyId: "invalid",
      },
      /local body ID/i,
    ],
  ];

  for (const [handler, query, expectedMessage] of cases) {
    const response = createResponse();
    await handler({ query }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(response.payload.success, false);
    assert.match(response.payload.message, expectedMessage);
  }
});

test("registration local body lookup returns all active local bodies", async () => {
  const originalFind = LocalBody.find;
  let localBodyFilter;
  LocalBody.find = (filter) => {
    localBodyFilter = filter;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [
        { _id: "507f1f77bcf86cd799439011", name: "Kondotty Municipality" },
      ],
    };
  };

  try {
    const response = createResponse();
    await getLocalBodies({ query: {} }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(localBodyFilter, { isActive: true });
    assert.equal(response.payload.data[0].name, "Kondotty Municipality");
  } finally {
    LocalBody.find = originalFind;
  }
});

test("legacy local body lookup remains scoped to existing constituency mappings", async () => {
  const originalDistinct = Area.distinct;
  const originalFind = LocalBody.find;
  const constituencyId = "507f1f77bcf86cd799439011";
  const localBodyId = "507f1f77bcf86cd799439012";
  let areaFilter;
  let localBodyFilter;
  Area.distinct = async (field, filter) => {
    assert.equal(field, "localBodyId");
    areaFilter = filter;
    return [localBodyId];
  };
  LocalBody.find = (filter) => {
    localBodyFilter = filter;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [{ _id: localBodyId, name: "Kondotty Municipality" }],
    };
  };

  try {
    const response = createResponse();
    await getLocalBodies({ query: { constituencyId } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(areaFilter.constituencyId, constituencyId);
    assert.equal(areaFilter.isActive, true);
    assert.deepEqual(localBodyFilter._id.$in, [localBodyId]);
    assert.equal(response.payload.data[0].name, "Kondotty Municipality");
  } finally {
    Area.distinct = originalDistinct;
    LocalBody.find = originalFind;
  }
});

test("resident local body lookup uses the selected district", async () => {
  const originalFind = LocalBody.find;
  const district = "Malappuram";
  let localBodyFilter;
  LocalBody.find = (filter) => {
    localBodyFilter = filter;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [
        { _id: "507f1f77bcf86cd799439011", name: "Kondotty Municipality" },
      ],
    };
  };

  try {
    const response = createResponse();
    await getLocalBodies({ query: { district } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(localBodyFilter.isActive, true);
    assert.equal(localBodyFilter.district.$options, "i");
    assert.equal(response.payload.data[0].name, "Kondotty Municipality");
  } finally {
    LocalBody.find = originalFind;
  }
});

test("district list only includes distinct active local body districts", async () => {
  const originalDistinct = LocalBody.distinct;
  let districtFilter;
  LocalBody.distinct = async (field, filter) => {
    assert.equal(field, "district");
    districtFilter = filter;
    return ["Kerala", "Malappuram"];
  };

  try {
    const response = createResponse();
    await getDistricts({}, response);
    assert.equal(response.statusCode, 200);
    assert.equal(districtFilter.isActive, true);
    assert.deepEqual(response.payload.data, ["Kerala", "Malappuram"]);
  } finally {
    LocalBody.distinct = originalDistinct;
  }
});

test("ward lookup requires only the selected local body for resident reporting", async () => {
  const originalFind = Area.find;
  const localBodyId = "507f1f77bcf86cd799439011";
  let areaFilter;
  Area.find = (filter) => {
    areaFilter = filter;
    return {
      select() {
        return this;
      },
      sort() {
        return this;
      },
      lean: async () => [],
    };
  };

  try {
    const response = createResponse();
    await getAreas({ query: { localBodyId } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(areaFilter.localBodyId, localBodyId);
    assert.equal(areaFilter.isActive, true);
  } finally {
    Area.find = originalFind;
  }
});

test("category lookup rejects malformed department IDs", async () => {
  const response = createResponse();
  await getCategories({ query: { departmentId: "invalid" } }, response);
  assert.equal(response.statusCode, 400);
  assert.equal(response.payload.success, false);
  assert.match(response.payload.message, /department ID/i);
});
