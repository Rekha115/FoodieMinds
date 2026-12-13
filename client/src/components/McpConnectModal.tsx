import { useState } from 'react';
import { api } from '../services/apiClient';
import type { McpStatusResponse } from '../types/api';

interface McpConnectModalProps {
  status: McpStatusResponse | null;
  onClose: () => void;
  onRefreshStatus: () => Promise<void>;
}

export function McpConnectModal({ status, onClose, onRefreshStatus }: McpConnectModalProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [authUrl, setAuthUrl] = useState<string | null>(null);

  const handleConnect = async () => {
    setBusy(true);
    setMsg(null);
    setAuthUrl(null);
    const popup = window.open('about:blank', 'swiggy_mcp_oauth', 'width=520,height=680');
    try {
      const res = await api.startMcpOAuth();
      if (res.alreadyConnected) {
        popup?.close();
        setMsg('Already connected to Swiggy Food MCP.');
        await onRefreshStatus();
      } else if (res.authorizationUrl) {
        setAuthUrl(res.authorizationUrl);
        if (popup && !popup.closed) {
          popup.location.href = res.authorizationUrl;
        }
        setMsg('Swiggy OAuth 2.1 window opened. Complete phone/OTP login there to connect.');
      } else {
        popup?.close();
        setMsg(res.error || 'Could not start OAuth flow.');
      }
    } catch (err) {
      popup?.close();
      setMsg(err instanceof Error ? err.message : 'Failed to connect Swiggy MCP');
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await api.disconnectMcp();
      await onRefreshStatus();
      setMsg('Disconnected from Swiggy MCP. Demo mode active.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Failed to disconnect');
    } finally {
      setBusy(false);
    }
  };

  const isConnected = status?.status === 'connected';

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Swiggy MCP Connection">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>Swiggy Food MCP Integration</h2>
          <button type="button" className="chip" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="status-strip">
          <span>
            Connection Status:{' '}
            <strong style={{ color: isConnected ? '#168b55' : '#ff5200' }}>
              {status ? status.badgeLabel : 'MCP Not Connected'}
            </strong>
          </span>
          <span className="tag neutral">Endpoint: {status?.endpoint || 'https://mcp.swiggy.com/food'}</span>
        </div>

        <p className="m" style={{ marginBottom: 12 }}>
          Swiggy Food MCP uses <strong>OAuth 2.1 with PKCE</strong> over{' '}
          <strong>Streamable HTTP</strong>. Tokens and credentials remain securely on the Express server.
          Real order placement (<code>place_food_order</code>) is{' '}
          <strong>{status?.orderPlacementEnabled ? 'enabled' : 'disabled by default'}</strong> for this competition prototype.
        </p>

        {status?.lastError && (
          <p className="note" style={{ color: '#c62828', marginBottom: 10 }}>
            Last notice: {status.lastError}
          </p>
        )}
        {msg && (
          <p className="note" style={{ color: '#168b55', marginBottom: 10 }}>
            {msg}
          </p>
        )}
        {authUrl && (
          <p style={{ marginBottom: 12 }}>
            <a href={authUrl} target="_blank" rel="noopener noreferrer" className="add">
              Open Swiggy OAuth Consent Page →
            </a>
          </p>
        )}

        <div className="row" style={{ marginBottom: 18 }}>
          {!isConnected ? (
            <button type="button" className="b" onClick={handleConnect} disabled={busy}>
              {busy ? 'Starting OAuth 2.1...' : 'Connect Swiggy MCP (OAuth 2.1)'}
            </button>
          ) : (
            <button type="button" className="b2" onClick={handleDisconnect} disabled={busy}>
              Disconnect Swiggy MCP
            </button>
          )}
          <button
            type="button"
            className="chip"
            onClick={() => onRefreshStatus()}
            disabled={busy}
          >
            Refresh Status
          </button>
        </div>

        <h3 style={{ fontSize: 16, marginBottom: 8 }}>
          Discovered MCP Tools ({status?.discoveredToolsCount ?? 0})
        </h3>
        {status && status.discoveredTools.length > 0 ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {status.discoveredTools.map((tool) => (
              <div
                key={tool.name}
                style={{
                  border: '1px solid #ededee',
                  borderRadius: 10,
                  padding: '10px 12px',
                  background: '#fafafa'
                }}
              >
                <strong style={{ fontSize: 13 }}>{tool.name}</strong>
                {tool.description && <div className="m">{tool.description}</div>}
              </div>
            ))}
          </div>
        ) : (
          <p className="m">
            No live tools discovered yet because Swiggy MCP is not authorized in this session. Demo vendor data remains fully available across all seven screens.
          </p>
        )}
      </div>
    </div>
  );
}
