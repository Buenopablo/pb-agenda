import { afterEach, describe, expect, it } from "@jest/globals";
import request from "supertest";
import { app } from "../src/app.js";

const localFrontendOrigin = "http://localhost:5173";
const configuredFrontendOrigin = "https://agenda.example.test";

const originalCorsOrigin = process.env.CORS_ORIGIN;

describe("CORS configuration", () => {
  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it("allows the local Vite origin", async () => {
    delete process.env.CORS_ORIGIN;

    const response = await request(app)
      .get("/health")
      .set("Origin", localFrontendOrigin);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      localFrontendOrigin,
    );
    expect(response.headers.vary).toContain("Origin");
  });

  it("allows the additional origin configured in CORS_ORIGIN", async () => {
    process.env.CORS_ORIGIN = configuredFrontendOrigin;

    const response = await request(app)
      .get("/health")
      .set("Origin", configuredFrontendOrigin);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe(
      configuredFrontendOrigin,
    );
  });

  it("does not return CORS permission for an external origin", async () => {
    process.env.CORS_ORIGIN = configuredFrontendOrigin;

    const response = await request(app)
      .get("/health")
      .set("Origin", "https://outside.example.test");

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("allows preflight requests with the methods and headers used by the API", async () => {
    process.env.CORS_ORIGIN = configuredFrontendOrigin;

    const response = await request(app)
      .options("/payments")
      .set("Origin", configuredFrontendOrigin)
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "Content-Type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      configuredFrontendOrigin,
    );
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
    expect(response.headers["access-control-allow-headers"]).toContain(
      "Content-Type",
    );
  });

  it("does not block requests without an Origin header", async () => {
    process.env.CORS_ORIGIN = "";

    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("uses only the local origin when CORS_ORIGIN is empty", async () => {
    process.env.CORS_ORIGIN = "";

    const response = await request(app)
      .get("/health")
      .set("Origin", configuredFrontendOrigin);

    expect(response.status).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
