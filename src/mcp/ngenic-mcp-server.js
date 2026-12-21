#!/usr/bin/env node
/**
 * Ngenic MCP Server
 * Copyright (C) 2026 Lars-Erik Lindh
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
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
 * - get_all_nodes          ← NY: Alla noder/givare (inte bara rum)
 * - get_node_measurement   ← NY: Alla mätvärden för valfri nod och typ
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

// Timezone constant (fallback if service not loaded yet)
const DEFAULT_TIMEZONE = 'Europe/Stockholm';

// ---------------------------------------------------
// Alla mätningstyper som stöds av Ngenic API
// ---------------------------------------------------

const MEASUREMENT_TYPES = [
  'temperature_C',
  'target_temperature_C',
  'humidity_relative_percent',
  'power_kW',
  'produced_power_kW',
  'energy_kWH',
  'produced_energy_kWH',
  'L1_current_A',
  'L2_current_A',
  'L3_current_A',
  'L1_voltage_V',
  'L2_voltage_V',
  'L3_voltage_V',
  'flow_litre_per_hour',
  'inlet_flow_temperature_C',
  'return_temperature_C',
  'control_value_C',
  'process_value_C',
  'setpoint_value_C'
];

// Enhet per mätningstyp för snyggare utskrift
const MEASUREMENT_UNITS = {
  temperature_C: ' °C',
  target_temperature_C: ' °C',
  humidity_relative_percent: ' %',
  power_kW: ' kW',
  produced_power_kW: ' kW',
  energy_kWH: ' kWh',
  produced_energy_kWH: ' kWh',
  L1_current_A: ' A',
  L2_current_A: ' A',
  L3_current_A: ' A',
  L1_voltage_V: ' V',
  L2_voltage_V: ' V',
  L3_voltage_V: ' V',
  flow_litre_per_hour: ' l/h',
  inlet_flow_temperature_C: ' °C',
  return_temperature_C: ' °C',
  control_value_C: ' °C',
  process_value_C: ' °C',
  setpoint_value_C: ' °C'
};

// ---------------------------------------------------
// Skapa MCP-server
// ---------------------------------------------------

const server = new McpServer({
  name: 'ngenic-tune-mcp',
  version: '1.2.0'
});

// ---------------------------------------------------
// Hjälpfunktion: skapa NgenicService-klient (singleton)
// ---------------------------------------------------

let _cachedClient = null;

async function createClient() {
  if (!_cachedClient) {
    const mod = await import('../services/ngenic-service.mjs');
    const NgenicService = mod.default;
    _cachedClient = new NgenicService();
  }
  return _cachedClient;
}

// ---------------------------------------------------
// Hjälpfunktioner för formatering
// ---------------------------------------------------

function formatError(message) {
  return {
    content: [{ type: 'text', text: `❌ ${message}` }],
    isError: true
  };
}

function formatSuccess(text) {
  return { content: [{ type: 'text', text }] };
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
      return formatError(`Fel vid hämtning av Tune-enheter: ${result.error}`);
    }

    const tunes = result.data.map((t, i) => {
      return `${i + 1}. **${t.tuneName}** (${t.tuneUuid})\n   Prisområde: ${t.priceArea} | Status: ${t.isNetworkConnected ? 'Online' : 'Offline'} | installerad: ${t.isInstalled ? 'Ja' : 'Nej'}`;
    }).join('\n');

    return formatSuccess(`📡 Hittade ${result.count} Tune-enhet(er):\n\n${tunes}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
  }
});

// ---------------------------------------------------
// Verktyg: Hämta en specifik Tune-enhet (full info)
// ---------------------------------------------------

server.registerTool('get_tune_details', {
  title: 'Hämta Tune-enhet (fullständig info)',
  description: 'Hämtar fullständig information om en Tune-enhet, inklusive byggnad, värmesystem, kontrollinställningar, gateway, rum, scheman, plats och användare.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();
    const result = await client.getTuneDetails(tuneUuid);

    if (!result.success) {
      return formatError(`Fel vid hämtning av Tune-enhet: ${result.error}`);
    }

    const t = result.data;

    // Byggnadsinformation
    const b = t.buildingInfo || {};
    const byggnadText = `
🏗️ Byggnad:
   Anläggnings-ID: ${b.facilityId || 'Ej angivet'}
   Byggår: ${b.constructionYear || 'Ej angivet'}
   Uppvärmd area: ${b.heatedAreaSqM || 'Ej angivet'} kvm
   Boyta: ${b.livingAreaSqM || 'Ej angivet'} kvm
   Icke-bostadsarea: ${b.nonResidentialAreaSqM || 'Ej angivet'} kvm
   Huvudsäkring: ${b.mainFuseSize || 'Ej angivet'} A
   Årlig energiförbrukning: ${b.yearlyEnergyConsumption || 'Ej angivet'} kWh
   Årlig energikostnad: ${b.yearlyEnergyCost || 'Ej angivet'} kr
   Har golvvärme: ${b.hasFloorHeating ? 'Ja' : 'Nej'}
   Har radiatorer: ${b.hasRadiators ? 'Ja' : 'Nej'}
   Godkänd förbrukningsinsamling: ${b.hasApprovedConsumptionDataFetching ? 'Ja' : 'Nej'}
`;

    // Värmesystem
    const hs = t.heatSystem || {};
    const varmeSystemText = `
🔥 Värmesystem:
   Tillverkare: ${hs.manufacturer || 'Ej angivet'}
   Modell: ${hs.modelName || 'Ej angivet'}
   Typ: ${hs.type || 'Ej angivet'}
   Är fjärrvärme: ${hs.isDistrictHeating ? 'Ja' : 'Nej'}
   Värmepump UUID: ${hs.heatSystemUuid || 'Ej angivet'}
`;

    // Plats
    const loc = t.location || {};
    const platsText = `
📍 Plats:
   Adress: ${loc.address || 'Ej angivet'}
   Postnr: ${loc.zipCode || 'Ej angivet'}
   Stad: ${loc.city || 'Ej angivet'}
   Land: ${loc.countryCode || 'Ej angivet'}
   Valuta: ${loc.currencyCode || 'Ej angivet'}
   Latitud: ${loc.latitude || 'Ej angivet'}
   Longitud: ${loc.longitude || 'Ej angivet'}
   Tidszon: ${loc.timeZoneName || 'Ej angivet'}
`;

    // Gateway
    const g = t.gateway || {};
    const gwDevices = g.device || {};
    const gatewayText = `
🌐 Gateway:
   UUID: ${g.uuid || 'Ej angivet'}
   Aktiv: ${g.active ? 'Ja' : 'Nej'}
   Typ: ${g.type || 'Ej angivet'}
   Enhet UUID: ${gwDevices.uuid || 'Ej angivet'}
   Enhet typ: ${gwDevices.type || 'Ej angivet'}
   Ansluten: ${gwDevices.isConnected ? 'Ja' : 'Nej'}
   Senast ansluten: ${gwDevices.lastTimeConnected || 'Ej angivet'}
   Barnenheter: ${g.children?.length || 0}
`;

    // Användare
    const usersText = `
👥 Användare (${t.tuneUsers?.length || 0}):
${t.tuneUsers?.map((u, i) => `   ${i + 1}. ${u.name} (${u.userName}) - ${u.isPrincipal ? 'Huvudanvändare' : 'Användare'} - ${u.isBlocked ? 'Blockerad' : 'Aktiv'}`).join('\n') || '   Inga användare'}
`;

    const text = `
🏠 **Tune-enhet: ${t.name}**
   UUID: ${t.uuid}
   Prisområde: ${t.priceArea}
   Installerad: ${t.isInstalled ? 'Ja' : 'Nej'}
   Nätverksansluten: ${t.isNetworkConnected ? 'Ja' : 'Nej'}
   Rum som styr systemet: ${t.roomToControlUuid || 'Inte satt'}
   Installationsdatum: ${t.dateInstalled}
   Skapad: ${t.dateCreated || 'Ej angivet'}
   Senast ändrad: ${t.dateModified || 'Ej angivet'}

${byggnadText}
${varmeSystemText}
${platsText}
${gatewayText}

⚙️ Kontrollinställningar:
   Kontrollera efter spotpris: ${t.controlSettings?.controlOnSpotPrice ? 'Ja' : 'Nej'}
   Prisfaktorindex: ${t.controlSettings?.spotPriceFactorIndex || 'N/A'}
   Kontrollera efter användardefinerade kontroller: ${t.controlSettings?.controlOnUserDefinedControls ? 'Ja' : 'Nej'}

🏠 Rum (${t.rooms?.length || 0}):
${t.rooms?.map((r, i) => `   ${i + 1}. ${r.name} (${r.uuid}) - mål-temp: ${r.targetTemperature}°C, aktiv: ${r.activeControl ? 'Ja' : 'Nej'}`).join('\n') || '   Inga rum'}

📊 Scheman (${t.setpointSchedules?.length || 0}):
${t.setpointSchedules?.map((s, i) => `   ${i + 1}. ${s.name || 'Schema'} (${s.uuid}) - Start: ${s.startTime} - Slut: ${s.endTime}, lägsta: ${s.lowestSetpoint}°C, Auto Tune: ${s.autoTune ? 'Ja' : 'Nej'}`).join('\n') || '   Inga scheman'}

${usersText}
🏷️ Etiketter: ${t.labels?.length || 0}
`;

    return formatSuccess(text.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
      return formatError(`Fel vid hämtning av rum: ${result.error}`);
    }

    const rooms = result.data.map((r, i) => {
      return `${i + 1}. **${r.name}** (${r.uuid})\n   Mål-temp: ${r.targetTemperature}°C | Aktiv kontroll: ${r.activeControl ? 'Ja' : 'Nej'} | Node UUID: ${r.nodeUuid}`;
    }).join('\n');

    return formatSuccess(`🏠 Hittade ${result.count} rum:\n\n${rooms}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
  }
});

// ---------------------------------------------------
// Verktyg: Lista alla noder i en Tune-enhet (alla givare, inte bara rum)
// ---------------------------------------------------

server.registerTool('get_all_nodes', {
  title: 'Lista alla noder',
  description: 'Hämtar alla noder/givare i en Tune-enhet, inklusive de som inte är kopplade till ett rum (t.ex. värmepumpstyrening, elförbrukningstracker). Returnerar node UUID, typ, anslutningsstatus, batteri och radiostyrka.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten')
  })
}, async ({ tuneUuid }) => {
  try {
    const client = await createClient();

    // Hämta Tune-detaljer för gateway-trädet (alla barnenheter)
    const tuneResult = await client.getTuneDetails(tuneUuid);
    if (!tuneResult.success) {
      return formatError(`Fel vid hämtning av Tune-enhet: ${tuneResult.error}`);
    }

    // Hämta nodstatus för batteri och radio
    const statusResult = await client.getNodeStatus(tuneUuid);
    const nodeStatusMap = {};
    if (statusResult.success) {
      statusResult.data.forEach(n => {
        nodeStatusMap[n.nodeUuid] = n;
      });
    }

    // Samla alla noder från gateway-trädet
    const allNodes = [];
    const gateway = tuneResult.data?.gateway;

    function collectNodes(node, depth = 0) {
      if (!node) return;
      const status = nodeStatusMap[node.uuid] || {};
      allNodes.push({
        uuid: node.uuid,
        type: node.type,
        parentUuid: node.parentUuid,
        deviceType: node.device?.type,
        isConnected: node.device?.isConnected !== undefined ? node.device.isConnected : status.isConnected,
        lastTimeConnected: node.device?.lastTimeConnected || status.lastTimeConnected,
        battery: status.battery !== undefined ? status.battery : null,
        maxBattery: status.maxBattery !== undefined ? status.maxBattery : null,
        radioStatus: status.radioStatus !== undefined ? status.radioStatus : null,
        maxRadioStatus: status.maxRadioStatus !== undefined ? status.maxRadioStatus : null,
        depth
      });
      (node.children || []).forEach(child => collectNodes(child, depth + 1));
    }

    if (gateway) {
      collectNodes(gateway);
    }

    // Formatera utskrift
    const nodesText = allNodes.map((n, i) => {
      const indent = '  '.repeat(n.depth);
      const typeLabel = n.deviceType !== undefined ? `enhetstyp ${n.deviceType}` : `typ ${n.type}`;
      const connected = n.isConnected ? '✅ Uppkopplad' : '❌ Frånkopplad';
      const batt = n.battery !== null && n.maxBattery !== null ? `${n.battery}/${n.maxBattery}` : 'N/A';
      const radio = n.radioStatus !== null && n.maxRadioStatus !== null ? `${n.radioStatus}/${n.maxRadioStatus}` : 'N/A';
      return `${i + 1}. ${indent}**Nod ${n.uuid}** (${typeLabel})\n   ${connected} | Batteri: ${batt} | Radio: ${radio} | Senast ansluten: ${n.lastTimeConnected || 'Okänt'}`;
    }).join('\n');

    return formatSuccess(`📡 Alla noder i Tune-enheten (${allNodes.length} st):\n\n${nodesText}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
  }
});

// ---------------------------------------------------
// Verktyg: Hämta aktuell temperatur för valfri nod
// ---------------------------------------------------

// ---------------------------------------------------
// Verktyg: Hämta senaste mätvärde för valfri nod och mätningstyp
// ---------------------------------------------------

server.registerTool('get_node_measurement', {
  title: 'Hämta nodmätvärde',
  description: 'Hämtar senaste mätvärdet för valfri nod och valfri mätningstyp (t.ex. temperatur, effekt, ström, spänning, energi, styrvärde, processtemperatur, setpoint). Tiden presenteras i Stockholm-tid (CET). Om "senaste mätvärde" inte stöds för den valda typen, hämtas istället det senaste värdet från historiska mätvärden.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    nodeUuid: z.string().describe('UUID för noden (sensor)'),
    type: z.enum(MEASUREMENT_TYPES)
      .describe('Mätningstyp (t.ex. temperature_C, power_kW, energy_kWH, control_value_C, process_value_C, setpoint_value_C)')
  })
}, async ({ tuneUuid, nodeUuid, type }) => {
  try {
    const client = await createClient();

    // Försök först med "senaste mätvärde"
    let result = await client.getLatestMeasurement(tuneUuid, nodeUuid, type);

    // Om typen inte stöds för "senaste", falla tillbaka på historiska mätvärden
    if (!result.success && result.error && result.error.includes('not supported for latest')) {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const histResult = await client.getMeasurements(tuneUuid, nodeUuid, {
        type,
        period: 'PT1H',
        from: client._toStockholmISO(oneHourAgo),
        to: client._toStockholmISO(now)
      });

      if (!histResult.success) {
        return formatError(`Fel vid hämtning av mätvärde: ${result.error}`);
      }

      const measurements = histResult.data || [];
      if (measurements.length === 0) {
        return formatError(`Inga mätvärden hittades för typ ${type} under senaste timmen`);
      }

      const latest = measurements[measurements.length - 1];
      const unit = MEASUREMENT_UNITS[type] || '';
      return formatSuccess(`
📊 Senaste mätvärde för nod ${nodeUuid} (${type}${unit}) [från historik]:
   Värde: ${latest.value}${unit}
   Tid: ${client._formatStockholmTime(latest.time)}
   Har värde: ${latest.hasValue}
   Min: ${latest.min !== null ? latest.min + unit : 'N/A'} | Max: ${latest.max !== null ? latest.max + unit : 'N/A'}
`.trim());
    }

    if (!result.success) {
      return formatError(`Fel vid hämtning av mätvärde: ${result.error}`);
    }

    const unit = MEASUREMENT_UNITS[type] || '';
    const m = result.data;
    return formatSuccess(`
📊 Senaste mätvärde för nod ${nodeUuid} (${type}${unit}):
   Värde: ${m.value}${unit}
   Tid: ${m.time}
   Har värde: ${m.hasValue}
`.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
      return formatError(`Fel vid hämtning av rum: ${roomsResult.error}`);
    }

    const room = roomsResult.data.find(r => r.uuid === roomUuid || r.nodeUuid === roomUuid);
    if (!room) {
      return formatError(`Rum med UUID ${roomUuid} hittades inte i Tune-enheten ${tuneUuid}`);
    }

    const temp = await client.getRoomTemperature(tuneUuid, room);

    if (!temp.success) {
      return formatError(`Fel vid hämtning av temperatur: ${temp.error}`);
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

    return formatSuccess(text.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
  }
});

// ---------------------------------------------------
// Verktyg: Hämta temperaturer i alla rum (parallel hämtning)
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
    const roomsResult = await client.getRooms(tuneUuid);

    if (!roomsResult.success) {
      return formatError(`Fel vid hämtning av rum: ${roomsResult.error}`);
    }

    // Hämta temperaturer för alla rum parallellt
    const tempPromises = roomsResult.data.map(room => client.getRoomTemperature(tuneUuid, room));
    const tempResults = await Promise.all(tempPromises);

    const temps = tempResults.map((temp, i) => {
      const room = roomsResult.data[i];
      if (!temp.success) {
        return `${i + 1}. **${room.name || 'Okänt rum'}**\n   Aktuell: Fel - ${temp.error}\n   Mål: ${room.targetTemperature}°C`;
      }
      const current = temp.currentTemperature !== null ? `${temp.currentTemperature.toFixed(2)}°C` : 'Ingen data';
      const target = temp.targetTemperature !== undefined ? `${temp.targetTemperature}°C` : 'Okänt';
      const diff = temp.currentTemperature !== null && temp.targetTemperature !== undefined
        ? (temp.currentTemperature - temp.targetTemperature).toFixed(1)
        : 'N/A';
      return `${i + 1}. **${temp.room}**\n   Aktuell: ${current} | Mål: ${target}°C | Avvikelse: ${diff}°C\n   Tid: ${temp.time || 'Okänt'} CET | Har värde: ${temp.hasValue ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return formatSuccess(`🌡️ Temperaturer i alla rum (tidzon: ${DEFAULT_TIMEZONE}):\n\n${temps}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
  }
});

// ---------------------------------------------------
// Verktyg: Hämta mätvärden för en nod
// ---------------------------------------------------

server.registerTool('get_measurements', {
  title: 'Hämta mätvärden',
  description: 'Hämtar mätvärden (temperatur, fuktighet, elförbrukning, spänning, ström etc.) för en specifik nod under en tidsperiod. Alla tider anges i ISO 8601-format.',
  inputSchema: z.object({
    tuneUuid: z.string().describe('UUID för Tune-enheten'),
    nodeUuid: z.string().describe('UUID för noden (sensor)'),
    type: z.enum(MEASUREMENT_TYPES)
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
      return formatError(`Fel vid hämtning av mätvärden: ${result.error}`);
    }

    const unit = MEASUREMENT_UNITS[type] || '';
    const measurements = result.data.map((m, i) => {
      return `${i + 1}. ${m.time}: ${m.value}${unit} (min: ${m.min !== null ? m.min + unit : 'N/A'}, max: ${m.max !== null ? m.max + unit : 'N/A'}, har värde: ${m.hasValue ? 'Ja' : 'Nej'})`;
    }).join('\n');

    return formatSuccess(`📊 Mätvärden (${result.data.length} poster) för typ ${type}${unit}:\n\n${measurements}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
      return formatError(`Fel vid hämtning av mätningstyper: ${result.error}`);
    }

    const types = result.data.map((t, i) => `${i + 1}. ${t}`).join('\n');

    return formatSuccess(`📋 Tillgängliga mätningstyper:\n\n${types}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
    type: z.enum(MEASUREMENT_TYPES)
      .describe('Mätningstyp')
  })
}, async ({ tuneUuid, nodeUuid, type }) => {
  try {
    const client = await createClient();
    const result = await client.getLatestMeasurement(tuneUuid, nodeUuid, type);

    if (!result.success) {
      return formatError(`Fel vid hämtning av senaste mätvärde: ${result.error}`);
    }

    const unit = MEASUREMENT_UNITS[type] || '';
    const m = result.data;
    return formatSuccess(`
📊 Senaste mätvärde för ${type}${unit}:
   Värde: ${m.value}${unit}
   Tid: ${m.time}
   Har värde: ${m.hasValue}
`.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
      return formatError(`Fel vid hämtning av prisområden: ${result.error}`);
    }

    const areas = result.data.map((a, i) => `${i + 1}. ${a.name || a.uid} (${a.country || ''}, ${a.currency || ''})`).join('\n');

    return formatSuccess(`💰 Hittade ${result.count} prisområde(n):\n\n${areas}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
      return formatError(`Fel vid hämtning av scheman: ${result.error}`);
    }

    const schedules = result.data.map((s, i) => {
      return `${i + 1}. **${s.name || 'Schema'}** (${s.uuid})\n   Start: ${s.startTime} | Slut: ${s.endTime}\n   Lägsta setpoint: ${s.lowestSetpoint}°C | Auto Tune: ${s.autoTune ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return formatSuccess(`📅 Scheman (${result.count}):\n\n${schedules}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
    const result = await client.getControlSettings(tuneUuid);

    if (!result.success) {
      return formatError(`Fel vid hämtning av kontrollinställningar: ${result.error}`);
    }

    const s = result.data;
    return formatSuccess(`
⚙️ Kontrollinställningar:
   Kontrollera efter spotpris: ${s.controlOnSpotPrice ? 'Ja' : 'Nej'}
   Prisfaktorindex: ${s.spotPriceFactorIndex} (0-100, hur aggressivt systemet tar hänsyn till priset)
`.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
    const result = await client.getNodeStatus(tuneUuid);

    if (!result.success) {
      return formatError(`Fel vid hämtning av nodstatus: ${result.error}`);
    }

    const nodes = result.data.map((n, i) => {
      return `${i + 1}. Nod ${n.nodeUuid}\n   Batteri: ${n.battery}/${n.maxBattery} | Radiostyrka: ${n.radioStatus}/${n.maxRadioStatus} | Ansluten: ${n.isConnected ? 'Ja' : 'Nej'}`;
    }).join('\n\n');

    return formatSuccess(`📡 Nodstatus (${result.count} noder):\n\n${nodes}`);
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
    targetTemperature: z.number().min(-10).max(35).describe('Måltemperatur i grader Celsius (-10 till 35°C)'),
    activeControl: z.boolean().default(true).describe('Om rummet ska tas som indata till temperaturreglering')
  })
}, async ({ tuneUuid, roomUuid, targetTemperature, activeControl }) => {
  try {
    const client = await createClient();
    const result = await client.setRoomTargetTemperature(tuneUuid, roomUuid, targetTemperature, activeControl);

    if (!result.success) {
      return formatError(`Fel vid temperaturändring: ${result.error}`);
    }

    const r = result.data;
    return formatSuccess(`
✅ Måltemperatur uppdaterad för rum ${r.name || roomUuid}:
   Ny måltemperatur: ${r.targetTemperature}°C
   Aktiv kontroll: ${r.activeControl ? 'Ja' : 'Nej'}
   
⚠️ Observera: Det kan ta många timmar för ett vattenburet värmesystem att stabilisera sig kring ett nytt måltemperaturvärde.
`.trim());
  } catch (error) {
    return formatError(`Fel: ${error.message}`);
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
