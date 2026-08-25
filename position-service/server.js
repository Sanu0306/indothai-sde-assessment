const express = require("express");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// In-memory state
let positions = {};
let processedEvents = new Set();

// Helper function for tests to reset state
function resetState() {
  positions = {};
  processedEvents.clear();
}

app.post("/events", (req, res) => {
  const event = req.body;

  if (
    !event ||
    !event.event_id ||
    !event.symbol ||
    !event.transaction_type ||
    event.quantity === undefined
  ) {
    return res.status(400).json({ error: "Missing required event fields" });
  }

  // Duplicate event check (Idempotency)[cite: 1]
  if (processedEvents.has(event.event_id)) {
    return res.status(200).json({
      status: "ignored",
      message: "Duplicate event ignored",
    });
  }

  // Store event ID[cite: 1]
  processedEvents.add(event.event_id);

  // Initialize symbol if never seen before (safe against 0 positions)[cite: 1]
  if (positions[event.symbol] === undefined) {
    positions[event.symbol] = 0;
  }

  // Update net position[cite: 1]
  if (event.transaction_type === "BUY") {
    positions[event.symbol] += event.quantity;
  } else if (event.transaction_type === "SELL") {
    positions[event.symbol] -= event.quantity;
  }

  console.log(
    `[PositionService] Processed ${event.event_id} | ${event.symbol}: ${positions[event.symbol]}`,
  );

  return res.status(200).json({
    status: "success",
    message: "Event processed successfully",
  });
});

app.get("/position", (req, res) => {
  // Returns all symbols seen in accepted events (including zero & negative positions)[cite: 1]
  res.status(200).json(positions);
});

// Start server only if not running tests
if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`[PositionService] running on port ${PORT}`);
  });
}

module.exports = { app, resetState };
