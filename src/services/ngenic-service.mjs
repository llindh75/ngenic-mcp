/**
 * Ngenic Service - Ngenic Tune API client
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
 */

import dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

/**
 * Ngenic SDK - korrekt implementation baserat på testade endpoints
 * 
 * Fungerande endpoints (testade):
 * - GET /tunes                              → Lista Tune-enheter
 * - GET /tunes/{tuneUuid}/rooms             → Lista rum för Tune
 * - GET /tunes/{tuneUuid}/rooms?includeNodes=true → Rum med noder
 * - GET /tunes/{tuneUuid}/schedules         → Scheman för Tune
 * - GET /tunes/{tuneUuid}/measurements/{nodeUuid} → Mätvärden för nod
 * - GET /tunes/{tuneUuid}/measurements/{nodeUuid}/types → Tillgängliga mätningstyper
 * - GET /priceareas                         → Lista prisområden
 * - PUT /tunes/{tuneUuid}/rooms/{roomUuid}  → Uppdatera rum (t.ex. temperatur)
 * 
 * Bas-URL: https://app.ngenic.se/api/v3
 * 
 * DATUM- OCH TIDSFORMAT (ISO 8601:2004):
 * Datetimes anges i ISO 8601:2004-format. Giltiga exempel:
 *   - "2017-01-02T00:00Z"                    (UTC)
 *   - "2017-01-02T07:21:29+01:00"            (med tidszonsoffset)
 *   - "2017-01-02T07:21:29 Europe/Stockholm" (med IANA tidszonsnamn)
 * 
 * För korrekt sommartidshantering (DST) rekommenderas IANA tidszonsnamn
 * (t.ex. "Europe/Stockholm"). giltiga tidszonsnamn definieras i IANA tidszonsdatabasen.
 * 
 * Parametern 'from' är inkluderande, 'to' är exklusiv.
 * Exempel: from 2019-01-01T00:00Z to 2019-01-02T00:00Z ger 24 timmar.
 * 
 * PERIODFORMAT (ISO 8601:2004 varaktighet):
 * Perioder anges i ISO 8601:2004 varaktighetsformat. Exempel:
 *   - PT5M   = 5 minuter
 *   - PT1H   = 1 timme  (krävs för measurements endpoint)
 *   - PT48H  = 48 timmar
 *   - P30D   = 30 dagar
 * 
 * Tidsstämpeln för en period representerar periodens BÖRJADATUM.
 * Exempel: P1D från 2019-01-01T00:00Z har time = 2019-01-01T00:00:00Z.
 */

class NgenicService {
  constructor() {
    // Korrekt base URL från dokumentationen och testning
    this.baseUrl = 'https://app.ngenic.se/api/v3';
    
    const apiKey = process.env.NGENIC_API_KEY || '';
    
    // Validera API-nyckel
    if (!apiKey) {
      throw new Error('NGENIC_API_KEY är inte inställd! Se .env-filen');
    }
    
    // Konfigurera headers med Bearer-token
    const headers = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    };

