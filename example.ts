import {
  MirAIeHub,
  MirAIeBroker,
  HVACMode,
  FanMode,
  PresetMode,
  ConvertiMode,
} from './src/index.js';

async function main() {
  const username = process.env.MIRAI_MOBILE_OR_EMAIL;
  const password = process.env.MIRAI_PASSWORD;

  if (!username || !password) {
    console.error('❌ Missing credentials.');
    console.error('Please configure MIRAI_MOBILE_OR_EMAIL and MIRAI_PASSWORD in .env or environment variables.');
    console.error('Refer to .env.example for guidance.');
    return;
  }

  console.log('--- Panasonic MirAIe AC Control ---');

  const broker = new MirAIeBroker();
  const hub = new MirAIeHub();

  try {
    // 1. Initialize Hub with user credentials & MQTT Broker
    await hub.init(username, password, broker);

    console.log(`Successfully logged in. User ID: ${hub.user?.userId}`);
    console.log(`Home ID: ${hub.home?.id}`);
    console.log(`Discovered ${hub.home?.devices.length} AC device(s):\n`);

    // 2. Iterate through discovered AC devices
    for (const device of hub.home?.devices || []) {
      console.log(`[Device] ${device.friendlyName} (ID: ${device.id})`);
      if (device.details) {
        console.log(`  Model: ${device.details.modelName} (${device.details.brand})`);
        console.log(`  Firmware: ${device.details.firmwareVersion}`);
      }
      if (device.status) {
        console.log(`  Online: ${device.status.isOnline}`);
        console.log(`  Set Temp: ${device.status.temperature}°C`);
        console.log(`  Room Temp: ${device.status.roomTemperature}°C`);
        console.log(`  Power: ${device.status.powerMode}`);
        console.log(`  HVAC Mode: ${device.status.hvacMode}`);
        console.log(`  Fan Speed: ${device.status.fanMode}`);
      }

      // 3. Register real-time MQTT status listener
      device.registerCallback(() => {
        console.log(`\n⚡ Real-time update for ${device.friendlyName}:`);
        console.log(`   Temp: ${device.status?.temperature}°C | Room: ${device.status?.roomTemperature}°C`);
        console.log(`   Power: ${device.status?.powerMode} | Mode: ${device.status?.hvacMode}`);
      });
    }

    const firstDevice = hub.home?.devices[0];
    if (firstDevice) {
      console.log(`\nExample commands available for ${firstDevice.friendlyName}:`);
      console.log('  await firstDevice.turnOn();');
      console.log('  await firstDevice.setTemperature(24);');
      console.log('  await firstDevice.setHvacMode(HVACMode.COOL);');
      console.log('  await firstDevice.setFanMode(FanMode.AUTO);');
      console.log('  await firstDevice.setPresetMode(PresetMode.ECO);');
      console.log('  await firstDevice.setConvertiMode(ConvertiMode.C80);');
      console.log('  await firstDevice.turnOff();');
    }
  } catch (err) {
    console.error('Error connecting to MirAIe API:', err);
  }
}

// Uncomment to run directly if credentials are set:
// main();
// console.log('Example script ready. Run with valid credentials to control devices.');
