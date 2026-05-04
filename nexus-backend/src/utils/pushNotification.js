// Using Expo Push API instead of direct Firebase
// Expo handles forwarding to FCM automatically

const sendPushNotification = async ({ fcmToken, title, body, data = {}, badge = 1 }) => {
  if (!fcmToken) return;

  // Expo push tokens start with ExponentPushToken[...] or ExpoPushToken[...]
  if (!fcmToken.includes('ExponentPushToken') && !fcmToken.includes('ExpoPushToken')) {
    console.log('Skipping non-Expo token:', fcmToken);
    return;
  }

  try {
    const message = {
      to: fcmToken,
      sound: 'default',
      title,
      body,
      badge,
      data,
    };

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(message),
    });

    const receipt = await response.json();
    return receipt;
  } catch (error) {
    console.error('Expo push error:', error.message);
  }
};

const sendMulticastNotification = async ({ tokens, title, body, data = {} }) => {
  if (!tokens?.length) return;

  const validTokens = tokens.filter(t => t.includes('ExponentPushToken') || t.includes('ExpoPushToken'));
  if (!validTokens.length) return;

  try {
    const messages = validTokens.map(token => ({
      to: token,
      sound: 'default',
      title,
      body,
      data,
    }));

    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    return await response.json();
  } catch (error) {
    console.error('Expo multicast error:', error.message);
  }
};

module.exports = { sendPushNotification, sendMulticastNotification };
