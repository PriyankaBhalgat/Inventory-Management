import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../../src/lib/jwt.js";

const payload = {
  sub: "user-123",
  role: "DEPARTMENT_MANAGER",
  departmentId: "dept-456",
  username: "it.manager",
  email: "it.manager@example.com",
};

describe("jwt", () => {
  it("signs and verifies a token roundtrip", () => {
    const token = signToken(payload);
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);

    const decoded = verifyToken(token);
    expect(decoded.sub).toBe("user-123");
    expect(decoded.role).toBe("DEPARTMENT_MANAGER");
    expect(decoded.departmentId).toBe("dept-456");
    expect(decoded.username).toBe("it.manager");
    expect(decoded.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it("rejects a tampered token", () => {
    const token = signToken(payload);
    const [header, body, signature] = token.split(".");
    const tampered = `${header}.${body}.${signature.slice(0, -1)}x`;
    expect(() => verifyToken(tampered)).toThrow();
  });

  it("rejects a garbage token", () => {
    expect(() => verifyToken("not-a-jwt")).toThrow();
  });

  it("supports super admins with null department", () => {
    const token = signToken({ ...payload, role: "SUPER_ADMIN", departmentId: null });
    const decoded = verifyToken(token);
    expect(decoded.role).toBe("SUPER_ADMIN");
    expect(decoded.departmentId).toBeNull();
  });
});