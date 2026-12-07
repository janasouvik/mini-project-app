import { io } from 'socket.io-client';
import { CONFIG } from '../constants/config';
import { getAccessToken } from '../storage/secureStorage';

let socketInstance = null;

export async function connectSocket() {
  const token = await getAccessToken();
  if (!token) return null;

  if (socketInstance) {
    socketInstance.auth = { token };
    if (!socketInstance.connected) {
      socketInstance.connect();
    }
    return socketInstance;
  }

  socketInstance = io(CONFIG.SOCKET_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 2000,
  });

  return socketInstance;
}

export function getSocket() {
  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}

export function joinRequestRoom(requestId) {
  return new Promise((resolve) => {
    if (!socketInstance || !requestId) {
      resolve({ ok: false });
      return;
    }
    socketInstance.emit('request:join', { requestId }, (ack) => {
      resolve(ack || { ok: false });
    });
  });
}

export function leaveRequestRoom(requestId) {
  if (socketInstance && requestId) {
    socketInstance.emit('request:leave', { requestId });
  }
}

export function emitMechanicLocation({ requestId, latitude, longitude }) {
  if (!socketInstance || !socketInstance.connected) return;
  socketInstance.emit('mechanic:location_update', {
    requestId,
    latitude,
    longitude,
  });
}
