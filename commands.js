
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MessageFlags,
  SlashCommandBuilder,
  REST,
  Routes,
  ActivityType
} = require("discord.js");

const profile = require("./profile");
const ranking = require("./ranking");
const moderation = require("./moderation");
const panels = require("./panels");

const OWNER_ID = "1533306874513068093";
const DEFAULT_PREFIX = "z.";

const STATUS_TEXTS = [
  "fazendo seu servidor melhorar",
  "protegendo seu servidor",
  "deixando tudo organizado"
];

function getPrefix(client) {
  return client.data?.global?.prefix || DEFAULT_PREFIX;
}

function getOwnerId(client) {
  return String(client.ownerId || client.data?.global?.ownerId || OWNER_ID);
}

function isOwner(client, userId) {
  return String(userId) === getOwnerId(client);
}

function makeContainer(title, description, footer = true) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${title}\n${description}`
    )
  );

  if (footer) {
    container.addSeparatorComponents(
      new SeparatorBuilder()
    );

    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "-# ZYPhor Bot"
      )
    );
  }

  return container;
}

async function saveData(client) {
  if (typeof client.saveData === "function") {
    await client.saveData();
  }
}

async function replyV2(message, container) {
  return message.reply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });
}

function ensureGlobalSettings(client) {
  client.data.global ??= {};

  client.data.global.ownerId ??= OWNER_ID;
  client.data.global.prefix ??= DEFAULT_PREFIX;

  client.data.global.status ??= {
    enabled: true,
    index: 0
  };

  client.data.global.status.enabled ??= true;
  client.data.global.status.index ??= 0;

  return client.data.global;
}

async function updateBotStatus(client) {
  const global = ensureGlobalSettings(client);
  const status = global.status;

  if (!client.user) return false;

  if (!status.enabled) {
    client.user.setPresence({
      status: "idle",
      activities: []
    });

    return true;
  }

  const index =
    Math.abs(Number(status.index) || 0) % STATUS_TEXTS.length;

  const text = STATUS_TEXTS[index];

  client.user.setPresence({
    status: "online",
    activities: [
      {
        name: text,
        type: ActivityType.Streaming,
        url: "https://www.twitch.tv/discord"
      }
    ]
  });

  return true;
}

function ownerPanelContainer(client) {
  const global = ensureGlobalSettings(client);
  const status = global.status;

  const state = status.enabled
    ? "Ativado"
    : "Desativado";

  const currentText = STATUS_TEXTS[
    Math.abs(Number(status.index) || 0) % STATUS_TEXTS.length
  ];

  const container = makeContainer(
    "ZYPhor — Painel global",
    [
      "**Acesso:** proprietário global",
      `**Estado do status:** ${state}`,
      `**Texto atual:** ${currentText}`,
      "",
      "Este painel controla apenas o status global do bot."
    ].join("\n")
  );

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("zyphor-owner:enable")
      .setLabel("Ativar")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(status.enabled),

    new ButtonBuilder()
      .setCustomId("zyphor-owner:disable")
      .setLabel("Desativar")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!status.enabled),

    new ButtonBuilder()
      .setCustomId("zyphor-owner:next")
      .setLabel("Próximo texto")
      .setStyle(ButtonStyle.Secondary),

    new ButtonBuilder()
      .setCustomId("zyphor-owner:refresh")
      .setLabel("Atualizar")
      .setStyle(ButtonStyle.Secondary)
  );

  container.addActionRowComponents(row);

  return container;
}

async function openOwnerPanel(message, client) {
  if (!isOwner(client, message.author.id)) {
    return replyV2(
      message,
      makeContainer(
        "Acesso negado",
        "Somente o proprietário global pode abrir este painel."
      )
    );
  }

  ensureGlobalSettings(client);

  const sent = await replyV2(
    message,
    ownerPanelContainer(client)
  );

  const collector = sent.createMessageComponentCollector({
    time: 10 * 60 * 1000
  });

  collector.on("collect", async interaction => {
    try {
      if (!isOwner(client, interaction.user.id)) {
        return interaction.reply({
          content: "Você não tem acesso ao painel global.",
          flags: MessageFlags.Ephemeral
        });
      }

      const global = ensureGlobalSettings(client);
      const status = global.status;

      switch (interaction.customId) {
        case "zyphor-owner:enable":
          status.enabled = true;
          break;

        case "zyphor-owner:disable":
          status.enabled = false;
          break;

        case "zyphor-owner:next":
          status.index =
            (Number(status.index || 0) + 1) % STATUS_TEXTS.length;
          break;

        case "zyphor-owner:refresh":
          break;

        default:
          return;
      }

      await saveData(client);
      await updateBotStatus(client);

      await interaction.update({
        components: [ownerPanelContainer(client)]
      });
    } catch (error) {
      console.error("[ZYPhor] Erro no painel global:", error);

      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: "Não foi possível executar essa ação.",
          flags: MessageFlags.Ephemeral
        }).catch(() => {});
      }
    }
  });

  collector.on("end", () => {
    console.log("[ZYPhor] Painel global encerrado.");
  });

  return sent;
}

function buildHelpContainer(client) {
  const prefix = getPrefix(client);

  return makeContainer(
    "Central de comandos",
    [
      "## Perfil",
      `\`${prefix}perfil\` — Exibe seu perfil.`,
      `\`${prefix}perfil @membro\` — Exibe outro perfil.`,
      "",
      "## Ranking",
      `\`${prefix}rank\` — Ranking geral de XP.`,
      `\`${prefix}rank msgs\` — Ranking de mensagens.`,
      `\`${prefix}rank call\` — Ranking de tempo em call.`,
      "",
      "## Moderação",
      `\`${prefix}ban\` — Banir membro.`,
      `\`${prefix}kick\` — Expulsar membro.`,
      `\`${prefix}timeout\` — Aplicar timeout.`,
      `\`${prefix}untimeout\` — Remover timeout.`,
      `\`${prefix}warn\` — Aplicar aviso.`,
      `\`${prefix}warnings\` — Consultar avisos.`,
      `\`${prefix}clearwarns\` — Limpar avisos.`,
      "",
      "## Configuração",
      "`/config` — Abrir o painel de configuração.",
      "",
      "## Proprietário global",
      `\`${prefix}painel\` — Painel global do proprietário.`
    ].join("\n")
  );
}

