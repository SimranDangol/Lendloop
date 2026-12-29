import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { signHmacSha256, verifyHmacSha256 } from "../convex/lib/crypto.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

describe("HMAC-SHA256 webhook signing & verification", () => {
  const secret = "test-shared-secret-not-a-real-key";
  const body = JSON.stringify({ eventType: "request_created", loanId: "abc123" });

  it("verifies a valid fresh signature", async () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sig = await signHmacSha256(secret, timestamp, body);
    assert.match(sig, /^sha256=[0-9a-f]{64}$/);

    const result = await verifyHmacSha256(secret, timestamp, body, sig);
    assert.equal(result.valid, true);
  });

  it("rejects a tampered body", async () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sig = await signHmacSha256(secret, timestamp, body);

    const tampered = JSON.stringify({ eventType: "request_approved", loanId: "abc123" });
    const result = await verifyHmacSha256(secret, timestamp, tampered, sig);
    assert.equal(result.valid, false);
    assert.match(result.reason ?? "", /invalid hmac signature/i);
  });

  it("rejects a signature computed with the wrong secret", async () => {
    const timestamp = String(Math.floor(Date.now() / 1000));
    const sig = await signHmacSha256("wrong-secret", timestamp, body);

    const result = await verifyHmacSha256(secret, timestamp, body, sig);
    assert.equal(result.valid, false);
  });

  it("rejects a stale timestamp outside the replay window", async () => {
    const staleTimestamp = String(Math.floor(Date.now() / 1000) - 600);
    const sig = await signHmacSha256(secret, staleTimestamp, body);

    const result = await verifyHmacSha256(secret, staleTimestamp, body, sig, 300);
    assert.equal(result.valid, false);
    assert.match(result.reason ?? "", /tolerance window/i);
  });

  it("rejects missing headers or non-numeric timestamp", async () => {
    assert.equal((await verifyHmacSha256(secret, "", body, "sha256=abc")).valid, false);
    assert.equal(
      (await verifyHmacSha256(secret, "not-a-number", body, "sha256=abc")).valid,
      false
    );
  });
});

describe("Sanitized n8n workflow exports", () => {
  const workflowFiles = [
    "n8n/request-notification.json",
    "n8n/overdue-reminders.json",
    "n8n/error-handler.json",
  ];

  for (const relPath of workflowFiles) {
    it(`${relPath} is valid JSON with nodes/connections and no leaked secrets`, () => {
      const fullPath = path.join(rootDir, relPath);
      const raw = fs.readFileSync(fullPath, "utf8");
      const json = JSON.parse(raw);

      assert.equal(typeof json.name, "string");
      assert.ok(Array.isArray(json.nodes) && json.nodes.length >= 2);
      assert.equal(typeof json.connections, "object");
      assert.equal(json.active, false, "Exported templates should default to inactive");

      // Guard against accidentally committing real keys or tokens
      assert.doesNotMatch(raw, /sk_test_[A-Za-z0-9]+/);
      assert.doesNotMatch(raw, /pk_test_[A-Za-z0-9]+/);
      assert.doesNotMatch(raw, /sk_live_[A-Za-z0-9]+/);
      assert.doesNotMatch(raw, /[0-9a-f]{64}/i, "No 64-char hex secrets should be hardcoded");
      assert.doesNotMatch(raw, /\$vars\./, "Workflows should use $env instead of paid-tier $vars");
    });
  }

  it("request-notification uses n8n IF v2 condition format", () => {
    const raw = fs.readFileSync(
      path.join(rootDir, "n8n/request-notification.json"),
      "utf8"
    );
    const json = JSON.parse(raw);
    const ifNode = json.nodes.find((n) => n.name === "Signature Valid?");
    assert.ok(ifNode, "Signature Valid? IF node should exist");
    assert.equal(ifNode.typeVersion, 2);
    assert.ok(
      Array.isArray(ifNode.parameters?.conditions?.conditions),
      "IF v2 node must use parameters.conditions.conditions array"
    );
    assert.equal(ifNode.parameters.conditions.combinator, "and");
  });

  it("overdue-reminders workflow enables retries on HTTP nodes", () => {
    const raw = fs.readFileSync(
      path.join(rootDir, "n8n/overdue-reminders.json"),
      "utf8"
    );
    const json = JSON.parse(raw);
    const httpNodes = json.nodes.filter(
      (n) => n.type === "n8n-nodes-base.httpRequest"
    );
    assert.ok(httpNodes.length >= 2);
    for (const node of httpNodes) {
      assert.equal(node.retryOnFail, true, `${node.name} should retry on fail`);
      assert.ok(node.maxTries >= 2, `${node.name} should configure maxTries`);
    }
  });
});

describe("Public env template hygiene", () => {
  it(".env.example contains only placeholders and no real keys", () => {
    const raw = fs.readFileSync(path.join(rootDir, ".env.example"), "utf8");
    assert.match(raw, /pk_test_replace_me/);
    assert.match(raw, /sk_test_replace_me/);
    assert.doesNotMatch(raw, /[0-9a-f]{64}/i);
  });
});
