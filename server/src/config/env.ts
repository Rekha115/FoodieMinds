import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: rootEnvPath });

export const env = {
  port: Number(process.env.PORT || 4000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  sqliteDbPath: path.resolve(
    path.resolve(__dirname, '../../..'),
    process.env.SQLITE_DB_PATH || './data/foodieminds.sqlite'
  ),
  swiggyMcpUrl: process.env.SWIGGY_MCP_URL || 'https://mcp.swiggy.com/food',
  swiggyOauthBaseUrl: process.env.SWIGGY_OAUTH_BASE_URL || 'https://mcp.swiggy.com',
  swiggyOauthRedirectUri:
    process.env.SWIGGY_OAUTH_REDIRECT_URI ||
    `http://localhost:${Number(process.env.PORT || 4000)}/api/mcp/oauth/callback`,
  swiggyMcpClientId: process.env.SWIGGY_MCP_CLIENT_ID || '',
  swiggyMcpClientName: process.env.SWIGGY_MCP_CLIENT_NAME || 'FoodieMinds Campus Prototype',
  swiggyOauthScopes: process.env.SWIGGY_OAUTH_SCOPES || 'mcp:tools',
  swiggyEnableOrderPlacement: process.env.SWIGGY_ENABLE_ORDER_PLACEMENT === 'true',
  pilotCampusName: process.env.PILOT_CAMPUS_NAME || 'Main Campus',
  pilotPickupPoints: (process.env.PILOT_PICKUP_POINTS || 'College Main Gate,Designated Campus Pickup Point')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  llmProvider: process.env.LLM_PROVIDER || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  openaiApiKey: process.env.OPENAI_API_KEY || ''
};
