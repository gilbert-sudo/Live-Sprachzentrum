const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

// @route   POST /api/jitsi/token
// @desc    Generate HS256 JWT token for self-hosted Jitsi Meet (meet.livesprachzentrum.com)
// @access  Public
router.post('/token', (req, res) => {
  try {
    const { roomId, username = 'Guest', role = 'student', email, userId } = req.body;

    const jitsiDomain = process.env.JITSI_DOMAIN || 'meet.livesprachzentrum.com';
    const jitsiAppId = process.env.JITSI_APP_ID || 'livesprachzentrum';
    const jitsiAppSecret = process.env.JITSI_APP_SECRET;

    const safeRoomSuffix = String(roomId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
    const formattedRoomName = `LiveSprachzentrum_${safeRoomSuffix}`;
    const isModerator = role === 'admin' || role === 'teacher' || role === 'moderator';

    // Sign HS256 JWT for self-hosted Jitsi Meet (Prosody token auth)
    if (jitsiAppSecret) {
      const now = Math.floor(Date.now() / 1000);

      const payload = {
        aud: jitsiAppId,
        iss: jitsiAppId,
        sub: jitsiDomain,
        room: '*',
        exp: now + 86400, // 24 hours
        nbf: now - 10,
        moderator: isModerator,
        context: {
          user: {
            id: String(userId || username),
            name: username,
            email: email || `${username.toLowerCase().replace(/\s+/g, '')}@livesprachzentrum.com`,
            avatar: '',
            affiliation: isModerator ? 'owner' : 'member',
            moderator: isModerator
          },
          features: {
            recording: isModerator,
            livestreaming: isModerator,
            transcription: isModerator,
            'screen-sharing': true
          }
        }
      };

      const token = jwt.sign(payload, jitsiAppSecret, {
        algorithm: 'HS256',
        header: {
          alg: 'HS256',
          typ: 'JWT'
        }
      });

      return res.json({
        success: true,
        token,
        domain: jitsiDomain,
        appId: jitsiAppId,
        roomName: formattedRoomName,
        isModerator,
        mode: 'self-hosted'
      });
    }

    // If JITSI_APP_SECRET is not set (e.g. guest mode or local dev fallback)
    return res.json({
      success: true,
      token: null,
      domain: jitsiDomain,
      appId: jitsiAppId,
      roomName: formattedRoomName,
      isModerator,
      mode: 'guest'
    });
  } catch (error) {
    console.error('[Jitsi] Error generating Jitsi token:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate Jitsi token',
      error: error.message
    });
  }
});

module.exports = router;
