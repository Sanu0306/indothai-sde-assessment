# Real-Time Order Processing & Position Maintaining Service

A decoupled two-service system built with Node.js and Express to process streaming order updates and track net trading positions in real-time[cite: 1].

---

## 1. Architecture & Design Choices

The system consists of two independent processes communicating via HTTP REST[cite: 1]:

- **Order Update Service (`order-service/server.js`)**:
  - Streams CSV rows incrementally line-by-line using Node.js `readline` streams (O(1) memory footprint)[cite: 1].
  - Validates event payload against schema rules[cite: 1].
  - Enforces a configurable throttling rate ($\le 50\text{ events/sec}$) using async delays[cite: 1].
  - Dispatches valid events sequentially over HTTP POST[cite: 1].
  - Skips malformed rows with clear logs without halting processing[cite: 1].

- **Position Maintaining Service (`position-service/server.js`)**:
  - Maintains an in-memory map of net positions by symbol[cite: 1].
  - Ensures **idempotency** using an in-memory `Set` of processed `event_id`s (first valid event wins)[cite: 1].
  - Serves concurrent requests via `GET /position` returning net totals (including negative and zero positions)[cite: 1].

### Why HTTP/REST?

- Simple, stateless, and lightweight inter-service communication without requiring external infrastructure or message brokers[cite: 1].
- Easy to test, monitor, and debug locally[cite: 1].

---

## 2. Event Contract & Schema

```json
{
  "event_id": "evt-0001",
  "symbol": "RELIANCE",
  "transaction_type": "BUY",
  "quantity": 90
}
```

- **Validation Rules**[cite: 1]:
  - `event_id`: Non-empty string[cite: 1].
  - `symbol`: Non-empty string (case and value preserved)[cite: 1].
  - `transaction_type`: Strictly `BUY` or `SELL`[cite: 1].
  - `quantity`: Strictly a positive integer (> 0)[cite: 1].

---

## 3. Configuration

Both services are fully configurable via environment variables[cite: 1]:

| Variable               | Default                        | Description                                    |
| :--------------------- | :----------------------------- | :--------------------------------------------- |
| `PORT`                 | `3000`                         | Port for Position Maintaining Service[cite: 1] |
| `POSITION_SERVICE_URL` | `http://localhost:3000/events` | Ingestion endpoint URL[cite: 1]                |
| `CSV_PATH`             | `../order_updates.csv`         | Path to the orders CSV file[cite: 1]           |
| `RATE_LIMIT`           | `50`                           | Maximum emitted events per second[cite: 1]     |

---

## 4. Setup & Running Instructions

### Prerequisites

- Node.js (v18 or higher) & npm

### Installation

```bash
npm install
```

### Running the Services

1. **Start Position Maintaining Service** (Terminal 1)[cite: 1]:

   ```bash
   npm run start:position
   ```

2. **Start Order Update Service** (Terminal 2)[cite: 1]:
   ```bash
   npm run start:order
   ```

---

## 5. API Usage & Example Response

### Query Current Positions

```bash
curl -X GET http://localhost:3000/position
```

**Example Response**[cite: 1]:

```json
{
  "RELIANCE": 4500,
  "TCS": -3750,
  "HDFCBANK": 3000,
  "ICICIBANK": -2250,
  "INFY": 1500,
  "BHARTIARTL": -750,
  "SBIN": 5000,
  "LT": -4250,
  "ITC": 3500,
  "HINDUNILVR": -2750,
  "AXISBANK": 2000,
  "KOTAKBANK": -1250,
  "BAJFINANCE": 500,
  "MARUTI": -4750,
  "SUNPHARMA": 4000,
  "NTPC": -3250,
  "TATAMOTORS": 2500,
  "TATASTEEL": -1750,
  "ADANIENT": 1000,
  "ASIANPAINT": -250
}
```

---

## 6. Running Automated Tests

Run the automated test suite covering validation rules, net calculations, idempotency, and concurrent reads[cite: 1]:

```bash
npm test
```

### Test Coverage Highlights

- BUY and SELL position calculations[cite: 1].
- Multiple symbols, including negative and zero net positions[cite: 1].
- Duplicate `event_id` handling and idempotency[cite: 1].
- Invalid transaction types[cite: 1].
- Zero, negative, non-integer, and blank quantities[cite: 1].
- Blank event IDs and symbols[cite: 1].

---

## 7. Known Limitations & Trade-offs

- **In-Memory Storage**: State resets on process restart (persistence is explicitly out of scope per assessment non-goals)[cite: 1].
- **Stateless Delivery**: Failures are logged on the sender side; broker-level guaranteed delivery and message replays are out of scope[cite: 1].
