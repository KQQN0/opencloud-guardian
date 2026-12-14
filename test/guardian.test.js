import test from "node:test";
import assert from "node:assert/strict";
import { OpenCloudGuardian } from "../src/index.js";

test("OpenCloudGuardian retries automatically on HTTP 429 and succeeds", async () => {
  let calls = 0;

  const mockFetch = async () => {
    calls++;
    if (calls < 3) {
      return {
        ok: false,
        status: 429,
        headers: { get: () => null },
        text: async () => "Too Many Requests"
      };
    }
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify({ groupRoles: [{ id: "101", displayName: "Officer" }] })
    };
  };

  const sdk = new OpenCloudGuardian({
    apiKey: "oc-secret-key",
    baseBackoffMs: 10,
    minIntervalMs: 5,
    fetchImpl: mockFetch
  });

  const result = await sdk.getGroupRoles("12345");
  assert.equal(calls, 3);
  assert.equal(result.groupRoles[0].displayName, "Officer");
});
