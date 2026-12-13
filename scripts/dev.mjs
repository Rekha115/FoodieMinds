import { execFileSync, spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const apiPort = Number(process.env.PORT || 4000);
const uiPort = Number(process.env.VITE_PORT || 5173);

const server = spawn('npm --workspace=server run dev', {
  stdio: 'inherit',
  shell: true,
  env: process.env
});

const client = spawn('npm --workspace=client run dev', {
  stdio: 'inherit',
  shell: true,
  env: process.env
});

let shuttingDown = false;

function killTree(child) {
  if (!child || !child.pid) return;
  try {
    if (isWin) {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore'
      });
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    // Process may already have exited
  }
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  killTree(client);
  killTree(server);
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

server.on('exit', (code) => {
  if (!shuttingDown && code !== 0) {
    console.error(`Server exited unexpectedly with code ${code}`);
    shutdown();
  }
});

client.on('exit', (code) => {
  if (!shuttingDown && code !== 0) {
    console.error(`Client exited unexpectedly with code ${code}`);
    shutdown();
  }
});

async function printStartupSummary() {
  const deadline = Date.now() + 25000;
  let mcpBadge = 'Checking...';
  let toolsCount = 0;
  let orderPlacementEnabled = false;
  let clientUp = false;

  while (Date.now() < deadline && !shuttingDown) {
    try {
      const [healthRes, uiRes] = await Promise.all([
        fetch(`http://localhost:${apiPort}/api/health`),
        fetch(`http://localhost:${uiPort}/`)
      ]);
      if (healthRes.ok && uiRes.ok) {
        try {
          const mcpRes = await fetch(`http://localhost:${apiPort}/api/mcp/status`);
          if (mcpRes.ok) {
            const mcp = await mcpRes.json();
            mcpBadge = mcp.badgeLabel || mcp.status;
            toolsCount = mcp.discoveredToolsCount || 0;
            orderPlacementEnabled = Boolean(mcp.orderPlacementEnabled);
          }
        } catch {
          const health = await healthRes.json().catch(() => ({}));
          mcpBadge = health.mcpBadge || 'Unknown';
        }
        clientUp = true;
        break;
      }
    } catch {
      // Wait for Vite and Express to bind ports
    }
    await new Promise((r) => setTimeout(r, 400));
  }

  if (clientUp && !shuttingDown) {
    console.log('\n==================================================');
    console.log('  FoodieMinds Competition Demo is Ready!');
    console.log('==================================================');
    console.log(`  App URL:       http://localhost:${uiPort}`);
    console.log(`  API Health:    http://localhost:${apiPort}/api/health`);
    console.log(`  Swiggy MCP:    ${mcpBadge} (${toolsCount} tools discovered)`);
    console.log(
      `  Safety Guard:  Real order placement & payments ${orderPlacementEnabled ? 'ENABLED' : 'DISABLED'}`
    );
    console.log('==================================================\n');
  }
}

void printStartupSummary();
