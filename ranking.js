
const {
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");
const { checkMemberRewards } = require("./rewards");

const XP_MIN = 15;
const XP_MAX = 25;
const MESSAGE_COOLDOWN = 60000;
const VOICE_XP_INTERVAL = 60000;

function getGuildData(client, guildId) {
  if (!client.data.guilds) client.data.guilds = {};
  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {};
  }

  const guild = client.data.guilds[guildId];

  if (!guild.members) guild.members = {};

  if (!guild.ranking) {
    guild.ranking = {
      enabled: true,
      messageXP: true,
      voiceXP: true,
      rewards: {},
      history: []
    };
  }

  guild.ranking.rewards ||= {};
  guild.ranking.history ||= [];

  return guild;
}

function getMemberData(client, guildId, userId) {
  const guild = getGuildData(client, guildId);

  if (!guild.members[userId]) {
    guild.members[userId] = {
      messages: 0,
      xp: 0,
      level: 0,
      voiceTime: 0,
      totalXP: 0
    };
  }

  const member = guild.members[userId];

  member.messages ??= 0;
  member.xp ??= 0;
  member.level ??= 0;
  member.voiceTime ??= 0;
  member.totalXP ??= member.xp;

  return member;
}

function persist(client) {
  try {
    saveData(client.data);
    return true;
  } catch (error) {
    console.error("[ZYPhor Ranking] Erro ao salvar:", error);
    return false;
  }
}

function xpForNextLevel(level) {
  return 100 + Math.max(0, level) * 50;
}

function randomXP() {
  return Math.floor(
    Math.random() * (XP_MAX - XP_MIN + 1)
  ) + XP_MIN;
}

function addXP(client, guildId, userId, amount, source = "message") {
  const guild = getGuildData(client, guildId);
  const member = getMemberData(client, guildId, userId);

  if (!guild.ranking.enabled) return null;

  const safeAmount = Math.max(0, Math.floor(Number(amount) || 0));

  if (!safeAmount) return null;

  member.xp += safeAmount;
  member.totalXP += safeAmount;

  let leveledUp = false;

  while (member.xp >= xpForNextLevel(member.level)) {
    member.xp -= xpForNextLevel(member.level);
    member.level++;
    leveledUp = true;

    guild.ranking.history.push({
      userId,
      level: member.level,
      source,
      timestamp: Date.now()
    });
  }

  if (guild.ranking.history.length > 500) {
    guild.ranking.history.splice(
      0,
      guild.ranking.history.length - 500
    );
  }

  persist(client);

  return {
    xp: member.xp,
    totalXP: member.totalXP,
    level: member.level,
    leveledUp,
    nextLevelXP: xpForNextLevel(member.level)
  };
}

function getMessageCooldowns(client) {
  if (!client.rankingMessageCooldowns) {
    client.rankingMessageCooldowns = new Map();
  }

  return client.rankingMessageCooldowns;
}

async function handleRankingMessage(client, message) {
  if (!message.guild || message.author.bot) return false;

  const guild = getGuildData(client, message.guild.id);

  if (!guild.ranking.enabled || !guild.ranking.messageXP) {
    return false;
  }

  const cooldowns = getMessageCooldowns(client);
  const key = `${message.guild.id}:${message.author.id}`;
  const last = cooldowns.get(key) || 0;

  if (Date.now() - last < MESSAGE_COOLDOWN) {
    return false;
  }

  cooldowns.set(key, Date.now());

  const member = getMemberData(
    client,
    message.guild.id,
    message.author.id
  );

  member.messages++;

  const result = addXP(
    client,
    message.guild.id,
    message.author.id,
    randomXP(),
    "message"
  );

  if (result?.leveledUp) {
    try {
      await checkMemberRewards(message.member, client);
    } catch (error) {
      console.error(
        "[REWARDS] Erro ao entregar recompensa:",
        error
      );
    }

    await message.channel.send({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## <:estrela:1580339760398995648> Subiu de nível!\n` +
            `<@${message.author.id}> alcançou o nível **${result.level}**!`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        users: [message.author.id]
      }
    }).catch(error => {
      console.error("[ZYPhor Ranking] Erro ao anunciar nível:", error);
    });
  }

  return true;
}

function getVoiceSessions(client) {
  if (!client.rankingVoiceSessions) {
    client.rankingVoiceSessions = new Map();
  }

  return client.rankingVoiceSessions;
}

