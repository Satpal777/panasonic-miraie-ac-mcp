import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { join } from 'path';

async function main() {
  console.log('--- Testing MirAIe MCP Server (Stdio Transport) ---');

  const serverScript = join(import.meta.dir, '../src/mcp-server.ts');

  const transport = new StdioClientTransport({
    command: 'bun',
    args: ['run', serverScript],
  });

  const client = new Client(
    { name: 'mcp-test-client', version: '1.0.0' },
    { capabilities: {} }
  );

  await client.connect(transport);
  console.log('✅ Connected to MCP Server via StdioTransport!');

  // 1. List tools
  const toolsResponse = await client.listTools();
  console.log(`\n📋 Available Tools (${toolsResponse.tools.length}):`);
  for (const tool of toolsResponse.tools) {
    console.log(` - ${tool.name}: ${tool.description}`);
  }

  // 2. Play around by calling tools (e.g. list devices when not logged in)
  console.log('\n🎮 Playing around with tool call: miraie_list_devices (without credentials)');
  const callResult = await client.callTool({
    name: 'miraie_list_devices',
    arguments: {},
  });

  console.log('Result:', JSON.stringify(callResult, null, 2));

  await client.close();
  console.log('\n👋 Disconnected cleanly from MCP Server.');
}

main().catch((err) => {
  console.error('Error testing MCP server:', err);
  process.exit(1);
});
