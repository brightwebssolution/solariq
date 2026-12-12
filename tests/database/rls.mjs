import assert from "node:assert/strict";
import process from "node:process";
import test from "node:test";
import { URL } from "node:url";

const { fetch } = globalThis;

const environment = process.env;
const api = new URL(environment.SOLARIQ_TEST_DB_API ?? "http://127.0.0.1:54321/rest/v1/");
assert(
  ["127.0.0.1", "localhost", "[::1]"].includes(api.hostname),
  "Use a disposable loopback database.",
);
assert(api.protocol === "http:" || api.protocol === "https:", "Use the direct database HTTP API.");
assert(api.pathname.endsWith("/"), "End the database API URL with a slash.");

const fixture = [
  { id: environment.SOLARIQ_TEST_USER_A, token: environment.SOLARIQ_TEST_TOKEN_A },
  { id: environment.SOLARIQ_TEST_USER_B, token: environment.SOLARIQ_TEST_TOKEN_B },
];
for (const identity of fixture) {
  assert(identity.id?.match(/^[a-f0-9-]{36}$/i), "Provide two local fixture user IDs.");
  assert(identity.token, "Provide bearer tokens for the test users.");
}
assert.notEqual(fixture[0].id, fixture[1].id);

async function request(path, token, method = "GET", data) {
  const headers = { prefer: "return=representation" };
  if (environment.SOLARIQ_TEST_API_KEY) headers.apikey = environment.SOLARIQ_TEST_API_KEY;
  if (token) headers.authorization = "Bearer " + token;
  if (data !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(new URL(path, api), {
    method,
    headers,
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  return { status: response.status, body: await response.json() };
}

const [a, b] = fixture;
const configuration = {
  schemaVersion: 1,
  engineVersion: "1.0.0",
  assumptionsVersion: "1.0.0",
  requests: [{ mode: "solar", source: { kind: "rated", arrayW: 120 } }],
};

const profile = { preferences: { theme: "light" } };

test("direct API enforces least privilege and ownership for all five tables", async (suite) => {
  const create = async (table, user, value) => {
    const result = await request(table, user.token, "POST", value);
    assert.equal(result.status, 201, table + " owner insert");
    assert.equal(result.body.length, 1);
    return result.body[0];
  };
  const ownedHistoryA = await create("calculation_history", a, { configuration });
  const ownedHistoryB = await create("calculation_history", b, { configuration });
  const tables = [
    ["profiles", profile, { preferences: { theme: "dark" } }, "id"],
    [
      "solar_systems",
      { configuration, name: "Fixture system" },
      { name: "Revised fixture" },
      "user_id",
    ],
    [
      "user_appliances",
      { name: "Fixture appliance", watts: 100, output_type: "ac" },
      { watts: 120 },
      "user_id",
    ],
    ["calculation_history", { configuration }, { configuration }, "user_id"],
    [
      "energy_reports",
      { history_id: ownedHistoryA.id, title: "Fixture report" },
      { title: "Revised report" },
      "user_id",
    ],
  ];
  for (const [table, columns, change, owner] of tables) {
    await suite.test(table + " grants and ownership", async () => {
      for (const [method, body] of [
        ["GET", undefined],
        ["POST", columns],
        ["PATCH", change],
        ["DELETE", undefined],
      ]) {
        const target = method === "POST" ? table : table + "?id=eq." + a.id;
        const anonymous = await request(target, undefined, method, body);
        assert([401, 403].includes(anonymous.status), table + " anonymous " + method);
      }
      const first = await create(table, a, columns);
      const second = await create(
        table,
        b,
        table === "energy_reports" ? { ...columns, history_id: ownedHistoryB.id } : columns,
      );
      const path = table + "?id=eq." + first.id;
      assert.equal(first[owner], a.id);
      assert.equal(second[owner], b.id);
      const selected = await request(path, a.token);
      assert.equal(selected.status, 200);
      assert.equal(selected.body[0].id, first.id);

      const deniedInsert = await request(table, b.token, "POST", { ...columns, [owner]: a.id });
      assert.equal(deniedInsert.status, 403, "foreign ownership insert");
      for (const [method, body] of [
        ["GET", undefined],
        ["PATCH", change],
        ["DELETE", undefined],
      ]) {
        const denied = await request(path, b.token, method, body);
        assert.equal(denied.status, 200, table + " foreign " + method);
        assert.deepEqual(denied.body, []);
      }
      const reassignment = await request(path, a.token, "PATCH", { [owner]: b.id });
      assert.equal(reassignment.status, 403, "ownership reassignment");
      const changed = await request(path, a.token, "PATCH", change);
      assert.equal(changed.status, 200);
      assert.equal(changed.body.length, 1);
      assert.equal(changed.body[0][owner], a.id);
      if (table !== "profiles") {
        const removed = await request(path, a.token, "DELETE");
        assert.equal(removed.status, 200);
        assert.equal(removed.body.length, 1);
      }
    });
  }

  await suite.test("owner cannot reference another account history row", async () => {
    const foreign = await request("energy_reports", a.token, "POST", {
      history_id: ownedHistoryB.id,
      title: "Foreign history",
    });
    assert.equal(foreign.status, 409);
  });

  await suite.test("rejects invalid and oversized data and role assignment", async () => {
    for (const invalidConfiguration of [
      { ...configuration, schemaVersion: 2 },
      { ...configuration, requests: ["invalid"] },
      {
        ...configuration,
        requests: [
          { mode: "solar", source: { kind: "rated", arrayW: 10 }, excessive: "x".repeat(262144) },
        ],
      },
    ]) {
      const result = await request("solar_systems", a.token, "POST", {
        name: "Invalid fixture",
        configuration: invalidConfiguration,
      });
      assert.equal(result.status, 400);
    }
    const role = await request("profiles?id=eq." + a.id, a.token, "PATCH", {
      preferences: { role: "admin" },
    });
    assert.equal(role.status, 400);
    const undeclared = await request("profiles?id=eq." + a.id, a.token, "PATCH", { role: "admin" });
    assert.equal(undeclared.status, 400);
  });

  await suite.test("the API rejects invalid and expired signed credentials", async () => {
    const corrupted = a.token.replace(/^[^.]/, a.token.charAt(0) === "A" ? "B" : "A");
    const invalid = await request("solar_systems", corrupted);
    assert.equal(invalid.status, 401);
    if (environment.SOLARIQ_TEST_EXPIRED_TOKEN) {
      const expired = await request("solar_systems", environment.SOLARIQ_TEST_EXPIRED_TOKEN);
      assert.equal(expired.status, 401);
    }
  });

  if (environment.SOLARIQ_TEST_CASCADE === "true") {
    await create("solar_systems", a, { configuration, name: "Fixture cascade system" });
    await create("user_appliances", a, {
      name: "Fixture cascade appliance",
      watts: 100,
      output_type: "ac",
    });
    await create("energy_reports", a, {
      history_id: ownedHistoryA.id,
      title: "Fixture cascade report",
    });
  }
});
