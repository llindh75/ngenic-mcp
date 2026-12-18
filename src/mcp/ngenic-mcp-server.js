#!/usr/bin/env node
/**
 * Ngenic MCP Server
 * 
 * Model Context Protocol server för Ngenic Tune API.
 * Exponerar alla fungerande Ngenic API-endpoints som MCP-verktyg.
 * 
 * Baserad på testad och verifierad implementation av NgenicService.
 * 
 * Fungerande verktyg:
 * - get_tunes
 * - get_tune_details
 * - get_rooms
 * - get_room_temperature
 * - get_all_room_temperatures
 * - get_measurements
 * - get_measurement_types
 * - get_latest_measurement
 * - get_price_areas
 * - get_schedules
 * - get_control_settings
 * - get_node_status
 * - set_room_temperature
 */

const { McpServer } = require('@modelcontextprotocol/sdk/server/mcp.js');
const { StdioServerTransport } = require('@modelcontextprotocol/sdk/server/stdio.js');
const { z } = require('zod');

// ---------------------------------------------------
// Skapa MCP-server
// ---------------------------------------------------

const server = new McpServer({
  name: 'ngenic-tune-mcp',
  version: '1.2.0'
});

// ---------------------------------------------------
// Hjälpfunktion: skapa NgenicService-klient
// ---------------------------------------------------

async function createClient() {
  const mod = await import('../services/ngenic-service.mjs');
  const NgenicService = mod.default;
  return new NgenicService();
}

// ---------------------------------------------------
// Verktyg: Lista alla Tune-enheter
// ---------------------------------------------------

