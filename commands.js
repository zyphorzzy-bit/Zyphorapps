
const {
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SlashCommandBuilder,
  REST,
  Routes
} = require("discord.js");

const ONLINE = "<a:Online:1552007801017204736>";
const ALERTA = "<a:alerta:1552007804569653360>";
const LOAD = "<a:load:1552508772432347189>";

const PREFIX = "z.";

function createPanel(text) {
  return new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(text)
  );
}

async function reply(message, text) {
  return message.reply({
    components: [createPanel(text)],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      repliedUser: false
    }
  });
}

async function interactionReply(interaction, text) {
  return interaction.reply({
    components: [createPanel(text)],
    flags: MessageFlags.IsComponentsV2,
    ephemeral: true
  });
}

function getGuildData(client, guildId) {
  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {
      settings: {},
      members: {},
      warnings: {}
    };
  }

  const guild = client.data.guilds[guildId];

  if (!guild.members) guild.members = {};
  if (!guild.warnings) guild.warnings = {};
  if (!guild.settings) guild.settings = {};

  return guild;
}

function getTargetId(message, argument) {
  const mentioned = message.mentions.members.first();

  if (mentioned) return mentioned.id;

  if (argument && /^\d{17,20}$/.test(argument)) {
    return argument;
  }

  return null;
}

async function fetchTarget(message, id) {
  if (!id) return null;

  try {
    return await message.guild.members.fetch(id);
  } catch {
    return null;
  }
}

function canModerate(message, target) {
  if (!message.member.permissions.has("ModerateMembers") &&
      !message.member.permissions.has("Administrator")) {
    return false;
  }

  if (target.id === message.author.id) return false;
  if (target.id === clientOwnerId(message.client)) return false;

  if (target.id === message.guild.ownerId) return false;

  const botMember = message.guild.members.me;

  if (!botMember) return false;

  if (
    target.roles.highest.position >=
    botMember.roles.highest.position
  ) {
    return false;
  }

  if (
    message.member.id !== message.guild.ownerId &&
    target.roles.highest.position >=
    message.member.roles.highest.position
  ) {
    return false;
  }

  return true;
}

function clientOwnerId(client) {
  return client.ownerId || "1533306874513068093";
}

