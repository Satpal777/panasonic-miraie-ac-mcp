export enum DisplayMode {
  ON = 'on',
  OFF = 'off',
}

export enum FanMode {
  AUTO = 'auto',
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  QUIET = 'quiet',
}

export enum HVACMode {
  COOL = 'cool',
  AUTO = 'auto',
  DRY = 'dry',
  FAN = 'fan',
  HEAT = 'heat',
}

export enum PowerMode {
  ON = 'on',
  OFF = 'off',
}

export enum PresetMode {
  NONE = 'none',
  ECO = 'eco',
  BOOST = 'boost',
  CLEAN = 'clean',
}

export enum SwingMode {
  AUTO = 0,
  ONE = 1,
  TWO = 2,
  THREE = 3,
  FOUR = 4,
  FIVE = 5,
}

export enum ConvertiMode {
  HC = 110,
  FC = 100,
  C90 = 90,
  C80 = 80,
  C70 = 70,
  C55 = 55,
  C40 = 40,
  NS = 1,
  OFF = 0,
}

export enum ConsumptionPeriodType {
  DAILY = 'Daily',
  WEEKLY = 'Weekly',
  MONTHLY = 'Monthly',
}

export interface UserTokens {
  accessToken: string;
  refreshToken: string;
  userId: string;
  expiresIn: number;
}

export interface DeviceDetails {
  modelName: string;
  macAddress: string;
  category: string;
  brand: string;
  firmwareVersion: string;
  serialNumber: string;
  modelNumber: string;
  productSerialNumber: string;
}

export interface DeviceStatus {
  isOnline: boolean;
  temperature: number;
  roomTemperature: number;
  powerMode: PowerMode;
  fanMode: FanMode;
  vSwingMode: SwingMode;
  hSwingMode: SwingMode;
  displayMode: DisplayMode;
  hvacMode: HVACMode;
  presetMode: PresetMode;
  convertiMode: ConvertiMode;
}

export interface RawDeviceStatus {
  deviceId?: string;
  ty?: string;
  onlineStatus?: string;
  actmp?: string | number;
  rmtmp?: string | number;
  ps?: PowerMode | string;
  acfs?: FanMode | string;
  acvs?: SwingMode | number;
  achs?: SwingMode | number;
  acdc?: DisplayMode | string;
  acmd?: HVACMode | string;
  acpm?: string;
  acem?: string;
  acec?: string;
  cnv?: number;
  [key: string]: unknown;
}

export interface MirAIeTopic {
  controlTopic: string;
  statusTopic: string;
  connectionStatusTopic: string;
}
