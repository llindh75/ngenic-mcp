# Ngenic MCP Server

A Model Context Protocol (MCP) server for the Ngenic Tune API – smart thermostat integration.

Exposes all working Ngenic API endpoints as MCP tools, so you can control and monitor your Tune heating system from MCP-compatible clients (e.g. Claude Desktop, Cursor, etc.).

## 📋 Features (13 tools)

| Tool | Description |
|------|-------------|
| `get_tunes` | List all Tune devices |
| `get_tune_details` | Full Tune info (building, control settings, rooms, schedules) |
| `get_rooms` | List rooms for a Tune device |
| `get_room_temperature` | Current temperature for a room (CET time) |
| `get_all_room_temperatures` | Temperatures in all rooms |
| `get_measurements` | Measurements for a node (temperature, humidity) |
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
git clone https://gitea.local.lindh.vip/llindh/ngenic-mcp.git
cd ngenic-mcp
```

If you prefer a different folder name or location, clone it directly there:

```bash
git clone https://gitea.local.lindh.vip/llindh/ngenic-mcp.git C:\path\to\your\folder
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

### 4. Start the server

```bash
npm start
# or
node src/mcp/ngenic-mcp-server.js
```

The server starts on stdio and is ready to receive MCP requests.

---

### ⚙️ What to adjust after cloning

| Item | Where | What to change |
|------|-------|----------------|
| Installation path | `claude_desktop_config.json` / Cursor config | Replace `D:\AI\ngenic-mcp` with the path to the folder where you cloned this repo |
| API key | `.env` | Replace `your_personal_access_token_here` with your real token from [developer.ngenic.se](https://developer.ngenic.se) |
| Time zone (optional) | `src/services/ngenic-service.mjs` | Change `'Europe/Stockholm'` to your IANA time zone, e.g. `'America/New_York'` |

## 🔧 MCP client configuration

### Claude Desktop

Add the following to `claude_desktop_config.json`, replacing `<path-to-ngenic-mcp>` with the absolute path to the folder where you cloned this repository:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "your_personal_access_token_here"
      }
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

### Cursor / VS Code

Add to your MCP configuration, replacing `<path-to-ngenic-mcp>` with the absolute path to the folder where you cloned this repository:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["<path-to-ngenic-mcp>\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "your_personal_access_token_here"
      }
    }
  }
}
```

> **Important:** You must update the `args` path to match the location where you cloned the repo. The path must be absolute (full path from the drive root), not relative.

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

> **Note:** It can take many hours for a water-based heating system to stabilize around a new target temperature value.

### Get node status (battery, radio)

```
Use the tool: get_node_status
With the parameter: tuneUuid = "your-tune-uuid"
```

## 📁 Project structure

```
<your-installation-path>\ngenic-mcp\
├── .env.example          # Example environment variable file
├── .gitignore            # Git ignore file
├── .npmignore            # npm ignore file
├── package.json          # Project configuration and dependencies
├── README.md             # This file
├── src\
│   ├── mcp\
│   │   └── ngenic-mcp-server.js   # Main MCP server
│   └── services\
│       └── ngenic-service.mjs     # Ngenic API client (ESM)
└── Documentation\        # API documentation (copied from main project)
```

## ⚠️ Important information

### Time zones
The API returns times in UTC labeled with a time zone tag (e.g. `Etc/GMT-1`). The server automatically converts to **Europe/Stockholm** (CET/CEST) via `_formatStockholmTime()`.

#### Adjust to your own time zone
If you are located outside Sweden and want times displayed in your local time zone instead, change the `TIMEZONE` constant in `src/services/ngenic-service.mjs`:

```js
static get TIMEZONE() {
  return 'Europe/Stockholm'; // ← change to your IANA time zone, e.g. 'America/New_York' or 'Asia/Tokyo'
}
```

Valid IANA time zone names include:
- `America/New_York` (Eastern Time)
- `America/Chicago` (Central Time)
- `America/Denver` (Mountain Time)
- `America/Los_Angeles` (Pacific Time)
- `Europe/London` (GMT/BST)
- `Europe/Berlin` (CET/CEST)
- `Asia/Tokyo` (JST)
- `Australia/Sydney` (AEST/AEDT)

You can find the full list of IANA time zone names in the [IANA Time Zone Database](https://www.iana.org/time-zones).

### Rate limiting
Ngenic Tune API applies rate limiting per IP address and user account. Rate limits are applied both per minute and per hour. See `X-RateLimit` headers in responses.

### Polling frequency
Tune system nodes generally report data in **five-minute intervals**. There is no point in polling the API at a higher frequency.

### Temperature changes
It can take many hours for a water-based heating system to stabilize around a new target temperature value.

## 🔐 Security

- The `.env` file contains your API key and must **not** be committed to git
- `.gitignore` is configured to exclude `.env`
- API keys are sensitive – handle them like passwords

## 📚 Documentation

Full API documentation is available in the `Documentation/` folder:
- `NGENIC-WIKI.md` – Overview and wiki
- `API-ENDPOINTS.md` – All endpoints
- `API-EXAMPLES.md` – Usage examples
- `API-GUIDE.md` – Quick start guide
- `FAQ-TRUBLESHOOTING.md` – Frequently asked questions and troubleshooting

Official Ngenic documentation: https://developer.ngenic.se/

## 🛠️ Development

The server is written in vanilla JavaScript (CommonJS) and uses:
- `@modelcontextprotocol/sdk` – MCP protocol implementation
- `axios` – HTTP client
- `dotenv` – Environment variable handling
- `zod` – Input validation for MCP tools

A custom ESM version of `NgenicService` exists in `src/services/ngenic-service.mjs` for compatibility with the MCP SDK.

---

**Version:** 1.2.0  
**Updated:** 2026-12-18  
**Source:** Based on official Ngenic Tune API documentation from developer.ngenic.se