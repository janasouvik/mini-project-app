const notificationService = require('../services/notificationService');
const { sendSuccess } = require('../utils/apiResponse');

async function listNotifications(req, res, next) {
  try {
    const { notifications, unreadCount, meta } = await notificationService.listUserNotifications(
      req.user._id,
      req.query
    );
    return sendSuccess(res, {
      message: 'Notifications fetched',
      data: { notifications, unreadCount },
      meta,
    });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    const notification = await notificationService.markNotificationRead(
      req.user._id,
      req.params.id
    );
    return sendSuccess(res, {
      message: 'Notification marked as read',
      data: { notification },
    });
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await notificationService.markAllNotificationsRead(req.user._id);
    return sendSuccess(res, {
      message: 'All notifications marked as read',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
};
