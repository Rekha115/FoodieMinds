import crypto from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StreamableHTTPClientTransport,
  StreamableHTTPError
} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  UnauthorizedError,
  type OAuthClientProvider
} from '@modelcontextprotocol/sdk/client/auth.js';
import type {
  OAuthClientInformationMixed,
  OAuthClientMetadata,
  OAuthTokens
} from '@modelcontextprotocol/sdk/shared/auth.js';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import type { McpStatusResponse, McpToolSchemaInfo } from '../types/domain.js';

interface TokenRow {
  access_token: string;
  refresh_token: string | null;
  token_type: string;
  scope: string | null;
  expires_at: string | null;
}

class SqliteOAuthProvider implements OAuthClientProvider {
  public lastAuthorizationUrl: URL | null = null;
  private activeState: string = crypto.randomBytes(16).toString('hex');

  constructor(private readonly oauthBaseUrl: string) {}

  resetFlow(): void {
    this.lastAuthorizationUrl = null;
    this.activeState = crypto.randomBytes(16).toString('hex');
  }

  setActiveState(state: string): void {
    this.activeState = state;
  }

  get redirectUrl(): string {
    return env.swiggyOauthRedirectUri;
  }

  get clientMetadata(): OAuthClientMetadata {
    return {
      redirect_uris: [env.swiggyOauthRedirectUri],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      client_name: env.swiggyMcpClientName,
      scope: env.swiggyOauthScopes
    };
  }

  state(): string {
    return this.activeState;
  }

  clientInformation(): OAuthClientInformationMixed | undefined {
    if (env.swiggyMcpClientId) {
      return {
        client_id: env.swiggyMcpClientId,
        redirect_uris: [env.swiggyOauthRedirectUri]
      };
    }

    const db = getDb();
    const row = db
      .prepare('SELECT registration_json, client_id FROM mcp_oauth_clients WHERE oauth_base_url = ?')
      .get(this.oauthBaseUrl) as { registration_json: string | null; client_id: string } | undefined;

    if (!row) return undefined;
    if (row.registration_json) {
      return JSON.parse(row.registration_json) as OAuthClientInformationMixed;
    }
    return { client_id: row.client_id };
  }

  saveClientInformation(info: OAuthClientInformationMixed): void {
    const db = getDb();
    db.prepare(
      `INSERT INTO mcp_oauth_clients (oauth_base_url, client_id, client_secret, redirect_uri, registration_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(oauth_base_url) DO UPDATE SET
         client_id = excluded.client_id,
         client_secret = excluded.client_secret,
         redirect_uri = excluded.redirect_uri,
         registration_json = excluded.registration_json`
    ).run(
      this.oauthBaseUrl,
      info.client_id,
      'client_secret' in info && info.client_secret ? String(info.client_secret) : null,
      env.swiggyOauthRedirectUri,
      JSON.stringify(info),
      new Date().toISOString()
    );
  }

  tokens(): OAuthTokens | undefined {
    const db = getDb();
    const row = db.prepare('SELECT * FROM mcp_tokens WHERE id = 1').get() as TokenRow | undefined;
    if (!row) return undefined;

    let expiresIn: number | undefined;
    if (row.expires_at) {
      const remainingSeconds = Math.floor((Date.parse(row.expires_at) - Date.now()) / 1000);
      expiresIn = Math.max(0, remainingSeconds);
    }

    return {
      access_token: row.access_token,
      token_type: row.token_type || 'Bearer',
      refresh_token: row.refresh_token ?? undefined,
      scope: row.scope ?? undefined,
      expires_in: expiresIn
    };
  }

  saveTokens(tokens: OAuthTokens): void {
    const db = getDb();
    const expiresAt =
      typeof tokens.expires_in === 'number'
        ? new Date(Date.now() + tokens.expires_in * 1000).toISOString()
        : null;

    db.prepare(
      `INSERT INTO mcp_tokens (id, access_token, refresh_token, token_type, scope, expires_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         access_token = excluded.access_token,
         refresh_token = excluded.refresh_token,
         token_type = excluded.token_type,
         scope = excluded.scope,
         expires_at = excluded.expires_at,
         updated_at = excluded.updated_at`
    ).run(
      tokens.access_token,
      tokens.refresh_token ?? null,
      tokens.token_type || 'Bearer',
      tokens.scope ?? null,
      expiresAt,
      new Date().toISOString()
    );
  }

  redirectToAuthorization(authorizationUrl: URL): void {
    this.lastAuthorizationUrl = authorizationUrl;
  }

  saveCodeVerifier(codeVerifier: string): void {
    const db = getDb();
    db.prepare(
      `INSERT INTO mcp_oauth_pending (state, code_verifier, redirect_uri, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(state) DO UPDATE SET
         code_verifier = excluded.code_verifier,
         redirect_uri = excluded.redirect_uri,
         created_at = excluded.created_at`
    ).run(this.activeState, codeVerifier, env.swiggyOauthRedirectUri, new Date().toISOString());
  }