async function handleRankingCommand(message, client, args) {
  if (!message.guild) return;

  const requested = String(args[0] || "xp").toLowerCase();

  let type = "xp";
  let title = "Ranking geral de XP";
  let valueLabel = "XP";

  if (["msgs", "msg", "mensagens", "message"].includes(requested)) {
    type = "messages";
    title = "Ranking de mensagens";
    valueLabel = "mensagens";
  } else if (["call", "voz", "voice"].includes(requested)) {
    type = "voice";
    title = "Ranking de tempo em call";
    valueLabel = "minutos";
  }

  const entries = ranking.getRanking(
    client,
    message.guild.id,
    type,
    10
  );

  if (!entries.length) {
    return replyV2(
      message,
      makeContainer(
        title,
        "Ainda não existem dados suficientes para montar este ranking."
      )
    );
  }

  const lines = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    let username = `Membro ${entry.userId}`;

    try {
      const user = await client.users.fetch(entry.userId);
      username = user.username;
    } catch {
      // O membro pode não estar mais disponível.
    }

    let value = entry.xp;

    if (type === "messages") {
      value = entry.messages;
    } else if (type === "voice") {
      value = entry.voiceTime;
    }

    lines.push(
      `**${i + 1}.** ${username} — **${Number(value || 0).toLocaleString("pt-BR")}** ${valueLabel}`
    );
  }

  const ownPosition = ranking.getUserRank(
    client,
    message.guild.id,
    message.author.id,
    type
  );

  const description = [
    ...lines,
    "",
    ownPosition
      ? `**Sua posição:** #${ownPosition}`
      : "Você ainda não aparece neste ranking."
  ].join("\n");

  return replyV2(
    message,
    makeContainer(title, description)
  );
}

async function handleMessage(client, message) {
  if (!message || !message.author || message.author.bot) return;
  if (typeof message.content !== "string") return;

  const prefix = getPrefix(client);

  if (!message.content.toLowerCase().startsWith(prefix.toLowerCase())) {
    return;
  }

  const content = message.content.slice(prefix.length).trim();

  if (!content) return;

  const parts = content.split(/\s+/);
  const command = String(parts.shift() || "").toLowerCase();
  const args = parts;

  client.data.statistics ??= {};
  client.data.statistics.totalCommands =
    Number(client.data.statistics.totalCommands || 0) + 1;

  if (command === "painel") {
    return openOwnerPanel(message, client);
  }

  if (command === "help" || command === "ajuda") {
    return replyV2(
      message,
      buildHelpContainer(client)
    );
  }

  if (command === "perfil") {
    if (!message.guild) {
      return replyV2(
        message,
        makeContainer(
          "Perfil",
          "Use este comando dentro de um servidor."
        )
      );
    }

    return profile.handleProfileCommand(
      message,
      client,
      args
    );
  }

  if (command === "rank") {
    if (!message.guild) {
      return replyV2(
        message,
        makeContainer(
          "Ranking",
          "Use este comando dentro de um servidor."
        )
      );
    }

    return handleRankingCommand(
      message,
      client,
      args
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
    return moderation.handleModeration(
      client,
      message,
      command,
      args
    );
  }

  return;
}

async function handleInteraction(client, interaction) {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "config") {
    return panels.openConfigPanel(
      client,
      interaction
    );
  }
}

async function registerSlashCommands(client) {
  if (!client.user) {
    throw new Error(
      "O bot precisa estar conectado antes de registrar os comandos."
    );
  }

  const commands = [
    new SlashCommandBuilder()
      .setName("config")
      .setDescription("Abre o painel de configuração do servidor.")
      .setDMPermission(false)
      .toJSON()
  ];

  const rest = new REST({
    version: "10"
  }).setToken(process.env.DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    {
      body: commands
    }
  );

  console.log("[ZYPhor] Comando /config registrado.");
}

module.exports = {
  handleMessage,
  handleInteraction,
  registerSlashCommands,
  updateBotStatus,
  openOwnerPanel
};
