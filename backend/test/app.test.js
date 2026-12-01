import test from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app, { prisma } from "../src/app.js";

test("health reports database failure as 503 when Prisma is unavailable", async () => {
  const original = prisma.$queryRaw;
  prisma.$queryRaw = async () => { throw new Error("database unavailable"); };
  try {
    const response = await request(app).get("/api/health");
    assert.equal(response.status, 503);
    assert.equal(response.body.database, "disconnected");
  } finally {
    prisma.$queryRaw = original;
  }
});

test("inquiry rejects invalid email and missing fields", async () => {
  const response = await request(app).post("/api/inquiries").send({
    name: "A",
    email: "not-an-email",
  });
  assert.equal(response.status, 400);
  assert.ok(response.body.fields.email);
  assert.ok(response.body.fields.category);
});

test("admin endpoints reject unauthorized access", async () => {
  const me = await request(app).get("/api/admin/me");
  const inquiries = await request(app).get("/api/admin/inquiries");
  assert.equal(me.status, 401);
  assert.equal(inquiries.status, 401);
});

test("invalid status update is rejected before database access", async () => {
  process.env.JWT_SECRET = "test-secret-with-sufficient-length";
  const response = await request(app)
    .patch("/api/admin/inquiries/example/status")
    .set("Cookie", "admin_token=invalid")
    .send({ status: "INVALID" });
  assert.equal(response.status, 401);
});
