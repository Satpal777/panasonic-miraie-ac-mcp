import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  MirAIeHub,
  MirAIeBroker,
  PowerMode,
  HVACMode,
  FanMode,
  PresetMode,
  ConvertiMode,
  DisplayMode,
  ConsumptionPeriodType,
} from './index.js';

let hub: MirAIeHub | null = null;
let broker: MirAIeBroker | null = null;

async function ensureConnected(
  username?: string,
  password?: string,
  headers?: Record<string, string> | string
): Promise<MirAIeHub> {
  let customHeadersObj: Record<string, string> | undefined;

  if (typeof headers === 'string') {
    try {
      customHeadersObj = JSON.parse(headers);
    } catch {
      // Ignore
    }
  } else if (headers && typeof headers === 'object') {
    customHeadersObj = headers;
  }

  if (!customHeadersObj && process.env.MIRAI_HEADERS) {
    try {
      customHeadersObj = JSON.parse(process.env.MIRAI_HEADERS);
    } catch {
      // Ignore
    }
  }

  if (hub && hub.home) {
    if (customHeadersObj) {
      hub.setHeaders(customHeadersObj);
    }
    return hub;
  }

  const user = username || process.env.MIRAI_MOBILE_OR_EMAIL;
  const pass = password || process.env.MIRAI_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      'MirAIe credentials not provided. Call miraie_connect with username & password or set MIRAI_MOBILE_OR_EMAIL and MIRAI_PASSWORD environment variables.'
    );
  }

  broker = new MirAIeBroker();
  hub = new MirAIeHub(customHeadersObj);
  await hub.init(user, pass, broker, customHeadersObj);
  return hub;
}

const server = new McpServer({
  name: 'miraie-ac-server',
  version: '1.0.0',
});

// Tool 1: Connect / Authenticate
server.tool(
  'miraie_connect',
  'Authenticate and initialize connection with Panasonic MirAIe Cloud & MQTT Broker',
  {
    username: z.string().optional().describe('Mobile number with country code (e.g. +91...) or email address'),
    password: z.string().optional().describe('Account password'),
    headers: z
      .union([z.record(z.string(), z.string()), z.string()])
      .optional()
      .describe('Optional custom HTTP headers (object or JSON string e.g. {"User-Agent": "..."})'),
  },
  async ({ username, password, headers }) => {
    try {
      const activeHub = await ensureConnected(username, password, headers);
      const devicesCount = activeHub.home?.devices.length ?? 0;
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                success: true,
                message: `Successfully connected to MirAIe API. Discovered ${devicesCount} device(s).`,
                homeId: activeHub.home?.id,
                userId: activeHub.user?.userId,
                devices: activeHub.home?.devices.map((d) => ({
                  id: d.id,
                  name: d.name,
                  friendlyName: d.friendlyName,
                })),
              },
              null,
              2
            ),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Connection failed: ${String(err)}` }],
      };
    }
  }
);

// Tool 2: List Devices
server.tool(
  'miraie_list_devices',
  'List all discovered Panasonic AC devices along with details and current status',
  {},
  async () => {
    try {
      const activeHub = await ensureConnected();
      const devices = activeHub.home?.devices.map((d) => ({
        id: d.id,
        name: d.name,
        friendlyName: d.friendlyName,
        details: d.details,
        status: d.status,
      }));

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ devices }, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to list devices: ${String(err)}` }],
      };
    }
  }
);

// Tool 3: Get Status
server.tool(
  'miraie_get_status',
  'Get operational status of Panasonic AC device(s)',
  {
    deviceId: z.string().optional().describe('Optional device ID. If omitted, gets status for all devices.'),
  },
  async ({ deviceId }) => {
    try {
      const activeHub = await ensureConnected();
      if (deviceId) {
        const device = activeHub.home?.getDevice(deviceId);
        if (!device) {
          throw new Error(`Device with ID '${deviceId}' not found.`);
        }
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ deviceId: device.id, name: device.friendlyName, status: device.status }, null, 2),
            },
          ],
        };
      }

      await activeHub.getAllDeviceStatus();
      const allStatuses = activeHub.home?.devices.map((d) => ({
        deviceId: d.id,
        name: d.friendlyName,
        status: d.status,
      }));

      return {
        content: [{ type: 'text', text: JSON.stringify({ devices: allStatuses }, null, 2) }],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to get status: ${String(err)}` }],
      };
    }
  }
);

// Tool 4: Set Power
server.tool(
  'miraie_set_power',
  'Turn Panasonic AC power ON or OFF',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    power: z.enum(['on', 'off']).describe('Power state: on or off'),
  },
  async ({ deviceId, power }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      if (power === 'on') {
        await device.turnOn();
      } else {
        await device.turnOff();
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, power }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set power: ${String(err)}` }],
      };
    }
  }
);

