
const { Events } = require("discord.js");
const { saveData } = require("./config");

const activeSessions = new Map();

function getGuildData(client, guildId) {
  if (!client.data.guilds) {
    client.data.guilds = {};
  }

  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {};
  }

  const guildData = client.data.guilds[guildId];

  if (!guildData.members) guildData.members = {};

  if (!guildData.voice) {
    guildData.voice = {
      enabled: true,
      afkChannelId: null,
      sessions: {},
      history: []
    };
  }

  if (!guildData.voice.sessions) {
    guildData.voice.sessions = {};
  }

  if (!Array.isArray(guildData.voice.history)) {
    guildData.voice.history = [];
  }

  return guildData;
}

function save(client) {
  try {
    saveData(client.data);
  } catch (error) {
    console.error("[VOICE] Erro ao salvar dados:", error);
  }
}

function getMemberData(guildData, userId) {
  if (!guildData.members[userId]) {
    guildData.members[userId] = {
      messages: 0,
      xp: 0,
      level: 0,
      voiceTime: 0
    };
  }

  const member = guildData.members[userId];

  if (!Number.isFinite(member.voiceTime)) {
    member.voiceTime = 0;
  }

  return member;
}

function isCountableChannel(channel, settings) {
  if (!channel) return false;
  if (channel.id === settings.afkChannelId) return false;

  return (
    channel.isVoiceBased() &&
    !channel.isThread()
  );
}

function sessionKey(guildId, userId) {
  return `${guildId}:${userId}`;
}

function startSession(client, member) {
  if (!member?.guild || !member?.voice?.channel) return;

  const guildId = member.guild.id;
  const userId = member.id;
  const guildData = getGuildData(client, guildId);
  const settings = guildData.voice;

  if (!settings.enabled) return;
  if (!isCountableChannel(member.voice.channel, settings)) return;

  const key = sessionKey(guildId, userId);

  if (activeSessions.has(key)) return;

  const session = {
    guildId,
    userId,
    channelId: member.voice.channel.id,
    startedAt: Date.now()
  };

  activeSessions.set(key, session);
  settings.sessions[userId] = session;

  save(client);
}

function finishSession(client, guildId, userId, reason = "leave") {
  const key = sessionKey(guildId, userId);
  const session = activeSessions.get(key);

  if (!session) return null;

  activeSessions.delete(key);

  const guildData = getGuildData(client, guildId);
  const settings = guildData.voice;
  const memberData = getMemberData(guildData, userId);

  const elapsed = Math.max(0, Date.now() - session.startedAt);
  const wholeMinutes = Math.floor(elapsed / 60000);

  memberData.voiceTime += wholeMinutes;

  const record = {
    userId,
    channelId: session.channelId,
    startedAt: session.startedAt,
    finishedAt: Date.now(),
    durationMinutes: wholeMinutes,
    reason
  };

  delete settings.sessions[userId];

  settings.history.push(record);
  settings.history = settings.history.slice(-500);

  save(client);

  return record;
}

function restoreSessions(client) {
  const now = Date.now();

  for (const [guildId, guildData] of Object.entries(client.data.guilds || {})) {
    if (!guildData.voice?.sessions) continue;

    for (const [userId, session] of Object.entries(guildData.voice.sessions)) {
      const key = sessionKey(guildId, userId);

      if (!session || !session.channelId || !session.startedAt) {
        delete guildData.voice.sessions[userId];
        continue;
      }

      if (now - session.startedAt > 24 * 60 * 60 * 1000) {
        delete guildData.voice.sessions[userId];
        continue;
      }

      activeSessions.set(key, session);
    }
  }

  save(client);
}

async function handleVoiceStateUpdate(oldState, newState, client) {
  const member = newState.member || oldState.member;

  if (!member || member.user.bot) return;

  const guildId = member.guild.id;
  const userId = member.id;
  const guildData = getGuildData(client, guildId);
  const settings = guildData.voice;

  const oldChannel = oldState.channel;
  const newChannel = newState.channel;

  const wasCounted = isCountableChannel(oldChannel, settings);
  const isCounted = isCountableChannel(newChannel, settings);

  if (wasCounted && !isCounted) {
    finishSession(client, guildId, userId, "leave");
    return;
  }

  if (!wasCounted && isCounted) {
    startSession(client, member);
    return;
  }

  if (
    wasCounted &&
    isCounted &&
    oldChannel.id !== newChannel.id
  ) {
    finishSession(client, guildId, userId, "move");
    startSession(client, member);
    return;
  }

  if (
    oldState.serverMute !== newState.serverMute ||
    oldState.serverDeaf !== newState.serverDeaf ||
    oldState.selfMute !== newState.selfMute ||
    oldState.selfDeaf !== newState.selfDeaf
  ) {
    return;
  }
}

function getVoiceStats(client, guildId, userId) {
  const guildData = getGuildData(client, guildId);
  const memberData = getMemberData(guildData, userId);

  const active = activeSessions.get(sessionKey(guildId, userId));

  let currentMinutes = 0;

  if (active) {
    currentMinutes = Math.floor(
      (Date.now() - active.startedAt) / 60000
    );
  }

  return {
    totalMinutes: memberData.voiceTime + currentMinutes,
    active: Boolean(active),
    channelId: active?.channelId || null,
    startedAt: active?.startedAt || null
  };
}

function getVoiceHistory(client, guildId, userId, limit = 20) {
  const guildData = getGuildData(client, guildId);

  return guildData.voice.history
    .filter(record => record.userId === userId)
    .slice(-Math.max(1, Math.min(limit, 100)))
    .reverse();
}

function setAfkChannel(client, guildId, channelId) {
  const guildData = getGuildData(client, guildId);

  guildData.voice.afkChannelId = channelId || null;

  save(client);
}

function setVoiceTracking(client, guildId, enabled) {
  const guildData = getGuildData(client, guildId);

  guildData.voice.enabled = Boolean(enabled);

  if (!enabled) {
    for (const [key, session] of activeSessions.entries()) {
      if (session.guildId !== guildId) continue;

      finishSession(
        client,
        guildId,
        session.userId,
        "tracking_disabled"
      );
    }
  }

  save(client);
}

function registerVoiceEvents(client) {
  if (client.voiceEventsRegistered) return;

  client.voiceEventsRegistered = true;

  restoreSessions(client);

  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    handleVoiceStateUpdate(oldState, newState, client)
      .catch(error => console.error("[VOICE]", error));
  });

  client.once(Events.ClientReady, () => {
    for (const guild of client.guilds.cache.values()) {
      for (const member of guild.members.cache.values()) {
        if (member.voice.channel) {
          startSession(client, member);
        }
      }
    }
  });
}

module.exports = {
  getGuildData,
  getVoiceStats,
  getVoiceHistory,
  setAfkChannel,
  setVoiceTracking,
  startSession,
  finishSession,
  handleVoiceStateUpdate,
  registerVoiceEvents
};
