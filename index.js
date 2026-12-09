// ==========================================
// ZYPhor BOT — PARTE 1/18
// BASE PRINCIPAL
// ==========================================

const {
  Client,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  ChannelType,
  ActivityType,
  MessageFlags,
  ButtonStyle,
  ButtonBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  SlashCommandBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder
} = require("discord.js");

const fs = require("fs");
const path = require("path");
const Groq = require("groq-sdk");

const PREFIX = "z.";
const BOT_NAME = "ZYPhor Bot";
const AI_NAME = "ZYPhor AI";

const MAIN_OWNER_ID = "1533306874513068093";

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const DATA_PATH = path.join(__dirname, "data.json");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMessageReactions
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User,
    Partials.GuildMember
  ]
});

const groq = GROQ_API_KEY
  ? new Groq({ apiKey: GROQ_API_KEY })
  : null;

console.log("================================");
console.log("ZYPhor Bot — Inicializando");
console.log("================================");// ==========================================
// ZYPhor BOT — PARTE 2/18
// SISTEMA DE DADOS
// ==========================================

const DEFAULT_GUILD_DATA = {
  config: {
    language: "pt",
    adminRole: null,
    secondOwnerRole: null
  },

  ai: {
    enabled: false,
    channel: null,
    adminChannel: null,
    ticketAI: true,
    mentionOnly: true,
    cooldown: 5
  },

  tickets: {
    enabled: false,
    panelChannel: null,
    category: null,
    logChannel: null,
    supportRoles: [],
    title: "Central de atendimento",
    description: "Abra um ticket para falar com nossa equipe.",
    image: null,
    openTickets: {}
  },

  moderation: {
    logChannel: null,
    dmImageUrl: null,
    appealUrl: null,
    warnings: {},
    blockedWords: [],
    punishmentHistory: []
  },

  security: {
    antiLink: false,
    antiFlood: false,
    antiSpam: false,
    honeypot: {
      enabled: false,
      channel: null,
      action: "timeout"
    }
  },

  ig: {
    enabled: false,
    channel: null,
    webhookId: null,
    webhookToken: null,
    emojis: {
      like: "❤️",
      comment: "💬",
      list: "📋",
      delete: "🗑️"
    },
    posts: {},
    cooldowns: {}
  },

  welcome: {
    enabled: false,
    channel: null,
    message: "Bem-vindo(a), {user}, ao servidor {server}!",
    autorole: null
  },

  terms: {
    enabled: false,
    channel: null,
    role: null,
    title: "Termos do servidor",
    description: "Leia e aceite os termos para continuar."
  },

  announcements: {
    channel: null
  },

  logs: {
    messageDelete: null,
    messageEdit: null,
    memberJoin: null,
    memberLeave: null,
    moderation: null,
    tickets: null,
    security: null,
    config: null
  },

  cleaning: {
    cooldowns: {}
  }
};

const DEFAULT_DATA = {
  guilds: {},
  global: {
    blacklist: [],
    statusIndex: 0,
    statusEnabled: true
  },
  dmSessions: {}
};

function cloneDefault(value) {
  return JSON.parse(JSON.stringify(value));
}

function mergeDefaults(defaults, saved) {
  if (
    defaults === null ||
    typeof defaults !== "object" ||
    Array.isArray(defaults)
  ) {
    return saved === undefined ? defaults : saved;
  }

  const result = { ...defaults };

  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    return result;
  }

  for (const key of Object.keys(saved)) {
    if (
      Object.prototype.hasOwnProperty.call(defaults, key) &&
      defaults[key] &&
      typeof defaults[key] === "object" &&
      !Array.isArray(defaults[key])
    ) {
      result[key] = mergeDefaults(defaults[key], saved[key]);
    } else {
      result[key] = saved[key];
    }
  }

  return result;
}

let data = cloneDefault(DEFAULT_DATA);

function loadData() {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      saveData();
      return;
    }

    const raw = fs.readFileSync(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);

    data = mergeDefaults(DEFAULT_DATA, parsed);
  } catch (error) {
    console.error("Erro ao carregar data.json:", error);
    data = cloneDefault(DEFAULT_DATA);
  }
}

function saveData() {
  try {
    const temporaryPath = `${DATA_PATH}.tmp`;

    fs.writeFileSync(
      temporaryPath,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    fs.renameSync(temporaryPath, DATA_PATH);
  } catch (error) {
    console.error("Erro ao salvar data.json:", error);
  }
}

function getGuildData(guildId) {
  if (!data.guilds[guildId]) {
    data.guilds[guildId] = cloneDefault(DEFAULT_GUILD_DATA);
    saveData();
  } else {
    data.guilds[guildId] = mergeDefaults(
      DEFAULT_GUILD_DATA,
      data.guilds[guildId]
    );
  }

  return data.guilds[guildId];
}

function saveGuildData(guildId) {
  if (!data.guilds[guildId]) {
    getGuildData(guildId);
  }

  saveData();
}

loadData();// ==========================================
// ZYPhor BOT — PARTE 3/18
// PERMISSÕES E PROTEÇÃO
// ==========================================

function isMainOwner(userId) {
  return userId === MAIN_OWNER_ID;
}

function isGuildOwner(member) {
  if (!member || !member.guild) return false;

  return member.id === member.guild.ownerId;
}

function isAdministrator(member) {
  if (!member) return false;

  return member.permissions?.has(
    PermissionsBitField.Flags.Administrator
  ) || false;
}

function hasConfiguredAdminRole(member) {
  if (!member || !member.guild) return false;

  const settings = getGuildData(member.guild.id);

  const adminRole = settings.config.adminRole;
  const secondOwnerRole = settings.config.secondOwnerRole;

  if (
    adminRole &&
    member.roles.cache.has(adminRole)
  ) {
    return true;
  }

  if (
    secondOwnerRole &&
    member.roles.cache.has(secondOwnerRole)
  ) {
    return true;
  }

  return false;
}

function canManageGuild(member) {
  if (!member) return false;

  return (
    isMainOwner(member.id) ||
    isGuildOwner(member) ||
    isAdministrator(member) ||
    hasConfiguredAdminRole(member)
  );
}

function canManageModeration(member) {
  return canManageGuild(member);
}

function isGloballyBlacklisted(userId) {
  return data.global.blacklist.includes(userId);
}

function addGlobalBlacklist(userId, reason = "Sem motivo informado") {
  if (!data.global.blacklist.includes(userId)) {
    data.global.blacklist.push(userId);
  }

  saveData();

  return {
    userId,
    reason
  };
}

function removeGlobalBlacklist(userId) {
  data.global.blacklist = data.global.blacklist.filter(
    id => id !== userId
  );

  saveData();
}

function getMemberFromMessage(message, rawTarget) {
  const mentioned = message.mentions.members.first();

  if (mentioned) return mentioned;

  const targetId = String(rawTarget || "").replace(/[<@!>]/g, "");

  if (!/^\d{17,20}$/.test(targetId)) {
    return null;
  }

  return message.guild.members.fetch(targetId).catch(() => null);
}

function canBotModerate(member) {
  if (!member || !member.guild) return false;

  const botMember = member.guild.members.me;

  if (!botMember) return false;

  if (member.id === member.guild.ownerId) return false;
  if (member.id === client.user?.id) return false;

  return botMember.roles.highest.comparePositionTo(
    member.roles.highest
  ) > 0;
}

function isValidHttpUrl(value) {
  try {
    const parsed = new URL(value);

    return (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:"
    );
  } catch {
    return false;
  }
}// ==========================================
// ZYPhor BOT — PARTE 4/18
// COMPONENTES V2
// ==========================================

function createContainer(title, description = "") {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${title}\n${description}`
    )
  );

  return container;
}

function addSeparator(container) {
  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  return container;
}

function addText(container, content) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(content)
  );

  return container;
}

function createGrayButton(customId, label, emoji = null) {
  const button = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary);

  if (emoji) button.setEmoji(emoji);

  return button;
}

function createSelectRow(customId, placeholder, options) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .addOptions(options);

  return new ActionRowBuilder().addComponents(menu);
}

async function sendV2(target, container, extra = {}) {
  return target.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    ...extra
  });
}

async function replyV2(interaction, container, ephemeral = true) {
  const payload = {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };

  if (ephemeral) {
    payload.flags |= MessageFlags.Ephemeral;
  }

  if (interaction.deferred || interaction.replied) {
    return interaction.editReply(payload);
  }

  return interaction.reply(payload);
}

function buildMainConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "ZYPhor Bot — Configurações",
    "Painel principal de configuração do servidor."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Servidor:** ${guild.name}`,
      `**IA:** ${settings.ai.enabled ? "Ativada" : "Desativada"}`,
      `**Tickets:** ${settings.tickets.enabled ? "Ativados" : "Desativados"}`,
      `**Instagram:** ${settings.ig.enabled ? "Ativado" : "Desativado"}`,
      `**Anti-link:** ${settings.security.antiLink ? "Ativado" : "Desativado"}`,
      `**Canal de logs:** ${settings.moderation.logChannel ? `<#${settings.moderation.logChannel}>` : "Não configurado"}`
    ].join("\n")
  );

  addSeparator(container);

  addText(
    container,
    "Selecione abaixo a área que deseja configurar."
  );

  return container;
}// ==========================================
// ZYPhor BOT — PARTE 5/18
// ZYPHOR AI — GROQ
// ==========================================

const AI_MODEL = "openai/gpt-oss-120b";

const AI_SYSTEM_PROMPT = `
Você é a ZYPhor AI, assistente oficial do ZYPhor Bot.

Regras:
- Responda de forma clara, educada e útil.
- Responda no idioma utilizado pela pessoa.
- Você pode conversar em português, inglês e espanhol.
- Ajude com dúvidas sobre Discord, servidores e configurações.
- Não invente configurações que não existem.
- Não diga que executou ações que não executou.
- Não revele chaves, tokens ou informações privadas.
- Não finja ser uma pessoa real.
- Seja objetiva e evite mensagens repetitivas.
`;

async function askAI(prompt, options = {}) {
  if (!groq) {
    return "A inteligência artificial está indisponível. A chave GROQ_API_KEY não foi configurada na hospedagem.";
  }

  const cleanPrompt = String(prompt || "").trim();

  if (!cleanPrompt) {
    return "Envie uma mensagem para eu conseguir ajudar.";
  }

  const history = Array.isArray(options.history)
    ? options.history.slice(-10)
    : [];

  try {
    const completion = await groq.chat.completions.create({
      model: AI_MODEL,
      messages: [
        {
          role: "system",
          content: AI_SYSTEM_PROMPT
        },
        ...history,
        {
          role: "user",
          content: cleanPrompt
        }
      ],
      temperature: 0.7,
      max_tokens: 900
    });

    const response =
      completion.choices?.[0]?.message?.content;

    return String(response || "Não consegui gerar uma resposta agora.")
      .trim()
      .slice(0, 4000);

  } catch (error) {
    console.error("Erro na ZYPhor AI:", error);

    return "Tive um problema ao responder. Tente novamente daqui a pouco.";
  }
}

const aiCooldowns = new Map();

function isOnAICooldown(userId, seconds = 5) {
  const now = Date.now();
  const lastUse = aiCooldowns.get(userId) || 0;

  if (now - lastUse < seconds * 1000) {
    return true;
  }

  aiCooldowns.set(userId, now);

  return false;
}

async function handleAIMessage(message) {
  if (!message || message.author.bot) return;
  if (!message.guild) return;

  if (isGloballyBlacklisted(message.author.id)) return;

  const settings = getGuildData(message.guild.id);

  if (!settings.ai.enabled) return;

  const configuredChannel = settings.ai.channel;

  if (!configuredChannel) return;
  if (message.channel.id !== configuredChannel) return;

  if (
    settings.ai.mentionOnly &&
    !message.mentions.has(client.user.id)
  ) {
    return;
  }

  if (
    isOnAICooldown(
      message.author.id,
      settings.ai.cooldown || 5
    )
  ) {
    return;
  }

  const prompt = message.content
    .replaceAll(`<@${client.user.id}>`, "")
    .replaceAll(`<@!${client.user.id}>`, "")
    .trim();

  if (!prompt) return;

  await message.channel.sendTyping().catch(() => {});

  const answer = await askAI(prompt);

  await message.reply({
    content: answer,
    allowedMentions: {
      repliedUser: false
    }
  }).catch(() => {});
}// ==========================================
// ZYPhor BOT — PARTE 6/18
// MENU PRINCIPAL DO /CONFIG
// ==========================================

