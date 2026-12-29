const test = require("node:test");
const assert = require("node:assert/strict");
const { departmentData } = require("../src/scripts/seedDepartmentsAndCategories");

test("seeds requested issue categories under their responsible departments", () => {
  const expected = {
    "Waterlogging / Flooding": {
      department: "Local Self Government Department",
      resolutionTime: 3,
      icon: "cloud-rain",
      description: "Report water accumulation on roads or in public areas.",
    },
    "Waste Collection Issue": {
      department: "Haritha Karma Sena",
      resolutionTime: 7,
      icon: "trash-2",
      description: "Report missed waste collection or overflowing collection points.",
    },
    "Illegal Waste Dumping": {
      department: "Local Self Government Department",
      resolutionTime: 7,
      icon: "trash",
      description: "Report waste dumped in public places or unauthorized locations.",
    },
    "Broken Footpath": {
      department: "PWD",
      resolutionTime: 7,
      icon: "footprints",
      description: "Report damaged or unsafe pedestrian footpaths.",
    },
    "Public Toilet Maintenance": {
      department: "Local Self Government Department",
      resolutionTime: 7,
      icon: "bath",
      description: "Report public toilet cleanliness, damage, or maintenance issues.",
    },
    "Stray Dog Issue": {
      department: "Local Self Government Department",
      resolutionTime: 7,
      icon: "dog",
      description: "Report stray dog concerns or problems in public areas.",
    },
    "Public Park Maintenance": {
      department: "Local Self Government Department",
      resolutionTime: 14,
      icon: "trees",
      description: "Report damaged facilities or maintenance problems in public parks.",
    },
    "Damaged Road Sign": {
      department: "PWD",
      resolutionTime: 7,
      icon: "signpost",
      description: "Report missing, broken, or unclear road signs.",
    },
    "Public Well Issue": {
      department: "Local Self Government Department",
      resolutionTime: 7,
      icon: "waves",
      description: "Report public well damage, contamination concerns, or maintenance problems.",
    },
    "Sewerage Problem": {
      department: "Kerala Water Authority",
      resolutionTime: 3,
      icon: "pipe",
      description: "Report sewerage leaks, overflow, or related sanitation problems.",
    },
    "Fallen Tree / Branch": {
      department: "Local Self Government Department",
      resolutionTime: 3,
      icon: "tree",
      description: "Report fallen trees or branches blocking roads or public spaces.",
    },
  };
  const actual = Object.fromEntries(
    departmentData.flatMap(({ name, categories }) =>
      categories
        .filter(({ name: categoryName }) => categoryName in expected)
        .map(({ name: categoryName, ...category }) => [
          categoryName,
          { department: name, ...category },
        ])
    )
  );

  assert.deepEqual(actual, expected);
});

test("keeps Road Damage as a category and PWD as a department", () => {
  assert.ok(departmentData.some(({ name }) => name === "PWD"));
  assert.equal(departmentData.some(({ name }) => name === "Road Damage"), false);
  const roadDamageCategory = departmentData
    .flatMap(({ name, categories }) => categories.map((category) => ({ department: name, ...category })))
    .find(({ name }) => name === "Road Damage");
  assert.equal(roadDamageCategory?.department, "PWD");
});
