const fs = require("fs");
const readline = require("readline");
const path = require("path");

// Configurable inputs via environment variables or defaults[cite: 1]
const CSV_FILE =
  process.env.CSV_PATH || path.resolve(__dirname, "../order_updates.csv");
const POSITION_SERVICE_URL =
  process.env.POSITION_SERVICE_URL || "http://localhost:3000/events";
const RATE_LIMIT = Number(process.env.RATE_LIMIT || 50); // max 50 events/sec[cite: 1]
const DELAY_MS = 1000 / RATE_LIMIT; // 20ms per event[cite: 1]

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function validateEvent(event) {
  if (
    !event.event_id ||
    typeof event.event_id !== "string" ||
    event.event_id.trim() === ""
  ) {
    return "event_id must be a non-empty string";
  }

  if (
    !event.symbol ||
    typeof event.symbol !== "string" ||
    event.symbol.trim() === ""
  ) {
    return "symbol must be a non-empty string";
  }

  if (event.transaction_type !== "BUY" && event.transaction_type !== "SELL") {
    return `transaction_type must be exactly BUY or SELL, got '${event.transaction_type}'`;
  }

  if (!Number.isInteger(event.quantity) || event.quantity <= 0) {
    return `quantity must be a positive integer, got '${event.quantity}'`;
  }

  return null;
}

async function sendEvent(event) {
  try {
    const response = await fetch(POSITION_SERVICE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(event),
    });

    if (!response.ok) {
      console.error(
        `[OrderService] Server error: HTTP ${response.status} for event ${event.event_id}`,
      );
      return;
    }

    const result = await response.json();
    console.log(`[OrderService] Sent: ${event.event_id} -> Result:`, result);
  } catch (error) {
    console.error(
      `[OrderService] Network/Connection error for ${event.event_id}:`,
      error.message,
    );
  }
}

async function processCSV() {
  if (!fs.existsSync(CSV_FILE)) {
    console.error(`[OrderService] CSV file not found at: ${CSV_FILE}`);
    return;
  }

  console.log(
    `[OrderService] Streaming from ${CSV_FILE} (Rate limit: ${RATE_LIMIT} events/sec)...`,
  );

  const fileStream = fs.createReadStream(CSV_FILE);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity,
  });

  let lineCount = 0;
  let sentCount = 0;
  let skippedCount = 0;

  for await (const line of rl) {
    lineCount++;
    const trimmedLine = line.trim();

    // Skip empty lines or header[cite: 1]
    if (!trimmedLine || trimmedLine.startsWith("event_id")) {
      continue;
    }

    const parts = trimmedLine.split(",");
    if (parts.length < 4) {
      console.warn(
        `[OrderService] Line ${lineCount} rejected: Invalid CSV columns count -> "${line}"`,
      );
      skippedCount++;
      continue;
    }

    const [rawId, rawSymbol, rawType, rawQty] = parts;

    const event = {
      event_id: rawId ? rawId.trim() : "",
      symbol: rawSymbol ? rawSymbol.trim() : "",
      transaction_type: rawType ? rawType.trim() : "",
      quantity: rawQty ? Number(rawQty.trim()) : NaN,
    };

    const error = validateEvent(event);
    if (error) {
      console.warn(`[OrderService] Line ${lineCount} rejected: ${error}`);
      skippedCount++;
      continue;
    }

    await sendEvent(event);
    sentCount++;

    // Throttling delay to enforce rate limit[cite: 1]
    await sleep(DELAY_MS);
  }

  console.log(
    `\n[OrderService] Input processing complete. Total Sent: ${sentCount}, Total Skipped: ${skippedCount}`,
  );
}

// Sirf tab run kare jab direct terminal se execute ho, test import me nahi[cite: 1]
if (require.main === module) {
  processCSV();
}

module.exports = { validateEvent, processCSV };