const configCommand = new SlashCommandBuilder()
  .setName("config")
  .setDescription("Abre o painel de configuração do ZYPhor Bot.");

function getConfigOptions() {
  return [
    {
      label: "Inteligência artificial",
      description: "Configure os canais e recursos da ZYPhor AI.",
      value: "ai",
      emoji: "🤖"
    },
    {
      label: "Tickets",
      description: "Configure atendimento e suporte.",
      value: "tickets",
      emoji: "🎫"
    },
    {
      label: "Moderação",
      description: "Configure punições e mensagens privadas.",
      value: "moderation",
      emoji: "🛡️"
    },
    {
      label: "Segurança",
      description: "Configure os sistemas de proteção.",
      value: "security",
      emoji: "🔒"
    },
    {
      label: "Instagram",
      description: "Configure o feed e as interações.",
      value: "ig",
      emoji: "📸"
    },
    {
      label: "Boas-vindas",
      description: "Configure mensagens de entrada.",
      value: "welcome",
      emoji: "👋"
    },
    {
      label: "Termos",
      description: "Configure a aceitação dos termos.",
      value: "terms",
      emoji: "📜"
    },
    {
      label: "Anúncios",
      description: "Configure o canal de anúncios.",
      value: "announcements",
      emoji: "📢"
    },
    {
      label: "Registros",
      description: "Configure os canais de logs.",
      value: "logs",
      emoji: "🧾"
    }
  ];
}

function buildConfigMenu(guild) {
  const container = buildMainConfigPanel(guild);

  const menu = new StringSelectMenuBuilder()
    .setCustomId("zy_config_nav")
    .setPlaceholder("Escolha uma categoria")
    .addOptions(getConfigOptions());

  const row = new ActionRowBuilder().addComponents(menu);

  return {
    container,
    row
  };
}

async function handleConfigCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: "O comando /config só pode ser usado dentro de um servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (!canManageGuild(interaction.member)) {
    return interaction.reply({
      content: "Você não tem permissão para configurar este servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  const panel = buildConfigMenu(interaction.guild);

  return interaction.reply({
    components: [
      panel.container,
      panel.row
    ],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}

async function handleConfigNavigation(interaction) {
  if (!interaction.isStringSelectMenu()) return;
  if (interaction.customId !== "zy_config_nav") return;

  if (!interaction.guild) {
    return interaction.reply({
      content: "Este painel só funciona dentro de um servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (!canManageGuild(interaction.member)) {
    return interaction.reply({
      content: "Você não tem permissão para usar este painel.",
      flags: MessageFlags.Ephemeral
    });
  }

  const selected = interaction.values[0];

  const panelBuilders = {
    ai: buildAIConfigPanel,
    tickets: buildTicketConfigPanel,
    moderation: buildModerationConfigPanel,
    security: buildSecurityConfigPanel,
    ig: buildIGConfigPanel,
    welcome: buildWelcomeConfigPanel,
    terms: buildTermsConfigPanel,
    announcements: buildAnnouncementsConfigPanel,
    logs: buildLogsConfigPanel
  };

  const builder = panelBuilders[selected];

  if (typeof builder !== "function") {
    return interaction.reply({
      content: "Essa categoria ainda não está disponível.",
      flags: MessageFlags.Ephemeral
    });
  }

  const container = builder(interaction.guild);

  return interaction.update({
    components: [container],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}// ==========================================
// ZYPhor BOT — PARTE 7/18
// CONFIGURAÇÃO DA INTELIGÊNCIA ARTIFICIAL
// ==========================================

function buildAIConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "ZYPhor AI",
    "Configure os canais e o funcionamento da inteligência artificial."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Status:** ${settings.ai.enabled ? "Ativada" : "Desativada"}`,
      `**Canal de conversa:** ${settings.ai.channel ? `<#${settings.ai.channel}>` : "Não configurado"}`,
      `**Canal administrativo:** ${settings.ai.adminChannel ? `<#${settings.ai.adminChannel}>` : "Não configurado"}`,
      `**IA nos tickets:** ${settings.ai.ticketAI ? "Ativada" : "Desativada"}`,
      `**Responder somente a menções:** ${settings.ai.mentionOnly ? "Sim" : "Não"}`,
      `**Intervalo:** ${settings.ai.cooldown} segundos`
    ].join("\n")
  );

  const channelMenu = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ai_channel")
    .setPlaceholder("Selecionar canal de conversa")
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  const adminMenu = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ai_admin_channel")
    .setPlaceholder("Selecionar canal administrativo")
    .setChannelTypes(ChannelType.GuildText)
    .setMinValues(1)
    .setMaxValues(1);

  const row1 = new ActionRowBuilder().addComponents(channelMenu);
  const row2 = new ActionRowBuilder().addComponents(adminMenu);

  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_ai_toggle", "Ativar / Desativar"),
    createGrayButton("zy_ai_ticket_toggle", "IA nos tickets"),
    createGrayButton("zy_ai_mention_toggle", "Modo de menções")
  );

  const row4 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_ai_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3, row4);

  return container;
}

async function handleAIConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  const settings = getGuildData(interaction.guild.id);

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para alterar a ZYPhor AI.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId === "zy_ai_channel") {
      settings.ai.channel = interaction.values[0];
      saveGuildData(interaction.guild.id);

      await interaction.update({
        components: [buildAIConfigPanel(interaction.guild)]
      });

      return true;
    }

    if (interaction.customId === "zy_ai_admin_channel") {
      settings.ai.adminChannel = interaction.values[0];
      saveGuildData(interaction.guild.id);

      await interaction.update({
        components: [buildAIConfigPanel(interaction.guild)]
      });

      return true;
    }
  }

  if (interaction.isButton()) {
    if (interaction.customId === "zy_ai_toggle") {
      settings.ai.enabled = !settings.ai.enabled;
    } else if (interaction.customId === "zy_ai_ticket_toggle") {
      settings.ai.ticketAI = !settings.ai.ticketAI;
    } else if (interaction.customId === "zy_ai_mention_toggle") {
      settings.ai.mentionOnly = !settings.ai.mentionOnly;
    } else if (interaction.customId === "zy_ai_back") {
      const panel = buildConfigMenu(interaction.guild);

      await interaction.update({
        components: [panel.container, panel.row]
      });

      return true;
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildAIConfigPanel(interaction.guild)]
    });

    return true;
  }

  return false;
}// ==========================================
// ZYPhor BOT — PARTE 8/18
// CONFIGURAÇÃO DOS TICKETS
// ==========================================

function buildTicketConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Central de tickets",
    "Configure o atendimento privado do servidor."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Status:** ${settings.tickets.enabled ? "Ativado" : "Desativado"}`,
      `**Canal do painel:** ${settings.tickets.panelChannel ? `<#${settings.tickets.panelChannel}>` : "Não configurado"}`,
      `**Categoria:** ${settings.tickets.category ? `<#${settings.tickets.category}>` : "Não configurada"}`,
      `**Canal de registros:** ${settings.tickets.logChannel ? `<#${settings.tickets.logChannel}>` : "Não configurado"}`,
      `**Cargos de suporte:** ${settings.tickets.supportRoles.length ? settings.tickets.supportRoles.map(id => `<@&${id}>`).join(", ") : "Nenhum"}`,
      `**Título:** ${settings.tickets.title}`
    ].join("\n")
  );

  const panelChannel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ticket_panel_channel")
    .setPlaceholder("Escolher canal do painel")
    .setChannelTypes(ChannelType.GuildText);

  const category = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ticket_category")
    .setPlaceholder("Escolher categoria dos tickets")
    .setChannelTypes(ChannelType.GuildCategory);

  const logChannel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ticket_log_channel")
    .setPlaceholder("Escolher canal de registros")
    .setChannelTypes(ChannelType.GuildText);

  const supportRoles = new RoleSelectMenuBuilder()
    .setCustomId("zy_ticket_support_roles")
    .setPlaceholder("Escolher cargos de suporte")
    .setMinValues(0)
    .setMaxValues(5);

  const row1 = new ActionRowBuilder().addComponents(panelChannel);
  const row2 = new ActionRowBuilder().addComponents(category);
  const row3 = new ActionRowBuilder().addComponents(logChannel);
  const row4 = new ActionRowBuilder().addComponents(supportRoles);

  const row5 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_ticket_toggle", "Ativar / Desativar"),
    createGrayButton("zy_ticket_publish", "Publicar painel"),
    createGrayButton("zy_ticket_back", "Voltar")
  );

  container.addActionRowComponents(
    row1,
    row2,
    row3,
    row4,
    row5
  );

  return container;
}

async function handleTicketConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar os tickets.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const settings = getGuildData(interaction.guild.id);

  if (interaction.isChannelSelectMenu()) {
    const selectedChannel = interaction.values[0];

    if (interaction.customId === "zy_ticket_panel_channel") {
      settings.tickets.panelChannel = selectedChannel;
    } else if (interaction.customId === "zy_ticket_category") {
      settings.tickets.category = selectedChannel;
    } else if (interaction.customId === "zy_ticket_log_channel") {
      settings.tickets.logChannel = selectedChannel;
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildTicketConfigPanel(interaction.guild)]
    });

    return true;
  }

  if (interaction.isRoleSelectMenu()) {
    if (interaction.customId !== "zy_ticket_support_roles") {
      return false;
    }

    settings.tickets.supportRoles = [...interaction.values];

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildTicketConfigPanel(interaction.guild)]
    });

    return true;
  }

  if (interaction.isButton()) {
    if (interaction.customId === "zy_ticket_toggle") {
      settings.tickets.enabled = !settings.tickets.enabled;

      saveGuildData(interaction.guild.id);

      await interaction.update({
        components: [buildTicketConfigPanel(interaction.guild)]
      });

      return true;
    }

    if (interaction.customId === "zy_ticket_publish") {
      await publishTicketPanel(interaction.guild);

      await interaction.reply({
        content: "Painel de tickets publicado.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    if (interaction.customId === "zy_ticket_back") {
      const panel = buildConfigMenu(interaction.guild);

      await interaction.update({
        components: [panel.container, panel.row]
      });

      return true;
    }
  }

  return false;
}// ==========================================
// ZYPhor BOT — PARTE 9/18
// SISTEMA DE TICKETS
// ==========================================

function buildTicketPublicPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    settings.tickets.title,
    settings.tickets.description
  );

  addSeparator(container);

  addText(
    container,
    "Clique no botão abaixo para abrir um atendimento privado com a equipe."
  );

  const row = new ActionRowBuilder().addComponents(
    createGrayButton(
      "zy_ticket_open",
      "Abrir atendimento",
      "🎫"
    )
  );

  container.addActionRowComponents(row);

  return container;
}

async function publishTicketPanel(guild) {
  const settings = getGuildData(guild.id);

  if (!settings.tickets.enabled) {
    throw new Error("Os tickets estão desativados.");
  }

  if (!settings.tickets.panelChannel) {
    throw new Error("Configure o canal do painel primeiro.");
  }

  const channel = await guild.channels.fetch(
    settings.tickets.panelChannel
  ).catch(() => null);

  if (!channel || !channel.isTextBased()) {
    throw new Error("O canal do painel não foi encontrado.");
  }

  return sendV2(
    channel,
    buildTicketPublicPanel(guild)
  );
}

