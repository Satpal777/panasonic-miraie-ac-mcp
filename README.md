# miraie-ac

A high-performance, minimal, and fully typed TypeScript/JavaScript client library and **MCP (Model Context Protocol) Server** for **Panasonic MirAIe Air Conditioners** built with **Bun** and **TypeScript**.

---

## ✨ Features

- **Minimal & Efficient:** Built natively for Bun & Node.js using standard `fetch` and lightweight MQTT subscriptions.
- **MCP Server Included:** Built-in `stdio` transport MCP Server for AI Assistants (Claude Desktop, Cursor, Antigravity, VSCode).
- **Strict TypeScript Types:** Complete type safety for all AC controls, modes, statuses, and energy consumption metrics.
- **Real-time Push Updates:** Listens to status updates directly over TLS MQTT (`mqtt.miraie.in:8883`).
- **Comprehensive AC Controls:**
  - Power ON/OFF
  - Target Temperature Control (16°C - 30°C)
  - HVAC Modes (`cool`, `auto`, `dry`, `fan`, `heat`)
  - Fan Speeds (`auto`, `low`, `medium`, `high`, `quiet`)
  - Swing Controls (Vertical & Horizontal)
  - Preset Modes (`eco`, `boost`, `clean`, `none`)
  - Converti Modes (`C40` to `HC`)
  - Display Light Control
  - Room Temperature Parsing Algorithm (handles firmware-encoded decimal offsets)
  - Energy Consumption Querying (`Daily`, `Weekly`, `Monthly`)

---

## 🤖 MCP (Model Context Protocol) Server

This package comes with a ready-to-use **MCP Server using `stdio` transport**. AI assistants can directly inspect, monitor, and control your Panasonic AC devices using 11 dedicated tools.

### 🛠️ Exposed MCP Tools

1. `miraie_connect` - Authenticate and connect to MirAIe API & MQTT broker.
2. `miraie_list_devices` - List all discovered AC devices in the home with details and status.
3. `miraie_get_status` - Get operational status of specific or all AC devices.
4. `miraie_set_power` - Turn AC power `on` or `off`.
5. `miraie_set_temperature` - Set target temperature (16°C to 30°C).
6. `miraie_set_hvac_mode` - Set HVAC mode (`cool`, `auto`, `dry`, `fan`, `heat`).
7. `miraie_set_fan_mode` - Set fan speed (`auto`, `low`, `medium`, `high`, `quiet`).
8. `miraie_set_preset_mode` - Set preset mode (`eco`, `boost`, `clean`, `none`).
9. `miraie_set_converti_mode` - Set Converti capacity mode (`110` HC to `40`, `0` OFF).
10. `miraie_set_display_mode` - Turn front display light `on` or `off`.
11. `miraie_get_energy_consumption` - Retrieve energy consumption stats in kWh.

### ⚙️ How to Register in Antigravity CLI (agy) / Claude Desktop / Cursor

#### Option 1: Workspace-Level Registration (Project Specific)
Create `.agents/mcp_config.json` inside your project root directory:

```json
{
  "mcpServers": {
    "miraie-ac": {
      "command": "bun",
      "args": ["run", "./src/mcp-server.ts"],
      "env": {
        "MIRAI_MOBILE_OR_EMAIL": "",
        "MIRAI_PASSWORD": "your_password"
      }
    }
  }
}
```

#### Option 2: Global Registration (Machine-Wide)
To enable the `miraie-ac` tools globally in Antigravity CLI across all your projects, add the server entry to your global configuration file at `~/.gemini/config/mcp_config.json`:

```json
{
  "mcpServers": {
    "miraie-ac": {
      "command": "bun",
      "args": ["run", "/path/to/MirAI/src/mcp-server.ts"],
      "env": {
        "MIRAI_MOBILE_OR_EMAIL": "",
        "MIRAI_PASSWORD": "your_password"
      }
    }
  }
}
```

### 🎮 Testing / Playing Around with the MCP Server Stdio Transport

Run the built-in interactive stdio test client to test tool discovery and execution:

```bash
bun test/test-mcp-stdio.ts
```

Output:
```text
✅ Connected to MCP Server via StdioTransport!
📋 Available Tools (11):
 - miraie_connect
 - miraie_list_devices
 - miraie_get_status
 - miraie_set_power
 - miraie_set_temperature
 - miraie_set_hvac_mode
 ...
```

---

## 📦 Installation

Using **Bun**:
```bash
bun add miraie-ac
```

Using **npm**:
```bash
npm install miraie-ac
```

---

## 🚀 How to Run

### 1. Start MCP Server directly
```bash
bun run mcp
```

### 2. Run Example Script
```bash
MIRAI_MOBILE_OR_EMAIL="+919876543210" MIRAI_PASSWORD="your_password" bun run example
```

### 3. Development & Testing Commands
```bash
# Run unit test suite
bun test

# Typecheck with TypeScript
bunx tsc --noEmit

# Build dist bundle
bun run build
```

---

## 💻 Library Usage Code Snippet

```typescript
import {
  MirAIeHub,
  MirAIeBroker,
  HVACMode,
  FanMode,
  PresetMode,
  ConvertiMode,
} from 'miraie-ac';

async function main() {
  const broker = new MirAIeBroker();
  const hub = new MirAIeHub();

  // 1. Initialize & Authenticate (Pass mobile number with country code e.g. +91... or email)
  await hub.init('+919876543210', 'your_password', broker);

  console.log(`Discovered ${hub.home?.devices.length} AC device(s)`);

  const ac = hub.home?.devices[0];
  if (!ac) return;

  // 2. Real-time state updates via MQTT
  ac.registerCallback(() => {
    console.log(`State update -> Temp: ${ac.status?.temperature}°C | Power: ${ac.status?.powerMode}`);
  });

  // 3. Send Control Commands
  await ac.turnOn();
  await ac.setTemperature(24);
  await ac.setHvacMode(HVACMode.COOL);
  await ac.setFanMode(FanMode.AUTO);
  await ac.setPresetMode(PresetMode.ECO);
  await ac.setConvertiMode(ConvertiMode.C80);
}

main();
```

---


