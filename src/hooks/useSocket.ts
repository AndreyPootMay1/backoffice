import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/authStore';

// Antes leía VITE_WS_URL, que nunca se define en ningún .env (solo existe
// VITE_SOCKET_URL) — el fallback hardcodeado a un relay viejo/incorrecto
// (mwt-sockets.pie.host) se usaba SIEMPRE, así que el backoffice nunca
// recibía un solo evento en tiempo real del relay real que usan
// deliveryman_opu/merchants_opu (opu-websocket.onrender.com).
const WS_URL = import.meta.env.VITE_SOCKET_URL ?? 'https://opu-websocket.onrender.com';

let socket: Socket | null = null;
let socketToken: string | null = null;

// subscribe-error retry. `verification_unavailable` (the relay could not reach
// / correctly query the adminapi) and `rate_limited` (relay per-IP failure
// budget) are transient: retry forever with capped backoff, otherwise the
// dashboard silently stays out of the `backoffice` room. `unauthorized` /
// `token_required` / `backoffice_auth_not_configured` are permanent for the
// current token: only warn.
const RETRY_BASE_MS = 2000;
const RETRY_MAX_MS = 60_000;
const RATE_LIMITED_MIN_MS = 30_000;

function createSocket(token: string): Socket {
  // `role: 'backoffice'` is REQUIRED: the relay only joins the PII `backoffice`
  // room for sockets that explicitly ask for it AND whose token the adminapi
  // verifies. A token alone no longer implies back-office.
  const s = io(WS_URL, {
    transports: ['websocket'],
    auth: { token, role: 'backoffice' },
    reconnection: true,
    // Never give up reconnecting (slow, capped at 60s).
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 60_000,
  });

  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;
  const clearRetry = () => {
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = null;
  };

  // A fresh connection re-runs the handshake join; a successful join ends the
  // retry cycle.
  s.on('connect', () => { attempts = 0; clearRetry(); });
  s.on('subscribed', () => { attempts = 0; clearRetry(); });

  // The relay answers a refused join with `subscribe-error` ({ room, error }).
  s.on('subscribe-error', (err: { room?: string; error?: string } | undefined) => {
    console.warn('[socket] subscribe-error', err);
    const reason = err?.error;
    if (reason !== 'verification_unavailable' && reason !== 'rate_limited') return;
    if (retryTimer) return; // a retry is already scheduled
    let delay = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.min(attempts, 10));
    if (reason === 'rate_limited') delay = Math.max(delay, RATE_LIMITED_MIN_MS);
    delay = Math.round(delay * (1 + Math.random() * 0.5)); // jitter +0..50%
    attempts += 1;
    retryTimer = setTimeout(() => {
      retryTimer = null;
      // Re-ask for the back-office room; the relay falls back to the handshake
      // token (auth.token) for verification.
      if (s.connected) s.emit('subscribe', { role: 'backoffice' });
    }, delay);
  });
  s.on('disconnect', clearRetry);
  s.on('connect_error', (err: Error) => {
    console.warn('[socket] connect_error', err?.message);
  });
  return s;
}

// Logout (or any token clearing) must drop the live connection: the useSocket
// hook only lives inside AppLayout, which unmounts on logout.
useAuthStore.subscribe((state, prev) => {
  if (state.token !== prev.token && !state.token) disconnectSocket();
});

export function useSocket() {
  const token = useAuthStore((s) => s.token);
  const [current, setCurrent] = useState<Socket | null>(socket);

  useEffect(() => {
    if (!token) {
      disconnectSocket();
      setCurrent(null);
      return;
    }

    // Fresh login / refreshed token: reconnect so the handshake carries the
    // current token (the relay re-verifies it on every (re)connect).
    if (!socket || socketToken !== token) {
      disconnectSocket();
      socket = createSocket(token);
      socketToken = token;
    }

    setCurrent(socket);

    return () => {
      // Don't disconnect on unmount — keep the singleton alive
    };
  }, [token]);

  return current;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
    socketToken = null;
  }
}
