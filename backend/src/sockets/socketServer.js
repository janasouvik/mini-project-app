const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/jwt');
const User = require('../models/User');
const MechanicProfile = require('../models/MechanicProfile');
const ServiceRequest = require('../models/ServiceRequest');

function extractSocketToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken) return authToken.replace(/^Bearer\s+/i, '').trim();

  const headerAuth = socket.handshake.headers?.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }
  return null;
}

function attachSocketServer(httpServer, corsOrigin = '*') {
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error('UNAUTHORIZED: Missing authentication token'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub);
      if (!user || user.accountStatus === 'suspended' || user.accountStatus === 'deactivated') {
        return next(new Error('UNAUTHORIZED: User unavailable'));
      }

      socket.user = user;
      return next();
    } catch (_err) {
      return next(new Error('UNAUTHORIZED: Invalid or expired token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    const role = socket.user.role;

    socket.join(`user:${userId}`);

    if (role === 'admin') {
      socket.join('admin:monitor');
    }

    if (role === 'mechanic') {
      const profile = await MechanicProfile.findOne({ userId: socket.user._id }).lean();
      if (profile?.verificationStatus === 'approved') {
        socket.join('mechanics:available');
      }
    }

    socket.on('request:join', async (payload = {}, callback) => {
      try {
        const { requestId } = payload;
        if (!requestId) {
          if (typeof callback === 'function') callback({ ok: false, error: 'requestId is required' });
          return;
        }

        const reqDoc = await ServiceRequest.findById(requestId)
          .select('customerId mechanicId')
          .lean();
        if (!reqDoc) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Request not found' });
          return;
        }

        const isCustomer = reqDoc.customerId?.toString() === userId;
        const isMechanic = reqDoc.mechanicId?.toString() === userId;
        if (role !== 'admin' && !isCustomer && !isMechanic) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Forbidden' });
          return;
        }

        socket.join(`request:${requestId}`);
        if (typeof callback === 'function') callback({ ok: true });
      } catch (err) {
        if (typeof callback === 'function') callback({ ok: false, error: err.message });
      }
    });

    socket.on('request:leave', (payload = {}) => {
      if (payload.requestId) {
        socket.leave(`request:${payload.requestId}`);
      }
    });

    socket.on('mechanic:location_update', async (payload = {}, callback) => {
      try {
        if (role !== 'mechanic') {
          if (typeof callback === 'function') callback({ ok: false, error: 'Forbidden' });
          return;
        }

        const { requestId, latitude, longitude } = payload;
        if (
          typeof latitude !== 'number' ||
          typeof longitude !== 'number' ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          if (typeof callback === 'function') callback({ ok: false, error: 'Invalid coordinates' });
          return;
        }

        const coords = [longitude, latitude];
        await MechanicProfile.updateOne(
          { userId: socket.user._id },
          { $set: { currentLocation: { type: 'Point', coordinates: coords } } }
        );

        if (requestId) {
          const activeReq = await ServiceRequest.findOne({
            _id: requestId,
            mechanicId: socket.user._id,
            status: { $in: ['accepted', 'en_route', 'arrived', 'in_progress'] },
          })
            .select('_id')
            .lean();

          if (activeReq) {
            io.to(`request:${requestId}`).emit('tracking:mechanic_location', {
              requestId,
              coordinates: coords,
              updatedAt: new Date().toISOString(),
            });
          }
        }

        if (typeof callback === 'function') callback({ ok: true });
      } catch (err) {
        if (typeof callback === 'function') callback({ ok: false, error: err.message });
      }
    });
  });

  return io;
}

module.exports = { attachSocketServer };
