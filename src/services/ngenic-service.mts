import dotenv from 'dotenv';
import axios from 'axios';
import type { AxiosError, InternalAxiosRequestConfig } from 'axios';

dotenv.config();

export interface NgenicTune {
  tuneName: string;
  tuneUuid: string;
  priceArea: string;
  isNetworkConnected: boolean;
  isInstalled: boolean;
  name?: string;
  uuid?: string;
  roomToControlUuid?: string;
  dateInstalled?: string;
  controlSettings?: {
    controlOnSpotPrice: boolean;
    spotPriceFactorIndex: number | string;
  };
  rooms?: NgenicRoom[];
  setpointSchedules?: NgenicSchedule[];
}

export interface NgenicRoom {
  name: string;
  uuid: string;
  targetTemperature: number;
  activeControl: boolean;
  nodeUuid: string;
}

export interface NgenicSchedule {
  name: string;
  uuid: string;
  startTime: string;
  endTime: string;
  lowestSetpoint: number;
  autoTune: boolean;
}

export interface NgenicMeasurement {
  time: string;
  value: number;
  min: number;
  max: number;
  hasValue: boolean;
}

export interface NgenicMeasurementType {
  name?: string;
  uid?: string;
  country?: string;
  currency?: string;
}

export interface NgenicNodeStatus {
  nodeUuid: string;
  battery: number;
  maxBattery: number;
  radioStatus: number;
  maxRadioStatus: number;
  isConnected: boolean;
}

export interface NgenicControlSettings {
  controlOnSpotPrice: boolean;
  spotPriceFactorIndex: number;
}

export interface ServiceResponse<T = unknown> {
  success: boolean;
  error?: string;
  statusCode?: number | string;
  data?: T;
  count?: number;
}

export interface MeasurementOptions {
  type: string;
  period: string;
  from: string;
  to: string;
}

export class NgenicService {
  private readonly baseUrl: string;
  private readonly httpClient: ReturnType<typeof axios.create>;
  private static readonly DEFAULT_TIMEZONE = 'Europe/Stockholm';

