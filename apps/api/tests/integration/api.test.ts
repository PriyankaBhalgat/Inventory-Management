import { describe, expect, it, afterAll } from "vitest";
import request from "supertest";
import app from "../../src/server.js";
import { prisma } from "../../src/lib/prisma.js";

let dbReady = false;
try {
  await prisma.$queryRaw`SELECT 1`;
  dbReady = true;
} catch {
  dbReady = false;
}

afterAll(async () => {
  await prisma.$disconnect();
});

const skipIfNoDb = dbReady ? describe : describe.skip;

const PASSWORD = "Password123!";

async function login(usernameOrEmail: string, password = PASSWORD) {
  const res = await request(app).post("/api/auth/login").send({ usernameOrEmail, password });
  return res;
}

skipIfNoDb("auth", () => {
  it("GET /health responds", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("logs in the seeded super admin", async () => {
    const res = await login("admin@example.com");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe("SUPER_ADMIN");
  });

  it("logs in with username", async () => {
    const res = await login("it.manager");
    expect(res.status).toBe(200);
    expect(res.body.data.user.departmentName).toBe("IT");
  });

  it("rejects a wrong password", async () => {
    const res = await login("it.manager", "wrong-password");
    expect(res.status).toBe(401);
    expect(res.body.code).toBe("UNAUTHORIZED");
  });

  it("rejects an unknown account", async () => {
    const res = await login("ghost@example.com");
    expect(res.status).toBe(401);
  });

  it("rejects empty credentials", async () => {
    const res = await request(app).post("/api/auth/login").send({ usernameOrEmail: "", password: "" });
    expect(res.status).toBe(422);
  });

  it("returns the current user via /auth/me", async () => {
    const loginRes = await login("it.user@example.com");
    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${loginRes.body.data.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe("it.user@example.com");
    expect(res.body.data.role).toBe("DEPARTMENT_USER");
  });

  it("rejects requests without a token", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
  });

  it("rejects an invalid token", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer garbage");
    expect(res.status).toBe(401);
  });
});