async function handleModeration(client, message, command, args) {
  if (!message.guild) {
    return reply(message, `${ALERTA} Este comando só funciona em servidores.`);
  }

  const permission = command === "ban"
    ? "BanMembers"
    : command === "kick"
      ? "KickMembers"
      : command === "warn" || command === "warnings" || command === "clearwarns"
        ? "ModerateMembers"
        : "ModerateMembers";

  if (
    !message.member.permissions.has(permission) &&
    !message.member.permissions.has("Administrator")
  ) {
    return reply(message, `${ALERTA} Você não tem permissão para usar este comando.`);
  }

  if (command === "warnings" || command === "clearwarns") {
    const id = getTargetId(message, args[0]);

    if (!id) {
      return reply(message, `${ALERTA} Informe ou mencione um membro.`);
    }

    const guildData = getGuildData(client, message.guild.id);
    const warnings = guildData.warnings[id] || [];

    if (command === "warnings") {
      const list = warnings.length
        ? warnings.map((warning, index) =>
            `**${index + 1}.** ${warning.reason} — <@${warning.moderator}>`
          ).join("\n")
        : "Este membro não possui advertências.";

      return reply(
        message,
        `## Advertências\nMembro: <@${id}>\n\n${list}`
      );
    }

    guildData.warnings[id] = [];
    await client.saveData();

    return reply(message, `${ONLINE} Advertências de <@${id}> removidas.`);
  }

  const targetId = getTargetId(message, args[0]);

  if (!targetId) {
    return reply(message, `${ALERTA} Informe ou mencione um membro válido.`);
  }

  const target = await fetchTarget(message, targetId);

  if (!target) {
    return reply(message, `${ALERTA} Não encontrei esse membro no servidor.`);
  }

  if (!canModerate(message, target)) {
    return reply(message, `${ALERTA} Não posso aplicar essa ação nesse membro. Verifique a hierarquia de cargos.`);
  }

  const reason = args.slice(1).join(" ") || "Motivo não informado.";

  try {
    if (command === "ban") {
      await target.ban({ reason });

      return reply(
        message,
        `${ONLINE} **Banimento aplicado**\nMembro: <@${target.id}>\nMotivo: ${reason}`
      );
    }

    if (command === "kick") {
      await target.kick(reason);

      return reply(
        message,
        `${ONLINE} **Expulsão aplicada**\nMembro: <@${target.id}>\nMotivo: ${reason}`
      );
    }

    if (command === "timeout") {
      const durationText = args[1];

      const durationMatch = durationText?.match(/^(\d+)(m|h|d)$/i);

      if (!durationMatch) {
        return reply(
          message,
          `${ALERTA} Use: \`z.timeout @membro 10m motivo\`\nFormatos: m, h ou d.`
        );
      }

      const amount = Number(durationMatch[1]);
      const unit = durationMatch[2].toLowerCase();

      const multiplier = {
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000
      }[unit];

      const duration = amount * multiplier;

      if (
        !Number.isSafeInteger(duration) ||
        duration < 60 * 1000 ||
        duration > 28 * 24 * 60 * 60 * 1000
      ) {
        return reply(message, `${ALERTA} Duração inválida. O limite é 28 dias.`);
      }

      const timeoutReason = args.slice(2).join(" ") || "Motivo não informado.";

      await target.timeout(duration, timeoutReason);

      return reply(
        message,
        `${ONLINE} **Timeout aplicado**\nMembro: <@${target.id}>\nDuração: ${durationText}\nMotivo: ${timeoutReason}`
      );
    }

    if (command === "untimeout") {
      await target.timeout(null, reason);

      return reply(
        message,
        `${ONLINE} Timeout removido de <@${target.id}>.`
      );
    }

    if (command === "warn") {
      const guildData = getGuildData(client, message.guild.id);

      if (!guildData.warnings[target.id]) {
        guildData.warnings[target.id] = [];
      }

      guildData.warnings[target.id].push({
        reason,
        moderator: message.author.id,
        timestamp: Date.now()
      });

      await client.saveData();

      return reply(
        message,
        `${ONLINE} **Advertência registrada**\nMembro: <@${target.id}>\nMotivo: ${reason}\nTotal: ${guildData.warnings[target.id].length}`
      );
    }
  } catch (error) {
    console.error("[ZYPhor] Erro na moderação:", error);

    return reply(
      message,
      `${ALERTA} Não foi possível concluir a ação. Verifique as permissões e a hierarquia de cargos do bot.`
    );
  }
}

