import { MirAIeBroker } from './broker.js';
import {
  DEVICE_DETAILS_URL,
  ENERGY_CONSUMPTION_URL,
  HOMES_URL,
  HTTP_CLIENT_ID,
  LOGIN_URL,
  STATUS_URL,
} from './constants.js';
import { Device } from './device.js';
import { Home } from './home.js';
import {
  ConsumptionPeriodType,
  ConvertiMode,
  DisplayMode,
  FanMode,
  HVACMode,
  PowerMode,
  PresetMode,
  SwingMode,
  type DeviceDetails,
  type DeviceStatus,
  type MirAIeTopic,
  type RawDeviceStatus,
  type UserTokens,
} from './types.js';
import { isValidEmail, toFloat, toRoomTemp } from './utils.js';

export class MirAIeHub {
  public user?: UserTokens;
  public home?: Home;
  public username?: string;
  private password?: string;
  private _broker?: MirAIeBroker;
  public topicsMap = new Map<string, MirAIeTopic>();
  public customHeaders: Record<string, string> = {};

  constructor(customHeaders?: Record<string, string>) {
    if (customHeaders) {
      this.customHeaders = { ...customHeaders };
    } else if (typeof process !== 'undefined' && process.env?.MIRAI_HEADERS) {
      try {
        this.customHeaders = JSON.parse(process.env.MIRAI_HEADERS);
      } catch {
        // Ignore invalid JSON in env
      }
    }
  }

  public setHeaders(headers: Record<string, string>): void {
    this.customHeaders = { ...this.customHeaders, ...headers };
  }

  public get broker(): MirAIeBroker | undefined {
    return this._broker;
  }

  private buildHeaders(): Record<string, string> {
    if (!this.user?.accessToken) {
      throw new Error('Not authenticated');
    }
    return {
      Authorization: `Bearer ${this.user.accessToken}`,
      'Content-Type': 'application/json',
      ...this.customHeaders,
    };
  }

  public async init(
    username: string,
    password: string,
    broker: MirAIeBroker,
    customHeaders?: Record<string, string>
  ): Promise<void> {
    if (customHeaders) {
      this.setHeaders(customHeaders);
    }
    this._broker = broker;
    await this.authenticate(username, password);
    await this.getHomeDetails();
    await this.getAllDeviceStatus();
    await this.initBroker(broker);
  }

  public async authenticate(username: string, password: string): Promise<boolean> {
    const isEmail = isValidEmail(username);
    const body: Record<string, string> = {
      clientId: HTTP_CLIENT_ID,
      password,
      scope: 'an_14214235325',
    };

    if (isEmail) {
      body.email = username;
    } else {
      body.mobile = username;
    }

    const response = await fetch(LOGIN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.customHeaders,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`Authentication failed with status: ${response.status}`);
    }

    const json = (await response.json()) as {
      accessToken: string;
      refreshToken: string;
      userId: string;
      expiresIn: number;
    };

    this.user = {
      accessToken: json.accessToken,
      refreshToken: json.refreshToken,
      userId: json.userId,
      expiresIn: json.expiresIn,
    };
    this.username = username;
    this.password = password;