skipIfNoDb("department isolation", () => {
  async function tokenFor(usernameOrEmail: string) {
    const res = await login(usernameOrEmail);
    return res.body.data.token as string;
  }

  it("a manager sees only their own department's items", async () => {
    const token = await tokenFor("it.manager@example.com");
    const res = await request(app).get("/api/inventory?pageSize=100").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    for (const item of res.body.data) {
      expect(item.departmentId).toBe(res.body.data[0].departmentId);
    }
  });

  it("a user cannot read another department's item detail", async () => {
    const itToken = await tokenFor("it.user@example.com");
    const hrToken = await tokenFor("hr.manager@example.com");
    const hrItems = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${hrToken}`);
    const hrItemId = hrItems.body.data[0].id;

    const res = await request(app)
      .get(`/api/inventory/${hrItemId}`)
      .set("Authorization", `Bearer ${itToken}`);
    expect(res.status).toBe(403);
  });

  it("a user cannot update another department's item", async () => {
    const itToken = await tokenFor("it.user@example.com");
    const hrToken = await tokenFor("hr.manager@example.com");
    const hrItems = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${hrToken}`);
    const item = hrItems.body.data[0];

    const res = await request(app)
      .put(`/api/inventory/${item.id}`)
      .set("Authorization", `Bearer ${itToken}`)
      .send({ sku: item.sku, name: item.name });
    expect(res.status).toBe(403);
  });

  it("a user cannot stock out another department's item", async () => {
    const itToken = await tokenFor("it.user@example.com");
    const hrToken = await tokenFor("hr.manager@example.com");
    const hrItems = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${hrToken}`);
    const item = hrItems.body.data[0];

    const res = await request(app)
      .post(`/api/inventory/${item.id}/stock-out`)
      .set("Authorization", `Bearer ${itToken}`)
      .send({ quantity: 1, reason: "test" });
    expect(res.status).toBe(403);
  });

  it("the super admin sees items from every department", async () => {
    const token = await tokenFor("admin@example.com");
    const res = await request(app).get("/api/inventory?pageSize=100").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    const departments = new Set(res.body.data.map((i: { departmentId: string }) => i.departmentId));
    expect(departments.size).toBeGreaterThan(1);
  });

  it("a department user cannot access admin-only endpoints", async () => {
    const token = await tokenFor("it.user@example.com");
    const res = await request(app).get("/api/departments").set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });
});

skipIfNoDb("inventory operations", () => {
  async function tokenFor(usernameOrEmail: string) {
    const res = await login(usernameOrEmail);
    return res.body.data.token as string;
  }

  it("creates an item, stocks it in and out, and adjusts stock", async () => {
    const token = await tokenFor("it.manager@example.com");
    const suffix = Date.now();

    const created = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({
        sku: `TEST-${suffix}`,
        name: `Test item ${suffix}`,
        unit: "pcs",
        quantity: 0,
        minStockLevel: 2,
        maxStockLevel: 50,
        unitCost: 10,
      });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const stockIn = await request(app)
      .post(`/api/inventory/${id}/stock-in`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 10, reason: "initial" });
    expect(stockIn.status).toBe(200);
    expect(stockIn.body.data.quantity).toBe(10);

    const stockOut = await request(app)
      .post(`/api/inventory/${id}/stock-out`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 4, reason: "usage" });
    expect(stockOut.status).toBe(200);
    expect(stockOut.body.data.quantity).toBe(6);

    const adjust = await request(app)
      .post(`/api/inventory/${id}/adjust`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 8, reason: "audit correction" });
    expect(adjust.status).toBe(200);
    expect(adjust.body.data.quantity).toBe(8);
  });

  it("rejects a stock-out that would drive quantity negative", async () => {
    const token = await tokenFor("it.manager@example.com");
    const suffix = Date.now();

    const created = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({
        sku: `TESTNEG-${suffix}`,
        name: `Negative test ${suffix}`,
        unit: "pcs",
        quantity: 0,
      });
    const id = created.body.data.id;

    await request(app)
      .post(`/api/inventory/${id}/stock-in`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 2 });

    const res = await request(app)
      .post(`/api/inventory/${id}/stock-out`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 5 });
    expect(res.status).toBe(400);
  });

  it("rejects an invalid movement payload", async () => {
    const token = await tokenFor("it.manager@example.com");
    const suffix = Date.now();
    const created = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({ sku: `TESTINV-${suffix}`, name: `Invalid ${suffix}`, unit: "pcs", quantity: 1 });
    const id = created.body.data.id;

    const res = await request(app)
      .post(`/api/inventory/${id}/stock-in`)
      .set("Authorization", `Bearer ${token}`)
      .send({ quantity: 0 });
    expect(res.status).toBe(422);
  });

  it("rejects a duplicate SKU in the same department", async () => {
    const token = await tokenFor("it.manager@example.com");
    const existing = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${token}`);
    const item = existing.body.data[0];

    const res = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${token}`)
      .send({ sku: item.sku, name: "Duplicate SKU attempt", unit: "pcs" });
    expect(res.status).toBe(409);
  });

  it("allows the same SKU in different departments", async () => {
    const itToken = await tokenFor("it.manager@example.com");
    const hrToken = await tokenFor("hr.manager@example.com");
    const suffix = Date.now();
    const sku = `SHARED-${suffix}`;

    const itRes = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${itToken}`)
      .send({ sku, name: `Shared ${suffix}`, unit: "pcs" });
    expect(itRes.status).toBe(201);

    const hrRes = await request(app)
      .post("/api/inventory")
      .set("Authorization", `Bearer ${hrToken}`)
      .send({ sku, name: `Shared HR ${suffix}`, unit: "pcs" });
    expect(hrRes.status).toBe(201);
  });
});