    // Skapa axios-klienten
    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      headers: headers,
      timeout: 30000
    });

    // Retry interceptor for rate limiting (429)
    this.httpClient.interceptors.response.use(
      response => response,
      async error => {
        const config = error.config;
        if (!config) return Promise.reject(error);

        // Only retry on 429 and max 1 retry
        if (error.response?.status === 429 && !config.__retryCount) {
          config.__retryCount = 1;
          
          // Get retry-after header or default to 60 seconds
          const retryAfter = error.response.headers['retry-after'] 
            ? parseInt(error.response.headers['retry-after'], 10) 
            : 60;
          
          // Wait before retrying
          await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
          
          return this.httpClient.request(config);
        }
        
        return Promise.reject(error);
      }
    );
  }

  // ============================================================
  // TUNE ENHETER
  // ============================================================

  /**
   * Hämta alla Tune-enheter
   * @returns {Promise<Object>} Resultat med Tune-enheter
   */
  async getTunes() {
    try {
      const response = await this.httpClient.get('/tunes');
      
      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta en specifik Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Tune-enhet eller fel
   */
  async getTuneByUuid(tuneUuid) {
    try {
      const response = await this.httpClient.get('/tunes');
      const tune = response.data?.find(t => t.tuneUuid === tuneUuid);
      
      if (tune) {
        return { success: true, data: tune };
      }
      return { success: false, error: 'Tune inte hittad' };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // RUM / ZONER
  // ============================================================

  /**
   * Hämta alla rum för en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Lista med rum
   */
  async getRooms(tuneUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(`/tunes/${tuneUuid}/rooms`);
      
      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta ett specifikt rum
   * @param {string} tuneUuid - Tune UUID
   * @param {string} roomUuid - Rum UUID
   * @returns {Promise<Object>} Rum eller fel
   */
  async getRoomByUuid(tuneUuid, roomUuid) {
    try {
      const result = await this.getRooms(tuneUuid);
      
      if (result.success && result.data) {
        const room = result.data.find(r => r.uuid === roomUuid);
        if (room) {
          return { success: true, data: room };
        }
      }
      return { success: false, error: 'Rum inte hittat' };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Uppdatera måltemperatur för ett rum
   * @param {string} tuneUuid - Tune UUID
   * @param {string} roomUuid - Rum UUID
   * @param {number} targetTemperature - Ny måltemperatur i °C
   * @param {boolean} activeControl - Om rummet ska vara aktiv för kontroll
   * @returns {Promise<Object>} Resultat
   */
  async setRoomTargetTemperature(tuneUuid, roomUuid, targetTemperature, activeControl = true) {
    try {
      const response = await this.httpClient.put(
        `/tunes/${tuneUuid}/rooms/${roomUuid}`,
        { targetTemperature, activeControl }
      );
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // PRISOMRÅDEN
  // ============================================================

  /**
   * Hämta alla prisområden
   * @returns {Promise<Object>} Lista med prisområden
   */
  async getPriceAreas() {
    try {
      const response = await this.httpClient.get('/priceareas');
      
      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // SCHEMA / PLANERING
  // ============================================================

  /**
   * Hämta scheman för en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Lista med scheman
   */
  async getSchedules(tuneUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(`/tunes/${tuneUuid}/schedules`);
      
      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // MÄTVÄRDEN / SENSORER
  // ============================================================

  /**
   * Hämta mätvärden för en specifik nod i en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @param {string} nodeUuid - Nod UUID (från rum)
   * @param {Object} options - Obligatoriska parametrar
   * @param {string} options.from - Startdatum (ISO 8601)
   * @param {string} options.to - Slutdatum (ISO 8601)
   * @param {string} options.type - Mätningstyp (KRAVS):
   *   - "temperature_C" - Aktuell temperatur i °C
   *   - "target_temperature_C" - Måltemperatur i °C
   *   - "humidity_relative_percent" - Relativ luftfuktighet i %
   * @param {string} options.period - Periodindelning (KRAVS): "PT1H" = timvis
   * @returns {Promise<Object>} Mätvärden
   */
  async getMeasurements(tuneUuid, nodeUuid, options = {}) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    if (!nodeUuid) {
      return { success: false, error: 'nodeUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}`,
        { params: options }
      );
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta mätningstyper för en specifik nod
   * @param {string} tuneUuid - Tune UUID
   * @param {string} nodeUuid - Nod UUID (från rum)
   * @returns {Promise<Object>} Lista med giltiga mätningstyper
   */
  async getMeasurementTypes(tuneUuid, nodeUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    if (!nodeUuid) {
      return { success: false, error: 'nodeUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}/types`
      );
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta aktuell temperatur för ett rum (senaste mätningen)
   * @param {string} tuneUuid - Tune UUID
   * @param {Object} room - Rum-objekt med nodeUuid
   * @param {string} room.uuid - Rum UUID
   * @param {string} room.nodeUuid - Nod UUID
   * @param {string} room.name - Rum namn
   * @param {number} room.targetTemperature - Måltemperatur
   * @returns {Promise<Object>} Temperaturinformation
   */
  async getRoomTemperature(tuneUuid, room) {
    if (!room || !room.nodeUuid) {
      return { success: false, error: 'Rum med nodeUuid krävs' };
    }
    
    try {
      // Hämta mätvärden för senaste dygnet i Stockholm-tid
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));
      
      const result = await this.getMeasurements(tuneUuid, room.nodeUuid, {
        type: 'temperature_C',
        period: 'PT1H',
        from: this._toStockholmISO(oneDayAgo),
        to: this._toStockholmISO(now)
      });
      
      if (!result.success) {
        return { success: false, error: result.error };
      }
      
      const measurements = result.data || [];
      const latest = measurements.length > 0 ? measurements[measurements.length - 1] : null;
      
      return {
        success: true,
        room: room.name || 'Okänt rum',
        currentTemperature: latest ? latest.value : null,
        targetTemperature: room.targetTemperature,
        unit: '°C',
        hasValue: latest ? latest.hasValue : false,
        time: latest ? this._formatStockholmTime(latest.time) : null,
        timeRaw: latest ? latest.time : null,
        min: latest ? latest.min : null,
        max: latest ? latest.max : null,
        timezone: NgenicService.TIMEZONE,
        error: null
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta temperatur för alla rum i en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Temperaturer för alla rum
   */
  async getAllRoomTemperatures(tuneUuid) {
    try {
      const roomsResult = await this.getRooms(tuneUuid);
      
      if (!roomsResult.success) {
        return { success: false, error: roomsResult.error };
      }
      
      const temperatures = [];
      for (const room of roomsResult.data) {
        const temp = await this.getRoomTemperature(tuneUuid, room);
        // Även om mätningen misslyckas, inkludera rummet med känd information
        if (!temp.success) {
          temperatures.push({
            success: false,
            room: room.name || 'Okänt rum',
            currentTemperature: null,
            targetTemperature: room.targetTemperature,
            unit: '°C',
            hasValue: false,
            time: null,
            timeRaw: null,
            min: null,
            max: null,
            timezone: NgenicService.TIMEZONE,
            error: temp.error
          });
        } else {
          temperatures.push(temp);
        }
      }
      
      return {
        success: true,
        count: temperatures.length,
        data: temperatures
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // TIDSHJÄLPAR (Europe/Stockholm)
  // ============================================================

  /**
   * Tidszon som används för alla datetime-presentationer
   * Konfigureras via environment variable NGENIC_TIMEZONE (default: Europe/Stockholm)
   * @type {string}
   */
  static get TIMEZONE() {
    return process.env.NGENIC_TIMEZONE || 'Europe/Stockholm';
  }

  /**
   * Formatera ett Date-objekt till ISO 8601-sträng i Stockholm-tid.
   * Används för from/to-parametrar i measurements-anrop.
   * @param {Date} date - Datum att formatera
   * @returns {string} ISO 8601 sträng med Stockholm-tidszon (t.ex. "2026-12-18T15:41:41+01:00")
   */
  _toStockholmISO(date) {
    const formatted = new Intl.DateTimeFormat('sv-SE', {
      timeZone: NgenicService.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'shortOffset'
    }).format(date);

    // Intl ger format som "2026-12-18 16:48:46 GMT+1" för sv-SE
    // Konvertera till ISO 8601: "2026-12-18T16:48:46+01:00"
    const match = formatted.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) GMT([+-])(\d{1,2})$/);
    if (match) {
      const [, datePart, timePart, sign, offsetHours] = match;
      const paddedOffset = offsetHours.padStart(2, '0');
      return `${datePart}T${timePart}${sign}${paddedOffset}:00`;
    }
    return formatted;
  }

  /**
   * Formatera en ISO 8601-tidsträng till läsbar Stockholm-tid.
   * API:et returnerar tider i UTC men märker dem med den begärda tidszonen
   * (t.ex. "2026-12-18T15:55:40 Etc/GMT-1"). Tidsdelen tolkas som UTC och
   * konverteras sedan till Europe/Stockholm.
   * @param {string|null} isoTime - Tidsträng i ISO 8601-format
   * @returns {string|null} Formaterad tid i Stockholm-tidzon (t.ex. "2026-12-18 16:55:40 CET")
   */
  _formatStockholmTime(isoTime) {
    if (!isoTime) return null;
    try {
      // Ta bort tidszonssuffixet (t.ex. " Etc/GMT-1" eller " Etc/UTC")
      const cleanTime = isoTime.replace(/\s+[A-Za-z0-9\/+-]+$/, '');

      // Tolka som UTC (lägg till 'Z' suffix)
      const date = new Date(cleanTime + 'Z');
      if (isNaN(date.getTime())) {
        return isoTime;
      }

      // Formatera direkt i Stockholm-tidzon – Intl hanterar DST automatiskt
      return new Intl.DateTimeFormat('sv-SE', {
        timeZone: NgenicService.TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZoneName: 'short'
      }).format(date);
    } catch {
      return isoTime;
    }
  }

  // ============================================================
  // HJÄLP METODER
  // ============================================================

  /**
   * Hantera fel på ett enhetligt sätt
   * @private
   */
  _handleError(error) {
    if (error.response?.status === 401) {
      return { success: false, error: 'Unauthorized - kontrollera API-nyckeln', statusCode: 401 };
    } else if (error.response?.status === 403) {
      return { success: false, error: 'Forbidden - otillräckliga behörigheter', statusCode: 403 };
    } else if (error.response?.status === 404) {
      return { success: false, error: 'Not Found - endpoint finns inte', statusCode: 404 };
    } else if (error.response?.status === 429) {
      return { success: false, error: 'Too Many Requests - rate limit', statusCode: 429 };
    } else if (error.code === 'ECONNABORTED') {
      return { success: false, error: 'Timeout - servern svarade inte', statusCode: 'TIMEOUT' };
    }
    
    return { 
      success: false, 
      error: error.message || 'Okänt fel',
      statusCode: error.response?.status || 'N/A'
    };
  }

  /**
   * Testa grundläggande anslutning
   * @returns {Promise<Object>} Anslutningsresultat
   */
  async testConnection() {
    try {
      const response = await this.httpClient.get('/tunes');
      
      if (response.status === 200) {
        return { 
          success: true, 
          statusCode: response.status,
          tuneCount: response.data.length || 0
        };
      } else if (response.status === 401) {
        return { success: false, error: 'Unauthorized' };
      }
      
      return { success: false, statusCode: response.status };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta komplett Tune-system representation
   * @returns {Promise<Object>} Komplett systemdata
   */
  async getCompleteSystem() {
    try {
      // Hämta alla data parallellt
      const [tunes, priceAreas] = await Promise.allSettled([
        this.getTunes(),
        this.getPriceAreas()
      ]);

      const result = {
        success: true,
        tunes: tunes.value?.data || [],
        priceAreas: priceAreas.value?.data || [],
        rooms: {}
      };

      // Hämta rum för varje Tune
      if (tunes.value?.data && tunes.value.data.length > 0) {
        for (const tune of tunes.value.data) {
          const roomsResult = await this.getRooms(tune.tuneUuid);
          if (roomsResult.success) {
            result.rooms[tune.tuneUuid] = roomsResult.data;
          }
        }
      }

      return result;
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta fullständig information om en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Tune-enhet med fullständig info
   */
  async getTuneDetails(tuneUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(`/tunes/${tuneUuid}`);
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta kontrollinställningar för en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Kontrollinställningar
   */
  async getControlSettings(tuneUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(`/tunes/${tuneUuid}/controlsettings`);
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta nodstatus (batteri, radio) för en Tune-enhet
   * @param {string} tuneUuid - Tune UUID
   * @returns {Promise<Object>} Nodstatus
   */
  async getNodeStatus(tuneUuid) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(`/tunes/${tuneUuid}/nodestatus`);
      
      return {
        success: true,
        statusCode: response.status,
        count: response.data?.length || 0,
        data: response.data || []
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Hämta senaste mätvärde för en nod
   * @param {string} tuneUuid - Tune UUID
   * @param {string} nodeUuid - Nod UUID
   * @param {string} type - Mätningstyp (temperature_C, target_temperature_C, humidity_relative_percent)
   * @returns {Promise<Object>} Senaste mätvärde
   */
  async getLatestMeasurement(tuneUuid, nodeUuid, type) {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    if (!nodeUuid) {
      return { success: false, error: 'nodeUuid är obligatoriskt' };
    }
    if (!type) {
      return { success: false, error: 'type är obligatoriskt' };
    }
    
    try {
      const response = await this.httpClient.get(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}/latest`,
        { params: { type } }
      );
      
      return {
        success: true,
        statusCode: response.status,
        data: response.data
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  /**
   * Lista tillgängliga endpoints
   * @returns {Array} Endpoint lista
   */
  static getAvailableEndpoints() {
    return [
      { method: 'GET', path: '/tunes', description: 'Lista alla Tune-enheter' },
      { method: 'GET', path: '/tunes/{tuneUuid}', description: 'Fullständig info för en Tune-enhet' },
      { method: 'GET', path: '/tunes/{tuneUuid}/rooms', description: 'Lista rum för en Tune' },
      { method: 'GET', path: '/tunes/{tuneUuid}/rooms?includeNodes=true', description: 'Rum med noder för en Tune' },
      { method: 'GET', path: '/tunes/{tuneUuid}/schedules', description: 'Scheman för en Tune' },
      { method: 'GET', path: '/tunes/{tuneUuid}/measurements/{nodeUuid}', description: 'Mätvärden för en specifik nod' },
      { method: 'GET', path: '/tunes/{tuneUuid}/measurements/{nodeUuid}/types', description: 'Tillgängliga mätningstyper för en nod' },
      { method: 'GET', path: '/tunes/{tuneUuid}/measurements/{nodeUuid}/latest', description: 'Senaste mätvärde för en nod' },
      { method: 'GET', path: '/tunes/{tuneUuid}/controlsettings', description: 'Kontrollinställningar för Tune' },
      { method: 'GET', path: '/tunes/{tuneUuid}/nodestatus', description: 'Nodstatus (batteri, radio)' },
      { method: 'GET', path: '/priceareas', description: 'Lista alla prisområden' },
      { method: 'PUT', path: '/tunes/{tuneUuid}/rooms/{roomUuid}', description: 'Uppdatera rum (t.ex. temperatur)' },
    ];
  }
}

export default NgenicService;