  codeVerifier(): string {
    const db = getDb();
    const row = db
      .prepare('SELECT code_verifier FROM mcp_oauth_pending WHERE state = ?')
      .get(this.activeState) as { code_verifier: string } | undefined;

    if (!row) {
      const latest = db
        .prepare('SELECT code_verifier FROM mcp_oauth_pending ORDER BY created_at DESC LIMIT 1')
        .get() as { code_verifier: string } | undefined;
      if (!latest) {
        throw new Error('PKCE code_verifier not found for OAuth callback');
      }
      return latest.code_verifier;
    }

    return row.code_verifier;
  }

  invalidateCredentials(scope: 'all' | 'client' | 'tokens' | 'verifier' | 'discovery'): void {
    const db = getDb();
    if (scope === 'all' || scope === 'tokens') {
      db.prepare('DELETE FROM mcp_tokens').run();
    }
    if (scope === 'all' || scope === 'client') {
      db.prepare('DELETE FROM mcp_oauth_clients WHERE oauth_base_url = ?').run(this.oauthBaseUrl);
    }
    if (scope === 'all' || scope === 'verifier') {
      db.prepare('DELETE FROM mcp_oauth_pending').run();
    }
  }
}

class SwiggyMcpService {
  private readonly provider = new SqliteOAuthProvider(env.swiggyOauthBaseUrl);
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;
  private discoveredTools: McpToolSchemaInfo[] = [];
  private lastError: string | null = null;
  private connectingPromise: Promise<boolean> | null = null;

  private createTransport(): StreamableHTTPClientTransport {
    return new StreamableHTTPClientTransport(new URL(env.swiggyMcpUrl), {
      authProvider: this.provider,
      redirectPolicy: 'same-origin'
    });
  }

  private getTokenRecord(): TokenRow | undefined {
    const db = getDb();
    return db.prepare('SELECT * FROM mcp_tokens WHERE id = 1').get() as TokenRow | undefined;
  }

  async ensureConnected(): Promise<boolean> {
    if (this.client && this.discoveredTools.length > 0) {
      return true;
    }

    const token = this.getTokenRecord();
    if (!token) {
      return false;
    }

    if (this.connectingPromise) {
      return this.connectingPromise;
    }

    this.connectingPromise = (async () => {
      try {
        await this.disconnectClientOnly();
        const transport = this.createTransport();
        const client = new Client(
          { name: 'FoodieMinds-Server', version: '1.0.0' },
          { capabilities: {} }
        );

        await client.connect(transport);
        const toolsResult = await client.listTools();

        this.transport = transport;
        this.client = client;
        this.discoveredTools = (toolsResult.tools || []).map((tool) => ({
          name: tool.name,
          description: tool.description,
          inputSchema: tool.inputSchema as Record<string, unknown> | undefined
        }));
        this.lastError = null;
        return true;
      } catch (err) {
        if (err instanceof UnauthorizedError) {
          this.lastError = 'Swiggy MCP session requires OAuth 2.1 authorization.';
        } else if (err instanceof StreamableHTTPError) {
          this.lastError = `Swiggy MCP HTTP error (${err.code ?? 'unknown'}): ${err.message}`;
        } else {
          this.lastError = err instanceof Error ? err.message : 'Unable to connect to Swiggy MCP';
        }
        await this.disconnectClientOnly();
        return false;
      } finally {
        this.connectingPromise = null;
      }
    })();

    return this.connectingPromise;
  }

  private async disconnectClientOnly(): Promise<void> {
    if (this.client) {
      try {
        await this.client.close();
      } catch {
        // Ignore close error during cleanup
      }
    }
    this.client = null;
    this.transport = null;
    this.discoveredTools = [];
  }

