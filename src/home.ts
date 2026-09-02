import type { Device } from './device.js';

export class Home {
  public id: string;
  public devices: Device[];

  constructor(id: string, devices: Device[]) {
    this.id = id;
    this.devices = devices;
  }

  public getDevice(deviceId: string): Device | undefined {
    return this.devices.find((device) => device.id === deviceId);
  }
}