function buildTicketControlPanel(ticketData) {
  const container = createContainer(
    "Atendimento",
    `Solicitante: <@${ticketData.userId}>`
  );

  addSeparator(container);

  addText(
    container,
    ticketData.claimedBy
      ? `**Atendido por:** <@${ticketData.claimedBy}>`
      : "Aguardando um membro da equipe assumir este atendimento."
  );

  const row = new ActionRowBuilder();

  if (!ticketData.claimedBy) {
    row.addComponents(
      createGrayButton(
        "zy_ticket_claim",
        "Assumir atendimento"
      )
    );
  }

  row.addComponents(
    createGrayButton(
      "zy_ticket_close",
      "Fechar atendimento"
    )
  );

  container.addActionRowComponents(row);

  return container;
}

function isTicketStaff(member, settings) {
  if (!member) return false;

  if (canManageGuild(member)) return true;

  return settings.tickets.supportRoles.some(
    roleId => member.roles.cache.has(roleId)
  );
}

async function createTicket(interaction) {
  const guild = interaction.guild;
  const user = interaction.user;
  const settings = getGuildData(guild.id);

  if (!settings.tickets.enabled) {
    return interaction.reply({
      content: "Os tickets estão desativados neste servidor.",
      flags: MessageFlags.Ephemeral
    });
  }

  const existing = Object.values(settings.tickets.openTickets)
    .find(ticket =>
      ticket.userId === user.id &&
      ticket.status === "open"
    );

  if (existing) {
    return interaction.reply({
      content: `Você já possui um atendimento aberto: <#${existing.channelId}>`,
      flags: MessageFlags.Ephemeral
    });
  }

  const category = settings.tickets.category
    ? await guild.channels.fetch(settings.tickets.category).catch(() => null)
    : null;

  const permissionOverwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionsBitField.Flags.ViewChannel]
    },
    {
      id: user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles
      ]
    },
    {
      id: client.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageChannels
      ]
    }
  ];

  for (const roleId of settings.tickets.supportRoles) {
    permissionOverwrites.push({
      id: roleId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory
      ]
    });
  }

  const channel = await guild.channels.create({
    name: `ticket-${user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .slice(0, 80),
    type: ChannelType.GuildText,
    parent: category?.type === ChannelType.GuildCategory
      ? category.id
      : null,
    permissionOverwrites
  });

  const ticketData = {
    channelId: channel.id,
    userId: user.id,
    claimedBy: null,
    status: "open",
    createdAt: Date.now()
  };

  settings.tickets.openTickets[channel.id] = ticketData;
  saveGuildData(guild.id);

  const container = buildTicketControlPanel(ticketData);

  await sendV2(channel, container, {
    allowedMentions: {
      users: [user.id],
      roles: settings.tickets.supportRoles
    }
  });

  await interaction.reply({
    content: `Seu atendimento foi criado: ${channel}`,
    flags: MessageFlags.Ephemeral
  });
}

async function claimTicket(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const ticket = settings.tickets.openTickets[interaction.channel.id];

  if (!ticket || ticket.status !== "open") {
    return interaction.reply({
      content: "Este atendimento não está aberto.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (!isTicketStaff(interaction.member, settings)) {
    return interaction.reply({
      content: "Somente a equipe de suporte pode assumir este atendimento.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (ticket.claimedBy) {
    return interaction.reply({
      content: "Este atendimento já foi assumido.",
      flags: MessageFlags.Ephemeral
    });
  }

  ticket.claimedBy = interaction.user.id;
  saveGuildData(interaction.guild.id);

  await interaction.update({
    components: [buildTicketControlPanel(ticket)]
  });

  await interaction.followUp({
    content: `Atendimento assumido por ${interaction.user}. A assistência automática ficará pausada.`,
    allowedMentions: {
      users: [interaction.user.id]
    }
  });
}

async function closeTicket(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const ticket = settings.tickets.openTickets[interaction.channel.id];

  if (!ticket || ticket.status !== "open") {
    return interaction.reply({
      content: "Este atendimento não está aberto.",
      flags: MessageFlags.Ephemeral
    });
  }

  const isRequester = ticket.userId === interaction.user.id;
  const isStaff = isTicketStaff(interaction.member, settings);

  if (!isRequester && !isStaff) {
    return interaction.reply({
      content: "Você não pode fechar este atendimento.",
      flags: MessageFlags.Ephemeral
    });
  }

  ticket.status = "closed";
  ticket.closedAt = Date.now();
  ticket.closedBy = interaction.user.id;

  saveGuildData(interaction.guild.id);

  await interaction.reply({
    content: "Atendimento fechado. Este canal será removido em alguns segundos.",
    flags: MessageFlags.Ephemeral
  });

  const logChannel = settings.tickets.logChannel
    ? await interaction.guild.channels.fetch(settings.tickets.logChannel).catch(() => null)
    : null;

  if (logChannel?.isTextBased()) {
    const log = createContainer(
      "Ticket encerrado",
      [
        `**Servidor:** ${interaction.guild.name}`,
        `**Solicitante:** <@${ticket.userId}>`,
        `**Fechado por:** <@${interaction.user.id}>`,
        `**Canal:** ${interaction.channel.name}`
      ].join("\n")
    );

    await sendV2(logChannel, log).catch(() => {});
  }

  delete settings.tickets.openTickets[interaction.channel.id];
  saveGuildData(interaction.guild.id);

  setTimeout(() => {
    interaction.channel.delete("Atendimento encerrado").catch(() => {});
  }, 5000);
    }// ==========================================
// ZYPhor BOT — PARTE 10/18
// LIMPEZA DE MENSAGENS PRÓPRIAS
// ==========================================

const CLEAN_LIMIT = 500;
const CLEAN_COOLDOWN = 24 * 60 * 60 * 1000;

async function cleanOwnMessages(message, requestedAmount) {
  if (!message.guild) return;

  const settings = getGuildData(message.guild.id);

  const amount = Math.max(
    1,
    Math.min(
      CLEAN_LIMIT,
      Number.parseInt(requestedAmount, 10) || 50
    )
  );

  const lastUse = settings.cleaning.cooldowns[message.author.id] || 0;
  const remaining = CLEAN_COOLDOWN - (Date.now() - lastUse);

  if (remaining > 0) {
    const hours = Math.ceil(remaining / (60 * 60 * 1000));

    return message.reply(
      `Você já usou a limpeza. Tente novamente em aproximadamente ${hours} hora(s).`
    );
  }

  const botMember = message.guild.members.me;

  if (!botMember?.permissionsIn(message.channel).has(
    PermissionsBitField.Flags.ManageMessages
  )) {
    return message.reply(
      "Preciso da permissão Gerenciar mensagens neste canal."
    );
  }

  await message.reply(
    `Vou procurar até ${amount} mensagens suas neste canal. Mensagens fixadas serão preservadas.`
  );

  let lastId = null;
  let scanned = 0;
  let deleted = 0;

  while (scanned < 3000 && deleted < amount) {
    const batch = await message.channel.messages.fetch({
      limit: 100,
      ...(lastId ? { before: lastId } : {})
    }).catch(() => null);

    if (!batch || batch.size === 0) break;

    lastId = batch.last().id;

    for (const item of batch.values()) {
      if (deleted >= amount) break;

      scanned++;

      if (item.author.id !== message.author.id) continue;
      if (item.pinned) continue;

      try {
        await item.delete();
        deleted++;
      } catch {
        // Continua se uma mensagem não puder ser removida.
      }
    }

    if (batch.size < 100) break;
  }

  settings.cleaning.cooldowns[message.author.id] = Date.now();
  saveGuildData(message.guild.id);

  const result = createContainer(
    "Limpeza concluída",
    [
      `**Mensagens removidas:** ${deleted}`,
      `**Limite solicitado:** ${amount}`,
      "**Próxima utilização:** em 24 horas",
      "**Mensagens fixadas:** preservadas"
    ].join("\n")
  );

  await sendV2(message.channel, result).catch(() => {});
}

async function handleCleaningCommand(message, args) {
  if (args[0]?.toLowerCase() !== "limpar") return false;

  await cleanOwnMessages(message, args[1]);
  return true;
}// ==========================================
// ZYPhor BOT — PARTE 11/18
// BOAS-VINDAS E TERMOS
// ==========================================

function buildWelcomeConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Boas-vindas",
    "Configure as mensagens enviadas quando alguém entrar."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Status:** ${settings.welcome.enabled ? "Ativado" : "Desativado"}`,
      `**Canal:** ${settings.welcome.channel ? `<#${settings.welcome.channel}>` : "Não configurado"}`,
      `**Cargo automático:** ${settings.welcome.autorole ? `<@&${settings.welcome.autorole}>` : "Nenhum"}`,
      `**Mensagem:** ${settings.welcome.message}`
    ].join("\n")
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_welcome_channel")
    .setPlaceholder("Selecionar canal de boas-vindas")
    .setChannelTypes(ChannelType.GuildText);

  const role = new RoleSelectMenuBuilder()
    .setCustomId("zy_welcome_role")
    .setPlaceholder("Selecionar cargo automático")
    .setMinValues(0)
    .setMaxValues(1);

  const row1 = new ActionRowBuilder().addComponents(channel);
  const row2 = new ActionRowBuilder().addComponents(role);

  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_welcome_toggle", "Ativar / Desativar"),
    createGrayButton("zy_welcome_message", "Editar mensagem"),
    createGrayButton("zy_welcome_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3);

  return container;
}

function buildTermsConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Termos do servidor",
    "Configure a aceitação dos termos."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Status:** ${settings.terms.enabled ? "Ativado" : "Desativado"}`,
      `**Canal:** ${settings.terms.channel ? `<#${settings.terms.channel}>` : "Não configurado"}`,
      `**Cargo após aceitar:** ${settings.terms.role ? `<@&${settings.terms.role}>` : "Não configurado"}`,
      `**Título:** ${settings.terms.title}`,
      `**Descrição:** ${settings.terms.description}`
    ].join("\n")
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_terms_channel")
    .setPlaceholder("Selecionar canal dos termos")
    .setChannelTypes(ChannelType.GuildText);

  const role = new RoleSelectMenuBuilder()
    .setCustomId("zy_terms_role")
    .setPlaceholder("Selecionar cargo após aceitar")
    .setMinValues(1)
    .setMaxValues(1);

  const row1 = new ActionRowBuilder().addComponents(channel);
  const row2 = new ActionRowBuilder().addComponents(role);

  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_terms_toggle", "Ativar / Desativar"),
    createGrayButton("zy_terms_publish", "Publicar termos"),
    createGrayButton("zy_terms_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3);

  return container;
}

async function handleWelcomeTermsInteraction(interaction) {
  if (!interaction.guild) return false;

  const settings = getGuildData(interaction.guild.id);

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para alterar estas configurações.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId === "zy_welcome_channel") {
      settings.welcome.channel = interaction.values[0];
    } else if (interaction.customId === "zy_terms_channel") {
      settings.terms.channel = interaction.values[0];
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    const panel = interaction.customId.startsWith("zy_welcome")
      ? buildWelcomeConfigPanel(interaction.guild)
      : buildTermsConfigPanel(interaction.guild);

    await interaction.update({ components: [panel] });
    return true;
  }

  if (interaction.isRoleSelectMenu()) {
    if (interaction.customId === "zy_welcome_role") {
      settings.welcome.autorole = interaction.values[0] || null;
    } else if (interaction.customId === "zy_terms_role") {
      settings.terms.role = interaction.values[0] || null;
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    const panel = interaction.customId.startsWith("zy_welcome")
      ? buildWelcomeConfigPanel(interaction.guild)
      : buildTermsConfigPanel(interaction.guild);

    await interaction.update({ components: [panel] });
    return true;
  }

  if (interaction.isButton()) {
    const id = interaction.customId;

    if (id === "zy_welcome_toggle") {
      settings.welcome.enabled = !settings.welcome.enabled;
    } else if (id === "zy_terms_toggle") {
      settings.terms.enabled = !settings.terms.enabled;
    } else if (id === "zy_welcome_back" || id === "zy_terms_back") {
      const panel = buildConfigMenu(interaction.guild);

      await interaction.update({
        components: [panel.container, panel.row]
      });

      return true;
    } else if (id === "zy_terms_publish") {
      await publishTerms(interaction.guild);

      await interaction.reply({
        content: "Painel de termos publicado.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    } else if (id === "zy_welcome_message") {
      const modal = new ModalBuilder()
        .setCustomId("zy_welcome_message_modal")
        .setTitle("Mensagem de boas-vindas");

      const input = new TextInputBuilder()
        .setCustomId("welcome_message")
        .setLabel("Use {user} e {server}")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1000)
        .setValue(settings.welcome.message);

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);
      return true;
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    const panel = id.startsWith("zy_welcome")
      ? buildWelcomeConfigPanel(interaction.guild)
      : buildTermsConfigPanel(interaction.guild);

    await interaction.update({ components: [panel] });
    return true;
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === "zy_welcome_message_modal"
  ) {
    settings.welcome.message =
      interaction.fields.getTextInputValue("welcome_message");

    saveGuildData(interaction.guild.id);

    await interaction.reply({
      content: "Mensagem de boas-vindas atualizada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}

async function publishTerms(guild) {
  const settings = getGuildData(guild.id);

  if (!settings.terms.enabled) {
    throw new Error("Os termos estão desativados.");
  }

  if (!settings.terms.channel || !settings.terms.role) {
    throw new Error("Configure o canal e o cargo dos termos.");
  }

  const channel = await guild.channels.fetch(
    settings.terms.channel
  ).catch(() => null);

  if (!channel?.isTextBased()) {
    throw new Error("Canal de termos não encontrado.");
  }

  const container = createContainer(
    settings.terms.title,
    settings.terms.description
  );

  addSeparator(container);

  const row = new ActionRowBuilder().addComponents(
    createGrayButton(
      "zy_terms_accept",
      "Aceitar termos",
      "✅"
    )
  );

  container.addActionRowComponents(row);

  return sendV2(channel, container);
}

async function handleTermsAcceptance(interaction) {
  if (interaction.customId !== "zy_terms_accept") return false;
  if (!interaction.guild) return true;

  const settings = getGuildData(interaction.guild.id);
  const roleId = settings.terms.role;

  if (!settings.terms.enabled || !roleId) {
    await interaction.reply({
      content: "A aceitação dos termos não está configurada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const role = await interaction.guild.roles.fetch(roleId).catch(() => null);

  if (!role) {
    await interaction.reply({
      content: "O cargo configurado não foi encontrado.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  await interaction.member.roles.add(role).catch(async () => {
    await interaction.reply({
      content: "Não consegui entregar o cargo. Verifique minha hierarquia de cargos.",
      flags: MessageFlags.Ephemeral
    });
  });

  if (!interaction.replied) {
    await interaction.reply({
      content: "Termos aceitos. Seu cargo foi atualizado.",
      flags: MessageFlags.Ephemeral
    });
  }

  return true;
}

async function handleGuildMemberWelcome(member) {
  const settings = getGuildData(member.guild.id);

  if (!settings.welcome.enabled) return;

  if (settings.welcome.autorole) {
    const role = await member.guild.roles.fetch(
      settings.welcome.autorole
    ).catch(() => null);

    if (role) {
      await member.roles.add(role).catch(() => {});
    }
  }

  if (!settings.welcome.channel) return;

  const channel = await member.guild.channels.fetch(
    settings.welcome.channel
  ).catch(() => null);

  if (!channel?.isTextBased()) return;

  const message = settings.welcome.message
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name);

  const container = createContainer(
    "Novo membro!",
    message
  );

  await sendV2(channel, container, {
    allowedMentions: {
      users: [member.id]
    }
  }).catch(() => {});
}// ==========================================
// ZYPhor BOT — PARTE 12/18
// SISTEMA DE ANÚNCIOS
// ==========================================

function buildAnnouncementsConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Anúncios",
    "Escolha o canal em que os anúncios serão publicados."
  );

  addSeparator(container);

  addText(
    container,
    `**Canal configurado:** ${
      settings.announcements.channel
        ? `<#${settings.announcements.channel}>`
        : "Não configurado"
    }\n\nUse o comando \`z.anunciar título | descrição | imagem-opcional\` para publicar.`
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_announcement_channel")
    .setPlaceholder("Selecionar canal de anúncios")
    .setChannelTypes(ChannelType.GuildText);

  const row1 = new ActionRowBuilder().addComponents(channel);

  const row2 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_announcement_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2);

  return container;
}