    return true;
  }

  public async getToken(): Promise<string> {
    if (this.username && this.password) {
      try {
        await this.authenticate(this.username, this.password);
      } catch {
        // Fall back to current access token
      }
    }
    return this.user?.accessToken ?? '';
  }

  private async getDeviceDetails(deviceIds: string): Promise<RawDeviceStatus[] | null> {
    const url = `${DEVICE_DETAILS_URL}/${deviceIds}`;
    try {
      const response = await fetch(url, { headers: this.buildHeaders() });
      if (!response.ok) {
        console.error(`[MirAIeHub LOG] getDeviceDetails HTTP ${response.status} for ${url} (skipping optional metadata)`);
        return null;
      }
      return (await response.json()) as RawDeviceStatus[];
    } catch (err) {
      console.error(`[MirAIeHub LOG] getDeviceDetails failed: ${String(err)}`);
      return null;
    }
  }

  public async getHomeDetails(): Promise<Home> {
    const response = await fetch(HOMES_URL, { headers: this.buildHeaders() });
    if (!response.ok) {
      console.error(`[MirAIeHub LOG] getHomeDetails HTTP ${response.status}`);
      throw new Error(`Failed to fetch homes: ${response.status}`);
    }

    const homes = (await response.json()) as Array<{
      homeId: string;
      spaces: Array<{
        devices: Array<{
          deviceId: string;
          deviceName: string;
          topic: string[];
        }>;
      }>;
    }>;

    if (!homes || homes.length === 0) {
      throw new Error('No home found for user');
    }

    const homeData = homes[0];
    const devices: Device[] = [];

    if (this._broker) {
      for (const space of homeData.spaces) {
        for (const dev of space.devices) {
          const baseTopic = dev.topic[0];
          const controlTopic = `${baseTopic}/control`;
          const statusTopic = `${baseTopic}/status`;
          const connectionStatusTopic = `${baseTopic}/connectionStatus`;

          const device = new Device(
            dev.deviceId,
            dev.deviceName.toLowerCase().replace(/ /g, '-'),
            dev.deviceName,
            controlTopic,
            statusTopic,
            connectionStatusTopic,
            this._broker
          );
          devices.push(device);

          this.topicsMap.set(device.id, {
            controlTopic,
            statusTopic,
            connectionStatusTopic,
          });
        }
      }
    }

    this.home = new Home(homeData.homeId, devices);
    return this.home;
  }

  private async getDeviceStatus(deviceId: string): Promise<RawDeviceStatus> {
    const url = STATUS_URL.replace('{deviceId}', encodeURIComponent(deviceId));
    const response = await fetch(url, { headers: this.buildHeaders() });
    if (!response.ok) {
      throw new Error(`Failed to fetch status for ${deviceId}: ${response.status}`);
    }
    const resp = (await response.json()) as RawDeviceStatus;
    resp.deviceId = deviceId;
    return resp;
  }

  public async getAllDeviceStatus(): Promise<RawDeviceStatus[]> {
    if (!this.home?.devices) return [];

    const statuses = await Promise.all(
      this.home.devices.map((device) =>
        this.getDeviceStatus(device.id).catch((err) => ({
          deviceId: device.id,
          error: String(err),
        }))
      )
    );

    for (const status of statuses) {
      const device = this.home.devices.find((d) => d.id === status.deviceId);
      if (!device) continue;

      let statusObj: DeviceStatus;
      if ('error' in status || !status.ty || status.ty !== 'AC') {
        statusObj = {
          isOnline: false,
          temperature: 24.0,
          roomTemperature: 24.0,
          powerMode: PowerMode.OFF,
          fanMode: FanMode.AUTO,
          vSwingMode: SwingMode.AUTO,
          hSwingMode: SwingMode.AUTO,
          displayMode: DisplayMode.ON,
          hvacMode: HVACMode.AUTO,
          presetMode: PresetMode.NONE,
          convertiMode: ConvertiMode.OFF,
        };
      } else {
        let presetMode = PresetMode.NONE;
        if (status.acpm === 'on') {
          presetMode = PresetMode.BOOST;
        } else if (status.acem === 'on') {
          presetMode = PresetMode.ECO;
        } else if (status.acec === 'on') {
          presetMode = PresetMode.CLEAN;
        }

        statusObj = {
          isOnline: status.onlineStatus === 'true',
          temperature: toFloat(status.actmp),
          roomTemperature: toRoomTemp(status.rmtmp),
          powerMode: (status.ps as PowerMode) ?? PowerMode.OFF,
          fanMode: (status.acfs as FanMode) ?? FanMode.AUTO,
          vSwingMode: (Number(status.acvs) as SwingMode) || SwingMode.AUTO,
          hSwingMode: (Number(status.achs) as SwingMode) || SwingMode.AUTO,
          displayMode: (status.acdc as DisplayMode) ?? DisplayMode.ON,
          hvacMode: (status.acmd as HVACMode) ?? HVACMode.AUTO,
          presetMode,
          convertiMode: (Number(status.cnv) as ConvertiMode) || ConvertiMode.OFF,
        };
      }

      device.setStatus(statusObj);
    }

    return statuses;
  }

  public getDeviceTopics(): string[] {
    if (!this.home?.devices) return [];
    return this.home.devices.flatMap((device) => [
      device.statusTopic,
      device.connectionStatusTopic,
    ]);
  }

  private async initBroker(broker: MirAIeBroker): Promise<void> {
    if (!this.home) return;
    const topics = this.getDeviceTopics();
    broker.setTopics(topics);
    await broker.connect(this.home.id, this.user?.accessToken ?? '', () =>
      this.getToken()
    );
  }

  public async getEnergyConsumption(
    device: Device,
    periodType: ConsumptionPeriodType,
    fromDate: string,
    toDate?: string
  ): Promise<Record<string, number>> {
    const endDate = toDate ?? fromDate;
    const url = ENERGY_CONSUMPTION_URL.replace('{deviceId}', encodeURIComponent(device.id))
      .replace('{periodType}', encodeURIComponent(periodType))
      .replace('{fromDate}', encodeURIComponent(fromDate))
      .replace('{toDate}', encodeURIComponent(endDate));

    const response = await fetch(url, { headers: this.buildHeaders() });
    if (!response.ok) {
      throw new Error(`Failed to fetch energy consumption: ${response.status}`);
    }

    const data = (await response.json()) as Array<Record<string, unknown>>;
    const keyMap: Record<ConsumptionPeriodType, string> = {
      [ConsumptionPeriodType.DAILY]: 'day',
      [ConsumptionPeriodType.WEEKLY]: 'week',
      [ConsumptionPeriodType.MONTHLY]: 'month',
    };
    const responseKey = keyMap[periodType];

    const result: Record<string, number> = {};
    for (const item of data) {
      const dateKey = String(item[responseKey] ?? '');
      const powerVal = Number(item.power ?? 0);
      if (dateKey) {
        result[dateKey] = powerVal;
      }
    }

    return result;
  }
}
