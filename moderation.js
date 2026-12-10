
const {
  PermissionsBitField,
  ContainerBuilder,
  TextDisplayBuilder,
  MessageFlags
} = require("discord.js");

const { saveData } = require("./config");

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
      moderation: {
        warnings: {}
      }
    };
  }

  const guildData = client.data.guilds[guildId];

  if (!guildData.moderation) {
    guildData.moderation = {};
  }

  if (!guildData.moderation.warnings) {
    guildData.moderation.warnings = {};
  }

  return guildData;
}

function save(client) {
  try {
    saveData(client.data);
    return true;
  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar moderação:", error);
    return false;
  }
}

function createMessage(title, description, error = false) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${error ? "<:erro:1580339754694611015>" : "<:certo:1580339742539522199>"} **${title}**\n${description}`
      )
    );

  return {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };
}

async function send(message, title, description, error = false) {
  return message.reply(createMessage(title, description, error));
}

function parseDuration(value) {
  if (!value) return null;

  const match = value.match(/^(\d+)(s|m|h|d|w)$/i);
  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  const multipliers = {
    s: 1000,
    m: 60000,
    h: 3600000,
    d: 86400000,
    w: 604800000
  };

  const duration = amount * multipliers[unit];

  if (!Number.isFinite(duration)) return null;
  if (duration < 1000 || duration > 2419200000) return null;

  return duration;
}

async function findMember(message, value) {
  if (!value) return null;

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

  if (!actor || !target) return false;

  if (target.id === GLOBAL_OWNER_ID) return false;

  if (message.author.id === target.id) return false;

  if (!actor.permissions.has(permission)) return false;

  if (message.guild.ownerId === target.id) return false;

  if (
    message.author.id !== message.guild.ownerId &&
    actor.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return false;
  }

  if (
    message.guild.members.me.roles.highest.comparePositionTo(
      target.roles.highest
    ) <= 0
  ) {
    return false;
  }

  return true;
}

function getWarnings(client, guildId, userId) {
  const guildData = getGuildData(client, guildId);

  if (!guildData.moderation.warnings[userId]) {
    guildData.moderation.warnings[userId] = [];
  }

  return guildData.moderation.warnings[userId];
}

async function handleModeration(client, message, command, args) {
  if (!MODERATION_COMMANDS.includes(command)) return false;

  if (!message.guild || !message.member) {
    await send(message, "Comando indisponível", "Use esse comando dentro de um servidor.", true);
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
    await send(message, "Sem permissão", "Você não tem permissão para usar esse comando.", true);
    return true;
  }

  const target = await findMember(message, args[0]);

  if (["ban", "kick", "timeout", "untimeout", "warn", "warnings", "clearwarns"].includes(command)) {
    if (!target) {
      await send(message, "Membro não encontrado", "Informe uma menção ou ID válido de um membro.", true);
      return true;
    }
  }

  if (["ban", "kick", "timeout", "untimeout", "warn"].includes(command)) {
    if (!canModerate(message, target, permissions[command])) {
      await send(
        message,
        "Ação bloqueada",
        "Não posso moderar esse membro. Verifique a hierarquia de cargos e as permissões.",
        true
      );
      return true;
    }
  }

  const guildData = getGuildData(client, message.guild.id);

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
    }

    if (command === "kick") {
      const reason = args.slice(1).join(" ") || "Motivo não informado";

      await target.kick(`${reason} | Moderador: ${message.author.tag}`);

      await send(
        message,
        "Membro expulso",
        `**Membro:** ${target.user.tag}\n**Motivo:** ${reason}`
      );
    }

    if (command === "timeout") {
      const duration = parseDuration(args[1]);

      if (!duration) {
        await send(
          message,
          "Duração inválida",
          "Use uma duração como `10m`, `2h`, `1d` ou `1w`.\nO limite máximo é 28 dias.",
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
    }

    if (command === "untimeout") {
      const reason = args.slice(1).join(" ") || "Motivo não informado";

      await target.timeout(
        null,
        `${reason} | Removido por: ${message.author.tag}`
      );

      await send(
        message,
        "Timeout removido",
        `O timeout de **${target.user.tag}** foi removido.\n**Motivo:** ${reason}`
      );
    }

    if (command === "warn") {
      const reason = args.slice(1).join(" ");

      if (!reason) {
        await send(message, "Falta o motivo", "Informe o motivo da advertência.", true);
        return true;
      }

      const warnings = getWarnings(client, message.guild.id, target.id);

      warnings.push({
        reason,
        moderatorId: message.author.id,
        moderatorTag: message.author.tag,
        timestamp: Date.now()
      });

      save(client);

      await send(
        message,
        "Advertência registrada",
        `**Membro:** ${target.user.tag}\n**Motivo:** ${reason}\n**Total de advertências:** ${warnings.length}`
      );
    }

    if (command === "warnings") {
      const warnings = getWarnings(client, message.guild.id, target.id);

      if (warnings.length === 0) {
        await send(message, "Advertências", `**${target.user.tag}** não possui advertências registradas.`);
        return true;
      }

      const lines = warnings.slice(-10).map((warning, index) => {
        const date = new Date(warning.timestamp).toLocaleDateString("pt-BR");

        return `**${index + 1}.** ${warning.reason}\n<:i_:1580339766766076055> Por: ${warning.moderatorTag || warning.moderatorId} • ${date}`;
      });

      await send(
        message,
        `Advertências de ${target.user.tag}`,
        `Total: **${warnings.length}**\n\n${lines.join("\n\n")}`
      );
    }

    if (command === "clearwarns") {
      guildData.moderation.warnings[target.id] = [];
      save(client);

      await send(
        message,
        "Advertências removidas",
        `As advertências de **${target.user.tag}** foram apagadas.`
      );
    }
  } catch (error) {
    console.error(`[ZYPhor] Erro no comando ${command}:`, error);

    await send(
      message,
      "Erro na moderação",
      "Não consegui concluir essa ação. Confira as permissões e a posição dos cargos do bot.",
      true
    );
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