async function handleAnnouncementsConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar anúncios.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId !== "zy_announcement_channel") {
      return false;
    }

    const settings = getGuildData(interaction.guild.id);

    settings.announcements.channel = interaction.values[0];

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [
        buildAnnouncementsConfigPanel(interaction.guild)
      ]
    });

    return true;
  }

  if (
    interaction.isButton() &&
    interaction.customId === "zy_announcement_back"
  ) {
    const panel = buildConfigMenu(interaction.guild);

    await interaction.update({
      components: [panel.container, panel.row]
    });

    return true;
  }

  return false;
}

async function publishAnnouncement(message, args) {
  if (!message.guild) return;

  if (!canManageGuild(message.member)) {
    await message.reply(
      "Você não tem permissão para publicar anúncios."
    );

    return;
  }

  const settings = getGuildData(message.guild.id);

  if (!settings.announcements.channel) {
    await message.reply(
      "Configure primeiro o canal de anúncios em /config."
    );

    return;
  }

  const channel = await message.guild.channels.fetch(
    settings.announcements.channel
  ).catch(() => null);

  if (!channel?.isTextBased()) {
    await message.reply(
      "O canal de anúncios não foi encontrado."
    );

    return;
  }

  const raw = args.join(" ");
  const sections = raw.split("|").map(value => value.trim());

  const title = sections[0];
  const description = sections[1];
  const imageUrl = sections[2] || null;

  if (!title || !description) {
    await message.reply(
      "Use: `z.anunciar título | descrição | imagem-opcional`"
    );

    return;
  }

  if (imageUrl && !isValidHttpUrl(imageUrl)) {
    await message.reply(
      "A URL da imagem precisa começar com http:// ou https://."
    );

    return;
  }

  const container = createContainer(
    title.slice(0, 150),
    description.slice(0, 3500)
  );

  if (imageUrl) {
    const gallery = new MediaGalleryBuilder()
      .addItems(
        new MediaGalleryItemBuilder()
          .setURL(imageUrl)
      );

    container.addMediaGalleryComponents(gallery);
  }

  addSeparator(container);

  addText(
    container,
    `Publicado por **${message.author.username}**`
  );

  await sendV2(channel, container);

  await message.reply(
    "Anúncio publicado com sucesso."
  );
}

async function handleAnnouncementCommand(message, args) {
  if (args[0]?.toLowerCase() !== "anunciar") {
    return false;
  }

  await publishAnnouncement(message, args.slice(1));

  return true;
                                                }// ==========================================
// ZYPhor BOT — PARTE 13/18
// CONFIGURAÇÃO DO ZYPHOR IG
// ==========================================

function buildIGConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "ZYPhor IG",
    "Configure o feed de publicações do servidor."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Status:** ${settings.ig.enabled ? "Ativado" : "Desativado"}`,
      `**Canal do feed:** ${settings.ig.channel ? `<#${settings.ig.channel}>` : "Não configurado"}`,
      `**Webhook:** ${settings.ig.webhookId ? "Configurado" : "Será criado ao configurar o feed"}`,
      `**Publicações:** ${Object.keys(settings.ig.posts).length}`,
      `**Emoji de curtida:** ${settings.ig.emojis.like}`,
      `**Emoji de comentário:** ${settings.ig.emojis.comment}`
    ].join("\n")
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_ig_channel")
    .setPlaceholder("Selecionar canal do feed")
    .setChannelTypes(ChannelType.GuildText);

  const row1 = new ActionRowBuilder().addComponents(channel);

  const row2 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_ig_toggle", "Ativar / Desativar"),
    createGrayButton("zy_ig_emojis", "Editar emojis"),
    createGrayButton("zy_ig_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2);

  return container;
}

async function handleIGConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar o IG.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const settings = getGuildData(interaction.guild.id);

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId !== "zy_ig_channel") {
      return false;
    }

    settings.ig.channel = interaction.values[0];
    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildIGConfigPanel(interaction.guild)]
    });

    return true;
  }

  if (interaction.isButton()) {
    if (interaction.customId === "zy_ig_toggle") {
      settings.ig.enabled = !settings.ig.enabled;

      saveGuildData(interaction.guild.id);

      await interaction.update({
        components: [buildIGConfigPanel(interaction.guild)]
      });

      return true;
    }

    if (interaction.customId === "zy_ig_back") {
      const panel = buildConfigMenu(interaction.guild);

      await interaction.update({
        components: [panel.container, panel.row]
      });

      return true;
    }

    if (interaction.customId === "zy_ig_emojis") {
      const modal = new ModalBuilder()
        .setCustomId("zy_ig_emojis_modal")
        .setTitle("Emojis do ZYPhor IG");

      const like = new TextInputBuilder()
        .setCustomId("ig_like")
        .setLabel("Emoji de curtida")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
        .setValue(settings.ig.emojis.like);

      const comment = new TextInputBuilder()
        .setCustomId("ig_comment")
        .setLabel("Emoji de comentário")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
        .setValue(settings.ig.emojis.comment);

      const list = new TextInputBuilder()
        .setCustomId("ig_list")
        .setLabel("Emoji de interações")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
        .setValue(settings.ig.emojis.list);

      const remove = new TextInputBuilder()
        .setCustomId("ig_delete")
        .setLabel("Emoji de apagar")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(100)
        .setValue(settings.ig.emojis.delete);

      modal.addComponents(
        new ActionRowBuilder().addComponents(like),
        new ActionRowBuilder().addComponents(comment),
        new ActionRowBuilder().addComponents(list),
        new ActionRowBuilder().addComponents(remove)
      );

      await interaction.showModal(modal);

      return true;
    }
  }

  if (
    interaction.isModalSubmit() &&
    interaction.customId === "zy_ig_emojis_modal"
  ) {
    settings.ig.emojis.like =
      interaction.fields.getTextInputValue("ig_like");

    settings.ig.emojis.comment =
      interaction.fields.getTextInputValue("ig_comment");

    settings.ig.emojis.list =
      interaction.fields.getTextInputValue("ig_list");

    settings.ig.emojis.delete =
      interaction.fields.getTextInputValue("ig_delete");

    saveGuildData(interaction.guild.id);

    await interaction.reply({
      content: "Emojis do IG atualizados.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}// ==========================================
// ZYPhor BOT — PARTE 14/18
// PUBLICAÇÕES E INTERAÇÕES DO IG
// ==========================================

const IG_COOLDOWN = 5 * 60 * 1000;

function createIGPostPanel(post) {
  const container = createContainer(
    "Sua publicação foi enviada!",
    [
      `**Servidor:** ${post.guildName}`,
      `**Publicação:** ${post.id}`,
      "",
      "Use os controles abaixo para gerenciar sua publicação."
    ].join("\n")
  );

  const row = new ActionRowBuilder().addComponents(
    createGrayButton("zy_ig_dm_edit", "Editar descrição"),
    createGrayButton("zy_ig_dm_likes", "Ver curtidas"),
    createGrayButton("zy_ig_dm_delete", "Apagar publicação")
  );

  container.addActionRowComponents(row);

  return container;
}

async function getIGWebhook(guild, settings) {
  if (!settings.ig.webhookId || !settings.ig.webhookToken) {
    const channel = await guild.channels.fetch(
      settings.ig.channel
    ).catch(() => null);

    if (!channel?.isTextBased()) {
      throw new Error("Canal do IG não encontrado.");
    }

    const webhook = await channel.createWebhook({
      name: "ZYPhor IG"
    });

    settings.ig.webhookId = webhook.id;
    settings.ig.webhookToken = webhook.token;

    saveGuildData(guild.id);

    return webhook;
  }

  return client.fetchWebhook(
    settings.ig.webhookId,
    { token: settings.ig.webhookToken }
  );
}

async function publishIGPost(message) {
  const guild = message.guild;
  const settings = getGuildData(guild.id);

  if (!settings.ig.enabled || !settings.ig.channel) return false;
  if (message.channel.id !== settings.ig.channel) return false;

  const attachments = [...message.attachments.values()]
    .filter(file => {
      const type = file.contentType || "";

      return type.startsWith("image/") ||
        type.startsWith("video/");
    })
    .slice(0, 4);

  if (!attachments.length) return false;

  const lastPost = settings.ig.cooldowns[message.author.id] || 0;

  if (Date.now() - lastPost < IG_COOLDOWN) {
    await message.reply(
      "Você precisa aguardar 5 minutos antes de publicar novamente."
    ).catch(() => {});

    return true;
  }

  let webhook;

  try {
    webhook = await getIGWebhook(guild, settings);
  } catch (error) {
    console.error("Erro ao criar webhook do IG:", error);

    await message.reply(
      "Não consegui preparar o feed. Verifique minha permissão Gerenciar Webhooks."
    ).catch(() => {});

    return true;
  }

  const postId = `${Date.now()}_${message.author.id}`;

  const files = attachments.map(file => file.url);

  const sent = await webhook.send({
    content: `<@${message.author.id}>\n${message.content || "Nova publicação"}`,
    username: message.member?.displayName || message.author.username,
    avatarURL: message.author.displayAvatarURL(),
    files,
    allowedMentions: {
      users: [message.author.id],
      parse: []
    },
    wait: true
  }).catch(error => {
    console.error("Erro ao publicar no IG:", error);
    return null;
  });

  if (!sent) {
    await message.reply(
      "Não consegui publicar sua mídia."
    ).catch(() => {});

    return true;
  }

  settings.ig.posts[postId] = {
    id: postId,
    guildId: guild.id,
    guildName: guild.name,
    messageId: sent.id,
    channelId: settings.ig.channel,
    authorId: message.author.id,
    description: message.content || "",
    likes: [],
    comments: [],
    createdAt: Date.now()
  };

  settings.ig.cooldowns[message.author.id] = Date.now();

  saveGuildData(guild.id);

  await message.delete().catch(() => {});

  const dmPanel = createIGPostPanel(
    settings.ig.posts[postId]
  );

  await sendV2(message.author, dmPanel).catch(() => {});

  return true;
}

function findIGPost(postId) {
  for (const [guildId, settings] of Object.entries(data.guilds)) {
    const post = settings.ig?.posts?.[postId];

    if (post) {
      return {
        guildId,
        settings,
        post
      };
    }
  }

  return null;
}

async function handleIGButton(interaction) {
  const id = interaction.customId;

  if (id === "zy_ig_dm_edit") {
    const userPosts = [];

    for (const settings of Object.values(data.guilds)) {
      for (const post of Object.values(settings.ig.posts)) {
        if (post.authorId === interaction.user.id) {
          userPosts.push(post);
        }
      }
    }

    if (!userPosts.length) {
      await interaction.reply({
        content: "Você não possui publicações registradas.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    const options = userPosts.slice(-25).map(post => ({
      label: `Publicação ${post.id.slice(0, 20)}`,
      value: post.id,
      description: "Editar descrição"
    }));

    const menu = createSelectRow(
      "zy_ig_edit_select",
      "Escolha a publicação",
      options
    );

    await interaction.reply({
      content: "Escolha qual publicação deseja editar.",
      components: [menu],
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (id === "zy_ig_dm_likes") {
    const userPosts = [];

    for (const settings of Object.values(data.guilds)) {
      for (const post of Object.values(settings.ig.posts)) {
        if (post.authorId === interaction.user.id) {
          userPosts.push(post);
        }
      }
    }

    const latest = userPosts[userPosts.length - 1];

    if (!latest) {
      await interaction.reply({
        content: "Nenhuma publicação encontrada.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    await interaction.reply({
      content: `Sua publicação possui **${latest.likes.length} curtida(s)**.`,
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (id === "zy_ig_dm_delete") {
    const userPosts = [];

    for (const settings of Object.values(data.guilds)) {
      for (const post of Object.values(settings.ig.posts)) {
        if (post.authorId === interaction.user.id) {
          userPosts.push(post);
        }
      }
    }

    const latest = userPosts[userPosts.length - 1];

    if (!latest) {
      await interaction.reply({
        content: "Nenhuma publicação encontrada.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    const found = findIGPost(latest.id);

    if (found) {
      await deleteIGPost(found.guildId, found.post, interaction.user.id);
    }

    await interaction.reply({
      content: "Solicitação de exclusão processada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}

async function deleteIGPost(guildId, post, requesterId) {
  const settings = getGuildData(guildId);

  const guild = await client.guilds.fetch(guildId).catch(() => null);

  if (!guild) return false;

  if (requesterId !== post.authorId && requesterId !== guild.ownerId) {
    return false;
  }

  try {
    const webhook = await client.fetchWebhook(
      settings.ig.webhookId,
      { token: settings.ig.webhookToken }
    );

    await webhook.deleteMessage(post.messageId);
  } catch (error) {
    console.error("Erro ao apagar publicação:", error);
  }

  delete settings.ig.posts[post.id];

  saveGuildData(guildId);

  return true;
}

async function handleIGSelect(interaction) {
  if (
    !interaction.isStringSelectMenu() ||
    interaction.customId !== "zy_ig_edit_select"
  ) {
    return false;
  }

  const postId = interaction.values[0];
  const found = findIGPost(postId);

  if (!found || found.post.authorId !== interaction.user.id) {
    await interaction.reply({
      content: "Essa publicação não pertence a você.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const modal = new ModalBuilder()
    .setCustomId(`zy_ig_edit_modal:${postId}`)
    .setTitle("Editar publicação");

  const input = new TextInputBuilder()
    .setCustomId("ig_description")
    .setLabel("Nova descrição")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(1500)
    .setValue(found.post.description || " ");

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  await interaction.showModal(modal);

  return true;
}

async function handleIGModal(interaction) {
  if (!interaction.customId.startsWith("zy_ig_edit_modal:")) {
    return false;
  }

  const postId = interaction.customId.split(":")[1];
  const found = findIGPost(postId);

  if (!found || found.post.authorId !== interaction.user.id) {
    await interaction.reply({
      content: "Você não pode editar essa publicação.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const description =
    interaction.fields.getTextInputValue("ig_description");

  found.post.description = description;

  const settings = found.settings;

  try {
    const webhook = await client.fetchWebhook(
      settings.ig.webhookId,
      { token: settings.ig.webhookToken }
    );

    await webhook.editMessage(found.post.messageId, {
      content: `<@${found.post.authorId}>\n${description}`,
      allowedMentions: {
        users: [found.post.authorId],
        parse: []
      }
    });
  } catch (error) {
    console.error("Erro ao editar publicação:", error);
  }

  saveData();

  await interaction.reply({
    content: "Descrição atualizada.",
    flags: MessageFlags.Ephemeral
  });

  return true;
}// ==========================================
// ZYPhor BOT — PARTE 15/18
// SEGURANÇA E LOGS
// ==========================================

function buildSecurityConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Proteção do servidor",
    "Configure os sistemas de segurança."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Anti-link:** ${settings.security.antiLink ? "Ativado" : "Desativado"}`,
      `**Anti-flood:** ${settings.security.antiFlood ? "Ativado" : "Desativado"}`,
      `**Anti-spam:** ${settings.security.antiSpam ? "Ativado" : "Desativado"}`,
      `**Honeypot:** ${settings.security.honeypot.enabled ? "Ativado" : "Desativado"}`,
      `**Canal honeypot:** ${settings.security.honeypot.channel ? `<#${settings.security.honeypot.channel}>` : "Não configurado"}`,
      `**Ação:** ${settings.security.honeypot.action}`
    ].join("\n")
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_honeypot_channel")
    .setPlaceholder("Selecionar canal honeypot")
    .setChannelTypes(ChannelType.GuildText);

  const row1 = new ActionRowBuilder().addComponents(channel);

  const row2 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_sec_link", "Anti-link"),
    createGrayButton("zy_sec_flood", "Anti-flood"),
    createGrayButton("zy_sec_spam", "Anti-spam")
  );

  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_sec_honeypot", "Honeypot"),
    createGrayButton("zy_sec_action", "Alterar punição"),
    createGrayButton("zy_security_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3);

  return container;
}

function buildLogsConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Registros do servidor",
    "Escolha o tipo de registro e o canal que receberá os eventos."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Exclusão de mensagens:** ${settings.logs.messageDelete ? `<#${settings.logs.messageDelete}>` : "Desativado"}`,
      `**Edição de mensagens:** ${settings.logs.messageEdit ? `<#${settings.logs.messageEdit}>` : "Desativado"}`,
      `**Entradas:** ${settings.logs.memberJoin ? `<#${settings.logs.memberJoin}>` : "Desativado"}`,
      `**Saídas:** ${settings.logs.memberLeave ? `<#${settings.logs.memberLeave}>` : "Desativado"}`,
      `**Moderação:** ${settings.logs.moderation ? `<#${settings.logs.moderation}>` : "Desativado"}`,
      `**Tickets:** ${settings.logs.tickets ? `<#${settings.logs.tickets}>` : "Desativado"}`,
      `**Segurança:** ${settings.logs.security ? `<#${settings.logs.security}>` : "Desativado"}`,
      `**Configurações:** ${settings.logs.config ? `<#${settings.logs.config}>` : "Desativado"}`
    ].join("\n")
  );

  const typeMenu = new StringSelectMenuBuilder()
    .setCustomId("zy_logs_type")
    .setPlaceholder("Escolher tipo de registro")
    .addOptions(
      { label: "Mensagens excluídas", value: "messageDelete" },
      { label: "Mensagens editadas", value: "messageEdit" },
      { label: "Entradas", value: "memberJoin" },
      { label: "Saídas", value: "memberLeave" },
      { label: "Moderação", value: "moderation" },
      { label: "Tickets", value: "tickets" },
      { label: "Segurança", value: "security" },
      { label: "Configurações", value: "config" }
    );

  const channelMenu = new ChannelSelectMenuBuilder()
    .setCustomId("zy_logs_channel")
    .setPlaceholder("Selecionar canal de registros")
    .setChannelTypes(ChannelType.GuildText);

  const row1 = new ActionRowBuilder().addComponents(typeMenu);
  const row2 = new ActionRowBuilder().addComponents(channelMenu);
  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_logs_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3);

  return container;
}

async function handleSecurityConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar a segurança.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const settings = getGuildData(interaction.guild.id);

  if (interaction.isChannelSelectMenu()) {
    if (interaction.customId !== "zy_honeypot_channel") {
      return false;
    }

    settings.security.honeypot.channel = interaction.values[0];

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildSecurityConfigPanel(interaction.guild)]
    });

    return true;
  }

  if (!interaction.isButton()) return false;

  const id = interaction.customId;

  const toggles = {
    zy_sec_link: "antiLink",
    zy_sec_flood: "antiFlood",
    zy_sec_spam: "antiSpam"
  };

  if (toggles[id]) {
    const key = toggles[id];

    settings.security[key] = !settings.security[key];
  } else if (id === "zy_sec_honeypot") {
    settings.security.honeypot.enabled =
      !settings.security.honeypot.enabled;
  } else if (id === "zy_sec_action") {
    const actions = ["timeout", "kick", "ban"];
    const current = actions.indexOf(
      settings.security.honeypot.action
    );

    settings.security.honeypot.action =
      actions[(current + 1) % actions.length];
  } else if (id === "zy_security_back") {
    const panel = buildConfigMenu(interaction.guild);

    await interaction.update({
      components: [panel.container, panel.row]
    });

    return true;
  } else {
    return false;
  }

  saveGuildData(interaction.guild.id);

  await interaction.update({
    components: [buildSecurityConfigPanel(interaction.guild)]
  });

  return true;
}

let securityMessageCache = new Map();

async function sendConfiguredLog(guild, type, description) {
  const settings = getGuildData(guild.id);

  const channelId =
    settings.logs[type] ||
    (type === "moderation" ? settings.moderation.logChannel : null);

  if (!channelId) return;

  const channel = await guild.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) return;

  const container = createContainer(
    "Registro — ZYPhor Bot",
    description
  );

  await sendV2(channel, container).catch(() => {});
}

async function handleLogsConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar os registros.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const settings = getGuildData(interaction.guild.id);

  if (
    interaction.isStringSelectMenu() &&
    interaction.customId === "zy_logs_type"
  ) {
    settings._selectedLogType = interaction.values[0];

    saveGuildData(interaction.guild.id);

    await interaction.reply({
      content: "Tipo de registro selecionado. Agora escolha o canal.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (
    interaction.isChannelSelectMenu() &&
    interaction.customId === "zy_logs_channel"
  ) {
    const type = settings._selectedLogType;

    if (!type || !Object.prototype.hasOwnProperty.call(settings.logs, type)) {
      await interaction.reply({
        content: "Escolha primeiro o tipo de registro.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    settings.logs[type] = interaction.values[0];

    delete settings._selectedLogType;

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildLogsConfigPanel(interaction.guild)]
    }).catch(async () => {
      await interaction.reply({
        content: "Canal de registros atualizado.",
        flags: MessageFlags.Ephemeral
      });
    });

    return true;
  }

  if (
    interaction.isButton() &&
    interaction.customId === "zy_logs_back"
  ) {
    const panel = buildConfigMenu(interaction.guild);

    await interaction.update({
      components: [panel.container, panel.row]
    });

    return true;
  }

  return false;
}

async function handleSecurityMessage(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);
  const security = settings.security;

  if (isGloballyBlacklisted(message.author.id)) return;

  if (
    security.honeypot.enabled &&
    security.honeypot.channel === message.channel.id
  ) {
    if (!canManageGuild(message.member)) {
      await message.delete().catch(() => {});

      const member = message.member;

      if (security.honeypot.action === "ban") {
        await member.ban({
          reason: "Honeypot: mensagem enviada no canal protegido."
        }).catch(() => {});
      } else if (security.honeypot.action === "kick") {
        await member.kick(
          "Honeypot: mensagem enviada no canal protegido."
        ).catch(() => {});
      } else {
        await member.timeout(
          7 * 24 * 60 * 60 * 1000,
          "Honeypot: mensagem enviada no canal protegido."
        ).catch(() => {});
      }

      await sendConfiguredLog(
        message.guild,
        "security",
        `**Honeypot acionado**\nMembro: <@${member.id}>\nAção: ${security.honeypot.action}`
      );

      return;
    }
  }

  if (security.antiLink) {
    const linkPattern = /(https?:\/\/|discord\.gg\/|www\.)/i;

    if (linkPattern.test(message.content)) {
      await message.delete().catch(() => {});

      await message.author.send(
        `Uma mensagem sua foi removida em **${message.guild.name}** por conter um link não permitido.`
      ).catch(() => {});

      await sendConfiguredLog(
        message.guild,
        "security",
        `**Anti-link:** mensagem removida de <@${message.author.id}> em ${message.channel}.`
      );

      return;
    }
  }

  if (security.antiFlood || security.antiSpam) {
    const now = Date.now();
    const key = `${message.guild.id}:${message.author.id}`;

    const previous = securityMessageCache.get(key) || [];

    const recent = previous.filter(
      timestamp => now - timestamp < 6000
    );

    recent.push(now);
    securityMessageCache.set(key, recent);

    const floodDetected = security.antiFlood && recent.length >= 5;
    const spamDetected = security.antiSpam && recent.length >= 8;

    if (floodDetected || spamDetected) {
      await message.delete().catch(() => {});

      await sendConfiguredLog(
        message.guild,
        "security",
        `**Proteção anti-spam/flood:** mensagem removida de <@${message.author.id}>.`
      );
    }
  }

  const blockedWord = securityBlockedWord(
    message.content,
    settings.moderation.blockedWords
  );

  if (blockedWord) {
    await message.delete().catch(() => {});

    await sendConfiguredLog(
      message.guild,
      "security",
      `**Palavra bloqueada:** <@${message.author.id}> enviou uma mensagem com uma palavra configurada como proibida.`
    );
  }
}

function securityBlockedWord(content, words) {
  if (!Array.isArray(words)) return null;

  const normalized = String(content || "").toLowerCase();

  return words.find(word =>
    normalized.includes(String(word).toLowerCase())
  ) || null;
}

async function handleMessageLogs(message) {
  if (!message.guild || message.author.bot) return;

  await sendConfiguredLog(
    message.guild,
    "messageDelete",
    `Mensagem excluída de <@${message.author.id}> em ${message.channel}.`
  );
}

async function handleMessageEditLogs(oldMessage, newMessage) {
  if (!newMessage.guild || newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return;

  await sendConfiguredLog(
    newMessage.guild,
    "messageEdit",
    `Mensagem editada por <@${newMessage.author.id}> em ${newMessage.channel}.\n**Antes:** ${(oldMessage.content || "Indisponível").slice(0, 800)}\n**Depois:** ${(newMessage.content || "Indisponível").slice(0, 800)}`
  );
}// ==========================================
// ZYPhor BOT — PARTE 16/18
// MODERAÇÃO E DMs DE PUNIÇÃO
// ==========================================

function buildModerationConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Moderação",
    "Configure os registros e as mensagens privadas de punição."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Canal de logs:** ${settings.moderation.logChannel ? `<#${settings.moderation.logChannel}>` : "Não configurado"}`,
      `**Imagem da DM:** ${settings.moderation.dmImageUrl ? "Configurada" : "Sem imagem"}`,
      `**Link de recurso:** ${settings.moderation.appealUrl || "Não configurado"}`,
      `**Palavras bloqueadas:** ${settings.moderation.blockedWords.length}`
    ].join("\n")
  );

  const channel = new ChannelSelectMenuBuilder()
    .setCustomId("zy_mod_log_channel")
    .setPlaceholder("Selecionar canal de logs")
    .setChannelTypes(ChannelType.GuildText);

  const row1 = new ActionRowBuilder().addComponents(channel);

  const row2 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_mod_image", "Imagem da punição"),
    createGrayButton("zy_mod_appeal", "Link de recurso"),
    createGrayButton("zy_mod_words", "Palavras bloqueadas")
  );

  const row3 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_mod_back", "Voltar")
  );

  container.addActionRowComponents(row1, row2, row3);

  return container;
}