async function handleMessage(client, message) {
  const prefix = client.data.global.prefix || PREFIX;

  if (!message.content.startsWith(prefix)) return;

  const content = message.content.slice(prefix.length).trim();

  if (!content) return;

  const args = content.split(/\s+/);
  const command = args.shift().toLowerCase();

  client.data.statistics.totalCommands++;

  if (message.guild) {
    const guildData = getGuildData(client, message.guild.id);

    if (guildData.members[message.author.id]) {
      guildData.members[message.author.id].commands =
        (guildData.members[message.author.id].commands || 0) + 1;
    }
  }

  if (command === "help" || command === "ajuda") {
    return reply(
      message,
      [
        "## <:cmd:1580339794683105391> Comandos do ZYPhor",
        "",
        `**${prefix}help** — Lista de comandos`,
        `**${prefix}perfil** — Seu perfil`,
        `**${prefix}perfil @membro** — Perfil de outro membro`,
        `**${prefix}rank** — Ranking geral`,
        `**${prefix}rank msgs** — Ranking de mensagens`,
        `**${prefix}rank call** — Ranking de chamadas`,
        "",
        "**Moderação**",
        `**${prefix}ban @membro motivo**`,
        `**${prefix}kick @membro motivo**`,
        `**${prefix}timeout @membro 10m motivo**`,
        `**${prefix}untimeout @membro**`,
        `**${prefix}warn @membro motivo**`,
        `**${prefix}warnings @membro**`,
        `**${prefix}clearwarns @membro**`,
        "",
        "**Configuração**",
        "Use `/config` para configurar o servidor."
      ].join("\n")
    );
  }

  if (command === "perfil") {
    if (!message.guild) {
      return reply(message, `${ALERTA} Use este comando dentro de um servidor.`);
    }

    const targetId = getTargetId(message, args[0]) || message.author.id;
    const target = await message.guild.members.fetch(targetId).catch(() => null);

    if (!target) {
      return reply(message, `${ALERTA} Membro não encontrado.`);
    }

    const guildData = getGuildData(client, message.guild.id);
    const stats = guildData.members[target.id] || {};

    return reply(
      message,
      [
        `## Perfil de ${target.user.username}`,
        `**ID:** ${target.id}`,
        `**Mensagens:** ${stats.messages || 0}`,
        `**XP:** ${stats.xp || 0}`,
        `**Nível:** ${stats.level || 0}`,
        `**Tempo em call:** ${stats.voiceTime || 0} segundos`,
        `**Advertências:** ${(guildData.warnings[target.id] || []).length}`
      ].join("\n")
    );
  }

  if (command === "rank") {
    if (!message.guild) {
      return reply(message, `${ALERTA} Use este comando dentro de um servidor.`);
    }

    const guildData = getGuildData(client, message.guild.id);
    const mode = (args[0] || "geral").toLowerCase();

    const members = Object.entries(guildData.members)
      .map(([id, stats]) => ({
        id,
        messages: stats.messages || 0,
        xp: stats.xp || 0,
        voiceTime: stats.voiceTime || 0
      }));

    if (mode === "msgs" || mode === "mensagens") {
      members.sort((a, b) => b.messages - a.messages);
    } else if (mode === "call") {
      members.sort((a, b) => b.voiceTime - a.voiceTime);
    } else {
      members.sort((a, b) => b.xp - a.xp);
    }

    const top = members.slice(0, 10);

    if (!top.length) {
      return reply(message, `${LOAD} Ainda não existem dados suficientes para o ranking.`);
    }

    const lines = await Promise.all(
      top.map(async (member, index) => {
        const user = await client.users.fetch(member.id).catch(() => null);
        const name = user ? user.username : member.id;

        const value = mode === "msgs" || mode === "mensagens"
          ? `${member.messages} mensagens`
          : mode === "call"
            ? `${member.voiceTime} segundos em call`
            : `${member.xp} XP`;

        return `**${index + 1}.** ${name} — ${value}`;
      })
    );

    return reply(
      message,
      `## Ranking — ${mode}\n\n${lines.join("\n")}`
    );
  }

  const moderationCommands = [
    "ban",
    "kick",
    "timeout",
    "untimeout",
    "warn",
    "warnings",
    "clearwarns"
  ];

  if (moderationCommands.includes(command)) {
    return handleModeration(client, message, command, args);
  }

  if (command === "conversar" || command === "stop" || command === "ajuda") {
    return reply(
      message,
      `${ALERTA} O sistema de conversa privada será conectado ao módulo de IA.`
    );
  }
}

async function handleInteraction(client, interaction) {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "config") {
    if (!interaction.guild) {
      return interactionReply(
        interaction,
        `${ALERTA} Este comando só pode ser usado em um servidor.`
      );
    }

    if (
      !interaction.memberPermissions?.has("Administrator") &&
      !interaction.memberPermissions?.has("ManageGuild")
    ) {
      return interactionReply(
        interaction,
        `${ALERTA} Você não tem permissão para configurar este servidor.`
      );
    }

    const panels = require("./panels");

    if (typeof panels.openConfigPanel !== "function") {
      return interactionReply(
        interaction,
        `${LOAD} O módulo de configuração ainda não está disponível.`
      );
    }

    return panels.openConfigPanel(client, interaction);
  }
}

async function registerSlashCommands(client) {
  const token = process.env.DISCORD_TOKEN;

  if (!token || !client.application?.id) {
    throw new Error("Token ou aplicação do Discord indisponível.");
  }

  const rest = new REST({ version: "10" }).setToken(token);

  const commands = [
    new SlashCommandBuilder()
      .setName("config")
      .setDescription("Configurar os sistemas do ZYPhor Bot")
      .setDMPermission(false)
      .toJSON()
  ];

  await rest.put(
    Routes.applicationCommands(client.application.id),
    { body: commands }
  );

  console.log("[ZYPhor] Comando /config registrado.");
}

module.exports = {
  handleMessage,
  handleInteraction,
  registerSlashCommands
};
