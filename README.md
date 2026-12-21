# Ngenic MCP Server

A Model Context Protocol (MCP) server for the Ngenic Tune API – smart thermostat integration.

Exposes all working Ngenic API endpoints as MCP tools, so you can control and monitor your Tune heating system from MCP-compatible clients (e.g. Claude Desktop, Cursor, etc.).

## 📋 Features (15 tools)

| Tool | Description |
|------|-------------|
| `get_tunes` | List all Tune devices |
| `get_tune_details` | Full Tune info (building, control settings, rooms, schedules) |
| `get_rooms` | List rooms for a Tune device |
| `get_all_nodes` | List all nodes/sensors (not just room-linked) |
| `get_room_temperature` | Current temperature for a room (local time) |
| `get_all_room_temperatures` | Temperatures in all rooms (fetched in parallel) |
| `get_node_measurement` | Latest measurement for any node and type (temperature, power, current, voltage, energy) |
| `get_measurements` | Measurements for a node (temperature, humidity, electricity, voltage, current) |
| `get_measurement_types` | Available measurement types |
| `get_latest_measurement` | Latest measurement for a node |
| `get_price_areas` | List all price areas |
| `get_schedules` | Setpoint schedules |
| `get_control_settings` | Control settings (spot price, price factor) |
| `get_node_status` | Node status (battery, radio strength) |
| `set_room_temperature` | Set target temperature in a room |

## 🚀 Getting started

### 1. Clone the repository

Clone the repository to **any directory of your choice**:

```bash
git clone https://github.com/llindh75/ngenic-mcp.git
cd ngenic-mcp
```

If you prefer a different folder name or location, clone it directly there:

```bash
git clone https://github.com/llindh75/ngenic-mcp.git C:\path\to\your\folder
cd C:\path\to\your\folder
```

### 2. Install dependencies

Run `npm install` in the project root (where `package.json` is located):

```bash
npm install
```

### 3. Configure API key

Create a `.env` file based on `.env.example`:

```bash
# Copy the example file
copy .env.example .env
```

Then open `.env` and add your personal access token from [developer.ngenic.se](https://developer.ngenic.se):

```env
NGENIC_API_KEY=your_personal_access_token_here
```

Optional: override the default time zone (`Europe/Stockholm`):

```env
NGENIC_TIMEZONE=Europe/Stockholm
```

### 4. Start the server

```bash
npm start
# or
node src/mcp/ngenic-mcp-server.js
```

The server starts on stdio and is ready to receive MCP requests.

## 📜 Available npm scripts

| Script | Description |
|--------|-------------|
| `npm start` | Start the MCP server |
| `npm run build` | Compile TypeScript (type-check) |
| `npm run lint` | Run ESLint on source files |
| `npm run lint:fix` | Run ESLint with auto-fix |
| `npm test` | Run unit tests |
| `npm run test:watch` | Run tests in watch mode |

## ⚙️ What to adjust after cloning

| Item | Where | What to change |
|------|-------|----------------|
| Installation path | `claude_desktop_config.json` / Cursor config | Replace `D:\AI\ngenic-mcp` with the path to the folder where you cloned this repo |
| API key | `.env` | Replace `your_personal_access_token_here` with your real token from [developer.ngenic.se](https://developer.ngenic.se) |
| Time zone (optional) | `.env` | Add `NGENIC_TIMEZONE=Your/Timezone` (default: `Europe/Stockholm`) |

## 🔧 MCP client configuration

### Claude Desktop

Add the following to `claude_desktop_config.json`, replacing `<path-to-ngenic-mcp>` with the absolute path to the folder where you cloned this repository:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"]
    }
  }
}
```

**Example (Windows):**

```json
"args": ["C:\\Users\\YourName\\projects\\ngenic-mcp\\src\\mcp\\ngenic-mcp-server.js"],
```

**Example (macOS / Linux):**

```json
"args": ["/Users/YourName/projects/ngenic-mcp/src/mcp/ngenic-mcp-server.js"],
```

> **Important:** You must update the `args` path to match the location where you cloned the repo. The path must be absolute (full path from the drive root), not relative.

#### Alternative: Configure API key directly in MCP client config (without .env file)

If the `.env` solution does not work, you can instead specify `NGENIC_API_KEY` directly in the MCP client configuration under `env`:

**Claude Desktop (with API key in env):**

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "your_personal_access_token_here",
        "NGENIC_TIMEZONE": "Europe/Stockholm"
      }
    }
  }
}
```

**Cursor / VS Code (with API key in env):**

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "your_personal_access_token_here",
        "NGENIC_TIMEZONE": "Europe/Stockholm"
      }
    }
  }
}
```

> **Tip:** Replace `your_personal_access_token_here` with your real token from [developer.ngenic.se](https://developer.ngenic.se). If you specify the key both in `.env` and in `env`, the MCP client configuration takes precedence.

### Cursor / VS Code

Add to your MCP configuration:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"]
    }
  }
}
```

## 📖 Usage examples

### List all Tune devices

```
Use the tool: get_tunes
```

### See temperature in all rooms

```
Use the tool: get_all_room_temperatures
With the parameter: tuneUuid = "your-tune-uuid"
```

### Set temperature in a room

```
Use the tool: set_room_temperature
With parameters:
  tuneUuid = "your-tune-uuid"
  roomUuid = "your-room-uuid"
  targetTemperature = 21.5
```