async function handleModerationConfigInteraction(interaction) {
  if (!interaction.guild) return false;

  if (!canManageGuild(interaction.member)) {
    await interaction.reply({
      content: "Você não tem permissão para configurar a moderação.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const settings = getGuildData(interaction.guild.id);

  if (
    interaction.isChannelSelectMenu() &&
    interaction.customId === "zy_mod_log_channel"
  ) {
    settings.moderation.logChannel = interaction.values[0];

    saveGuildData(interaction.guild.id);

    await interaction.update({
      components: [buildModerationConfigPanel(interaction.guild)]
    });

    return true;
  }

  if (interaction.isButton()) {
    const id = interaction.customId;

    if (id === "zy_mod_back") {
      const panel = buildConfigMenu(interaction.guild);

      await interaction.update({
        components: [panel.container, panel.row]
      });

      return true;
    }

    const modal = new ModalBuilder();

    if (id === "zy_mod_image") {
      modal
        .setCustomId("zy_mod_image_modal")
        .setTitle("Imagem opcional da punição");

      const input = new TextInputBuilder()
        .setCustomId("mod_image_url")
        .setLabel("URL da imagem (vazio para remover)")
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(500)
        .setValue(settings.moderation.dmImageUrl || "");

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);

      return true;
    }

    if (id === "zy_mod_appeal") {
      modal
        .setCustomId("zy_mod_appeal_modal")
        .setTitle("Link de recurso");

      const input = new TextInputBuilder()
        .setCustomId("mod_appeal_url")
        .setLabel("URL do canal/site de recurso (vazio para remover)")
        .setStyle(TextInputStyle.Short)
        .setRequired(false)
        .setMaxLength(500)
        .setValue(settings.moderation.appealUrl || "");

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);

      return true;
    }

    if (id === "zy_mod_words") {
      modal
        .setCustomId("zy_mod_words_modal")
        .setTitle("Palavras bloqueadas");

      const input = new TextInputBuilder()
        .setCustomId("mod_words")
        .setLabel("Uma palavra por linha")
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(false)
        .setMaxLength(1500)
        .setValue(settings.moderation.blockedWords.join("\n"));

      modal.addComponents(
        new ActionRowBuilder().addComponents(input)
      );

      await interaction.showModal(modal);

      return true;
    }
  }

  if (interaction.isModalSubmit()) {
    if (interaction.customId === "zy_mod_image_modal") {
      const value = interaction.fields.getTextInputValue(
        "mod_image_url"
      ).trim();

      if (value && !isValidHttpUrl(value)) {
        await interaction.reply({
          content: "A imagem precisa ter uma URL HTTP ou HTTPS válida.",
          flags: MessageFlags.Ephemeral
        });

        return true;
      }

      settings.moderation.dmImageUrl = value || null;
    } else if (interaction.customId === "zy_mod_appeal_modal") {
      const value = interaction.fields.getTextInputValue(
        "mod_appeal_url"
      ).trim();

      if (value && !isValidHttpUrl(value)) {
        await interaction.reply({
          content: "O link precisa ser uma URL HTTP ou HTTPS válida.",
          flags: MessageFlags.Ephemeral
        });

        return true;
      }

      settings.moderation.appealUrl = value || null;
    } else if (interaction.customId === "zy_mod_words_modal") {
      const value = interaction.fields.getTextInputValue(
        "mod_words"
      );

      settings.moderation.blockedWords = value
        .split("\n")
        .map(word => word.trim())
        .filter(Boolean)
        .slice(0, 100);
    } else {
      return false;
    }

    saveGuildData(interaction.guild.id);

    await interaction.reply({
      content: "Configuração de moderação atualizada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}

async function sendModerationDM(user, guild, action, reason) {
  const settings = getGuildData(guild.id);

  const container = createContainer(
    "Aviso de moderação",
    [
      `**Servidor:** ${guild.name}`,
      `**Ação:** ${action}`,
      `**Motivo:** ${reason || "Não informado"}`,
      "",
      settings.moderation.appealUrl
        ? `**Recurso:** ${settings.moderation.appealUrl}`
        : "**Recurso:** Não foi configurado um link de recurso.",
      "",
      `**Suporte:** https://discord.gg/ABUc7zh2AG`,
      `**Comunidade:** https://discord.gg/7NMvAFPNgD`
    ].join("\n")
  );

  if (settings.moderation.dmImageUrl) {
    try {
      const gallery = new MediaGalleryBuilder()
        .addItems(
          new MediaGalleryItemBuilder()
            .setURL(settings.moderation.dmImageUrl)
        );

      container.addMediaGalleryComponents(gallery);
    } catch (error) {
      console.error("Erro ao preparar imagem da punição:", error);
    }
  }

  try {
    await sendV2(user, container);
    return true;
  } catch {
    return false;
  }
}

async function recordPunishment(guild, moderator, target, action, reason) {
  const settings = getGuildData(guild.id);

  settings.moderation.punishmentHistory.push({
    moderatorId: moderator.id,
    targetId: target.id,
    action,
    reason: reason || "Não informado",
    createdAt: Date.now()
  });

  if (settings.moderation.punishmentHistory.length > 500) {
    settings.moderation.punishmentHistory.shift();
  }

  saveGuildData(guild.id);

  await sendConfiguredLog(
    guild,
    "moderation",
    [
      `**Ação:** ${action}`,
      `**Moderador:** <@${moderator.id}>`,
      `**Membro:** <@${target.id}>`,
      `**Motivo:** ${reason || "Não informado"}`
    ].join("\n")
  );
}

async function handleModerationCommand(message, args) {
  if (!message.guild || !message.member) return false;

  const command = (args[0] || "").toLowerCase();

  const supported = [
    "ban",
    "kick",
    "timeout",
    "untimeout",
    "warn",
    "warnings",
    "clearwarns"
  ];

  if (!supported.includes(command)) return false;

  if (!canManageModeration(message.member)) {
    await message.reply("Você não tem permissão para usar a moderação.");
    return true;
  }

  const target = await getMemberFromMessage(
    message,
    args[1]
  );

  if (!target) {
    await message.reply("Não encontrei esse membro. Informe uma menção ou ID válido.");
    return true;
  }

  if (target.id === message.author.id) {
    await message.reply("Você não pode aplicar essa ação em si mesmo.");
    return true;
  }

  if (isMainOwner(target.id) || target.id === message.guild.ownerId) {
    await message.reply("Esse membro está protegido contra moderação por este comando.");
    return true;
  }

  if (command === "warnings") {
    const settings = getGuildData(message.guild.id);
    const warnings = settings.moderation.warnings[target.id] || [];

    await message.reply(
      `**Avisos de ${target.user.username}:**\n` +
      (warnings.length
        ? warnings.map((item, index) =>
          `${index + 1}. ${item.reason} — <t:${Math.floor(item.createdAt / 1000)}:R>`
        ).join("\n")
        : "Nenhum aviso registrado.")
    );

    return true;
  }

  if (command === "clearwarns") {
    const settings = getGuildData(message.guild.id);

    delete settings.moderation.warnings[target.id];

    saveGuildData(message.guild.id);

    await message.reply("Avisos removidos.");

    return true;
  }

  if (!canBotModerate(target)) {
    await message.reply("Não consigo moderar esse membro. Verifique minha hierarquia de cargos.");
    return true;
  }

  const reason = args.slice(command === "timeout" ? 3 : 2)
    .join(" ") || "Não informado";

  if (command === "warn") {
    const settings = getGuildData(message.guild.id);

    if (!settings.moderation.warnings[target.id]) {
      settings.moderation.warnings[target.id] = [];
    }

    settings.moderation.warnings[target.id].push({
      moderatorId: message.author.id,
      reason,
      createdAt: Date.now()
    });

    saveGuildData(message.guild.id);

    await sendModerationDM(
      target.user,
      message.guild,
      "Aviso",
      reason
    );

    await recordPunishment(
      message.guild,
      message.author,
      target.user,
      "Aviso",
      reason
    );

    await message.reply(`Aviso registrado para ${target.user.tag}.`);

    return true;
  }

  if (command === "ban") {
    await sendModerationDM(
      target.user,
      message.guild,
      "Banimento",
      reason
    );

    await target.ban({ reason });

    await recordPunishment(
      message.guild,
      message.author,
      target.user,
      "Banimento",
      reason
    );

    await message.reply(`${target.user.tag} foi banido.`);

    return true;
  }

  if (command === "kick") {
    await sendModerationDM(
      target.user,
      message.guild,
      "Expulsão",
      reason
    );

    await target.kick(reason);

    await recordPunishment(
      message.guild,
      message.author,
      target.user,
      "Expulsão",
      reason
    );

    await message.reply(`${target.user.tag} foi expulso.`);

    return true;
  }

  if (command === "timeout") {
    const minutes = Number.parseInt(args[2], 10);

    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 40320) {
      await message.reply("Informe a duração em minutos, entre 1 e 40320.");
      return true;
    }

    await sendModerationDM(
      target.user,
      message.guild,
      `Timeout de ${minutes} minuto(s)`,
      reason
    );

    await target.timeout(minutes * 60 * 1000, reason);

    await recordPunishment(
      message.guild,
      message.author,
      target.user,
      `Timeout de ${minutes} minuto(s)`,
      reason
    );

    await message.reply(`${target.user.tag} recebeu timeout.`);

    return true;
  }

  if (command === "untimeout") {
    await target.timeout(null, "Timeout removido pela equipe.");

    await recordPunishment(
      message.guild,
      message.author,
      target.user,
      "Remoção de timeout",
      "Removido pela equipe."
    );

    await message.reply(`Timeout removido de ${target.user.tag}.`);

    return true;
  }

  return true;
      }// ==========================================
// ZYPhor BOT — PARTE 17/18
// EVENTOS E ROTEAMENTO
// ==========================================

async function handleTicketAI(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);
  const ticket = settings.tickets.openTickets[message.channel.id];

  if (!ticket || ticket.status !== "open") return;
  if (!settings.ai.ticketAI || ticket.claimedBy) return;
  if (isGloballyBlacklisted(message.author.id)) return;

  // O bot só responde dentro do ticket ao solicitante.
  if (message.author.id !== ticket.userId) return;

  if (isOnAICooldown(`ticket:${message.author.id}`, 8)) return;

  await message.channel.sendTyping().catch(() => {});

  const answer = await askAI(
    `A pessoa está em um ticket de suporte no servidor ${message.guild.name}.\n` +
    `Ajude com a dúvida, sem afirmar que executou ações administrativas.\n\n` +
    message.content
  );

  await message.reply({
    content: answer,
    allowedMentions: {
      repliedUser: false
    }
  }).catch(() => {});
}

async function handleDMMessage(message) {
  if (message.author.bot) return;
  if (message.guild) return;

  const content = message.content.trim();
  const lower = content.toLowerCase();

  if (lower === "z.ajuda" || lower === "z.help" || lower === "z.ayuda") {
    const container = createContainer(
      "ZYPhor AI — Ajuda",
      [
        "`z.conversar` — iniciar conversa com a IA.",
        "`z.stop` — parar a conversa.",
        "`z.ajuda` — mostrar esta ajuda.",
        "",
        "Envie uma mensagem depois de iniciar a conversa."
      ].join("\n")
    );

    await sendV2(message.author, container).catch(() => {});

    return;
  }

  if (lower === "z.conversar") {
    data.dmSessions[message.author.id] = {
      enabled: true,
      history: []
    };

    saveData();

    await message.reply(
      "Conversa com a ZYPhor AI iniciada. Envie sua mensagem. Use `z.stop` para encerrar."
    ).catch(() => {});

    return;
  }

  if (lower === "z.stop") {
    delete data.dmSessions[message.author.id];

    saveData();

    await message.reply(
      "Conversa encerrada."
    ).catch(() => {});

    return;
  }

  const session = data.dmSessions[message.author.id];

  if (!session?.enabled) return;
  if (isGloballyBlacklisted(message.author.id)) return;

  if (isOnAICooldown(`dm:${message.author.id}`, 5)) return;

  session.history = Array.isArray(session.history)
    ? session.history
    : [];

  await message.channel.sendTyping().catch(() => {});

  const answer = await askAI(content, {
    history: session.history
  });

  session.history.push({
    role: "user",
    content
  });

  session.history.push({
    role: "assistant",
    content: answer
  });

  session.history = session.history.slice(-10);

  saveData();

  await message.reply(answer).catch(() => {});
}

async function handlePrefixMessage(message) {
  if (!message.guild || message.author.bot) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content
    .slice(PREFIX.length)
    .trim()
    .split(/\s+/);

  const command = (args.shift() || "").toLowerCase();

  if (!command) return;

  if (isGloballyBlacklisted(message.author.id)) {
    await message.reply("Sua conta não pode utilizar os comandos deste bot.");
    return;
  }

  if (command === "painel") {
    if (!isMainOwner(message.author.id)) {
      await message.reply("Este painel é exclusivo do proprietário global.");
      return;
    }

    await showGlobalPanel(message);
    return;
  }

  if (command === "blacklist") {
    if (!isMainOwner(message.author.id)) {
      await message.reply("Comando exclusivo do proprietário global.");
      return;
    }

    const action = (args[0] || "").toLowerCase();
    const userId = args[1];

    if (action === "list") {
      await message.reply(
        data.global.blacklist.length
          ? `**Blacklist global:**\n${data.global.blacklist.map(id => `• ${id}`).join("\n")}`
          : "A blacklist global está vazia."
      );

      return;
    }

    if (!userId || !/^\d{17,20}$/.test(userId)) {
      await message.reply("Use `z.blacklist add ID` ou `z.blacklist remove ID`.");
      return;
    }

    if (action === "add") {
      addGlobalBlacklist(userId);
      await message.reply("ID adicionado à blacklist global.");
      return;
    }

    if (action === "remove") {
      removeGlobalBlacklist(userId);
      await message.reply("ID removido da blacklist global.");
      return;
    }

    await message.reply("Use `z.blacklist add ID`, `remove ID` ou `list`.");
    return;
  }

  if (command === "limpar") {
    await handleCleaningCommand(message, ["limpar", ...args]);
    return;
  }

  if (command === "anunciar") {
    await handleAnnouncementCommand(message, ["anunciar", ...args]);
    return;
  }

  const moderationHandled = await handleModerationCommand(
    message,
    [command, ...args]
  );

  if (moderationHandled) return;

  if (command === "ajuda") {
    const container = createContainer(
      "ZYPhor Bot — Comandos",
      [
        "`z.ban @membro motivo`",
        "`z.kick @membro motivo`",
        "`z.timeout @membro minutos motivo`",
        "`z.untimeout @membro`",
        "`z.warn @membro motivo`",
        "`z.warnings @membro`",
        "`z.clearwarns @membro`",
        "`z.limpar quantidade`",
        "`z.anunciar título | descrição | imagem-opcional`",
        "`z.painel` — painel global do proprietário."
      ].join("\n")
    );

    await sendV2(message.channel, container);

    return;
  }
}

async function routeInteraction(interaction) {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "config") {
        await handleConfigCommand(interaction);
      }

      return;
    }

    if (interaction.isButton()) {
      const id = interaction.customId;

      if (id === "zy_ticket_open") {
        await createTicket(interaction);
        return;
      }

      if (id === "zy_ticket_claim") {
        await claimTicket(interaction);
        return;
      }

      if (id === "zy_ticket_close") {
        await closeTicket(interaction);
        return;
      }

      if (id === "zy_terms_accept") {
        await handleTermsAcceptance(interaction);
        return;
      }

      if (id.startsWith("zy_ig_dm_")) {
        await handleIGButton(interaction);
        return;
      }

      if (id.startsWith("zy_global_")) {
        await handleGlobalPanelInteraction(interaction);
        return;
      }
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "zy_config_nav") {
        await handleConfigNavigation(interaction);
        return;
      }

      if (interaction.customId === "zy_ig_edit_select") {
        await handleIGSelect(interaction);
        return;
      }

      if (interaction.customId.startsWith("zy_global_")) {
        await handleGlobalPanelInteraction(interaction);
        return;
      }
    }

    if (
      interaction.isChannelSelectMenu() ||
      interaction.isRoleSelectMenu()
    ) {
      const handlers = [
        handleAIConfigInteraction,
        handleTicketConfigInteraction,
        handleWelcomeTermsInteraction,
        handleAnnouncementsConfigInteraction,
        handleIGConfigInteraction,
        handleSecurityConfigInteraction,
        handleLogsConfigInteraction,
        handleModerationConfigInteraction
      ];

      for (const handler of handlers) {
        if (await handler(interaction)) return;
      }
    }

    if (interaction.isButton()) {
      const handlers = [
        handleAIConfigInteraction,
        handleTicketConfigInteraction,
        handleWelcomeTermsInteraction,
        handleAnnouncementsConfigInteraction,
        handleIGConfigInteraction,
        handleSecurityConfigInteraction,
        handleLogsConfigInteraction,
        handleModerationConfigInteraction
      ];

      for (const handler of handlers) {
        if (await handler(interaction)) return;
      }
    }

    if (interaction.isModalSubmit()) {
      const handlers = [
        handleWelcomeTermsInteraction,
        handleIGConfigInteraction,
        handleIGModal,
        handleModerationConfigInteraction
      ];

      for (const handler of handlers) {
        if (await handler(interaction)) return;
      }
    }

  } catch (error) {
    console.error("Erro ao processar interação:", error);

    const response = {
      content: "Ocorreu um erro ao executar essa ação. Verifique as permissões e tente novamente.",
      flags: MessageFlags.Ephemeral
    };

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
}

client.on("interactionCreate", routeInteraction);

