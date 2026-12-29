# Hotel Rate Comparator (Temporal Workflows + Node.js + React)

A full-stack hotel rate comparator powered by **Temporal.io**. Users
search by city and stay dates in a React frontend, and the Express
backend triggers a Temporal Workflow that calls two mock supplier APIs
in parallel, handles retries/timeouts/cancellations reliably, and
returns the cheapest rate.

## Tech Stack

-   **Frontend:** React 18, TypeScript, Vite
-   **Backend API:** Node.js, Express, TypeScript
-   **Orchestration:** Temporal SDK (`@temporalio/client`,
    `@temporalio/worker`, `@temporalio/workflow`,
    `@temporalio/activity`)
-   **Testing:** Jest, `ts-jest`, `@temporalio/testing`

## Project Structure

``` text
hotel-rate-comparator/
├── backend/
│   ├── src/
│   │   ├── activities/
│   │   │   └── suppliers.activity.ts      # Axios calls to Supplier A & B with cancellation signals
│   │   ├── mock-suppliers/
│   │   │   └── supplier.routes.ts         # /supplierA/hotels & /supplierB/hotels with failure modes
│   │   ├── workflows/
│   │   │   └── hotelSearch.workflow.ts    # Parallel fan-out, retry policy, timeout, rate selection
│   │   ├── server.ts                      # Express API (/api/search-hotels) + cancellation bridge
│   │   ├── types.ts                       # Shared TypeScript interfaces
│   │   └── worker.ts                      # Temporal Worker on task queue "hotel-search-queue"
│   ├── tests/
│   │   └── hotelSearch.workflow.test.ts   # 10 unit & workflow scenario tests
│   ├── jest.config.js
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── App.tsx                        # Search form, loading state, result & error display
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
└── README.md
```

## 1. Prerequisites

Make sure you have **Node.js (v18+)** and the **Temporal CLI**
installed:

-   Check Node.js: `node -v` and `npm -v`
-   Check Temporal CLI: `temporal --version`
-   Install Temporal CLI on macOS (if missing): `brew install temporal`
-   On Windows/Linux, install from: [Temporal CLI installation
    guide](https://docs.temporal.io/cli)

## 2. Clone & Install Dependencies

``` bash
git clone https://github.com/<your-username>/hotel-rate-comparator.git
cd hotel-rate-comparator

cd backend && npm install
cd ../frontend && npm install
cd ..
```

## 3. Run the Project (4 Separate Terminal Tabs)

Open the project in VS Code (or 4 terminal windows), open 4 terminal
tabs, and run one command in each:

-   **Terminal 1 --- Temporal Server:** `temporal server start-dev` (Web
    UI: `http://localhost:8233` \| gRPC: `localhost:7233`)
-   **Terminal 2 --- Backend API & Mock Suppliers:**
    `cd backend && npm run dev:server` (Runs on `http://localhost:4000`)
-   **Terminal 3 --- Temporal Worker:**
    `cd backend && npm run dev:worker` (Polls task queue
    `hotel-search-queue`)
-   **Terminal 4 --- React Frontend:** `cd frontend && npm run dev`
    (Open `http://localhost:5173` in your browser)

## 4. Verify & Test the App

### Frontend Check

1.  Open `http://localhost:5173` in your browser.
2.  Click **Search Hotels** (defaults: `Mumbai`, `2026-05-10`,
    `2026-05-12`).
3.  Expected output: **Budget Stay Mumbai --- \$130 --- Supplier B**.

### Temporal Web UI Check

1.  Open `http://localhost:8233`.
2.  Click the completed workflow (`hotel-search-...`) to inspect the
    parallel `fetchSupplierA` and `fetchSupplierB` activity calls.

### Edge-Case API Tests (curl)

-   **Normal search:**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03"}'
    ```

-   **Supplier A fails (falls back to Supplier B):**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03","simulationMode":"failA"}'
    ```

-   **Supplier A takes more than 5 seconds (times out and returns
    Supplier B):**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03","simulationMode":"delayA"}'
    ```

-   **Supplier A fails twice before succeeding on attempt 3 (retry
    policy):**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03","simulationMode":"flakyA"}'
    ```

-   **Both return empty (`No hotels found`):**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03","simulationMode":"emptyBoth"}'
    ```

-   **Both fail (HTTP 502 error):**

    ``` bash
    curl -X POST http://localhost:4000/api/search-hotels \
      -H "Content-Type: application/json" \
      -d '{"city":"Delhi","checkIn":"2026-06-01","checkOut":"2026-06-03","simulationMode":"failBoth"}'
    ```

## 5. Run Automated Scenario Tests (10/10 Passing)

``` bash
cd backend && NODE_OPTIONS=--experimental-vm-modules npm test
```

### Covered Scenarios

-   Supplier A cheaper → returns Supplier A
-   Supplier B cheaper → returns Supplier B
-   Both return the same rate → deterministically picks Supplier A
-   Supplier A fails, B succeeds → returns Supplier B
-   Both fail → returns error
    (`"Both hotel suppliers failed to respond."`)
-   One returns empty → uses available result
-   Both return empty → returns `null` (`"No hotels found"`)
-   Supplier A fails twice before success → succeeds via retry policy
-   One supplier takes more than 5 seconds → times out/cancels slow
    activity, returns the other
-   User cancels request mid-way → stops workflow gracefully

## Known Limitations & Assumptions

-   Mock supplier endpoints (`/supplierA/hotels`, `/supplierB/hotels`)
    run inside the same Express server (`localhost:4000`) for easy local
    evaluation.
-   Ties in hotel prices deterministically select **Supplier A**.
-   Each supplier activity has a `5 second` `startToCloseTimeout` and up
    to `3` retry attempts (`500ms` initial interval, `2x` backoff).
-   Disconnecting the HTTP request triggers `handle.cancel()` on the
    Temporal workflow and forwards the `cancellationSignal` to Axios.
-   Jest requires `NODE_OPTIONS=--experimental-vm-modules` because
    Temporal's workflow bundler uses dynamic imports internally.
