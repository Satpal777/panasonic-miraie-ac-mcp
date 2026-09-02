import mqtt, { type MqttClient } from 'mqtt';
import { MQTT_HOST, MQTT_PORT } from './constants.js';
import {
  DisplayMode,
  FanMode,
  HVACMode,
  PowerMode,
  PresetMode,
  SwingMode,
  ConvertiMode,
  type RawDeviceStatus,
} from './types.js';

export type StatusCallback = (payload: RawDeviceStatus) => void;

export class MirAIeBroker {
  private client: MqttClient | null = null;
  private statusCallbacks = new Map<string, StatusCallback>();
  private commandTopics: string[] = [];
  public host = MQTT_HOST;
  public port = MQTT_PORT;
  public clientId = `js-miraie-mqtt-${Math.random().toString(36).substring(2, 10)}`;

  public registerDeviceCallback(topic: string, callback: StatusCallback): void {
    this.statusCallbacks.set(topic, callback);
  }

  public removeDeviceCallback(topic: string): void {
    this.statusCallbacks.delete(topic);
  }

  public setTopics(topics: string[]): void {
    this.commandTopics = topics;
  }

  public async connect(
    username: string,
    accessToken: string,
    getToken?: () => Promise<string>
  ): Promise<void> {
    const url = `mqtts://${this.host}:${this.port}`;
    let password = accessToken;

    return new Promise((resolve, reject) => {
      this.client = mqtt.connect(url, {
        username,
        password,
        clientId: this.clientId,
        rejectUnauthorized: true,
        reconnectPeriod: 5000,
      });

      this.client.on('connect', async () => {
        if (this.commandTopics.length > 0) {
          for (const topic of this.commandTopics) {
            await this.client?.subscribeAsync(topic);
          }
        }
        resolve();
      });

      this.client.on('message', (topic, message) => {
        try {
          const parsed = JSON.parse(message.toString()) as RawDeviceStatus;
          const callback = this.statusCallbacks.get(topic);
          if (callback) {
            callback(parsed);
          }
        } catch (err) {
          console.error(`[MirAIeBroker] Failed to parse message on topic ${topic}:`, err);
        }
      });

      this.client.on('error', async (err) => {
        const errMsg = err?.message || 'MQTT Connection Error';
        console.error(`[MirAIeBroker] MQTT error:`, errMsg);
        if (getToken) {
          try {
            password = await getToken();
          } catch {
            // Keep current token
          }
        }
      });
    });
  }

  public async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.endAsync();
      this.client = null;
    }
  }

  private buildBasePayload(): Record<string, unknown> {
    return {
      ki: 1,
      cnt: 'an',
      sid: '1',
    };
  }

  private async publishPayload(topic: string, payload: Record<string, unknown>): Promise<void> {
    if (!this.client) {
      throw new Error('MQTT client is not connected');
    }
    await this.client.publishAsync(topic, JSON.stringify(payload));
  }

  public async setPower(topic: string, power: PowerMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), ps: power };
    await this.publishPayload(topic, payload);
  }

  public async setTemperature(topic: string, temperature: number): Promise<void> {
    const payload = { ...this.buildBasePayload(), actmp: String(temperature) };
    await this.publishPayload(topic, payload);
  }

  public async setHvacMode(topic: string, mode: HVACMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), acmd: mode };
    await this.publishPayload(topic, payload);
  }

  public async setFanMode(topic: string, mode: FanMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), acfs: mode };
    await this.publishPayload(topic, payload);
  }

  public async setPresetMode(topic: string, mode: PresetMode): Promise<void> {
    const payload = this.buildBasePayload();
    if (mode === PresetMode.NONE) {
      Object.assign(payload, { acem: 'off', acpm: 'off', acec: 'off', cnv: 0 });
    } else if (mode === PresetMode.ECO) {
      Object.assign(payload, { acem: 'on', acpm: 'off', acec: 'off', actmp: '26.0', cnv: 0 });
    } else if (mode === PresetMode.BOOST) {
      Object.assign(payload, { acem: 'off', acpm: 'on', acec: 'off', cnv: 0 });
    } else if (mode === PresetMode.CLEAN) {
      Object.assign(payload, { acem: 'off', acpm: 'off', acec: 'on', cnv: 0 });
    }
    await this.publishPayload(topic, payload);
  }

  public async setVSwingMode(topic: string, mode: SwingMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), acvs: mode };
    await this.publishPayload(topic, payload);
  }

  public async setHSwingMode(topic: string, mode: SwingMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), achs: mode };
    await this.publishPayload(topic, payload);
  }

  public async setDisplayMode(topic: string, mode: DisplayMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), acdc: mode };
    await this.publishPayload(topic, payload);
  }

  public async setConvertiMode(topic: string, mode: ConvertiMode): Promise<void> {
    const payload = { ...this.buildBasePayload(), acem: 'off', acpm: 'off', cnv: mode };
    await this.publishPayload(topic, payload);
  }
}