client.on("messageCreate", async message => {
  try {
    if (message.author.bot) return;

    if (!message.guild) {
      await handleDMMessage(message);
      return;
    }

    await handleSecurityMessage(message);

    if (message.deleted) return;

    await publishIGPost(message);

    await handleTicketAI(message);

    await handleAIMessage(message);

    await handlePrefixMessage(message);

  } catch (error) {
    console.error("Erro no evento messageCreate:", error);
  }
});

client.on("messageDelete", async message => {
  try {
    if (message.partial) {
      message = await message.fetch().catch(() => null);
    }

    if (message) {
      await handleMessageLogs(message);
    }
  } catch (error) {
    console.error("Erro em messageDelete:", error);
  }
});

client.on("messageUpdate", async (oldMessage, newMessage) => {
  try {
    if (oldMessage.partial) {
      oldMessage = await oldMessage.fetch().catch(() => oldMessage);
    }

    if (newMessage.partial) {
      newMessage = await newMessage.fetch().catch(() => null);
    }

    if (newMessage) {
      await handleMessageEditLogs(oldMessage, newMessage);
    }
  } catch (error) {
    console.error("Erro em messageUpdate:", error);
  }
});

client.on("guildMemberAdd", async member => {
  await handleGuildMemberWelcome(member);

  await sendConfiguredLog(
    member.guild,
    "memberJoin",
    `**Entrada:** ${member.user.tag} (<@${member.id}>)`
  );
});

client.on("guildMemberRemove", async member => {
  await sendConfiguredLog(
    member.guild,
    "memberLeave",
    `**Saída:** ${member.user.tag} (${member.id})`
  );
});// ==========================================
// ZYPhor BOT — PARTE 18/18
// PAINEL GLOBAL E INICIALIZAÇÃO
// ==========================================

const globalPanelSelections = new Map();

const STATUS_MESSAGES = [
  "Melhorando seu servidor",
  "Protegendo sua comunidade",
  "Cuidando do seu servidor"
];

function buildGlobalPanel() {
  const container = createContainer(
    "ZYPhor Bot — Painel Global",
    "Área exclusiva do proprietário global."
  );

  addSeparator(container);

  addText(
    container,
    [
      `**Servidores:** ${client.guilds.cache.size}`,
      `**Usuários aproximados:** ${client.guilds.cache.reduce((total, guild) => total + (guild.memberCount || 0), 0)}`,
      `**Blacklist global:** ${data.global.blacklist.length}`,
      `**Status automático:** ${data.global.statusEnabled ? "Ativado" : "Desativado"}`,
      `**Versão:** 4.0.0`
    ].join("\n")
  );

  const row1 = new ActionRowBuilder().addComponents(
    createGrayButton("zy_global_servers", "Ver servidores"),
    createGrayButton("zy_global_blacklist", "Blacklist"),
    createGrayButton("zy_global_status", "Status")
  );

  container.addActionRowComponents(row1);

  return container;
}

async function showGlobalPanel(message) {
  if (!isMainOwner(message.author.id)) return;

  await sendV2(
    message.channel,
    buildGlobalPanel()
  );
}

async function showGlobalServers(interaction) {
  const guilds = [...client.guilds.cache.values()]
    .sort((a, b) => a.name.localeCompare(b.name));

  if (!guilds.length) {
    await interaction.reply({
      content: "O bot não está em nenhum servidor.",
      flags: MessageFlags.Ephemeral
    });

    return;
  }

  const options = guilds.slice(0, 25).map(guild => ({
    label: guild.name.slice(0, 100),
    value: guild.id,
    description: `Membros: ${guild.memberCount || 0}`
  }));

  const menu = new StringSelectMenuBuilder()
    .setCustomId("zy_global_server_select")
    .setPlaceholder("Escolher servidor")
    .addOptions(options);

  const container = createContainer(
    "Servidores conectados",
    `Mostrando ${options.length} de ${guilds.length} servidor(es).`
  );

  const row = new ActionRowBuilder().addComponents(menu);

  container.addActionRowComponents(row);

  await interaction.reply({
    components: [container],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}

async function showGlobalBlacklist(interaction) {
  const container = createContainer(
    "Blacklist global",
    data.global.blacklist.length
      ? data.global.blacklist.map(id => `• ${id}`).join("\n").slice(0, 3500)
      : "A blacklist global está vazia."
  );

  const row = new ActionRowBuilder().addComponents(
    createGrayButton("zy_global_blacklist_add", "Adicionar ID"),
    createGrayButton("zy_global_blacklist_remove", "Remover ID")
  );

  container.addActionRowComponents(row);

  await interaction.reply({
    components: [container],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}

async function showGlobalStatus(interaction) {
  const container = createContainer(
    "Status do bot",
    [
      `**Rotação automática:** ${data.global.statusEnabled ? "Ativada" : "Desativada"}`,
      `**Frase atual:** ${STATUS_MESSAGES[data.global.statusIndex] || STATUS_MESSAGES[0]}`
    ].join("\n")
  );

  const row = new ActionRowBuilder().addComponents(
    createGrayButton("zy_global_status_toggle", "Ativar / Desativar rotação"),
    createGrayButton("zy_global_status_next", "Próxima frase")
  );

  container.addActionRowComponents(row);

  await interaction.reply({
    components: [container],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}

async function handleGlobalPanelInteraction(interaction) {
  if (!isMainOwner(interaction.user.id)) {
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Acesso negado. Painel exclusivo do proprietário global.",
        flags: MessageFlags.Ephemeral
      });
    }

    return true;
  }

  const id = interaction.customId;

  if (id === "zy_global_servers") {
    await showGlobalServers(interaction);
    return true;
  }

  if (id === "zy_global_blacklist") {
    await showGlobalBlacklist(interaction);
    return true;
  }

  if (id === "zy_global_status") {
    await showGlobalStatus(interaction);
    return true;
  }

  if (id === "zy_global_blacklist_add" || id === "zy_global_blacklist_remove") {
    const modal = new ModalBuilder()
      .setCustomId(id === "zy_global_blacklist_add"
        ? "zy_global_blacklist_add_modal"
        : "zy_global_blacklist_remove_modal")
      .setTitle(id === "zy_global_blacklist_add"
        ? "Adicionar à blacklist"
        : "Remover da blacklist");

    const input = new TextInputBuilder()
      .setCustomId("global_user_id")
      .setLabel("ID da conta")
      .setStyle(TextInputStyle.Short)
      .setRequired(true)
      .setMinLength(17)
      .setMaxLength(20);

    modal.addComponents(
      new ActionRowBuilder().addComponents(input)
    );

    await interaction.showModal(modal);
    return true;
  }

  if (id === "zy_global_status_toggle") {
    data.global.statusEnabled = !data.global.statusEnabled;
    saveData();

    await interaction.update({
      components: [buildGlobalPanel()]
    }).catch(() => {});

    await interaction.followUp({
      content: `Rotação automática ${data.global.statusEnabled ? "ativada" : "desativada"}.`,
      flags: MessageFlags.Ephemeral
    }).catch(() => {});

    return true;
  }

  if (id === "zy_global_status_next") {
    data.global.statusIndex =
      (data.global.statusIndex + 1) % STATUS_MESSAGES.length;

    saveData();

    await applyBotStatus();

    await interaction.reply({
      content: "Frase de status alterada.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (
    interaction.isStringSelectMenu() &&
    id === "zy_global_server_select"
  ) {
    const guildId = interaction.values[0];
    const guild = client.guilds.cache.get(guildId);

    if (!guild) {
      await interaction.reply({
        content: "Esse servidor não está mais disponível.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    globalPanelSelections.set(interaction.user.id, guildId);

    const container = createContainer(
      "Gerenciar servidor",
      [
        `**Servidor:** ${guild.name}`,
        `**ID:** ${guild.id}`,
        `**Membros:** ${guild.memberCount || 0}`,
        "",
        "Confirme antes de retirar o bot deste servidor."
      ].join("\n")
    );

    const row = new ActionRowBuilder().addComponents(
      createGrayButton("zy_global_leave_confirm", "Retirar bot"),
      createGrayButton("zy_global_leave_cancel", "Cancelar")
    );

    container.addActionRowComponents(row);

    await interaction.update({
      components: [container]
    });

    return true;
  }

  if (id === "zy_global_leave_cancel") {
    globalPanelSelections.delete(interaction.user.id);

    await interaction.update({
      components: [buildGlobalPanel()]
    });

    return true;
  }

  if (id === "zy_global_leave_confirm") {
    const guildId = globalPanelSelections.get(interaction.user.id);
    const guild = guildId
      ? client.guilds.cache.get(guildId)
      : null;

    if (!guild) {
      await interaction.reply({
        content: "Servidor não encontrado.",
        flags: MessageFlags.Ephemeral
      });

      return true;
    }

    globalPanelSelections.delete(interaction.user.id);

    await interaction.update({
      components: [
        createContainer(
          "Servidor removido",
          `O bot está saindo de **${guild.name}**.`
        )
      ]
    });

    await guild.leave().catch(error => {
      console.error("Erro ao sair do servidor:", error);
    });

    return true;
  }

  return false;
}

async function handleGlobalModal(interaction) {
  if (!interaction.customId.startsWith("zy_global_blacklist_")) {
    return false;
  }

  if (!isMainOwner(interaction.user.id)) {
    await interaction.reply({
      content: "Acesso negado.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  const userId = interaction.fields
    .getTextInputValue("global_user_id")
    .trim();

  if (!/^\d{17,20}$/.test(userId)) {
    await interaction.reply({
      content: "ID inválido.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (interaction.customId === "zy_global_blacklist_add_modal") {
    addGlobalBlacklist(userId);

    await interaction.reply({
      content: "ID adicionado à blacklist global.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  if (interaction.customId === "zy_global_blacklist_remove_modal") {
    removeGlobalBlacklist(userId);

    await interaction.reply({
      content: "ID removido da blacklist global.",
      flags: MessageFlags.Ephemeral
    });

    return true;
  }

  return false;
}

// Atualização do roteador para os modais globais.
const previousInteractionRouter = routeInteraction;

client.removeAllListeners("interactionCreate");

client.on("interactionCreate", async interaction => {
  try {
    if (
      interaction.isModalSubmit() &&
      interaction.customId.startsWith("zy_global_blacklist_")
    ) {
      await handleGlobalModal(interaction);
      return;
    }

    await previousInteractionRouter(interaction);
  } catch (error) {
    console.error("Erro no roteador global:", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não consegui concluir essa ação.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

async function applyBotStatus() {
  if (!client.user) return;

  if (!data.global.statusEnabled) {
    client.user.setPresence({
      status: "online",
      activities: []
    });

    return;
  }

  const phrase =
    STATUS_MESSAGES[data.global.statusIndex] || STATUS_MESSAGES[0];

  client.user.setPresence({
    status: "online",
    activities: [
      {
        name: phrase,
        type: ActivityType.Streaming,
        url: "https://www.twitch.tv/discord"
      }
    ]
  });
}

client.once("ready", async () => {
  console.log("================================");
  console.log(`${BOT_NAME} conectado!`);
  console.log(`Usuário: ${client.user.tag}`);
  console.log(`Servidores: ${client.guilds.cache.size}`);
  console.log("================================");

  try {
    await client.application.commands.set([
      configCommand
    ]);

    console.log("Comando /config registrado.");
  } catch (error) {
    console.error("Erro ao registrar /config:", error);
  }

  await applyBotStatus();

  setInterval(async () => {
    if (!data.global.statusEnabled) return;

    data.global.statusIndex =
      (data.global.statusIndex + 1) % STATUS_MESSAGES.length;

    saveData();

    await applyBotStatus();
  }, 60 * 1000);
});

client.on("guildCreate", () => {
  console.log(`Novo servidor. Total: ${client.guilds.cache.size}`);
});

client.on("guildDelete", () => {
  console.log(`Servidor removido. Total: ${client.guilds.cache.size}`);
});

if (!DISCORD_TOKEN) {
  console.error("ERRO: configure DISCORD_TOKEN na hospedagem.");
} else {
  client.login(DISCORD_TOKEN).catch(error => {
    console.error("Falha ao conectar o bot:", error);
  });
}