server.registerTool('get_tunes', {
  title: 'Lista Tune-enheter',
  description: 'Hämtar alla Tune-enheter för den autentiserade användaren. Returnerar tuneName, tuneUuid, priceArea och nätverksstatus.',
  inputSchema: z.object({})
}, async () => {
  try {
    const client = await createClient();
    const result = await client.getTunes();

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av Tune-enheter: ${result.error}` }],
        isError: true
      };
    }

    const tunes = result.data.map((t, i) => {
      return `${i + 1}. **${t.tuneName}** (${t.tuneUuid})\n   Prisområde: ${t.priceArea} | Status: ${t.isNetworkConnected ? 'Online' : 'Offline'} | installerad: ${t.isInstalled ? 'Ja' : 'Nej'}`;
    }).join('\n');

    return {
      content: [{ type: 'text', text: `📡 Hittade ${result.count} Tune-enhet(er):\n\n${tunes}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta en specifik Tune-enhet (full info)
// ---------------------------------------------------

server.registerTool('get_tune_details', {
  title: 'Hämta Tune-enhet (fullständig info)',
  description: 'Hämtar fullständig information om en Tune-enhet, inklusive byggnad, kontrollinställningar, gateway, rum, scheman och användare.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const response = await client.httpClient.get(`/tunes/${tuneUuid}`);

    if (response.status !== 200) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av Tune-enhet: HTTP ${response.status}` }],
        isError: true
      };
    }

    const t = response.data;
    const text = `
🏠 **Tune-enhet: ${t.name}**
   UUID: ${t.uuid}
   Prisområde: ${t.priceArea}
   Installerad: ${t.isInstalled ? 'Ja' : 'Nej'}
   Nätverksansluten: ${t.isNetworkConnected ? 'Ja' : 'Nej'}
   Rum som styr systemet: ${t.roomToControlUuid || 'Inte satt'}
   Installationsdatum: ${t.dateInstalled}
   
⚙️ Kontrollinställningar:
   Kontrollera efter spotpris: ${t.controlSettings?.controlOnSpotPrice ? 'Ja' : 'Nej'}
   Prisfaktorindex: ${t.controlSettings?.spotPriceFactorIndex || 'N/A'}
   
🏠 Rum (${t.rooms?.length || 0}):
${t.rooms?.map((r, i) => `   ${i + 1}. ${r.name} (${r.uuid}) - mål-temp: ${r.targetTemperature}°C, aktiv: ${r.activeControl ? 'Ja' : 'Nej'}`).join('\n') || '   Inga rum'}
   
📊 Scheman (${t.setpointSchedules?.length || 0}):
${t.setpointSchedules?.map((s, i) => `   ${i + 1}. ${s.name} (${s.startTime} → ${s.endTime}, lägsta: ${s.lowestSetpoint}°C)`).join('\n') || '   Inga scheman'}
`;

    return {
      content: [{ type: 'text', text: text.trim() }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Lista rum för en Tune-enhet
// ---------------------------------------------------

server.registerTool('get_rooms', {
  title: 'Lista rum',
  description: 'Hämtar alla rum som tillhör en specifik Tune-enhet. Returnerar rummets namn, UUID, mål-temperatur och node UUID.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const result = await client.getRooms(tuneUuid);

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av rum: ${result.error}` }],
        isError: true
      };
    }

    const rooms = result.data.map((r, i) => {
      return `${i + 1}. **${r.name}** (${r.uuid})\n   Mål-temp: ${r.targetTemperature}°C | Aktiv kontroll: ${r.activeControl ? 'Ja' : 'Nej'} | Node UUID: ${r.nodeUuid}`;
    }).join('\n');

    return {
      content: [{ type: 'text', text: `🏠 Hittade ${result.count} rum:\n\n${rooms}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta aktuell temperatur för ett rum
// ---------------------------------------------------

server.registerTool('get_room_temperature', {
  title: 'Hämta rumstemperatur',
  description: 'Hämtar aktuell temperatur för ett specifikt rum baserat på den senaste mätningen. Tiden presenteras i Stockholm-tid (CET).',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    roomUuid: z.string().describe('UUID för rummet')
  })
}, async ({ tuneUuid, roomUuid }) => {
  try {
    const client = await createClient();

    const roomsResult = await client.getRooms(tuneUuid);
    if (!roomsResult.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av rum: ${roomsResult.error}` }],
        isError: true
      };
    }

    const room = roomsResult.data.find(r => r.uuid === roomUuid || r.nodeUuid === roomUuid);
    if (!room) {
      return {
        content: [{ type: 'text', text: `❌ Rum med UUID ${roomUuid} hittades inte i Tune-enheten ${tuneUuid}` }],
        isError: true
      };
    }

    const temp = await client.getRoomTemperature(tuneUuid, room);

    if (!temp.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av temperatur: ${temp.error}` }],
        isError: true
      };
    }

    const current = temp.currentTemperature !== null ? `${temp.currentTemperature.toFixed(2)}°C` : 'Ingen data';
    const text = `
🌡️ **Temperatur i ${temp.room}**
   Aktuell: ${current}
   Måltemperatur: ${temp.targetTemperature}°C
   Avvikelse: ${temp.currentTemperature !== null ? (temp.currentTemperature - temp.targetTemperature).toFixed(1) : 'N/A'}°C
   Tid (CET): ${temp.time || 'Okänt'}
   Har värde: ${temp.hasValue ? 'Ja' : 'Nej'}
   Min: ${temp.min !== null ? temp.min.toFixed(2) : 'N/A'}°C | Max: ${temp.max !== null ? temp.max.toFixed(2) : 'N/A'}°C
`;

    return {
      content: [{ type: 'text', text: text.trim() }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta temperaturer i alla rum
// ---------------------------------------------------

server.registerTool('get_all_room_temperatures', {
  title: 'Hämta temperaturer i alla rum',
  description: 'Hämtar aktuell temperatur för alla rum i en Tune-enhet. Alla tider presenteras i Stockholm-tid (CET).',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const result = await client.getAllRoomTemperatures(tuneUuid);

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av temperaturer: ${result.error}` }],
        isError: true
      };
    }

    const temps = result.data.map((t, i) => {
      const current = t.currentTemperature !== null ? `${t.currentTemperature.toFixed(2)}°C` : 'Ingen data';
      const target = t.targetTemperature !== undefined ? `${t.targetTemperature}°C` : 'Okänt';
      const diff = t.currentTemperature !== null && t.targetTemperature !== undefined
        ? (t.currentTemperature - t.targetTemperature).toFixed(1)
        : 'N/A';
      return `${i + 1}. **${t.room}**\n   Aktuell: ${current} | Mål: ${target}°C | Avvikelse: ${diff}°C\n   Tid: ${t.time || 'Okänt'} CET | Har värde: ${t.hasValue ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return {
      content: [{ type: 'text', text: `🌡️ Temperaturer i alla rum (tidzon: Europe/Stockholm):\n\n${temps}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta mätvärden för en nod
// ---------------------------------------------------

server.registerTool('get_measurements', {
  title: 'Hämta mätvärden',
  description: 'Hämtar mätvärden (temperatur, fuktighet etc.) för en specifik nod under en tidsperiod. Alla tider anges i ISO 8601-format.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    nodeUuid: z.string().describe('UUID för noden (sensor)'),
    type: z.enum(['temperature_C', 'target_temperature_C', 'humidity_relative_percent'])
      .describe('Mätningstyp'),
    period: z.enum(['PT5M', 'PT1H', 'PT48H', 'P1D', 'P30D'])
      .default('PT1H')
      .describe('Period i ISO 8601 varaktighetsformat (PT1H = timvis)'),
    from: z.string().describe('Startdatum (inkluderande) i ISO 8601, t.ex. 2026-12-17T15:41:41+01:00'),
    to: z.string().describe('Slutdatum (exkluderande) i ISO 8601, t.ex. 2026-12-18T15:41:41+01:00')
  })
}, async ({ tuneUuid, nodeUuid, type, period, from, to }) => {
  try {
    const client = await createClient();
    const result = await client.getMeasurements(tuneUuid, nodeUuid, {
      type,
      period,
      from,
      to
    });

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av mätvärden: ${result.error}` }],
        isError: true
      };
    }

    const measurements = result.data.map((m, i) => {
      return `${i + 1}. ${m.time}: ${m.value} (min: ${m.min}, max: ${m.max}, har värde: ${m.hasValue ? 'Ja' : 'Nej'})`;
    }).join('\n');

    return {
      content: [{ type: 'text', text: `📊 Mätvärden (${result.data.length} poster) för typ ${type}:\n\n${measurements}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta tillgängliga mätningstyper
// ---------------------------------------------------

server.registerTool('get_measurement_types', {
  title: 'Hämta mätningstyper',
  description: 'Listar vilka mätningstyper en specifik nod stöder (t.ex. temperature_C, target_temperature_C, humidity_relative_percent).',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    nodeUuid: z.string().describe('UUID för noden (sensor)')
  })
}, async ({ tuneUuid, nodeUuid }) => {
  try {
    const client = await createClient();
    const result = await client.getMeasurementTypes(tuneUuid, nodeUuid);

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av mätningstyper: ${result.error}` }],
        isError: true
      };
    }

    const types = result.data.map((t, i) => `${i + 1}. ${t}`).join('\n');

    return {
      content: [{ type: 'text', text: `📋 Tillgängliga mätningstyper:\n\n${types}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta senaste mätvärdet
// ---------------------------------------------------

server.registerTool('get_latest_measurement', {
  title: 'Hämta senaste mätvärde',
  description: 'Hämtar det senaste mätvärdet för en specifik nod och mätningstyp. Returnerar ett enstaka värde med tid i Stockholm-tid.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    nodeUuid: z.string().describe('UUID för noden (sensor)'),
    type: z.enum(['temperature_C', 'target_temperature_C', 'humidity_relative_percent'])
      .describe('Mätningstyp')
  })
}, async ({ tuneUuid, nodeUuid, type }) => {
  try {
    const client = await createClient();
    const response = await client.httpClient.get(
      `/tunes/${tuneUuid}/measurements/${nodeUuid}/latest`,
      { params: { type } }
    );

    if (response.status !== 200) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av senaste mätvärde: HTTP ${response.status}` }],
        isError: true
      };
    }

    const m = response.data;
    return {
      content: [{ type: 'text', text: `
📊 Senaste mätvärde för ${type}:
   Värde: ${m.value}
   Tid: ${m.time}
   Har värde: ${m.hasValue}
`.trim() }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta prisområden
// ---------------------------------------------------

server.registerTool('get_price_areas', {
  title: 'Hämta prisområden',
  description: 'Listar alla prisområden (elområden) som stöds av Ngenic API.',
  inputSchema: z.object({})
}, async () => {
  try {
    const client = await createClient();
    const result = await client.getPriceAreas();

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av prisområden: ${result.error}` }],
        isError: true
      };
    }

    const areas = result.data.map((a, i) => `${i + 1}. ${a.name || a.uid} (${a.country || ''}, ${a.currency || ''})`).join('\n');

    return {
      content: [{ type: 'text', text: `💰 Hittade ${result.count} prisområde(n):\n\n${areas}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta scheman för en Tune
// ---------------------------------------------------

server.registerTool('get_schedules', {
  title: 'Hämta scheman',
  description: 'Hämtar alla setpoint-scheman för en Tune-enhet. Ett schema innehåller information om hur och när en förinställd setpoint ska användas.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const result = await client.getSchedules(tuneUuid);

    if (!result.success) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av scheman: ${result.error}` }],
        isError: true
      };
    }

    const schedules = result.data.map((s, i) => {
      return `${i + 1}. **${s.name || 'Schema'}** (${s.uuid})\n   Start: ${s.startTime} | Slut: ${s.endTime}\n   Lägsta setpoint: ${s.lowestSetpoint}°C | Auto Tune: ${s.autoTune ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return {
      content: [{ type: 'text', text: `📅 Scheman (${result.count}):\n\n${schedules}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta kontrollinställningar
// ---------------------------------------------------

server.registerTool('get_control_settings', {
  title: 'Hämta kontrollinställningar',
  description: 'Hämtar kontrollinställningar för Tune-styrsystemet, inklusive om spotprisinformation används och prisfaktorindex.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const response = await client.httpClient.get(`/tunes/${tuneUuid}/controlsettings`);

    if (response.status !== 200) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av kontrollinställningar: HTTP ${response.status}` }],
        isError: true
      };
    }

    const s = response.data;
    return {
      content: [{ type: 'text', text: `
⚙️ Kontrollinställningar:
   Kontrollera efter spotpris: ${s.controlOnSpotPrice ? 'Ja' : 'Nej'}
   Prisfaktorindex: ${s.spotPriceFactorIndex} (0-100, hur aggressivt systemet tar hänsyn till priset)
`.trim() }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Hämta nodstatus (batteri, radio)
// ---------------------------------------------------

server.registerTool('get_node_status', {
  title: 'Hämta nodstatus',
  description: 'Hämtar status för alla noder i en Tune-enhet. Inkluderar batterinivå, anslutningsstatus och radiostyrka.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const response = await client.httpClient.get(`/tunes/${tuneUuid}/nodestatus`);

    if (response.status !== 200) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid hämtning av nodstatus: HTTP ${response.status}` }],
        isError: true
      };
    }

    const nodes = response.data.map((n, i) => {
      return `${i + 1}. Nod ${n.nodeUuid}\n   Batteri: ${n.battery}/${n.maxBattery} | Radiostyrka: ${n.radioStatus}/${n.maxRadioStatus} | Ansluten: ${n.isConnected ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return {
      content: [{ type: 'text', text: `📡 Nodstatus (${response.data.length} noder):\n\n${nodes}` }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Verktyg: Sätt temperatur i ett rum
// ---------------------------------------------------

server.registerTool('set_room_temperature', {
  title: 'Sätt rumstemperatur',
  description: 'Uppdaterar måltemperaturen för ett rum. Observera att det kan ta många timmar för ett vattenburet värmesystem att stabilisera sig kring ett nytt värde.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    roomUuid: z.string().describe('UUID för rummet'),
    targetTemperature: z.number().describe('Måltemperatur i grader Celsius'),
    activeControl: z.boolean().default(true).describe('Om rummet ska tas som indata till temperaturreglering')
  })
}, async ({ tuneUuid, roomUuid, targetTemperature, activeControl }) => {
  try {
    const client = await createClient();
    const response = await client.httpClient.put(
      `/tunes/${tuneUuid}/rooms/${roomUuid}`,
      {
        targetTemperature,
        activeControl
      }
    );

    if (response.status !== 200) {
      return {
        content: [{ type: 'text', text: `❌ Fel vid temperaturändring: HTTP ${response.status}` }],
        isError: true
      };
    }

    const r = response.data;
    return {
      content: [{ type: 'text', text: `
✅ Måltemperatur uppdaterad för rum ${r.name || roomUuid}:
   Ny måltemperatur: ${r.targetTemperature}°C
   Aktiv kontroll: ${r.activeControl ? 'Ja' : 'Nej'}
   
⚠️ Observera: Det kan ta många timmar för ett vattenburet värmesystem att stabilisera sig kring ett nytt måltemperaturvärde.
`.trim() }]
    };
  } catch (error) {
    return {
      content: [{ type: 'text', text: `❌ Fel: ${error.message}` }],
      isError: true
    };
  }
});

// ---------------------------------------------------
// Starta servern
// ---------------------------------------------------

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Ngenic MCP Server startad på stdio');
}

main().catch((error) => {
  console.error('Fel vid start av Ngenic MCP Server:', error);
  process.exit(1);
});
