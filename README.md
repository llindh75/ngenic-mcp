# Ngenic MCP Server

En Model Context Protocol (MCP) server för Ngenic Tune API – smart termostat integration.

Exponerar alla fungerande Ngenic API-endpoints som MCP-verktyg, så att du kan styra och övervaka ditt Tune-värmesystem från MCP-kompatibla klienter (t.ex. Claude Desktop, Cursor, etc.).

## 📋 Funktioner (13 verktyg)

| Verktyg | Beskrivning |
|---------|-------------|
| `get_tunes` | Lista alla Tune-enheter |
| `get_tune_details` | Fullständig Tune-info (byggnad, kontrollinställningar, rum, scheman) |
| `get_rooms` | Lista rum för en Tune-enhet |
| `get_room_temperature` | Aktuell temperatur för ett rum (CET-tid) |
| `get_all_room_temperatures` | Temperaturer i alla rum |
| `get_measurements` | Mätvärden för en nod (temperatur, fuktighet) |
| `get_measurement_types` | Tillgängliga mätningstyper |
| `get_latest_measurement` | Senaste mätvärdet för en nod |
| `get_price_areas` | Lista alla prisområden |
| `get_schedules` | Setpoint-scheman |
| `get_control_settings` | Kontrollinställningar (spotpris, prisfaktor) |
| `get_node_status` | Nodstatus (batteri, radiostyrka) |
| `set_room_temperature` | Sätt måltemperatur i ett rum |

## 🚀 Kom igång

### 1. Installera beroenden

```bash
cd D:\AI\ngenic-mcp
npm install
```

### 2. Konfigurera API-nyckel

Skapa en `.env` fil baserat på `.env.example`:

```bash
# Kopiera exempel-filen
copy .env.example .env
```

Öppna sedan `.env` och lägg till din personliga access token från [developer.ngenic.se](https://developer.ngenic.se):

```env
NGENIC_API_KEY=din_personliga_access_token_här
```

### 3. Starta servern

```bash
npm start
# eller
node src/mcp/ngenic-mcp-server.js
```

Servern startar på stdio och är redo att ta emot MCP-förfrågningar.

## 🔧 MCP-klient konfiguration

### Claude Desktop

Lägg till följande i `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["D:\\AI\\ngenic-mcp\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "din_personliga_access_token_här"
      }
    }
  }
}
```

### Cursor / VS Code

Lägg till i din MCP-konfiguration:

```json
{
  "mcpServers": {
    "ngenic": {
      "command": "node",
      "args": ["D:\\AI\\ngenic-mcp\\src\\mcp\\ngenic-mcp-server.js"],
      "env": {
        "NGENIC_API_KEY": "din_personliga_access_token_här"
      }
    }
  }
}
```

## 📖 Exempel på användning

### Lista alla Tune-enheter

```
Använd verktyget: get_tunes
```

### Se temperatur i alla rum

```
Använd verktyget: get_all_room_temperatures
Med parametern: tuneUuid = "din-tune-uuid"
```

### Sätt temperatur i ett rum

```
Använd verktyget: set_room_temperature
Med parametrar:
  tuneUuid = "din-tune-uuid"
  roomUuid = "ditt-rum-uuid"
  targetTemperature = 21.5
```

> **Observera:** Det kan ta många timmar för ett vattenburet värmesystem att stabilisera sig kring ett nytt måltemperaturvärde.

### Hämta nodstatus (batteri, radio)

```
Använd verktyget: get_node_status
Med parametern: tuneUuid = "din-tune-uuid"
```

## 📁 Projektstruktur

```
D:\AI\ngenic-mcp\
├── .env.example          # Exempel på miljövariabel-fil
├── .gitignore            # Git ignore-fil
├── .npmignore            # npm ignore-fil
├── package.json          # Projektkonfiguration och beroenden
├── README.md             # Denna fil
├── src\
│   ├── mcp\
│   │   └── ngenic-mcp-server.js   # Huvud-MCP-server
│   └── services\
│       └── ngenic-service.mjs     # Ngenic API-klient (ESM)
└── Documentation\        # API-dokumentation (kopierad från huvudprojektet)
```

## ⚠️ Viktig information

### Tidszoner
API:et returnerar tider i UTC märkta med tidszon som etikett (t.ex. `Etc/GMT-1`). Servern konverterar automatiskt till **Europe/Stockholm** (CET/CEST) via `_formatStockholmTime()`.

### Rate limiting
Ngenic Tune API tillämpar rate limiting per IP-adress och användarkonto. Rate limits tillämpas både per minut och per timme. Se `X-RateLimit`-headers i svaren.

### Polling-frekvens
Tune-systemets noder rapporterar generellt data i intervall om **fem minuter**. Det är ingen idé att polla API:et med högre frekvens.

### Temperaturändringar
Det kan ta många timmar för ett vattenburet värmesystem att stabilisera sig kring ett nytt måltemperaturvärde.

## 🔐 Säkerhet

- `.env` filen innehåller din API-nyckel och ska **inte** committas till git
- `.gitignore` är konfigurerad för att utesluta `.env`
- API-nycklar är känsliga – hantera dem som lösenord

## 📚 Dokumentation

Fullständig API-dokumentation finns i `Documentation/` mappen:
- `NGENIC-WIKI.md` – Översikt och wiki
- `API-ENDPOINTS.md` – Alla endpoints
- `API-EXAMPLES.md` – Användningsexempel
- `API-GUIDE.md` – Snabbguide
- `FAQ-TRUBLESHOOTING.md` – Vanliga frågor och felsökning

Officiell Ngenic-dokumentation: https://developer.ngenic.se/

## 🛠️ Utveckling

Servern är skriven i vanilla JavaScript (CommonJS) och använder:
- `@modelcontextprotocol/sdk` – MCP-protokollimplementation
- `axios` – HTTP-klient
- `dotenv` – Miljövariabelhantering
- `zod` – Input-validering för MCP-verktyg

Egen ESM-version av `NgenicService` finns i `src/services/ngenic-service.mjs` för kompatibilitet med MCP SDK.

---

**Version:** 1.2.0  
**Uppdaterad:** 2026-12-18  
**Källa:** Baserad på officiell Ngenic Tune API-dokumentation från developer.ngenic.se