> **Note:** It can take many hours for a water-based heating system to stabilize around a new target temperature value. Valid range is -10°C to 35°C.

### Get node status (battery, radio)

```
Use the tool: get_node_status
With the parameter: tuneUuid = "your-tune-uuid"
```

### Get full Tune device details

```
Use the tool: get_tune_details
With the parameter: tuneUuid = "your-tune-uuid"
```

### Get control settings (spot price)

```
Use the tool: get_control_settings
With the parameter: tuneUuid = "your-tune-uuid"
```

### Get latest measurement

```
Use the tool: get_latest_measurement
With parameters:
  tuneUuid = "your-tune-uuid"
  nodeUuid = "your-node-uuid"
  type = "temperature_C"
```

### List all nodes (including non-room sensors)

```
Use the tool: get_all_nodes
With the parameter: tuneUuid = "your-tune-uuid"
```

Lists all nodes/sensors in the system, including those not linked to a room (e.g. heat pump controller, electricity tracker).

### Get measurement for any node and type

```
Use the tool: get_node_measurement
With parameters:
  tuneUuid = "your-tune-uuid"
  nodeUuid = "your-node-uuid"
  type = "power_kW"
```

Supported types: `temperature_C`, `target_temperature_C`, `humidity_relative_percent`, `power_kW`, `produced_power_kW`, `energy_kWH`, `produced_energy_kWH`, `L1_current_A`, `L2_current_A`, `L3_current_A`, `L1_voltage_V`, `L2_voltage_V`, `L3_voltage_V`, `flow_litre_per_hour`, `inlet_flow_temperature_C`, `return_temperature_C`, `control_value_C`, `process_value_C`, `setpoint_value_C`.

## 📁 Project structure

```
<your-installation-path>\ngenic-mcp\
├── .env.example          # Example environment variable file
├── .env                  # Your local environment variables (not committed)
├── .gitignore            # Git ignore file
├── eslint.config.js      # ESLint flat config
├── package.json          # Project configuration and dependencies
├── package-lock.json     # Locked dependency versions
├── README.md             # This file
├── tsconfig.json         # TypeScript configuration
├── src\
│   ├── mcp\
│   │   └── ngenic-mcp-server.js   # Main MCP server (CommonJS)
│   └── services\
│       ├── ngenic-service.mjs     # Ngenic API client (JavaScript runtime)
│       ├── ngenic-service.mts     # Ngenic API client (TypeScript source)
│       └── ngenic-service.test.mjs # Unit tests
```

## ⚠️ Important information

### Time zones

The API returns times in UTC labeled with a time zone tag (e.g. `Etc/GMT-1`). The server automatically converts to your configured time zone via `_formatStockholmTime()`.

#### Adjust to your own time zone

If you are located outside Sweden and want times displayed in your local time zone instead, set `NGENIC_TIMEZONE` in your `.env` file:

```env
NGENIC_TIMEZONE=America/New_York
```

Valid IANA time zone names include:
- `Europe/Stockholm` (CET/CEST) – default
- `America/New_York` (Eastern Time)
- `America/Chicago` (Central Time)
- `America/Denver` (Mountain Time)
- `America/Los_Angeles` (Pacific Time)
- `Europe/London` (GMT/BST)
- `Europe/Berlin` (CET/CEST)
- `Asia/Tokyo` (JST)
- `Australia/Sydney` (AEST/AEDT)

You can find the full list of IANA time zone names in the [IANA Time Zone Database](https://www.iana.org/time-zones).

### Rate limiting & retry logic

Ngenic Tune API applies rate limiting per IP address and user account. Rate limits are applied both per minute and per hour. See `X-RateLimit` headers in responses.

The server includes automatic retry logic for HTTP 429 (Too Many Requests). It reads the `retry-after` header from the response and waits the specified number of seconds before retrying once.

### Polling frequency

Tune system nodes generally report data in **five-minute intervals**. There is no point in polling the API at a higher frequency.

### Temperature changes

It can take many hours for a water-based heating system to stabilize around a new target temperature value.

### TypeScript

The service layer is written in TypeScript (`src/services/ngenic-service.mts`) and compiled to JavaScript at runtime. The MCP server (`src/mcp/ngenic-mcp-server.js`) imports the compiled service. Use `npm run build` to type-check without emitting.

## 🔐 Security

- The `.env` file contains your API key and must **not** be committed to git
- `.gitignore` is configured to exclude `.env`
- API keys are sensitive – handle them like passwords

## 📚 Documentation

Official Ngenic documentation: https://developer.ngenic.se/

## 🛠️ Development

The server is written in vanilla JavaScript (CommonJS) and TypeScript and uses:

- `@modelcontextprotocol/sdk` – MCP protocol implementation
- `axios` – HTTP client
- `dotenv` – Environment variable handling
- `zod` – Input validation for MCP tools
- `typescript` – Type definitions and type-checking
- `eslint` – Linting
- `node:test` – Built-in test runner

### Code quality

```bash
# Type-check
npm run build

# Lint
npm run lint

# Lint with auto-fix
npm run lint:fix

# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

---

**Version:** 1.2.0  
**Updated:** 2026-12-18  
**Source:** Based on official Ngenic Tune API documentation from developer.ngenic.se