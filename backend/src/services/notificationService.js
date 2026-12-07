const Notification = require('../models/Notification');
const User = require('../models/User');
const { AppError } = require('../utils/apiResponse');

async function sendExpoPush(tokens, { title, body, data }) {
  if (process.env.NODE_ENV === 'test' || !Array.isArray(tokens) || tokens.length === 0) {
    return;
  }

  const validTokens = tokens.filter(
    (t) => typeof t === 'string' && (t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['))
  );
  if (validTokens.length === 0) return;

  const messages = validTokens.map((to) => ({
    to,
    sound: 'default',
    title,
    body,
    data: data || {},
    channelId: 'roadside_alerts',
  }));

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch {
    // Best-effort push delivery; persisted Notification document remains the source of truth
  }
}

async function createAndDispatchNotification({
  io = null,
  userId,
  type,
  title,
  body,
  relatedEntityType = 'system',
  relatedEntityId = null,
  data = {},
}) {
  const notification = await Notification.create({
    userId,
    type,
    title,
    body,
    relatedEntityType,
    relatedEntityId,
  });

  if (io) {
    io.to(`user:${userId.toString()}`).emit('notification:new', {
      notification: notification.toObject(),
    });
  }

  const recipient = await User.findById(userId).select('expoPushTokens').lean();
  if (recipient?.expoPushTokens?.length) {
    sendExpoPush(recipient.expoPushTokens, {
      title,
      body,
      data: { type, relatedEntityType, relatedEntityId, ...data },
    });
  }

  return notification;
}

async function listUserNotifications(userId, { page = 1, limit = 30 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Notification.countDocuments({ userId }),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  return {
    notifications,
    unreadCount,
    meta: { page: safePage, limit: safeLimit, total },
  };
}

async function markNotificationRead(userId, notificationId) {
  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();

  if (!updated) {
    throw new AppError('Notification not found', {
      statusCode: 404,
      code: 'NOTIFICATION_NOT_FOUND',
    });
  }
  return updated;
}

async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
}

module.exports = {
  createAndDispatchNotification,
  listUserNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