  constructor() {
    this.baseUrl = 'https://app.ngenic.se/api/v3';

    const apiKey = process.env.NGENIC_API_KEY || '';

    if (!apiKey) {
      throw new Error('NGENIC_API_KEY är inte inställd! Se .env-filen');
    }

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };

    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      headers,
      timeout: 30000,
    });

    this.setupRetryInterceptor();
  }

  private setupRetryInterceptor(): void {
    this.httpClient.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const config = error.config as InternalAxiosRequestConfig & {
          __retryCount?: number;
        };
        if (!config) return Promise.reject(error);

        if (error.response?.status === 429 && !config.__retryCount) {
          config.__retryCount = 1;

          const retryAfter =
            error.response.headers['retry-after'] !== undefined
              ? parseInt(error.response.headers['retry-after'] as string, 10)
              : 60;

          await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000));

          return this.httpClient.request(config);
        }

        return Promise.reject(error);
      }
    );
  }

  // ============================================================
  // TUNE ENHETER
  // ============================================================

  async getTunes(): Promise<ServiceResponse<NgenicTune[]>> {
    try {
      const response = await this.httpClient.get<NgenicTune[]>('/tunes');

      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getTuneByUuid(tuneUuid: string): Promise<ServiceResponse<NgenicTune>> {
    try {
      const response = await this.httpClient.get<NgenicTune[]>('/tunes');
      const tune = response.data?.find((t) => t.tuneUuid === tuneUuid);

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

  async getRooms(tuneUuid: string): Promise<ServiceResponse<NgenicRoom[]>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicRoom[]>(
        `/tunes/${tuneUuid}/rooms`
      );

      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getRoomByUuid(
    tuneUuid: string,
    roomUuid: string
  ): Promise<ServiceResponse<NgenicRoom>> {
    try {
      const result = await this.getRooms(tuneUuid);

      if (result.success && result.data) {
        const room = result.data.find((r) => r.uuid === roomUuid);
        if (room) {
          return { success: true, data: room };
        }
      }
      return { success: false, error: 'Rum inte hittat' };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async setRoomTargetTemperature(
    tuneUuid: string,
    roomUuid: string,
    targetTemperature: number,
    activeControl: boolean = true
  ): Promise<ServiceResponse> {
    try {
      const response = await this.httpClient.put(
        `/tunes/${tuneUuid}/rooms/${roomUuid}`,
        { targetTemperature, activeControl }
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // PRISOMRÅDEN
  // ============================================================

  async getPriceAreas(): Promise<ServiceResponse<NgenicMeasurementType[]>> {
    try {
      const response = await this.httpClient.get<NgenicMeasurementType[]>(
        '/priceareas'
      );

      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // SCHEMA / PLANERING
  // ============================================================

  async getSchedules(tuneUuid: string): Promise<ServiceResponse<NgenicSchedule[]>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicSchedule[]>(
        `/tunes/${tuneUuid}/schedules`
      );

      return {
        success: true,
        statusCode: response.status,
        count: response.data.length || 0,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // MÄTVÄRDEN / SENSORER
  // ============================================================

  async getMeasurements(
    tuneUuid: string,
    nodeUuid: string,
    options: MeasurementOptions = { type: '', period: '', from: '', to: '' }
  ): Promise<ServiceResponse<NgenicMeasurement[]>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    if (!nodeUuid) {
      return { success: false, error: 'nodeUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicMeasurement[]>(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}`,
        { params: options }
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getMeasurementTypes(
    tuneUuid: string,
    nodeUuid: string
  ): Promise<ServiceResponse<string[]>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }
    if (!nodeUuid) {
      return { success: false, error: 'nodeUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<string[]>(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}/types`
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getRoomTemperature(
    tuneUuid: string,
    room: NgenicRoom & { name?: string; nodeUuid?: string; targetTemperature?: number }
  ): Promise<ServiceResponse & {
    room?: string;
    currentTemperature?: number | null;
    targetTemperature?: number | undefined;
    unit?: string;
    hasValue?: boolean;
    time?: string | null;
    timeRaw?: string | null;
    min?: number | null;
    max?: number | null;
    timezone?: string;
  }> {
    if (!room || !room.nodeUuid) {
      return { success: false, error: 'Rum med nodeUuid krävs' };
    }

    try {
      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const result = await this.getMeasurements(tuneUuid, room.nodeUuid, {
        type: 'temperature_C',
        period: 'PT1H',
        from: this._toStockholmISO(oneDayAgo),
        to: this._toStockholmISO(now),
      });

      if (!result.success) {
        return { success: false, error: result.error };
      }

      const measurements = result.data || [];
      const latest =
        measurements.length > 0 ? measurements[measurements.length - 1] : null;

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
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getAllRoomTemperatures(
    tuneUuid: string
  ): Promise<ServiceResponse> {
    try {
      const roomsResult = await this.getRooms(tuneUuid);

      if (!roomsResult.success || !roomsResult.data) {
        return { success: false, error: roomsResult.error || 'Inga rum hittades' };
      }

      const temperatures = await Promise.all(
        roomsResult.data.map((room) =>
          this.getRoomTemperature(tuneUuid, room)
        )
      );

      return {
        success: true,
        count: temperatures.length,
        data: temperatures,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // TIDSHJÄLPAR (Europe/Stockholm)
  // ============================================================

  static get TIMEZONE(): string {
    return process.env.NGENIC_TIMEZONE || this.DEFAULT_TIMEZONE;
  }

  _toStockholmISO(date: Date): string {
    const formatted = new Intl.DateTimeFormat('sv-SE', {
      timeZone: NgenicService.TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'shortOffset',
    }).format(date);

    const match = formatted.match(
      /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) GMT([+-])(\d{1,2})$/
    );
    if (match) {
      const [, datePart, timePart, sign, offsetHours] = match;
      const paddedOffset = offsetHours.padStart(2, '0');
      return `${datePart}T${timePart}${sign}${paddedOffset}:00`;
    }
    return formatted;
  }

  _formatStockholmTime(isoTime: string | null): string | null {
    if (!isoTime) return null;
    try {
      const cleanTime = isoTime.replace(/\s+[A-Za-z0-9\/+-]+$/, '');

      const date = new Date(cleanTime + 'Z');
      if (isNaN(date.getTime())) {
        return isoTime;
      }

      return new Intl.DateTimeFormat('sv-SE', {
        timeZone: NgenicService.TIMEZONE,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZoneName: 'short',
      }).format(date);
    } catch {
      return isoTime;
    }
  }

  // ============================================================
  // NYA METODER (från kodgranskning)
  // ============================================================

  async getTuneDetails(
    tuneUuid: string
  ): Promise<ServiceResponse<NgenicTune>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicTune>(
        `/tunes/${tuneUuid}`
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getControlSettings(
    tuneUuid: string
  ): Promise<ServiceResponse<NgenicControlSettings>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicControlSettings>(
        `/tunes/${tuneUuid}/controlsettings`
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getNodeStatus(
    tuneUuid: string
  ): Promise<ServiceResponse<NgenicNodeStatus[]>> {
    if (!tuneUuid) {
      return { success: false, error: 'tuneUuid är obligatoriskt' };
    }

    try {
      const response = await this.httpClient.get<NgenicNodeStatus[]>(
        `/tunes/${tuneUuid}/nodestatus`
      );

      return {
        success: true,
        statusCode: response.status,
        count: response.data?.length || 0,
        data: response.data || [],
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getLatestMeasurement(
    tuneUuid: string,
    nodeUuid: string,
    type: string
  ): Promise<ServiceResponse<NgenicMeasurement>> {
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
      const response = await this.httpClient.get<NgenicMeasurement>(
        `/tunes/${tuneUuid}/measurements/${nodeUuid}/latest`,
        { params: { type } }
      );

      return {
        success: true,
        statusCode: response.status,
        data: response.data,
      };
    } catch (error) {
      return this._handleError(error);
    }
  }

  // ============================================================
  // HJÄLP METODER
  // ============================================================

  _handleError<T = unknown>(error: unknown): ServiceResponse<T> {
    const axiosError = error as AxiosError;

    if (axiosError.response?.status === 401) {
      return {
        success: false,
        error: 'Unauthorized - kontrollera API-nyckeln',
        statusCode: 401,
      } as ServiceResponse<T>;
    } else if (axiosError.response?.status === 403) {
      return {
        success: false,
        error: 'Forbidden - otillräckliga behörigheter',
        statusCode: 403,
      } as ServiceResponse<T>;
    } else if (axiosError.response?.status === 404) {
      return {
        success: false,
        error: 'Not Found - endpoint finns inte',
        statusCode: 404,
      } as ServiceResponse<T>;
    } else if (axiosError.response?.status === 429) {
      return {
        success: false,
        error: 'Too Many Requests - rate limit',
        statusCode: 429,
      } as ServiceResponse<T>;
    } else if (axiosError.code === 'ECONNABORTED') {
      return {
        success: false,
        error: 'Timeout - servern svarade inte',
        statusCode: 'TIMEOUT',
      } as ServiceResponse<T>;
    }

    return {
      success: false,
      error: (axiosError as Error).message || 'Okänt fel',
      statusCode: axiosError.response?.status || 'N/A',
    } as ServiceResponse<T>;
  }

  async testConnection(): Promise<ServiceResponse> {
    try {
      const response = await this.httpClient.get('/tunes');

      if (response.status === 200) {
        return {
          success: true,
          statusCode: response.status,
          count: response.data.length || 0,
        };
      } else if (response.status === 401) {
        return { success: false, error: 'Unauthorized' };
      }

      return { success: false, statusCode: response.status };
    } catch (error) {
      return this._handleError(error);
    }
  }

  async getCompleteSystem(): Promise<ServiceResponse> {
    try {
      const [tunes, priceAreas] = await Promise.allSettled([
        this.getTunes(),
        this.getPriceAreas(),
      ]);

      const result = {
        success: true,
        tunes: (tunes as PromiseFulfilledResult<ServiceResponse<NgenicTune[]>>).value
          ?.data || [],
        priceAreas: (priceAreas as PromiseFulfilledResult<ServiceResponse<NgenicMeasurementType[]>>).value
          ?.data || [],
        rooms: {},
      };

      const tunesValue = tunes as PromiseFulfilledResult<ServiceResponse<NgenicTune[]>>;
      if (tunesValue.value?.data && tunesValue.value.data.length > 0) {
        for (const tune of tunesValue.value.data) {
          const roomsResult = await this.getRooms(tune.tuneUuid);
          if (roomsResult.success && roomsResult.data) {
            (result as { rooms: Record<string, NgenicRoom[]> }).rooms[
              tune.tuneUuid
            ] = roomsResult.data;
          }
        }
      }

      return result;
    } catch (error) {
      return this._handleError(error);
    }
  }

  static getAvailableEndpoints(): Array<{
    method: string;
    path: string;
    description: string;
  }> {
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