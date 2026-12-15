import { useEffect, useRef, useState } from 'react';

export function useRealtimeSync(user, onRemoteEvent) {
  const [wsStatus, setWsStatus] = useState('connecting');
  const [presenceCount, setPresenceCount] = useState(1);
  const [connectedUsers, setConnectedUsers] = useState([]);

  const callbackRef = useRef(onRemoteEvent);

  useEffect(() => {
    callbackRef.current = onRemoteEvent;
  });

  const wsRef = useRef(null);
  const userKey = user ? `${user.user_id || user.id || user.email}` : null;

  useEffect(() => {
    if (!userKey) {
      return undefined;
    }

    let active = true;
    let reconnectTimer;

    function connect() {
      if (!active) return;
      const token = localStorage.getItem('token');
      if (!token) {
        setWsStatus('reconnecting');
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/api/ws?token=${encodeURIComponent(token)}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setWsStatus('connected');
      };

      ws.onmessage = (msgEvent) => {
        if (!active) return;
        try {
          const payload = JSON.parse(msgEvent.data);
          if (typeof payload.presenceCount === 'number') {
            setPresenceCount(payload.presenceCount);
          }
          if (Array.isArray(payload.connectedUsers)) {
            setConnectedUsers(payload.connectedUsers);
          }
          if (payload.type === 'state:updated' && callbackRef.current) {
            callbackRef.current(payload.event);
          }
        } catch {
          // Ignore malformed socket frames
        }
      };

      ws.onclose = (ev) => {
        if (!active) return;
        setWsStatus('reconnecting');
        // Do not aggressively reconnect if server explicitly rejected auth/origin (1008)
        if (ev.code !== 1008) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    }

    connect();

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [userKey]);

  return {
    wsStatus: userKey ? wsStatus : 'connecting',
    presenceCount: userKey ? presenceCount : 0,
    connectedUsers: userKey ? connectedUsers : [],
  };
}