skipIfNoDb("request workflow", () => {
  async function tokenFor(usernameOrEmail: string) {
    const res = await login(usernameOrEmail);
    return res.body.data.token as string;
  }

  it("creates, submits, approves and fulfills a stock request", async () => {
    const managerToken = await tokenFor("it.manager@example.com");
    const userToken = await tokenFor("it.user@example.com");

    const items = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${managerToken}`);
    const item = items.body.data[0];

    const created = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        type: "ADDITIONAL_STOCK",
        reason: "Integration test",
        priority: "HIGH",
        items: [{ itemId: item.id, itemName: item.name, quantity: 1, unit: item.unit }],
      });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const submitted = await request(app)
      .post(`/api/requests/${id}/submit`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(submitted.status).toBe(200);
    expect(submitted.body.data.status).toBe("PENDING");

    const approved = await request(app)
      .post(`/api/requests/${id}/approve`)
      .set("Authorization", `Bearer ${managerToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe("APPROVED");

    const fulfilled = await request(app)
      .post(`/api/requests/${id}/fulfill`)
      .set("Authorization", `Bearer ${managerToken}`);
    expect(fulfilled.status).toBe(200);
    expect(fulfilled.body.data.status).toBe("FULFILLED");
  });

  it("a user cannot approve their own request", async () => {
    const userToken = await tokenFor("it.user@example.com");
    const items = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${userToken}`);
    const item = items.body.data[0];

    const created = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send({
        type: "ADDITIONAL_STOCK",
        items: [{ itemId: item.id, itemName: item.name, quantity: 1, unit: item.unit }],
      });
    const id = created.body.data.id;

    await request(app).post(`/api/requests/${id}/submit`).set("Authorization", `Bearer ${userToken}`);

    const res = await request(app)
      .post(`/api/requests/${id}/approve`)
      .set("Authorization", `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it("rejects a request with an empty item list", async () => {
    const userToken = await tokenFor("it.user@example.com");
    const res = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${userToken}`)
      .send({ type: "ADDITIONAL_STOCK", items: [] });
    expect(res.status).toBe(422);
  });
});

skipIfNoDb("transfer workflow", () => {
  async function tokenFor(usernameOrEmail: string) {
    const res = await login(usernameOrEmail);
    return res.body.data.token as string;
  }

  it("creates, approves and receives a transfer between departments", async () => {
    const itToken = await tokenFor("it.manager@example.com");
    const hrToken = await tokenFor("hr.manager@example.com");

    const departments = await request(app)
      .get("/api/departments/all")
      .set("Authorization", `Bearer ${itToken}`);
    const itDept = departments.body.data.find((d: { code: string }) => d.code === "IT");
    const hrDept = departments.body.data.find((d: { code: string }) => d.code === "HR");

    const items = await request(app)
      .get("/api/inventory?pageSize=50")
      .set("Authorization", `Bearer ${itToken}`);
    const donor = items.body.data.find((i: { quantity: number }) => i.quantity >= 2);

    const created = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${itToken}`)
      .send({
        sourceDepartmentId: itDept.id,
        destinationDepartmentId: hrDept.id,
        reason: "Integration test transfer",
        items: [{ itemId: donor.id, quantity: 1 }],
      });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const approved = await request(app)
      .post(`/api/transfers/${id}/approve`)
      .set("Authorization", `Bearer ${itToken}`);
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe("APPROVED");

    const received = await request(app)
      .post(`/api/transfers/${id}/receive`)
      .set("Authorization", `Bearer ${hrToken}`);
    expect(received.status).toBe(200);
    expect(received.body.data.status).toBe("RECEIVED");
  });

  it("rejects a transfer to the same department", async () => {
    const token = await tokenFor("it.manager@example.com");
    const departments = await request(app)
      .get("/api/meta/departments")
      .set("Authorization", `Bearer ${token}`);
    const itDept = departments.body.data.find((d: { code: string }) => d.code === "IT");

    const items = await request(app)
      .get("/api/inventory?pageSize=1")
      .set("Authorization", `Bearer ${token}`);
    const item = items.body.data[0];

    const res = await request(app)
      .post("/api/transfers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        sourceDepartmentId: itDept.id,
        destinationDepartmentId: itDept.id,
        items: [{ itemId: item.id, quantity: 1 }],
      });
    expect(res.status).toBe(400);
  });
});