function isValidVoiceState(state) {
  if (!state?.channelId) return false;
  if (state.member?.user.bot) return false;
  if (state.selfDeaf || state.serverDeaf) return false;
  if (state.selfMute || state.serverMute) return false;
  if (state.member?.voice?.suppress) return false;

  return true;
}

function startVoiceSession(client, member) {
  const sessions = getVoiceSessions(client);

  if (!isValidVoiceState(member.voice)) return;

  const key = `${member.guild.id}:${member.id}`;

  if (!sessions.has(key)) {
    sessions.set(key, {
      startedAt: Date.now()
    });
  }
}

async function stopVoiceSession(client, member) {
  const sessions = getVoiceSessions(client);
  const key = `${member.guild.id}:${member.id}`;
  const session = sessions.get(key);

  if (!session) return;

  const elapsed = Date.now() - session.startedAt;
  const minutes = Math.floor(elapsed / VOICE_XP_INTERVAL);

  if (minutes > 0) {
    const guild = getGuildData(client, member.guild.id);
    const data = getMemberData(client, member.guild.id, member.id);

    if (guild.ranking.enabled && guild.ranking.voiceXP) {
      data.voiceTime += minutes;

      const result = addXP(
        client,
        member.guild.id,
        member.id,
        minutes * 5,
        "voice"
      );

      if (result?.leveledUp) {
        try {
          await checkMemberRewards(member, client);
        } catch (error) {
          console.error(
            "[REWARDS] Erro ao entregar recompensa por call:",
            error
          );
        }
      }
    }
  }

  sessions.delete(key);
  persist(client);
}

async function handleVoiceStateUpdate(client, oldState, newState) {
  const member = newState.member || oldState.member;

  if (!member || member.user.bot) return;

  const wasValid = isValidVoiceState(oldState);
  const isValid = isValidVoiceState(newState);

  if (!wasValid && isValid) {
    startVoiceSession(client, member);
    return;
  }

  if (wasValid && !isValid) {
    await stopVoiceSession(client, member);
    return;
  }

  if (
    wasValid &&
    isValid &&
    oldState.channelId !== newState.channelId
  ) {
    await stopVoiceSession(client, member);
    startVoiceSession(client, member);
  }
}

function getRanking(client, guildId, type = "xp", limit = 10) {
  const guild = getGuildData(client, guildId);

  const entries = Object.entries(guild.members);

  const sorted = entries
    .map(([userId, data]) => ({
      userId,
      messages: data.messages || 0,
      xp: data.totalXP || data.xp || 0,
      level: data.level || 0,
      voiceTime: data.voiceTime || 0
    }))
    .sort((a, b) => {
      if (type === "messages") {
        return b.messages - a.messages;
      }

      if (type === "voice") {
        return b.voiceTime - a.voiceTime;
      }

      return b.xp - a.xp;
    });

  return sorted.slice(0, Math.max(1, Math.min(limit, 100)));
}

function getUserRank(client, guildId, userId, type = "xp") {
  const guild = getGuildData(client, guildId);

  const ranking = Object.entries(guild.members)
    .map(([id, data]) => ({
      userId: id,
      value:
        type === "messages"
          ? data.messages || 0
          : type === "voice"
            ? data.voiceTime || 0
            : data.totalXP || data.xp || 0
    }))
    .sort((a, b) => b.value - a.value);

  const index = ranking.findIndex(
    item => item.userId === userId
  );

  return index === -1 ? null : index + 1;
}

function setRankingEnabled(client, guildId, enabled) {
  const guild = getGuildData(client, guildId);
  guild.ranking.enabled = Boolean(enabled);
  persist(client);

  return guild.ranking.enabled;
}

function setRankingMode(client, guildId, mode, enabled) {
  const guild = getGuildData(client, guildId);

  if (!["messageXP", "voiceXP"].includes(mode)) {
    throw new Error("Modo de ranking inválido.");
  }

  guild.ranking[mode] = Boolean(enabled);
  persist(client);

  return guild.ranking[mode];
}

module.exports = {
  XP_MIN,
  XP_MAX,
  getGuildData,
  getMemberData,
  xpForNextLevel,
  addXP,
  handleRankingMessage,
  handleVoiceStateUpdate,
  getRanking,
  getUserRank,
  setRankingEnabled,
  setRankingMode,
  startVoiceSession,
  stopVoiceSession
};
