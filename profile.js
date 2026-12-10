
const {
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags
} = require("discord.js");

function getGuildData(client, guildId) {
  if (!client.data.guilds) client.data.guilds = {};
  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {
      members: {}
    };
  }

  const guildData = client.data.guilds[guildId];

  if (!guildData.members) guildData.members = {};

  return guildData;
}

function getMemberData(client, guildId, userId) {
  const guildData = getGuildData(client, guildId);

  if (!guildData.members[userId]) {
    guildData.members[userId] = {
      messages: 0,
      xp: 0,
      totalXP: 0,
      level: 0,
      voiceTime: 0,
      profile: {
        bio: "",
        color: "#00FFFF",
        achievements: [],
        socialLinks: {}
      }
    };
  }

  const data = guildData.members[userId];

  if (!data.profile) {
    data.profile = {
      bio: "",
      color: "#00FFFF",
      achievements: [],
      socialLinks: {}
    };
  }

  if (!Array.isArray(data.profile.achievements)) {
    data.profile.achievements = [];
  }

  if (!data.profile.socialLinks) {
    data.profile.socialLinks = {};
  }

  return data;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("pt-BR");
}

function formatVoiceTime(minutes) {
  const total = Math.max(0, Number(minutes) || 0);
  const hours = Math.floor(total / 60);
  const remainingMinutes = total % 60;

  return `${hours}h ${remainingMinutes}min`;
}

function getRank(client, guildId, userId) {
  const guildData = getGuildData(client, guildId);

  const members = Object.entries(guildData.members)
    .map(([id, data]) => ({
      id,
      xp: Number(data.totalXP ?? data.xp ?? 0)
    }))
    .sort((a, b) => b.xp - a.xp);

  const index = members.findIndex(member => member.id === userId);

  return index === -1 ? "Sem posição" : `#${index + 1}`;
}

function createProfileContainer({
  user,
  member,
  data,
  rank,
  guild
}) {
  const profile = data.profile;

  const bio = profile.bio?.trim()
    ? profile.bio
    : "Este membro ainda não adicionou uma biografia.";

  const achievements = profile.achievements.length
    ? profile.achievements.map(item => `• ${item}`).join("\n")
    : "Nenhuma conquista desbloqueada.";

  const roles = member.roles.cache
    .filter(role => role.id !== guild.id)
    .sort((a, b) => b.position - a.position)
    .first(8)
    .map(role => `<@&${role.id}>`);

  const roleText = roles.length
    ? roles.join(", ")
    : "Nenhum cargo adicional.";

  const createdAt = Math.floor(user.createdTimestamp / 1000);
  const joinedAt = member.joinedTimestamp
    ? Math.floor(member.joinedTimestamp / 1000)
    : null;

  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# Perfil de ${user.username}\n` +
      `**${user.tag}**\n` +
      `ID: \`${user.id}\`\n` +
      `Cor do perfil: \`${profile.color || "#00FFFF"}\``
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## Sobre mim\n${bio}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## Estatísticas\n` +
      `**Nível:** ${formatNumber(data.level)}\n` +
      `**XP:** ${formatNumber(data.totalXP ?? data.xp)}\n` +
      `**Mensagens:** ${formatNumber(data.messages)}\n` +
      `**Tempo em call:** ${formatVoiceTime(data.voiceTime)}\n` +
      `**Posição no ranking:** ${rank}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## Conquistas\n${achievements}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## Informações\n` +
      `**Conta criada:** <t:${createdAt}:D>\n` +
      `**Entrou no servidor:** ${joinedAt ? `<t:${joinedAt}:D>` : "Não disponível"}\n` +
      `**Cargos:** ${roleText}`
    )
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# ZYPhor Bot • Sistema de perfis`
    )
  );

  return container;
}

async function handleProfileCommand(message, client, args = []) {
  if (!message.guild) return;

  let target = message.mentions.members.first();

  if (!target && args[0]) {
    const userId = args[0].replace(/[<@!>]/g, "");

    if (/^\d{17,20}$/.test(userId)) {
      target = await message.guild.members
        .fetch(userId)
        .catch(() => null);
    }
  }

  if (!target) target = message.member;

  const data = getMemberData(
    client,
    message.guild.id,
    target.id
  );

  const rank = getRank(
    client,
    message.guild.id,
    target.id
  );

  const container = createProfileContainer({
    user: target.user,
    member: target,
    data,
    rank,
    guild: message.guild
  });

  await message.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });
}

module.exports = {
  handleProfileCommand,
  getMemberData,
  getRank
};