  async startOAuthFlow(): Promise<{
    alreadyConnected: boolean;
    authorizationUrl?: string;
    state?: string;
    error?: string;
  }> {
    this.provider.resetFlow();
    this.lastError = null;

    const transport = this.createTransport();
    const client = new Client(
      { name: 'FoodieMinds-Server', version: '1.0.0' },
      { capabilities: {} }
    );

    try {
      await client.connect(transport);
      const toolsResult = await client.listTools();
      this.transport = transport;
      this.client = client;
      this.discoveredTools = (toolsResult.tools || []).map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema as Record<string, unknown> | undefined
      }));
      return { alreadyConnected: true };
    } catch (err) {
      if (this.provider.lastAuthorizationUrl) {
        const authorizationUrl = this.provider.lastAuthorizationUrl.toString();
        return {
          alreadyConnected: false,
          authorizationUrl,
          state: this.provider.state()
        };
      }

      const message =
        err instanceof Error ? err.message : 'Failed to initiate Swiggy OAuth 2.1 PKCE flow';
      this.lastError = message;
      return {
        alreadyConnected: false,
        error: message
      };
    }
  }

  async completeOAuthCallback(code: string, state?: string): Promise<{ ok: boolean; error?: string }> {
    try {
      if (state) {
        this.provider.setActiveState(state);
      }
      const transport = this.createTransport();
      await transport.finishAuth(code);

      const client = new Client(
        { name: 'FoodieMinds-Server', version: '1.0.0' },
        { capabilities: {} }
      );
      await client.connect(transport);
      const toolsResult = await client.listTools();

      this.transport = transport;
      this.client = client;
      this.discoveredTools = (toolsResult.tools || []).map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema as Record<string, unknown> | undefined
      }));
      this.lastError = null;

      if (state) {
        getDb().prepare('DELETE FROM mcp_oauth_pending WHERE state = ?').run(state);
      }

      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to exchange Swiggy OAuth code';
      this.lastError = message;
      return { ok: false, error: message };
    }
  }

  async disconnect(): Promise<void> {
    const token = this.getTokenRecord();
    if (token?.access_token) {
      try {
        await fetch(`${env.swiggyOauthBaseUrl}/auth/logout`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token.access_token}`
          }
        });
      } catch {
        // Best-effort remote revoke
      }
    }

    await this.disconnectClientOnly();
    this.provider.invalidateCredentials('all');
    this.lastError = null;
  }

  async getStatus(tryRefresh = false): Promise<McpStatusResponse> {
    const token = this.getTokenRecord();
    if (token && !this.client && (tryRefresh || !this.connectingPromise)) {
      await this.ensureConnected();
    } else if (this.connectingPromise) {
      await this.connectingPromise;
    }

    const isConnected = Boolean(this.client && token);
    return {
      status: isConnected ? 'connected' : this.lastError ? 'error' : 'not_connected',
      badgeLabel: isConnected ? 'Live MCP Data' : 'MCP Not Connected',
      endpoint: env.swiggyMcpUrl,
      oauthBaseUrl: env.swiggyOauthBaseUrl,
      hasToken: Boolean(token),
      tokenExpiresAt: token?.expires_at ?? null,
      orderPlacementEnabled: env.swiggyEnableOrderPlacement,
      discoveredToolsCount: this.discoveredTools.length,
      discoveredTools: this.discoveredTools,
      lastError: this.lastError
    };
  }

  getDiscoveredTools(): McpToolSchemaInfo[] {
    return this.discoveredTools;
  }

  hasTool(name: string): boolean {
    return this.discoveredTools.some((t) => t.name === name);
  }

  async callTool<T = unknown>(
    toolName: string,
    args: Record<string, unknown>,
    options?: { explicitOrderConfirm?: boolean }
  ): Promise<{ ok: true; data: T; raw: unknown } | { ok: false; error: string; code?: string }> {
    if (toolName === 'place_food_order') {
      if (!env.swiggyEnableOrderPlacement || !options?.explicitOrderConfirm) {
        return {
          ok: false,
          code: 'ORDER_PLACEMENT_DISABLED',
          error:
            'Safety guardrail active: real Swiggy place_food_order calls are disabled in competition demo mode unless SWIGGY_ENABLE_ORDER_PLACEMENT=true and explicit confirmation is provided.'
        };
      }
    }

    const connected = await this.ensureConnected();
    if (!connected || !this.client) {
      return {
        ok: false,
        code: 'MCP_NOT_CONNECTED',
        error: this.lastError || 'Swiggy MCP is not connected. Connect via OAuth 2.1 first.'
      };
    }

    if (!this.hasTool(toolName)) {
      return {
        ok: false,
        code: 'TOOL_UNAVAILABLE',
        error: `Tool "${toolName}" was not returned by Swiggy MCP tools/list.`
      };
    }

    try {
      const result = await this.client.callTool({
        name: toolName,
        arguments: args
      });

      const parsed = extractMcpPayload<T>(result);
      return { ok: true, data: parsed, raw: result };
    } catch (err) {
      const message = err instanceof Error ? err.message : `Swiggy MCP call failed for ${toolName}`;
      this.lastError = message;
      return { ok: false, code: 'MCP_CALL_FAILED', error: message };
    }
  }
}

function extractMcpPayload<T>(result: unknown): T {
  if (!result || typeof result !== 'object') {
    return result as T;
  }
  const r = result as { structuredContent?: unknown; content?: Array<{ type: string; text?: string }> };
  if (r.structuredContent !== undefined) {
    return r.structuredContent as T;
  }
  if (Array.isArray(r.content)) {
    const textPart = r.content.find((c) => c.type === 'text' && typeof c.text === 'string');
    if (textPart?.text) {
      try {
        return JSON.parse(textPart.text) as T;
      } catch {
        return textPart.text as unknown as T;
      }
    }
  }
  return result as T;
}

export const mcpService = new SwiggyMcpService();
