import { describe, expect, test } from 'bun:test';
import {
  ConvertiMode,
  DisplayMode,
  FanMode,
  HVACMode,
  PowerMode,
  PresetMode,
  SwingMode,
} from '../src/types.js';
import { isValidEmail, toFloat, toRoomTemp } from '../src/utils.js';
import { MirAIeBroker } from '../src/broker.js';
import { Device } from '../src/device.js';

describe('MirAIe Utils', () => {
  test('isValidEmail', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('test.user@domain.co')).toBe(true);
    expect(isValidEmail('+919876543210')).toBe(false);
    expect(isValidEmail('invalid-email')).toBe(false);
  });

  test('toFloat', () => {
    expect(toFloat('24.5')).toBe(24.5);
    expect(toFloat(25)).toBe(25);
    expect(toFloat(null)).toBe(-1.0);
    expect(toFloat(undefined)).toBe(-1.0);
    expect(toFloat('invalid')).toBe(-1.0);
  });

  test('toRoomTemp parsing algorithm', () => {
    // Normal temperatures
    expect(toRoomTemp('24.0')).toBe(24.0);
    expect(toRoomTemp('26.5')).toBe(26.5);

    // Firmware encoded room temperatures (e.g. 150.27 -> 27, 2.29 -> 29, 61.26 -> 26)
    expect(toRoomTemp('150.27')).toBe(27);
    expect(toRoomTemp('2.29')).toBe(29);
    expect(toRoomTemp('61.26')).toBe(26);

    // Invalid input
    expect(toRoomTemp(null)).toBe(-1.0);
  });
});

describe('Device Status Parsing & Callback execution', () => {
  test('statusHandler parses raw AC status correctly', () => {
    const broker = new MirAIeBroker();
    const device = new Device(
      'dev-123',
      'living-room-ac',
      'Living Room AC',
      'miraie/dev-123/control',
      'miraie/dev-123/status',
      'miraie/dev-123/connectionStatus',
      broker
    );

    let callbackFired = false;
    device.registerCallback(() => {
      callbackFired = true;
    });

    const rawStatus = {
      actmp: '24',
      rmtmp: '150.28',
      ps: 'on',
      acfs: 'high',
      acvs: 0,
      achs: 1,
      acdc: 'on',
      acmd: 'cool',
      acpm: 'off',
      acem: 'on',
      acec: 'off',
      cnv: 80,
    };

    device.statusHandler(rawStatus);

    expect(callbackFired).toBe(true);
    expect(device.status?.isOnline).toBe(true);
    expect(device.status?.temperature).toBe(24);
    expect(device.status?.roomTemperature).toBe(28);
    expect(device.status?.powerMode).toBe(PowerMode.ON);
    expect(device.status?.fanMode).toBe(FanMode.HIGH);
    expect(device.status?.vSwingMode).toBe(SwingMode.AUTO);
    expect(device.status?.hSwingMode).toBe(SwingMode.ONE);
    expect(device.status?.displayMode).toBe(DisplayMode.ON);
    expect(device.status?.hvacMode).toBe(HVACMode.COOL);
    expect(device.status?.presetMode).toBe(PresetMode.ECO);
    expect(device.status?.convertiMode).toBe(ConvertiMode.C80);
  });

  test('connectionStatusHandler updates online status', () => {
    const broker = new MirAIeBroker();
    const device = new Device(
      'dev-123',
      'bedroom-ac',
      'Bedroom AC',
      'miraie/dev-123/control',
      'miraie/dev-123/status',
      'miraie/dev-123/connectionStatus',
      broker
    );

    device.statusHandler({ actmp: '22', rmtmp: '25', ps: 'off' });
    expect(device.status?.isOnline).toBe(true);

    device.connectionStatusHandler({ onlineStatus: 'false' });
    expect(device.status?.isOnline).toBe(false);

    device.connectionStatusHandler({ onlineStatus: 'true' });
    expect(device.status?.isOnline).toBe(true);
  });
});
