import test from "node:test";
import assert from "node:assert/strict";

import { resolveApiUrl, usesSharedCookie } from "../lib/domains.js";

const ENV = "https://api.aetlier.com/api";

test("peqla.com hosts call api.peqla.com", () => {
  for (const host of ["admin.peqla.com", "aetlier.peqla.com", "glow.peqla.com"]) {
    assert.equal(resolveApiUrl(host, ENV), "https://api.peqla.com/api");
  }
});

test("other hosts and the server use the configured API", () => {
  for (const host of ["", "localhost", "admin.aetlier.com", "notpeqla.com", "peqla.com.example.org"]) {
    assert.equal(resolveApiUrl(host, ENV), ENV);
  }
});

test("shared cookie domains", () => {
  assert.ok(usesSharedCookie("api.peqla.com"));
  assert.ok(usesSharedCookie("admin.aetlier.com"));
  assert.ok(!usesSharedCookie("localhost"));
  assert.ok(!usesSharedCookie("notaetlier.com"));
});
