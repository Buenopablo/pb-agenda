import request from "supertest";
import { app } from "../src/app.js";

describe("Health Check", () => {
  it("should return 200 when the API is running", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "ok",
      message: "PB Agenda API is running",
    });
  });
});
