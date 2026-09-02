import { MirAIeBroker } from './broker.js';
import {
  ConvertiMode,
  DisplayMode,
  FanMode,
  HVACMode,
  PowerMode,
  PresetMode,
  SwingMode,
  type DeviceDetails,
  type DeviceStatus,
  type RawDeviceStatus,
} from './types.js';
import { toFloat, toRoomTemp } from './utils.js';

export class Device {
  public id: string;
  public name: string;
  public friendlyName: string;
  public controlTopic: string;
  public statusTopic: string;
  public connectionStatusTopic: string;
  public broker: MirAIeBroker;
  public status?: DeviceStatus;
  public details?: DeviceDetails;
  private callbacks = new Set<() => void>();

  constructor(
    id: string,
    name: string,
    friendlyName: string,
    controlTopic: string,
    statusTopic: string,
    connectionStatusTopic: string,
    broker: MirAIeBroker
  ) {
    this.id = id;
    this.name = name;
    this.friendlyName = friendlyName;
    this.controlTopic = controlTopic;
    this.statusTopic = statusTopic;
    this.connectionStatusTopic = connectionStatusTopic;
    this.broker = broker;

    this.broker.registerDeviceCallback(this.statusTopic, (status) =>
      this.statusHandler(status)
    );
    this.broker.registerDeviceCallback(this.connectionStatusTopic, (status) =>
      this.connectionStatusHandler(status)
    );
  }

  public registerCallback(callback: () => void): void {
    this.callbacks.add(callback);
  }

  public removeCallback(callback: () => void): void {
    this.callbacks.delete(callback);
  }

  public refresh(): void {
    for (const callback of this.callbacks) {
      callback();
    }
  }

  public statusHandler(rawStatus: RawDeviceStatus): void {
    const isOnline = this.status?.isOnline ?? true;
    const temperature = toFloat(rawStatus.actmp);
    const roomTemperature = toRoomTemp(rawStatus.rmtmp);
    const powerMode = (rawStatus.ps as PowerMode) ?? PowerMode.OFF;
    const fanMode = (rawStatus.acfs as FanMode) ?? FanMode.AUTO;
    const vSwingMode = (Number(rawStatus.acvs) as SwingMode) || SwingMode.AUTO;
    const hSwingMode = (Number(rawStatus.achs) as SwingMode) || SwingMode.AUTO;
    const displayMode = (rawStatus.acdc as DisplayMode) ?? DisplayMode.ON;
    const hvacMode = (rawStatus.acmd as HVACMode) ?? HVACMode.AUTO;

    let presetMode = PresetMode.NONE;
    if (rawStatus.acpm === 'on') {
      presetMode = PresetMode.BOOST;
    } else if (rawStatus.acem === 'on') {
      presetMode = PresetMode.ECO;
    } else if (rawStatus.acec === 'on') {
      presetMode = PresetMode.CLEAN;
    }

    const convertiMode = (rawStatus.cnv as ConvertiMode) ?? ConvertiMode.OFF;

    this.status = {
      isOnline,
      temperature,
      roomTemperature,
      powerMode,
      fanMode,
      vSwingMode,
      hSwingMode,
      displayMode,
      hvacMode,
      presetMode,
      convertiMode,
    };

    this.refresh();
  }

  public connectionStatusHandler(rawStatus: RawDeviceStatus): void {
    if (this.status) {
      this.status.isOnline = rawStatus.onlineStatus === 'true';
    }
    this.refresh();
  }

  public setDetails(details: DeviceDetails): void {
    this.details = details;
  }

  public setStatus(status: DeviceStatus): void {
    this.status = status;
  }

  public async turnOn(): Promise<void> {
    await this.broker.setPower(this.controlTopic, PowerMode.ON);
  }

  public async turnOff(): Promise<void> {
    await this.broker.setPower(this.controlTopic, PowerMode.OFF);
  }

  public async setTemperature(temperature: number): Promise<void> {
    await this.broker.setTemperature(this.controlTopic, temperature);
  }

  public async setHvacMode(mode: HVACMode): Promise<void> {
    await this.broker.setHvacMode(this.controlTopic, mode);
  }

  public async setFanMode(mode: FanMode): Promise<void> {
    await this.broker.setFanMode(this.controlTopic, mode);
  }

  public async setPresetMode(mode: PresetMode): Promise<void> {
    await this.broker.setPresetMode(this.controlTopic, mode);
  }

  public async setVSwingMode(mode: SwingMode): Promise<void> {
    await this.broker.setVSwingMode(this.controlTopic, mode);
  }

  public async setHSwingMode(mode: SwingMode): Promise<void> {
    await this.broker.setHSwingMode(this.controlTopic, mode);
  }

  public async setDisplayMode(mode: DisplayMode): Promise<void> {
    await this.broker.setDisplayMode(this.controlTopic, mode);
  }

  public async setConvertiMode(mode: ConvertiMode): Promise<void> {
    await this.broker.setConvertiMode(this.controlTopic, mode);
  }
}
