
const {
  PermissionsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const GLOBAL_OWNER_ID = "1533306874513068093";

const MODERATION_COMMANDS = [
  "ban",
  "kick",
  "timeout",
  "untimeout",
  "warn",
  "warnings",
  "clearwarns"
];

function getGuildData(client, guildId) {
  if (!client.data.guilds) client.data.guilds = {};

  if (!client.data.guilds[guildId]) {
    client.data.guilds[guildId] = {
      members: {},
      warnings: {},
      moderation: {}
    };
  }

  const guildData = client.data.guilds[guildId];

  if (!guildData.members) guildData.members = {};
  if (!guildData.warnings) guildData.warnings = {};
  if (!guildData.moderation) guildData.moderation = {};

  // Migra advertências antigas para o armazenamento principal.
  if (guildData.moderation.warnings) {
    for (const [userId, warnings] of Object.entries(
      guildData.moderation.warnings
    )) {
      if (!guildData.warnings[userId]) {
        guildData.warnings[userId] = warnings;
      }
    }
  }

  return guildData;
}

async function save(client) {
  try {
    if (typeof client.saveData === "function") {
      await client.saveData();
    }
    return true;
  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar moderação:", error);
    return false;
  }
}

function createMessage(title, description, error = false) {
  const icon = error
    ? "<:erro:1580339754694611015>"
    : "<:certo:1580339742539522199>";

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${icon} **${title}**\n${description}`
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { repliedUser: false }
  };
}

async function send(message, title, description, error = false) {
  return message.reply(
    createMessage(title, description, error)
  );
}

function parseDuration(value) {
  if (!value) return null;

  const match = value.match(/^(\d+)(s|m|h|d|w)$/i);
  if (!match) return null;

  const amount = Number(match[1]);

  const multipliers = {
    s: 1000,
    m: 60000,
    h: 3600000,
    d: 86400000,
    w: 604800000
  };

  const duration = amount * multipliers[match[2].toLowerCase()];

  if (!Number.isSafeInteger(duration)) return null;
  if (duration < 1000 || duration > 2419200000) return null;

  return duration;
}

async function findMember(message, value) {
  if (!value || !message.guild) return null;

  const mentioned = message.mentions.members.first();
  if (mentioned) return mentioned;

  const id = value.replace(/[<@!>]/g, "");

  if (!/^\d{17,20}$/.test(id)) return null;

  try {
    return await message.guild.members.fetch(id);
  } catch {
    return null;
  }
}

function canModerate(message, target, permission) {
  const actor = message.member;
  const botMember = message.guild.members.me;

  if (!actor || !target || !botMember) return false;

  if (target.id === GLOBAL_OWNER_ID) return false;
  if (target.id === message.author.id) return false;
  if (target.id === message.guild.ownerId) return false;

  if (!actor.permissions.has(permission)) return false;

  if (
    message.author.id !== message.guild.ownerId &&
    actor.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return false;
  }

  if (
    botMember.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return false;
  }

  return true;
}

function getWarnings(client, guildId, userId) {
  const guildData = getGuildData(client, guildId);

  if (!Array.isArray(guildData.warnings[userId])) {
    guildData.warnings[userId] = [];
  }

  return guildData.warnings[userId];
}

async function handleModeration(client, message, command, args) {
  if (!MODERATION_COMMANDS.includes(command)) return false;

  if (!message.guild || !message.member) {
    await send(
      message,
      "Comando indisponível",
      "Use esse comando dentro de um servidor.",
      true
    );
    return true;
  }

  const permissions = {
    ban: PermissionsBitField.Flags.BanMembers,
    kick: PermissionsBitField.Flags.KickMembers,
    timeout: PermissionsBitField.Flags.ModerateMembers,
    untimeout: PermissionsBitField.Flags.ModerateMembers,
    warn: PermissionsBitField.Flags.ModerateMembers,
    warnings: PermissionsBitField.Flags.ModerateMembers,
    clearwarns: PermissionsBitField.Flags.ModerateMembers
  };

  if (!message.member.permissions.has(permissions[command])) {
    await send(
      message,
      "Sem permissão",
      "Você não tem permissão para usar esse comando.",
      true
    );
    return true;
  }

  const target = await findMember(message, args[0]);

  if (!target) {
    await send(
      message,
      "Membro não encontrado",
      "Mencione um membro ou informe um ID válido.",
      true
    );
    return true;
  }

  const guildData = getGuildData(client, message.guild.id);

  if (["ban", "kick", "timeout", "untimeout", "warn"].includes(command)) {
    if (!canModerate(message, target, permissions[command])) {
      await send(
        message,
        "Ação bloqueada",
        "Não posso moderar esse membro. Confira as permissões e a hierarquia dos cargos.",
        true
      );
      return true;
    }
  }

  try {
    if (command === "ban") {
      const reason = args.slice(1).join(" ") || "Motivo não informado";

      await target.ban({
        reason: `${reason} | Moderador: ${message.author.tag}`
      });

      await send(
        message,
        "Membro banido",
        `**Membro:** ${target.user.tag}\n**Motivo:** ${reason}`
      );

      return true;
    }

    if (command === "kick") {
      const reason = args.slice(1).join(" ") || "Motivo não informado";

      await target.kick(
        `${reason} | Moderador: ${message.author.tag}`
      );

      await send(
        message,
        "Membro expulso",
        `**Membro:** ${target.user.tag}\n**Motivo:** ${reason}`
      );

      return true;
    }

    if (command === "timeout") {
      const duration = parseDuration(args[1]);

      if (!duration) {
        await send(
          message,
          "Duração inválida",
          "Use `10m`, `2h`, `1d` ou `1w`. O limite máximo é 28 dias.",
          true
        );
        return true;
      }

      const reason = args.slice(2).join(" ") || "Motivo não informado";

      await target.timeout(
        duration,
        `${reason} | Moderador: ${message.author.tag}`
      );

      await send(
        message,
        "Timeout aplicado",
        `**Membro:** ${target.user.tag}\n**Duração:** ${args[1]}\n**Motivo:** ${reason}`
      );

      return true;
    }

    if (command === "untimeout") {
      const reason = args.slice(1).join(" ") || "Removido pela moderação";

      await target.timeout(
        null,
        `${reason} | Moderador: ${message.author.tag}`
      );

      await send(
        message,
        "Timeout removido",
        `O timeout de **${target.user.tag}** foi removido.\n**Motivo:** ${reason}`
      );

      return true;
    }

    if (command === "warn") {
      const reason = args.slice(1).join(" ");

      if (!reason) {
        await send(
          message,
          "Falta o motivo",
          "Informe o motivo da advertência.",
          true
        );
        return true;
      }

      const warnings = getWarnings(
        client,
        message.guild.id,
        target.id
      );

      warnings.push({
        reason,
        moderatorId: message.author.id,
        moderatorTag: message.author.tag,
        timestamp: Date.now()
      });

      await save(client);

      await send(
        message,
        "Advertência registrada",
        `**Membro:** ${target.user.tag}\n**Motivo:** ${reason}\n**Total:** ${warnings.length}`
      );

      return true;
    }

    if (command === "warnings") {
      const warnings = getWarnings(
        client,
        message.guild.id,
        target.id
      );

      if (warnings.length === 0) {
        await send(
          message,
          "Advertências",
          `**${target.user.tag}** não possui advertências registradas.`
        );
        return true;
      }

      const lines = warnings.slice(-10).map((warning, index) => {
        const date = new Date(warning.timestamp).toLocaleDateString("pt-BR");

        return [
          `**${index + 1}.** ${warning.reason}`,
          `Por: ${warning.moderatorTag || warning.moderatorId || "Desconhecido"} • ${date}`
        ].join("\n");
      });

      await send(
        message,
        `Advertências de ${target.user.tag}`,
        `**Total:** ${warnings.length}\n\n${lines.join("\n\n")}`
      );

      return true;
    }

    if (command === "clearwarns") {
      guildData.warnings[target.id] = [];

      await save(client);

      await send(
        message,
        "Advertências removidas",
        `As advertências de **${target.user.tag}** foram apagadas.`
      );

      return true;
    }

  } catch (error) {
    console.error(`[ZYPhor] Erro no comando ${command}:`, error);

    await send(
      message,
      "Erro na moderação",
      "Não consegui concluir a ação. Confira as permissões e a posição dos cargos do bot.",
      true
    );

    return true;
  }

  return true;
}

module.exports = {
  handleModeration,
  parseDuration,
  getGuildData,
  getWarnings,
  MODERATION_COMMANDS
};