// Tool 5: Set Temperature
server.tool(
  'miraie_set_temperature',
  'Set AC target temperature in Celsius',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    temperature: z.number().min(16).max(30).describe('Target temperature (16 - 30 °C)'),
  },
  async ({ deviceId, temperature }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setTemperature(temperature);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, temperature }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set temperature: ${String(err)}` }],
      };
    }
  }
);

// Tool 6: Set HVAC Mode
server.tool(
  'miraie_set_hvac_mode',
  'Set AC operating HVAC mode (cool, auto, dry, fan, heat)',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    mode: z.enum(['cool', 'auto', 'dry', 'fan', 'heat']).describe('HVAC Mode'),
  },
  async ({ deviceId, mode }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setHvacMode(mode as HVACMode);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, hvacMode: mode }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set HVAC mode: ${String(err)}` }],
      };
    }
  }
);

// Tool 7: Set Fan Mode
server.tool(
  'miraie_set_fan_mode',
  'Set AC fan speed mode (auto, low, medium, high, quiet)',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    mode: z.enum(['auto', 'low', 'medium', 'high', 'quiet']).describe('Fan Mode'),
  },
  async ({ deviceId, mode }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setFanMode(mode as FanMode);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, fanMode: mode }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set fan mode: ${String(err)}` }],
      };
    }
  }
);

// Tool 8: Set Preset Mode
server.tool(
  'miraie_set_preset_mode',
  'Set AC preset mode (eco, boost, clean, none)',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    mode: z.enum(['none', 'eco', 'boost', 'clean']).describe('Preset Mode'),
  },
  async ({ deviceId, mode }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setPresetMode(mode as PresetMode);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, presetMode: mode }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set preset mode: ${String(err)}` }],
      };
    }
  }
);

// Tool 9: Set Converti Mode
server.tool(
  'miraie_set_converti_mode',
  'Set Converti capacity mode (110 = HC, 100 = FC, 90, 80, 70, 55, 40, 0 = OFF)',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    mode: z.number().describe('Converti Mode value (110, 100, 90, 80, 70, 55, 40, 0)'),
  },
  async ({ deviceId, mode }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setConvertiMode(mode as ConvertiMode);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, convertiMode: mode }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set converti mode: ${String(err)}` }],
      };
    }
  }
);

// Tool 10: Set Display Mode
server.tool(
  'miraie_set_display_mode',
  'Turn AC front display light on or off',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    mode: z.enum(['on', 'off']).describe('Display state: on or off'),
  },
  async ({ deviceId, mode }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      await device.setDisplayMode(mode as DisplayMode);

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ success: true, deviceId, displayMode: mode }),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to set display mode: ${String(err)}` }],
      };
    }
  }
);

// Tool 11: Get Energy Consumption
server.tool(
  'miraie_get_energy_consumption',
  'Fetch energy consumption data (in kWh) for a device',
  {
    deviceId: z.string().describe('Target AC Device ID'),
    periodType: z.enum(['Daily', 'Weekly', 'Monthly']).describe('Consumption period grain'),
    fromDate: z.string().describe('Start date (DDMMYYYY for Daily/Weekly, MMYYYY for Monthly)'),
    toDate: z.string().optional().describe('End date (defaults to fromDate)'),
  },
  async ({ deviceId, periodType, fromDate, toDate }) => {
    try {
      const activeHub = await ensureConnected();
      const device = activeHub.home?.getDevice(deviceId);
      if (!device) throw new Error(`Device '${deviceId}' not found`);

      const data = await activeHub.getEnergyConsumption(
        device,
        periodType as ConsumptionPeriodType,
        fromDate,
        toDate
      );

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ deviceId, periodType, data }, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        isError: true,
        content: [{ type: 'text', text: `Failed to fetch energy consumption: ${String(err)}` }],
      };
    }
  }
);

export async function startMcpServer() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

if (import.meta.main) {
  startMcpServer().catch((err) => {
    console.error('Fatal MCP Server error:', err);
    process.exit(1);
  });
}
