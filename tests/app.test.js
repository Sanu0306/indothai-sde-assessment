const request = require("supertest");
const { app, resetState } = require("../position-service/server");
const { validateEvent } = require("../order-service/server");

describe("1. Validation Tests (Order Service)", () => {
  test("Valid event passes validation", () => {
    const err = validateEvent({
      event_id: "evt-1",
      symbol: "TCS",
      transaction_type: "BUY",
      quantity: 100,
    });
    expect(err).toBeNull();
  });

  test("Rejects blank or missing event_id", () => {
    expect(
      validateEvent({
        event_id: "",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: 10,
      }),
    ).toContain("event_id");
    expect(
      validateEvent({
        event_id: "   ",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: 10,
      }),
    ).toContain("event_id");
  });

  test("Rejects blank or missing symbol", () => {
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "",
        transaction_type: "BUY",
        quantity: 10,
      }),
    ).toContain("symbol");
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "   ",
        transaction_type: "BUY",
        quantity: 10,
      }),
    ).toContain("symbol");
  });

  test("Rejects invalid transaction types", () => {
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "HOLD",
        quantity: 10,
      }),
    ).toContain("BUY or SELL");
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "buy",
        quantity: 10,
      }),
    ).toContain("BUY or SELL");
  });

  test("Rejects zero, negative, non-integer, and NaN quantities", () => {
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: 0,
      }),
    ).toContain("positive integer");
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: -10,
      }),
    ).toContain("positive integer");
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: 10.5,
      }),
    ).toContain("positive integer");
    expect(
      validateEvent({
        event_id: "evt-1",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: NaN,
      }),
    ).toContain("positive integer");
  });
});

describe("2. Position & Idempotency Tests (Position Service)", () => {
  beforeEach(() => {
    resetState();
  });

  test("Calculates BUY (positive) and SELL (negative) net positions accurately", async () => {
    await request(app)
      .post("/events")
      .send({
        event_id: "e1",
        symbol: "RELIANCE",
        transaction_type: "BUY",
        quantity: 90,
      });
    await request(app)
      .post("/events")
      .send({
        event_id: "e2",
        symbol: "RELIANCE",
        transaction_type: "SELL",
        quantity: 40,
      });

    const res = await request(app).get("/position");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ RELIANCE: 50 });
  });

  test("Maintains multiple symbols, including negative and zero positions", async () => {
    await request(app)
      .post("/events")
      .send({
        event_id: "e1",
        symbol: "TCS",
        transaction_type: "SELL",
        quantity: 75,
      });
    await request(app)
      .post("/events")
      .send({
        event_id: "e2",
        symbol: "INFY",
        transaction_type: "BUY",
        quantity: 50,
      });
    await request(app)
      .post("/events")
      .send({
        event_id: "e3",
        symbol: "INFY",
        transaction_type: "SELL",
        quantity: 50,
      });

    const res = await request(app).get("/position");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      TCS: -75,
      INFY: 0,
    });
  });

  test("Ignores duplicate event_id even if fields differ", async () => {
    await request(app)
      .post("/events")
      .send({
        event_id: "e1",
        symbol: "TCS",
        transaction_type: "BUY",
        quantity: 100,
      });

    // Duplicate ID with SELL and different quantity
    const dupRes = await request(app)
      .post("/events")
      .send({
        event_id: "e1",
        symbol: "TCS",
        transaction_type: "SELL",
        quantity: 50,
      });
    expect(dupRes.body.status).toBe("ignored");

    const res = await request(app).get("/position");
    expect(res.body).toEqual({ TCS: 100 });
  });
});
