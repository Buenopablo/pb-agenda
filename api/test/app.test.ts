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

  it("returns a generic JSON response for malformed JSON", async () => {
    const response = await request(app)
      .post("/payments")
      .set("Content-Type", "application/json")
      .send('{ "appointmentId": ');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid request body" });
    expect(response.text).not.toContain("SyntaxError");
  });
});
