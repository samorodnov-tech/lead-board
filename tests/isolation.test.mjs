import test from "node:test";
import assert from "node:assert/strict";

const base = process.env.TEST_URL || "http://localhost:3000";
const url = base + "/api/items";

async function session() {
  const response = await fetch(url);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), []);
  const header = response.headers.get("set-cookie");
  assert.match(header, /HttpOnly/i);
  return header.split(";")[0];
}

function post(cookie, body) {
  return fetch(url, { method: "POST", headers: { cookie, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}

test("requires a browser session and validates input", async () => {
  assert.equal((await post("", {})).status, 403);
  assert.equal((await post(await session(), {})).status, 400);
});

test("saves records, isolates workspaces and enforces domain rules", async () => {
  const owner = await session();
  const other = await session();
  const payload = { name: "Test", project: "Website", contact: "user@example.org", amount: 1200 };
  const response = await post(owner, payload);
  assert.equal(response.status, 200);
  const [record] = await response.json();
  assert.ok(record.id);
  assert.equal(record.owner, undefined);
  assert.deepEqual(await (await fetch(url, { headers: { cookie: other } })).json(), []);
  assert.equal((await (await fetch(url, { headers: { cookie: owner } })).json())[0].id, record.id);
  const edit = { id: record.id, stage: "ACTIVE", version: 0, note: "Call" };
  assert.equal((await post(other, edit)).status, 409);
  const changes = await Promise.all([post(owner, edit), post(owner, edit)]);
  assert.deepEqual(changes.map(item => item.status).sort(), [200, 409]);
  const [lead] = await changes.find(item => item.ok).json();
  assert.equal(lead.version, 1);
  assert.equal(lead.history.length, 2);
  assert.equal(lead.history[0].note, "Call");
  assert.equal((await post(owner, { ...payload, amount: -1 })).status, 400);
});
