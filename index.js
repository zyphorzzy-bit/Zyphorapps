
// ==========================================
// INÍCIO DA PARTE 1/18
// ZYPhor BOT — BASE PRINCIPAL
// ==========================================

const {
  Client,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  ChannelType,
  ActivityType,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  SlashCommandBuilder
} = require("discord.js");

const Groq = require("groq-sdk");
const fs = require("node:fs");
const path = require("node:path");

const PREFIX = "z!";
const OWNER_ID = "1533306874513068093";

const SUPPORT_LINK = "https://discord.gg/ABUc7zh2AG";
const COMMUNITY_LINK = "https://discord.gg/7NMvAFPNgD";
const FRIENDSHIP_LINK = "https://discord.gg/PcaDqw5J";

const DATA_PATH = path.join(__dirname, "data.json");

const TOKEN = process.env.DISCORD_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const AI_SETTINGS = {
  model: "openai/gpt-oss-120b",
  maxTokens: 900,
  temperature: 0.7,
  cooldown: 5000
};

const EMOJI = {
  ativado: "<:ativado:1566094070969933924>",
  desativado: "<:desativado:1566094072622358694>",
  brazil: "<:4291brazil:1566094058601062541>",
  unitedStates: "<:9724unitedstates:1566094060924571871>",
  like: "<:like:1552007813709172766>",
  lixo: "<:lixo:1552009637170253894>",
  instagram: "<:instagram:1552009638487138427>",
  coracao: "<:coracao:1552010611393700011>",
  link: "<:link:1552009621999452160>",
  posse: "<:posse:1552007807535153262>",
  digitar: "<:digitar:1550347102662434857>",
  comentario: "<:comentario:1552009642081788016>",
  config: "<:config:1552010601688080457>",
  regras: "<:regras:1552508768259014656>",
  documento: "<:documento:1552009636251566130>",
  alerta: "<:alerta:1552010624513482823>",
  pendente: "<:pendente:1550347089332932668>",
  online: "<:online:1552007801017204736>",
  protegido: "<:protegido:1550347097318883360>",
  vazio: "<:vazio:1552010603764256939>",
  aceito: "<:aceito:1552508777943539843>",
  procurar: "<:procurar:1550347098858332192>",
  alertaAnimado: "<a:alerta:1552007804569653360>",
  ban: "<:ban:1552761935945277472>",
  republica: "<:republica:1552763007258333255>"
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildModeration
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User
  ]
});

const groq = GROQ_API_KEY
  ? new Groq({ apiKey: GROQ_API_KEY })
  : null;

const AI_HISTORY = new Map();
const AI_COOLDOWNS = new Map();
const SPAM_TRACKER = new Map();
const CLEANING_LOCKS = new Set();

let statusTimer = null;
let statusIndex = 0;
let readyOnce = false;
let shuttingDown = false;

const STATUS_MESSAGES = [
  "Melhorando seu servidor",
  "Protegendo sua comunidade",
  "Cuidando do seu servidor"
];

const GENERAL_AI_PROMPT =
  "Você é Maia, assistente virtual do ZYPhor Bot. " +
  "Converse de forma natural, educada, acolhedora e útil. " +
  "Você não é uma pessoa real e nunca deve fingir ser humana. " +
  "Responda no idioma utilizado pela pessoa. " +
  "Não envie links sem que sejam relevantes para o assunto.";

const ADMIN_AI_PROMPT =
  "Você é Maia, assistente administrativa do ZYPhor Bot. " +
  "Ajude administradores a entender configurações e sugira melhorias. " +
  "Não afirme que alterou configurações sem que uma ação real tenha sido executada. " +
  "Nunca revele dados privados ou controles globais.";

const FRIENDSHIP_DM_RULE =
  "O link pessoal de amizade só pode ser oferecido em conversa privada " +
  "quando a pessoa demonstrar interesse em adicionar o criador como amigo. " +
  "Nunca divulgue esse link em canais públicos.";

const LINK_CONTEXT =
  "Comunidade: " + COMMUNITY_LINK + "\n" +
  "Suporte: " + SUPPORT_LINK + "\n" +
  "Amizade pessoal (somente PV): " + FRIENDSHIP_LINK;

// ==========================================
// FIM DA PARTE 1/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 2/18
// SISTEMA DE DADOS — data.json
// ==========================================

function createDefaultData() {
  return {
    version: 6,
    global: {
      maintenance: false,
      blacklist: [],
      statusMode: "auto",
      statusText: "Melhorando seu servidor",
      blacklistLogChannelId: null
    },
    guilds: {},
    users: {}
  };
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      const initialData = createDefaultData();
      fs.writeFileSync(
        DATA_PATH,
        JSON.stringify(initialData, null, 2),
        "utf8"
      );
      return initialData;
    }

    const raw = fs.readFileSync(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);

    if (!parsed.global) parsed.global = {};
    if (!parsed.guilds) parsed.guilds = {};
    if (!parsed.users) parsed.users = {};

    const defaults = createDefaultData();

    parsed.version = 6;
    parsed.global = {
      ...defaults.global,
      ...parsed.global
    };

    return parsed;
  } catch (error) {
    console.error("[ZYPhor] Erro ao carregar data.json:", error);

    throw new Error(
      "Não foi possível carregar data.json. Corrija o arquivo antes de iniciar."
    );
  }
}

let data = loadData();

function saveData() {
  try {
    const temporaryPath = DATA_PATH + ".tmp";

    fs.writeFileSync(
      temporaryPath,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    fs.renameSync(temporaryPath, DATA_PATH);
    return true;
  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar data.json:", error);
    return false;
  }
}

function getGuildData(guildId) {
  if (!data.guilds[guildId]) {
    data.guilds[guildId] = {
      ai: {
        enabled: true,
        memberChannelId: null,
        adminChannelId: null,
        mentionsOnly: true,
        ticketAI: true
      },

      tickets: {
        enabled: false,
        panelChannelId: null,
        categoryId: null,
        supportRoleIds: [],
        supportUserIds: [],
        logsChannelId: null,
        title: "Central de atendimento",
        description: "Abra um ticket para receber ajuda.",
        imageUrl: null
      },

      permissions: {
        adminRoleIds: [],
        adminUserIds: [],
        leaderRoleIds: [],
        staffRoleIds: [],
        supportRoleIds: [],
        supportUserIds: []
      },

      logs: {
        messageDelete: null,
        messageEdit: null,
        memberJoin: null,
        memberLeave: null,
        moderation: null,
        tickets: null,
        security: null,
        blacklist: null,
        config: null
      },

      moderation: {
        dmBan: true,
        dmKick: true,
        dmTimeout: true,
        dmWarn: true,
        appealLink: null,
        banImageUrl: null,
        kickImageUrl: null,
        timeoutImageUrl: null,
        warnImageUrl: null
      },

      security: {
        enabled: true,
        blockedWords: [],
        wordLogChannelId: null,
        wordAction: "warn"
      },

      welcome: {
        enabled: false,
        channelId: null,
        title: "Bem-vindo(a)!",
        description: "Seja bem-vindo(a), {user}!",
        imageUrl: null
      },

      terms: {
        enabled: false,
        channelId: null,
        roleId: null,
        text: "Leia e aceite os termos do servidor."
      },

      announcements: {
        channelId: null
      },

      cleaning: {
        panelChannelId: null
      }
    };

    saveData();
  }

  const gd = data.guilds[guildId];

  // Compatibilidade com configurações criadas em versões anteriores.
  gd.ai ??= {};
  gd.tickets ??= {};
  gd.permissions ??= {};
  gd.logs ??= {};
  gd.moderation ??= {};
  gd.security ??= {};
  gd.welcome ??= {};
  gd.terms ??= {};
  gd.announcements ??= {};
  gd.cleaning ??= {};

  return gd;
}

// ==========================================
// FIM DA PARTE 2/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 3/18
// PERMISSÕES E BLACKLIST GLOBAL
// ==========================================

function isOwner(userId) {
  return userId === OWNER_ID;
}

function isBlacklisted(userId) {
  return data.global.blacklist.some(
    entry => String(entry.userId || entry) === String(userId)
  );
}

function addGlobalBlacklist(userId, reason, executorId) {
  if (!isOwner(executorId)) {
    return { success: false, message: "Somente o owner pode fazer isso." };
  }

  if (isBlacklisted(userId)) {
    return { success: false, message: "Esse usuário já está na blacklist." };
  }

  data.global.blacklist.push({
    userId: String(userId),
    reason: String(reason || "Sem motivo informado"),
    executorId: String(executorId),
    createdAt: Date.now()
  });

  saveData();

  return { success: true, message: "Usuário adicionado à blacklist." };
}

function removeGlobalBlacklist(userId, executorId) {
  if (!isOwner(executorId)) {
    return { success: false, message: "Somente o owner pode fazer isso." };
  }

  const before = data.global.blacklist.length;

  data.global.blacklist = data.global.blacklist.filter(
    entry => String(entry.userId || entry) !== String(userId)
  );

  if (before === data.global.blacklist.length) {
    return { success: false, message: "Usuário não encontrado na blacklist." };
  }

  saveData();

  return { success: true, message: "Usuário removido da blacklist." };
}

function isServerManager(member) {
  if (!member || !member.guild) return false;

  if (isOwner(member.id)) return true;

  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return true;
  }

  const gd = getGuildData(member.guild.id);
  const permissions = gd.permissions;

  if (permissions.adminUserIds.includes(member.id)) {
    return true;
  }

  return permissions.adminRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function isStaff(member) {
  if (!member || !member.guild) return false;
  if (isServerManager(member)) return true;

  const gd = getGuildData(member.guild.id);

  return gd.permissions.staffRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function isStaffLeader(member) {
  if (!member || !member.guild) return false;
  if (isServerManager(member)) return true;

  const gd = getGuildData(member.guild.id);

  return gd.permissions.leaderRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function isSupport(member) {
  if (!member || !member.guild) return false;
  if (isServerManager(member)) return true;

  const gd = getGuildData(member.guild.id);

  const hasRole = gd.permissions.supportRoleIds.some(roleId =>
    member.roles.cache.has(roleId)
  );

  const hasUserAccess =
    gd.permissions.supportUserIds.includes(member.id);

  return hasRole || hasUserAccess;
}

function canManageBotConfig(member) {
  return isServerManager(member);
}

function isBotOwnerInteraction(interaction) {
  return isOwner(interaction.user.id);
}

function denyConfigAccess(interaction) {
  return interaction.reply({
    content: "⛔ Você não tem permissão para configurar o ZYPhor neste servidor.",
    ephemeral: true,
    allowedMentions: { parse: [] }
  });
}

function getMemberMention(userId) {
  return `<@${userId}>`;
}

function getChannelMention(channelId) {
  return channelId ? `<#${channelId}>` : "Não configurado";
}

// ==========================================
// FIM DA PARTE 3/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 4/18
// SISTEMA DE MENSAGENS E PAINÉIS
// ==========================================

function makeEmbed(title, description, color = 0x292929) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description || " ")
    .setTimestamp();
}

function makeButton(customId, label, style = ButtonStyle.Secondary, emoji) {
  const button = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(style);

  if (emoji) button.setEmoji(emoji);

  return button;
}

function makeChannelSelect(customId, placeholder, channelTypes = []) {
  const select = new ChannelSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .setMinValues(1)
    .setMaxValues(1);

  if (channelTypes.length) {
    select.addChannelTypes(...channelTypes);
  }

  return select;
}

function makeRoleSelect(customId, placeholder) {
  return new RoleSelectMenuBuilder()
    .setCustomId(customId)
    .setPlaceholder(placeholder)
    .setMinValues(1)
    .setMaxValues(1);
}

async function safeReply(interaction, options) {
  try {
    if (interaction.replied || interaction.deferred) {
      return await interaction.followUp(options);
    }

    return await interaction.reply(options);
  } catch (error) {
    console.error("[ZYPhor] Erro ao responder interação:", error);
    return null;
  }
}

async function safeUpdate(interaction, options) {
  try {
    if (interaction.isMessageComponent()) {
      return await interaction.update(options);
    }

    return await safeReply(interaction, options);
  } catch (error) {
    console.error("[ZYPhor] Erro ao atualizar painel:", error);
    return null;
  }
}

async function sendLog(guild, logType, embed) {
  try {
    const gd = getGuildData(guild.id);
    const channelId = gd.logs[logType];

    if (!channelId) return false;

    const channel = await guild.channels.fetch(channelId).catch(() => null);

    if (!channel || !channel.isTextBased()) return false;

    const botMember = guild.members.me;

    if (
      botMember &&
      !channel.permissionsFor(botMember)?.has(
        PermissionsBitField.Flags.SendMessages
      )
    ) {
      return false;
    }

    await channel.send({
      embeds: [embed],
      allowedMentions: { parse: [] }
    });

    return true;
  } catch (error) {
    console.error(`[ZYPhor] Erro no log ${logType}:`, error);
    return false;
  }
}

async function sendTextLog(guild, logType, title, description) {
  const embed = makeEmbed(title, description);
  return sendLog(guild, logType, embed);
}

async function editOrSendPanel(interaction, embed, components = []) {
  try {
    const options = {
      embeds: [embed],
      components,
      allowedMentions: { parse: [] }
    };

    if (interaction.isMessageComponent()) {
      return await interaction.update(options);
    }

    return await interaction.reply({
      ...options,
      ephemeral: true
    });
  } catch (error) {
    console.error("[ZYPhor] Erro no painel:", error);
    return null;
  }
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo"
  });
}

function cleanText(value, maxLength = 1800) {
  return String(value || "")
    .replace(/@everyone/gi, "@ everyone")
    .replace(/@here/gi, "@ here")
    .slice(0, maxLength);
}

function getImageUrl(value) {
  if (!value) return null;

  try {
    const url = new URL(value);

    if (!["https:", "http:"].includes(url.protocol)) {
      return null;
    }

    return url.toString();
  } catch {
    return null;
  }
}

// ==========================================
// FIM DA PARTE 4/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 5/18
// INTELIGÊNCIA ARTIFICIAL — MAIA
// ==========================================

function getAIHistoryKey(type, id) {
  return `${type}:${id}`;
}

function isOnAICooldown(key) {
  const lastUse = AI_COOLDOWNS.get(key) || 0;

  if (Date.now() - lastUse < AI_SETTINGS.cooldown) {
    return true;
  }

  AI_COOLDOWNS.set(key, Date.now());
  return false;
}

async function generateAIReply(messages, systemPrompt = GENERAL_AI_PROMPT) {
  if (!groq) {
    throw new Error("GROQ_API_KEY não configurada.");
  }

  const response = await groq.chat.completions.create({
    model: AI_SETTINGS.model,
    messages: [
      {
        role: "system",
        content: systemPrompt
      },
      ...messages
    ],
    max_tokens: AI_SETTINGS.maxTokens,
    temperature: AI_SETTINGS.temperature
  });

  return response.choices?.[0]?.message?.content?.trim() ||
    "Não consegui formular uma resposta agora. Pode tentar novamente?";
}

async function askAI(type, id, text, systemPrompt = GENERAL_AI_PROMPT) {
  const historyKey = getAIHistoryKey(type, id);

  const history = AI_HISTORY.get(historyKey) || [];

  history.push({
    role: "user",
    content: cleanText(text, 3500)
  });

  const limitedHistory = history.slice(-12);

  const answer = await generateAIReply(
    limitedHistory,
    systemPrompt
  );

  limitedHistory.push({
    role: "assistant",
    content: answer
  });

  AI_HISTORY.set(historyKey, limitedHistory.slice(-14));

  return answer;
}

async function sendAIReply(message, answer, isPrivate = false) {
  const safeAnswer = cleanText(answer, 1900);

  if (isPrivate) {
    return message.reply({
      content: safeAnswer,
      allowedMentions: { parse: [] }
    });
  }

  return message.reply({
    content: `<@${message.author.id}> ${safeAnswer}`,
    allowedMentions: {
      users: [message.author.id],
      repliedUser: false
    }
  });
}

async function handleDMMessage(message) {
  if (!message || message.author.bot) return;
  if (isBlacklisted(message.author.id)) return;

  const key = `dm:${message.author.id}`;

  if (isOnAICooldown(key)) return;

  try {
    await message.channel.sendTyping();

    const systemPrompt =
      GENERAL_AI_PROMPT +
      "\n\n" +
      FRIENDSHIP_DM_RULE +
      "\n\n" +
      "Links oficiais para oferecer conforme o contexto:\n" +
      LINK_CONTEXT +
      "\n\n" +
      "No PV, você pode oferecer o link da comunidade para quem quiser conhecer " +
      "o servidor, o link de suporte para quem precisar de atendimento e o link " +
      "de amizade quando a pessoa quiser adicionar o criador como amigo. " +
      "Não envie todos os links automaticamente. Escolha somente o que fizer sentido.";

    const answer = await askAI(
      "dm",
      message.author.id,
      message.content,
      systemPrompt
    );

    await sendAIReply(message, answer, true);
  } catch (error) {
    console.error("[MAIA] Erro no PV:", error);

    await message.reply({
      content: "Desculpa, tive um problema para responder agora. Tenta novamente daqui a pouco.",
      allowedMentions: { parse: [] }
    }).catch(() => null);
  }
}

async function handleGuildAIMessage(message) {
  if (!message || !message.guild || message.author.bot) return;
  if (isBlacklisted(message.author.id)) return;

  const gd = getGuildData(message.guild.id);

  if (!gd.ai.enabled) return;

  const isAdminChannel =
    gd.ai.adminChannelId &&
    message.channel.id === gd.ai.adminChannelId;

  const isMemberChannel =
    gd.ai.memberChannelId &&
    message.channel.id === gd.ai.memberChannelId;

  const wasMentioned =
    client.user && message.mentions.has(client.user);

  // No canal administrativo, somente administradores autorizados.
  if (isAdminChannel) {
    if (!isServerManager(message.member)) return;

    const key = `admin:${message.guild.id}:${message.author.id}`;

    if (isOnAICooldown(key)) return;

    const content = message.content
      .replace(/<@!?\d+>/g, "")
      .trim();

    try {
      await message.channel.sendTyping();

      const answer = await askAI(
        "admin",
        `${message.guild.id}:${message.author.id}`,
        content,
        ADMIN_AI_PROMPT
      );

      await sendAIReply(message, answer);
    } catch (error) {
      console.error("[MAIA] Erro no canal administrativo:", error);
    }

    return;
  }

  // Canal exclusivo: conversa sem precisar mencionar o bot.
  if (isMemberChannel) {
    const key = `member:${message.guild.id}:${message.author.id}`;

    if (isOnAICooldown(key)) return;

    try {
      await message.channel.sendTyping();

      const answer = await askAI(
        "member",
        `${message.guild.id}:${message.author.id}`,
        message.content,
        GENERAL_AI_PROMPT
      );

      await sendAIReply(message, answer);
    } catch (error) {
      console.error("[MAIA] Erro no canal de conversa:", error);
    }

    return;
  }

  // Nos outros canais, só responde quando mencionarem o bot.
  if (!wasMentioned) return;

  const key = `mention:${message.guild.id}:${message.author.id}`;

  if (isOnAICooldown(key)) return;

  try {
    await message.channel.sendTyping();

    const content = message.content
      .replace(/<@!?\d+>/g, "")
      .trim();

    const answer = await askAI(
      "mention",
      `${message.guild.id}:${message.author.id}`,
      content || "A pessoa mencionou você. Cumprimente e pergunte como pode ajudar.",
      GENERAL_AI_PROMPT
    );

    await sendAIReply(message, answer);
  } catch (error) {
    console.error("[MAIA] Erro ao responder menção:", error);
  }
}

// ==========================================
// FIM DA PARTE 5/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 6/18
// PAINEL PRINCIPAL DE CONFIGURAÇÕES
// ==========================================

function buildConfigPanel(guild) {
  const gd = getGuildData(guild.id);

  const embed = makeEmbed(
    "ZYPhor Bot — Central de configurações",
    [
      `Servidor: **${guild.name}**`,
      "",
      `${EMOJI.config} **Inteligência artificial:** ${gd.ai.enabled ? EMOJI.ativado : EMOJI.desativado}`,
      `${EMOJI.online} **Tickets:** ${gd.tickets.enabled ? EMOJI.ativado : EMOJI.desativado}`,
      `${EMOJI.protegido} **Segurança:** ${gd.security.enabled ? EMOJI.ativado : EMOJI.desativado}`,
      "",
      "Selecione abaixo o sistema que deseja configurar."
    ].join("\n")
  );

  const row1 = new ActionRowBuilder().addComponents(
    makeButton("cfg_ai", "Inteligência artificial"),
    makeButton("cfg_tickets", "Tickets"),
    makeButton("cfg_welcome", "Boas-vindas"),
    makeButton("cfg_terms", "Termos")
  );

  const row2 = new ActionRowBuilder().addComponents(
    makeButton("cfg_security", "Segurança"),
    makeButton("cfg_moderation", "Moderação"),
    makeButton("cfg_logs", "Logs"),
    makeButton("cfg_blacklist", "Blacklist")
  );

  const row3 = new ActionRowBuilder().addComponents(
    makeButton("cfg_permissions", "Cargos e permissões"),
    makeButton("cfg_announcements", "Anúncios"),
    makeButton("cfg_cleaning", "Limpeza"),
    makeButton("cfg_refresh", "Atualizar")
  );

  return {
    embeds: [embed],
    components: [row1, row2, row3],
    allowedMentions: { parse: [] }
  };
}

async function openConfigPanel(interaction) {
  if (!interaction.guild) {
    return safeReply(interaction, {
      content: "Esse painel só pode ser aberto dentro de um servidor.",
      ephemeral: true
    });
  }

  if (!canManageBotConfig(interaction.member)) {
    return denyConfigAccess(interaction);
  }

  return safeReply(interaction, {
    ...buildConfigPanel(interaction.guild),
    ephemeral: true
  });
}

async function handleConfigNavigation(interaction) {
  if (!interaction.isButton()) return false;

  const id = interaction.customId;

  if (!id.startsWith("cfg_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const panels = {
    cfg_ai: buildAIConfigPanel,
    cfg_tickets: buildTicketConfigPanel,
    cfg_cleaning: buildCleaningConfigPanel,
    cfg_security: typeof zySecurityPanel === "function"
      ? zySecurityPanel
      : null,
    cfg_welcome: typeof buildWelcomeConfigPanel === "function"
      ? buildWelcomeConfigPanel
      : null,
    cfg_terms: typeof buildTermsConfigPanel === "function"
      ? buildTermsConfigPanel
      : null,
    cfg_announcements: typeof buildAnnouncementConfigPanel === "function"
      ? buildAnnouncementConfigPanel
      : null,
    cfg_moderation: typeof zyModerationContainer === "function"
      ? zyModerationContainer
      : null,
    cfg_logs: typeof buildLogsConfigPanel === "function"
      ? buildLogsConfigPanel
      : null,
    cfg_blacklist: typeof buildBlacklistConfigPanel === "function"
      ? buildBlacklistConfigPanel
      : null,
    cfg_permissions: typeof buildPermissionsConfigPanel === "function"
      ? buildPermissionsConfigPanel
      : null
  };

  if (id === "cfg_refresh") {
    await editOrSendPanel(
      interaction,
      buildConfigPanel(interaction.guild).embeds[0],
      buildConfigPanel(interaction.guild).components
    );
    return true;
  }

  const builder = panels[id];

  if (!builder) {
    await safeReply(interaction, {
      content: "Esse painel ainda será conectado nas próximas partes.",
      ephemeral: true
    });
    return true;
  }

  const result = builder(interaction.guild);

  if (result && typeof result.then === "function") {
    const resolved = await result;
    await safeUpdate(interaction, resolved);
  } else if (result?.embeds) {
    await safeUpdate(interaction, result);
  } else {
    await safeUpdate(interaction, {
      embeds: [result],
      components: []
    });
  }

  return true;
}

// ==========================================
// FIM DA PARTE 6/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 7/18
// CONFIGURAÇÃO DA INTELIGÊNCIA ARTIFICIAL
// ==========================================

function buildAIConfigPanel(guild) {
  const gd = getGuildData(guild.id);

  const embed = makeEmbed(
    "Maia — Configuração da IA",
    [
      `**Sistema:** ${gd.ai.enabled ? "Ativado" : "Desativado"}`,
      `**Canal de conversa:** ${getChannelMention(gd.ai.memberChannelId)}`,
      `**Canal administrativo:** ${getChannelMention(gd.ai.adminChannelId)}`,
      `**IA nos tickets:** ${gd.ai.ticketAI ? "Ativada" : "Desativada"}`,
      "",
      "No canal exclusivo, a Maia conversa sem precisar ser mencionada.",
      "Nos outros canais, ela só responde quando alguém mencionar o bot.",
      "",
      "O canal administrativo é restrito aos administradores autorizados."
    ].join("\n")
  );

  const row1 = new ActionRowBuilder().addComponents(
    makeButton(
      "ai_toggle",
      gd.ai.enabled ? "Desativar IA" : "Ativar IA"
    ),
    makeButton(
      "ai_ticket_toggle",
      gd.ai.ticketAI ? "Desativar IA nos tickets" : "Ativar IA nos tickets"
    )
  );

  const row2 = new ActionRowBuilder().addComponents(
    makeChannelSelect(
      "ai_member_channel",
      "Selecionar canal de conversa",
      [ChannelType.GuildText]
    )
  );

  const row3 = new ActionRowBuilder().addComponents(
    makeChannelSelect(
      "ai_admin_channel",
      "Selecionar canal administrativo",
      [ChannelType.GuildText]
    )
  );

  const row4 = new ActionRowBuilder().addComponents(
    makeButton("ai_member_clear", "Remover canal de conversa"),
    makeButton("ai_admin_clear", "Remover canal administrativo"),
    makeButton("ai_back", "Voltar")
  );

  return {
    embeds: [embed],
    components: [row1, row2, row3, row4],
    allowedMentions: { parse: [] }
  };
}

async function handleAIConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("ai_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const gd = getGuildData(interaction.guild.id);

  if (interaction.isButton()) {
    if (id === "ai_toggle") {
      gd.ai.enabled = !gd.ai.enabled;
    } else if (id === "ai_ticket_toggle") {
      gd.ai.ticketAI = !gd.ai.ticketAI;
    } else if (id === "ai_member_clear") {
      gd.ai.memberChannelId = null;
    } else if (id === "ai_admin_clear") {
      gd.ai.adminChannelId = null;
    } else if (id === "ai_back") {
      const panel = buildConfigPanel(interaction.guild);
      await safeUpdate(interaction, panel);
      return true;
    } else {
      return false;
    }

    saveData();

    await safeUpdate(interaction, buildAIConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isChannelSelectMenu()) {
    const channelId = interaction.values?.[0];

    if (!channelId) {
      await safeReply(interaction, {
        content: "Não consegui identificar o canal selecionado.",
        ephemeral: true
      });
      return true;
    }

    const channel = interaction.guild.channels.cache.get(channelId);

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Selecione um canal de texto válido.",
        ephemeral: true
      });
      return true;
    }

    if (id === "ai_member_channel") {
      gd.ai.memberChannelId = channelId;
    } else if (id === "ai_admin_channel") {
      gd.ai.adminChannelId = channelId;
    } else {
      return false;
    }

    saveData();

    await safeUpdate(interaction, buildAIConfigPanel(interaction.guild));
    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 7/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 8/18
// CONFIGURAÇÃO E PUBLICAÇÃO DOS TICKETS
// ==========================================

function buildTicketConfigPanel(guild) {
  const ticket = getGuildData(guild.id).tickets;

  const embed = makeEmbed(
    "ZYPhor — Configuração de tickets",
    [
      `**Sistema:** ${ticket.enabled ? "Ativado" : "Desativado"}`,
      `**Painel:** ${getChannelMention(ticket.panelChannelId)}`,
      `**Categoria:** ${ticket.categoryId ? `<#${ticket.categoryId}>` : "Não configurada"}`,
      `**Cargos de suporte:** ${ticket.supportRoleIds.map(id => `<@&${id}>`).join(", ") || "Nenhum"}`,
      `**Atendentes individuais:** ${ticket.supportUserIds.length}`,
      `**Logs:** ${getChannelMention(ticket.logsChannelId)}`,
      "",
      `**Título:** ${cleanText(ticket.title, 100)}`,
      `**Descrição:** ${cleanText(ticket.description, 300)}`,
      `**Imagem:** ${ticket.imageUrl ? "Configurada" : "Não configurada"}`
    ].join("\n")
  );

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("ticket_toggle", ticket.enabled ? "Desativar" : "Ativar"),
        makeButton("ticket_edit_text", "Editar painel"),
        makeButton("ticket_publish", "Publicar"),
        makeButton("ticket_support_user", "Gerenciar atendente"),
        makeButton("ticket_back", "Voltar")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("ticket_panel_channel", "Canal do painel", [ChannelType.GuildText])
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("ticket_category", "Categoria dos tickets", [ChannelType.GuildCategory])
      ),
      new ActionRowBuilder().addComponents(
        makeRoleSelect("ticket_support_role", "Adicionar/remover cargo de suporte")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("ticket_logs_channel", "Canal de logs", [ChannelType.GuildText])
      )
    ],
    allowedMentions: { parse: [] }
  };
}

function buildTicketPanel(guild) {
  const ticket = getGuildData(guild.id).tickets;

  const embed = makeEmbed(
    ticket.title || "Central de atendimento",
    ticket.description || "Clique abaixo para abrir um atendimento."
  );

  const image = getImageUrl(ticket.imageUrl);
  if (image) embed.setImage(image);

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("ticket_open", "Abrir ticket")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function publishTicketPanel(interaction) {
  const ticket = getGuildData(interaction.guild.id).tickets;

  if (!ticket.enabled || !ticket.panelChannelId) {
    return safeReply(interaction, {
      content: "Ative os tickets e selecione o canal do painel primeiro.",
      ephemeral: true
    });
  }

  const channel = await interaction.guild.channels.fetch(
    ticket.panelChannelId
  ).catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    return safeReply(interaction, {
      content: "O canal configurado não é válido.",
      ephemeral: true
    });
  }

  const permissions = channel.permissionsFor(interaction.guild.members.me);

  if (!permissions?.has([
    PermissionsBitField.Flags.ViewChannel,
    PermissionsBitField.Flags.SendMessages,
    PermissionsBitField.Flags.EmbedLinks
  ])) {
    return safeReply(interaction, {
      content: "Não tenho permissão para publicar nesse canal.",
      ephemeral: true
    });
  }

  await channel.send(buildTicketPanel(interaction.guild));

  await safeReply(interaction, {
    content: `Painel publicado em ${channel}.`,
    ephemeral: true
  });

  await sendTextLog(
    interaction.guild,
    "tickets",
    "Painel publicado",
    `Responsável: ${interaction.user.tag}\nCanal: ${channel}`
  );
}

async function showTicketEditModal(interaction) {
  const ticket = getGuildData(interaction.guild.id).tickets;

  const modal = new ModalBuilder()
    .setCustomId("ticket_edit_text_modal")
    .setTitle("Editar painel de tickets");

  const title = new TextInputBuilder()
    .setCustomId("ticket_title")
    .setLabel("Título")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100)
    .setValue(ticket.title || "Central de atendimento");

  const description = new TextInputBuilder()
    .setCustomId("ticket_description")
    .setLabel("Descrição")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1000)
    .setValue(ticket.description || "Clique abaixo para abrir um atendimento.");

  const image = new TextInputBuilder()
    .setCustomId("ticket_image")
    .setLabel("URL da imagem (vazio remove)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500)
    .setValue(ticket.imageUrl || "");

  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(description),
    new ActionRowBuilder().addComponents(image)
  );

  await interaction.showModal(modal);
}

async function handleTicketConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("ticket_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const gd = getGuildData(interaction.guild.id);
  const ticket = gd.tickets;

  if (interaction.isButton()) {
    if (id === "ticket_toggle") {
      ticket.enabled = !ticket.enabled;
      saveData();
      await safeUpdate(interaction, buildTicketConfigPanel(interaction.guild));
      return true;
    }

    if (id === "ticket_edit_text") {
      await showTicketEditModal(interaction);
      return true;
    }

    if (id === "ticket_publish") {
      await publishTicketPanel(interaction);
      return true;
    }

    if (id === "ticket_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "ticket_support_user") {
      const modal = new ModalBuilder()
        .setCustomId("ticket_support_user_modal")
        .setTitle("Gerenciar atendente");

      const userId = new TextInputBuilder()
        .setCustomId("support_user_id")
        .setLabel("ID do usuário")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(20);

      const action = new TextInputBuilder()
        .setCustomId("support_user_action")
        .setLabel("Digite adicionar ou remover")
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(10);

      modal.addComponents(
        new ActionRowBuilder().addComponents(userId),
        new ActionRowBuilder().addComponents(action)
      );

      await interaction.showModal(modal);
      return true;
    }
  }

  if (interaction.isChannelSelectMenu()) {
    const channelId = interaction.values?.[0];
    const channel = channelId
      ? await interaction.guild.channels.fetch(channelId).catch(() => null)
      : null;

    if (!channel) {
      await safeReply(interaction, {
        content: "Não consegui localizar o canal selecionado.",
        ephemeral: true
      });
      return true;
    }

    if (id === "ticket_panel_channel" && channel.type === ChannelType.GuildText) {
      ticket.panelChannelId = channel.id;
    } else if (id === "ticket_category" && channel.type === ChannelType.GuildCategory) {
      ticket.categoryId = channel.id;
    } else if (id === "ticket_logs_channel" && channel.type === ChannelType.GuildText) {
      ticket.logsChannelId = channel.id;
    } else {
      await safeReply(interaction, {
        content: "Tipo de canal inválido para essa opção.",
        ephemeral: true
      });
      return true;
    }

    saveData();
    await safeUpdate(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isRoleSelectMenu() && id === "ticket_support_role") {
    const roleId = interaction.values?.[0];

    if (!roleId || !interaction.guild.roles.cache.has(roleId)) {
      await safeReply(interaction, {
        content: "Cargo não encontrado.",
        ephemeral: true
      });
      return true;
    }

    if (ticket.supportRoleIds.includes(roleId)) {
      ticket.supportRoleIds = ticket.supportRoleIds.filter(id => id !== roleId);
    } else if (ticket.supportRoleIds.length < 2) {
      ticket.supportRoleIds.push(roleId);
    } else {
      await safeReply(interaction, {
        content: "Você pode configurar no máximo dois cargos de suporte.",
        ephemeral: true
      });
      return true;
    }

    gd.permissions.supportRoleIds = [...ticket.supportRoleIds];
    saveData();

    await safeUpdate(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isModalSubmit()) {
    if (id === "ticket_edit_text_modal") {
      const title = interaction.fields.getTextInputValue("ticket_title");
      const description = interaction.fields.getTextInputValue("ticket_description");
      const rawImage = interaction.fields.getTextInputValue("ticket_image").trim();
      const image = rawImage ? getImageUrl(rawImage) : null;

      if (rawImage && !image) {
        await safeReply(interaction, {
          content: "A URL da imagem precisa ser HTTP ou HTTPS.",
          ephemeral: true
        });
        return true;
      }

      ticket.title = cleanText(title, 100);
      ticket.description = cleanText(description, 1000);
      ticket.imageUrl = image;

      saveData();

      await safeReply(interaction, {
        content: "Painel de tickets atualizado e salvo.",
        ephemeral: true
      });
      return true;
    }

    if (id === "ticket_support_user_modal") {
      const userId = interaction.fields.getTextInputValue("support_user_id").trim();
      const action = interaction.fields.getTextInputValue("support_user_action")
        .trim().toLowerCase();

      if (!/^\d{17,20}$/.test(userId) || !["adicionar", "remover"].includes(action)) {
        await safeReply(interaction, {
          content: "Informe um ID válido e escreva adicionar ou remover.",
          ephemeral: true
        });
        return true;
      }

      if (action === "adicionar" && !ticket.supportUserIds.includes(userId)) {
        ticket.supportUserIds.push(userId);
      } else if (action === "remover") {
        ticket.supportUserIds = ticket.supportUserIds.filter(id => id !== userId);
      }

      gd.permissions.supportUserIds = [...ticket.supportUserIds];
      saveData();

      await safeReply(interaction, {
        content: "Lista de atendentes atualizada.",
        ephemeral: true
      });
      return true;
    }
  }

  return false;
}

// ==========================================
// FIM DA PARTE 8/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 9/18
// SISTEMA DE TICKETS
// ==========================================

function getTicketInfo(channel) {
  if (!channel?.topic) return null;

  const match = channel.topic.match(
    /^zyphor-ticket\|owner=(\d+)\|status=(open|claimed)\|staff=(\d+|none)$/
  );

  if (!match) return null;

  return {
    ownerId: match[1],
    status: match[2],
    staffId: match[3] === "none" ? null : match[3]
  };
}

function findOpenTicket(guild, userId) {
  return guild.channels.cache.find(channel => {
    const info = getTicketInfo(channel);
    return info && info.ownerId === userId;
  });
}

function buildTicketControls() {
  return [
    new ActionRowBuilder().addComponents(
      makeButton("ticket_claim", "Atender"),
      makeButton("ticket_close", "Fechar ticket", ButtonStyle.Secondary)
    )
  ];
}

async function openTicket(interaction) {
  const guild = interaction.guild;
  const gd = getGuildData(guild.id);
  const ticket = gd.tickets;

  if (!ticket.enabled) {
    await safeReply(interaction, {
      content: "O sistema de tickets está desativado.",
      ephemeral: true
    });
    return;
  }

  if (!ticket.categoryId) {
    await safeReply(interaction, {
      content: "A categoria dos tickets ainda não foi configurada.",
      ephemeral: true
    });
    return;
  }

  const existing = findOpenTicket(guild, interaction.user.id);

  if (existing) {
    await safeReply(interaction, {
      content: `Você já possui um ticket aberto: ${existing}.`,
      ephemeral: true
    });
    return;
  }

  const category = await guild.channels.fetch(ticket.categoryId).catch(() => null);

  if (!category || category.type !== ChannelType.GuildCategory) {
    await safeReply(interaction, {
      content: "A categoria configurada não existe mais.",
      ephemeral: true
    });
    return;
  }

  const botMember = guild.members.me;

  if (!botMember?.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
    await safeReply(interaction, {
      content: "Preciso da permissão Gerenciar canais para abrir tickets.",
      ephemeral: true
    });
    return;
  }

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionsBitField.Flags.ViewChannel]
    },
    {
      id: interaction.user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.AttachFiles
      ]
    },
    {
      id: botMember.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageChannels
      ]
    }
  ];

  for (const roleId of ticket.supportRoleIds.slice(0, 2)) {
    if (guild.roles.cache.has(roleId)) {
      overwrites.push({
        id: roleId,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory
        ]
      });
    }
  }

  for (const userId of ticket.supportUserIds) {
    overwrites.push({
      id: userId,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory
      ]
    });
  }

  let channel;

  try {
    channel = await guild.channels.create({
      name: `ticket-${interaction.user.username}`
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, "-")
        .slice(0, 85),
      type: ChannelType.GuildText,
      parent: category.id,
      topic: `zyphor-ticket|owner=${interaction.user.id}|status=open|staff=none`,
      permissionOverwrites: overwrites,
      reason: `Ticket aberto por ${interaction.user.tag}`
    });
  } catch (error) {
    console.error("[ZYPhor] Erro ao criar ticket:", error);

    await safeReply(interaction, {
      content: "Não consegui criar o ticket. Verifique minhas permissões.",
      ephemeral: true
    });
    return;
  }

  const welcomeEmbed = makeEmbed(
    "Atendimento iniciado",
    [
      `Olá, <@${interaction.user.id}>! Seu ticket foi criado.`,
      "",
      "Explique o que aconteceu para que a equipe possa ajudar.",
      "A Maia poderá ajudar enquanto nenhum atendente assumir.",
      "",
      "Um membro da equipe pode clicar em **Atender** para assumir."
    ].join("\n")
  );

  await channel.send({
    content: `<@${interaction.user.id}>`,
    embeds: [welcomeEmbed],
    components: buildTicketControls(),
    allowedMentions: {
      users: [interaction.user.id]
    }
  });

  await safeReply(interaction, {
    content: `Seu ticket foi criado: ${channel}.`,
    ephemeral: true
  });

  await sendTextLog(
    guild,
    "tickets",
    "Ticket aberto",
    `Membro: ${interaction.user.tag} (${interaction.user.id})\nCanal: ${channel}`
  );
}

async function claimTicket(interaction) {
  const channel = interaction.channel;
  const info = getTicketInfo(channel);

  if (!info) {
    await safeReply(interaction, {
      content: "Este canal não é um ticket válido.",
      ephemeral: true
    });
    return;
  }

  if (!isSupport(interaction.member) && !isStaff(interaction.member)) {
    await safeReply(interaction, {
      content: "Somente a equipe autorizada pode assumir tickets.",
      ephemeral: true
    });
    return;
  }

  if (info.status === "claimed") {
    await safeReply(interaction, {
      content: `Este ticket já foi assumido por <@${info.staffId}>.`,
      ephemeral: true
    });
    return;
  }

  const updatedTopic =
    `zyphor-ticket|owner=${info.ownerId}|status=claimed|staff=${interaction.user.id}`;

  await channel.setTopic(updatedTopic).catch(async error => {
    console.error("[ZYPhor] Erro ao atualizar ticket:", error);

    await safeReply(interaction, {
      content: "Não consegui atualizar o estado do ticket.",
      ephemeral: true
    });
  });

  await channel.permissionOverwrites.edit(info.ownerId, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    AttachFiles: true
  }).catch(() => null);

  const embed = makeEmbed(
    "Ticket assumido",
    `Este atendimento foi assumido por <@${interaction.user.id}>.\nA Maia não responderá mais neste ticket.`
  );

  await channel.send({
    embeds: [embed],
    allowedMentions: { users: [interaction.user.id] }
  });

  await safeReply(interaction, {
    content: "Você assumiu este atendimento.",
    ephemeral: true
  });

  await sendTextLog(
    interaction.guild,
    "tickets",
    "Ticket assumido",
    `Atendente: ${interaction.user.tag}\nCanal: ${channel}`
  );
}

async function createTicketTranscript(channel) {
  const messages = [];
  let before;

  for (let page = 0; page < 5; page++) {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(before ? { before } : {})
    }).catch(() => null);

    if (!batch || batch.size === 0) break;

    messages.push(...batch.values());
    before = batch.last().id;

    if (batch.size < 100) break;
  }

  return messages
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
    .map(message => {
      const content = cleanText(message.content || "[Sem texto]", 1000);
      const attachments = [...message.attachments.values()]
        .map(file => file.url)
        .join(" ");

      return [
        `[${formatDate(message.createdTimestamp)}]`,
        `${message.author?.tag || "Usuário desconhecido"}:`,
        content,
        attachments ? `Anexos: ${attachments}` : ""
      ].filter(Boolean).join(" ");
    })
    .join("\n")
    .slice(0, 12000);
}

async function closeTicket(interaction) {
  const channel = interaction.channel;
  const info = getTicketInfo(channel);

  if (!info) {
    await safeReply(interaction, {
      content: "Este canal não é um ticket válido.",
      ephemeral: true
    });
    return;
  }

  if (!isSupport(interaction.member) && !isStaff(interaction.member)) {
    await safeReply(interaction, {
      content: "Somente a equipe autorizada pode fechar tickets.",
      ephemeral: true
    });
    return;
  }

  await safeReply(interaction, {
    content: "Fechando o ticket e preparando o registro...",
    ephemeral: true
  });

  const transcript = await createTicketTranscript(channel);
  const gd = getGuildData(interaction.guild.id);
  const logChannelId = gd.tickets.logsChannelId || gd.logs.tickets;

  const logChannel = logChannelId
    ? await interaction.guild.channels.fetch(logChannelId).catch(() => null)
    : null;

  if (logChannel?.isTextBased()) {
    const embed = makeEmbed(
      "Ticket encerrado",
      [
        `**Canal:** ${channel.name}`,
        `**Criado por:** <@${info.ownerId}>`,
        `**Fechado por:** <@${interaction.user.id}>`,
        `**Atendente:** ${info.staffId ? `<@${info.staffId}>` : "Não assumido"}`,
        "",
        "**Transcript:**",
        "```text",
        transcript.slice(0, 2500) || "Sem mensagens registradas.",
        "```"
      ].join("\n")
    );

    await logChannel.send({
      embeds: [embed],
      allowedMentions: { parse: [] }
    }).catch(error => {
      console.error("[ZYPhor] Erro ao enviar transcript:", error);
    });
  }

  await channel.delete(
    `Ticket fechado por ${interaction.user.tag}`
  ).catch(error => {
    console.error("[ZYPhor] Erro ao apagar ticket:", error);
  });
}

// ==========================================
// FIM DA PARTE 9/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 10/18
// LIMPEZA DE MENSAGENS
// ==========================================

function buildCleaningConfigPanel(guild) {
  const embed = makeEmbed(
    "ZYPhor — Limpeza de mensagens",
    [
      "**Limpeza individual de mensagens**",
      "",
      "Cada membro poderá apagar somente as próprias mensagens.",
      "",
      "**Limites:**",
      "• Máximo de 500 mensagens por limpeza.",
      "• Uma limpeza por usuário a cada 24 horas.",
      "• Mensagens fixadas serão preservadas.",
      "• Mensagens antigas serão apagadas individualmente quando necessário.",
      "",
      "O administrador pode publicar o painel no canal desejado."
    ].join("\n")
  );

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("clean_publish", "Publicar painel"),
        makeButton("clean_back", "Voltar")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

function buildCleaningPublicPanel() {
  return {
    embeds: [
      makeEmbed(
        "Limpeza de mensagens",
        "Quer apagar suas próprias mensagens deste canal? Clique abaixo e escolha a quantidade."
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("clean_start", "Limpar minhas mensagens")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function publishCleaningPanel(interaction) {
  const gd = getGuildData(interaction.guild.id);
  const channelId = gd.cleaning.panelChannelId;

  if (!channelId) {
    await safeReply(interaction, {
      content: "Selecione o canal do painel de limpeza primeiro.",
      ephemeral: true
    });
    return;
  }

  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    await safeReply(interaction, {
      content: "O canal configurado não é válido.",
      ephemeral: true
    });
    return;
  }

  await channel.send(buildCleaningPublicPanel());

  await safeReply(interaction, {
    content: `Painel de limpeza publicado em ${channel}.`,
    ephemeral: true
  });
}

async function showCleaningModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("clean_amount_modal")
    .setTitle("Limpar minhas mensagens");

  const amount = new TextInputBuilder()
    .setCustomId("clean_amount")
    .setLabel("Quantidade (1 a 500)")
    .setPlaceholder("Exemplo: 100")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(3);

  modal.addComponents(
    new ActionRowBuilder().addComponents(amount)
  );

  await interaction.showModal(modal);
}

async function executeCleaning(interaction, amount) {
  const channel = interaction.channel;
  const userId = interaction.user.id;
  const limit = Math.max(1, Math.min(500, Number(amount)));

  if (!Number.isInteger(limit)) {
    await safeReply(interaction, {
      content: "Quantidade inválida.",
      ephemeral: true
    });
    return;
  }

  const lockKey = `${channel.id}:${userId}`;

  if (CLEANING_LOCKS.has(lockKey)) {
    await safeReply(interaction, {
      content: "Sua limpeza já está em andamento.",
      ephemeral: true
    });
    return;
  }

  const userData = data.users[userId] ||= {};
  const now = Date.now();
  const lastCleaning = Number(userData.lastCleaning || 0);
  const cooldown = 24 * 60 * 60 * 1000;

  if (now - lastCleaning < cooldown) {
    const remaining = cooldown - (now - lastCleaning);
    const hours = Math.ceil(remaining / (60 * 60 * 1000));

    await safeReply(interaction, {
      content: `Você poderá usar a limpeza novamente em aproximadamente ${hours} hora(s).`,
      ephemeral: true
    });
    return;
  }

  const botPermissions = channel.permissionsFor(
    interaction.guild.members.me
  );

  if (
    !botPermissions?.has(PermissionsBitField.Flags.ReadMessageHistory) ||
    !botPermissions?.has(PermissionsBitField.Flags.ManageMessages)
  ) {
    await safeReply(interaction, {
      content: "Preciso das permissões de ler histórico e gerenciar mensagens.",
      ephemeral: true
    });
    return;
  }

  CLEANING_LOCKS.add(lockKey);

  try {
    await interaction.deferReply({ ephemeral: true });

    const ownMessages = [];
    let before;

    for (let page = 0; page < 20 && ownMessages.length < limit; page++) {
      const batch = await channel.messages.fetch({
        limit: 100,
        ...(before ? { before } : {})
      });

      if (!batch.size) break;

      for (const message of batch.values()) {
        if (
          message.author.id === userId &&
          !message.pinned
        ) {
          ownMessages.push(message);
          if (ownMessages.length >= limit) break;
        }
      }

      before = batch.last().id;

      if (batch.size < 100) break;
    }

    if (!ownMessages.length) {
      await interaction.editReply(
        "Não encontrei mensagens suas que possam ser apagadas neste canal."
      );
      return;
    }

    const recent = ownMessages.filter(
      message => now - message.createdTimestamp < 14 * 24 * 60 * 60 * 1000
    );

    const old = ownMessages.filter(
      message => now - message.createdTimestamp >= 14 * 24 * 60 * 60 * 1000
    );

    let deleted = 0;

    for (let i = 0; i < recent.length; i += 100) {
      const group = recent.slice(i, i + 100);

      const result = await channel.bulkDelete(group, true).catch(() => null);

      if (result) deleted += result.size;
    }

    for (const message of old) {
      const result = await message.delete().then(() => true).catch(() => false);
      if (result) deleted++;
    }

    if (deleted > 0) {
      userData.lastCleaning = now;
      saveData();
    }

    await interaction.editReply(
      `Limpeza concluída. Foram apagadas **${deleted}** das suas mensagens. Mensagens fixadas foram preservadas.`
    );

    await sendTextLog(
      interaction.guild,
      "security",
      "Limpeza de mensagens",
      `Usuário: ${interaction.user.tag}\nCanal: ${channel}\nMensagens apagadas: ${deleted}`
    );
  } catch (error) {
    console.error("[ZYPhor] Erro na limpeza:", error);

    if (interaction.deferred) {
      await interaction.editReply(
        "Ocorreu um erro durante a limpeza. Verifique as permissões do bot."
      ).catch(() => null);
    } else {
      await safeReply(interaction, {
        content: "Ocorreu um erro durante a limpeza.",
        ephemeral: true
      });
    }
  } finally {
    CLEANING_LOCKS.delete(lockKey);
  }
}

async function handleCleaningInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("clean_")) return false;

  if (interaction.isButton()) {
    if (id === "clean_back") {
      if (!interaction.guild || !canManageBotConfig(interaction.member)) {
        await denyConfigAccess(interaction);
        return true;
      }

      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "clean_publish") {
      if (!interaction.guild || !canManageBotConfig(interaction.member)) {
        await denyConfigAccess(interaction);
        return true;
      }

      await publishCleaningPanel(interaction);
      return true;
    }

    if (id === "clean_start") {
      await showCleaningModal(interaction);
      return true;
    }
  }

  if (interaction.isModalSubmit() && id === "clean_amount_modal") {
    const rawAmount = interaction.fields.getTextInputValue("clean_amount").trim();
    const amount = Number(rawAmount);

    if (!/^\d+$/.test(rawAmount) || amount < 1 || amount > 500) {
      await safeReply(interaction, {
        content: "Informe um número entre 1 e 500.",
        ephemeral: true
      });
      return true;
    }

    await executeCleaning(interaction, amount);
    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 10/18
// ==========================================
 // ==========================================
 // INÍCIO DA PARTE 11/18
 // BOAS-VINDAS E TERMOS
 // ==========================================

function buildWelcomeConfigPanel(guild) {
  const gd = getGuildData(guild.id);
  const welcome = gd.welcome;

  return {
    embeds: [
      makeEmbed(
        "Boas-vindas — Configuração",
        [
          `**Sistema:** ${welcome.enabled ? "Ativado" : "Desativado"}`,
          `**Canal:** ${getChannelMention(welcome.channelId)}`,
          `**Imagem:** ${welcome.imageUrl ? "Configurada" : "Não configurada"}`,
          "",
          `**Mensagem:** ${cleanText(welcome.message, 500)}`,
          "",
          "Variáveis disponíveis: `{user}`, `{username}`, `{server}`, `{members}`."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("welcome_toggle", welcome.enabled ? "Desativar" : "Ativar"),
        makeButton("welcome_edit", "Editar mensagem e imagem"),
        makeButton("welcome_back", "Voltar")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("welcome_channel", "Selecionar canal de boas-vindas", [ChannelType.GuildText])
      )
    ],
    allowedMentions: { parse: [] }
  };
}

function buildTermsConfigPanel(guild) {
  const gd = getGuildData(guild.id);
  const terms = gd.terms;

  return {
    embeds: [
      makeEmbed(
        "Termos — Configuração",
        [
          `**Sistema:** ${terms.enabled ? "Ativado" : "Desativado"}`,
          `**Canal:** ${getChannelMention(terms.channelId)}`,
          `**Cargo após aceitar:** ${terms.roleId ? `<@&${terms.roleId}>` : "Não configurado"}`,
          "",
          `**Texto:** ${cleanText(terms.text, 700)}`
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("terms_toggle", terms.enabled ? "Desativar" : "Ativar"),
        makeButton("terms_edit", "Editar texto"),
        makeButton("terms_publish", "Publicar termos"),
        makeButton("terms_back", "Voltar")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("terms_channel", "Selecionar canal de termos", [ChannelType.GuildText])
      ),
      new ActionRowBuilder().addComponents(
        makeRoleSelect("terms_role", "Selecionar cargo após aceitar")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function showWelcomeEditModal(interaction) {
  const welcome = getGuildData(interaction.guild.id).welcome;

  const modal = new ModalBuilder()
    .setCustomId("welcome_edit_modal")
    .setTitle("Editar boas-vindas");

  const message = new TextInputBuilder()
    .setCustomId("welcome_message")
    .setLabel("Mensagem de boas-vindas")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1500)
    .setValue(welcome.message || "Seja bem-vindo(a), {user}!");

  const image = new TextInputBuilder()
    .setCustomId("welcome_image")
    .setLabel("URL da imagem (vazio remove)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500)
    .setValue(welcome.imageUrl || "");

  modal.addComponents(
    new ActionRowBuilder().addComponents(message),
    new ActionRowBuilder().addComponents(image)
  );

  await interaction.showModal(modal);
}

async function showTermsEditModal(interaction) {
  const terms = getGuildData(interaction.guild.id).terms;

  const modal = new ModalBuilder()
    .setCustomId("terms_edit_modal")
    .setTitle("Editar termos");

  const textInput = new TextInputBuilder()
    .setCustomId("terms_text")
    .setLabel("Texto dos termos")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(3500)
    .setValue(terms.text || "Leia e aceite as regras do servidor.");

  modal.addComponents(
    new ActionRowBuilder().addComponents(textInput)
  );

  await interaction.showModal(modal);
}

function buildPublicTermsPanel(guild) {
  const terms = getGuildData(guild.id).terms;

  return {
    embeds: [
      makeEmbed("Termos e regras", terms.text || "Leia as regras do servidor.")
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("terms_accept", "Li e aceito os termos")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function publishTermsPanel(interaction) {
  const terms = getGuildData(interaction.guild.id).terms;

  if (!terms.channelId) {
    return safeReply(interaction, {
      content: "Selecione o canal dos termos primeiro.",
      ephemeral: true
    });
  }

  const channel = await interaction.guild.channels.fetch(terms.channelId).catch(() => null);

  if (!channel || channel.type !== ChannelType.GuildText) {
    return safeReply(interaction, {
      content: "O canal configurado não é válido.",
      ephemeral: true
    });
  }

  await channel.send(buildPublicTermsPanel(interaction.guild));

  await safeReply(interaction, {
    content: `Termos publicados em ${channel}.`,
    ephemeral: true
  });
}

async function handleWelcomeTermsInteraction(interaction) {
  const id = interaction.customId;

  if (id === "terms_accept") {
    if (!interaction.guild) return true;

    const terms = getGuildData(interaction.guild.id).terms;

    if (!terms.enabled || !terms.roleId) {
      await safeReply(interaction, {
        content: "O sistema de termos ainda não está configurado.",
        ephemeral: true
      });
      return true;
    }

    const role = await interaction.guild.roles.fetch(terms.roleId).catch(() => null);

    if (!role) {
      await safeReply(interaction, {
        content: "O cargo configurado não existe mais.",
        ephemeral: true
      });
      return true;
    }

    const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);

    if (!member) return true;

    await member.roles.add(role, "Aceitou os termos do servidor").catch(async () => {
      await safeReply(interaction, {
        content: "Não consegui adicionar o cargo. Verifique minhas permissões.",
        ephemeral: true
      });
    });

    await safeReply(interaction, {
      content: "Termos aceitos. Obrigado!",
      ephemeral: true
    });

    return true;
  }

  if (!id.startsWith("welcome_") && !id.startsWith("terms_")) {
    return false;
  }

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const gd = getGuildData(interaction.guild.id);

  if (interaction.isButton()) {
    if (id === "welcome_toggle") {
      gd.welcome.enabled = !gd.welcome.enabled;
      saveData();
      await safeUpdate(interaction, buildWelcomeConfigPanel(interaction.guild));
      return true;
    }

    if (id === "welcome_edit") {
      await showWelcomeEditModal(interaction);
      return true;
    }

    if (id === "welcome_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "terms_toggle") {
      gd.terms.enabled = !gd.terms.enabled;
      saveData();
      await safeUpdate(interaction, buildTermsConfigPanel(interaction.guild));
      return true;
    }

    if (id === "terms_edit") {
      await showTermsEditModal(interaction);
      return true;
    }

    if (id === "terms_publish") {
      await publishTermsPanel(interaction);
      return true;
    }

    if (id === "terms_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }
  }

  if (interaction.isChannelSelectMenu()) {
    const channelId = interaction.values?.[0];
    const channel = channelId
      ? await interaction.guild.channels.fetch(channelId).catch(() => null)
      : null;

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Selecione um canal de texto válido.",
        ephemeral: true
      });
      return true;
    }

    if (id === "welcome_channel") {
      gd.welcome.channelId = channel.id;
      saveData();
      await safeUpdate(interaction, buildWelcomeConfigPanel(interaction.guild));
      return true;
    }

    if (id === "terms_channel") {
      gd.terms.channelId = channel.id;
      saveData();
      await safeUpdate(interaction, buildTermsConfigPanel(interaction.guild));
      return true;
    }
  }

  if (interaction.isRoleSelectMenu() && id === "terms_role") {
    const roleId = interaction.values?.[0];

    if (!roleId || !interaction.guild.roles.cache.has(roleId)) {
      await safeReply(interaction, {
        content: "Cargo não encontrado.",
        ephemeral: true
      });
      return true;
    }

    gd.terms.roleId = roleId;
    saveData();

    await safeUpdate(interaction, buildTermsConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isModalSubmit()) {
    if (id === "welcome_edit_modal") {
      const message = interaction.fields.getTextInputValue("welcome_message");
      const rawImage = interaction.fields.getTextInputValue("welcome_image").trim();
      const image = rawImage ? getImageUrl(rawImage) : null;

      if (rawImage && !image) {
        await safeReply(interaction, {
          content: "URL da imagem inválida.",
          ephemeral: true
        });
        return true;
      }

      gd.welcome.message = cleanText(message, 1500);
      gd.welcome.imageUrl = image;

      saveData();

      await safeReply(interaction, {
        content: "Boas-vindas atualizadas.",
        ephemeral: true
      });
      return true;
    }

    if (id === "terms_edit_modal") {
      gd.terms.text = cleanText(
        interaction.fields.getTextInputValue("terms_text"),
        3500
      );

      saveData();

      await safeReply(interaction, {
        content: "Texto dos termos atualizado.",
        ephemeral: true
      });
      return true;
    }
  }

  return false;
}

// ==========================================
// FIM DA PARTE 11/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 12/18
// SISTEMA DE ANÚNCIOS
// ==========================================

function buildAnnouncementConfigPanel(guild) {
  const announcement = getGuildData(guild.id).announcements;

  return {
    embeds: [
      makeEmbed(
        "Anúncios — Configuração",
        [
          `**Canal:** ${getChannelMention(announcement.channelId)}`,
          "",
          "Configure o canal e crie anúncios com título, texto e imagem opcional."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("announcement_create", "Criar anúncio"),
        makeButton("announcement_back", "Voltar")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("announcement_channel", "Selecionar canal de anúncios", [ChannelType.GuildText])
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function showAnnouncementModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("announcement_create_modal")
    .setTitle("Criar anúncio");

  const title = new TextInputBuilder()
    .setCustomId("announcement_title")
    .setLabel("Título")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100);

  const description = new TextInputBuilder()
    .setCustomId("announcement_description")
    .setLabel("Mensagem")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(3000);

  const image = new TextInputBuilder()
    .setCustomId("announcement_image")
    .setLabel("URL da imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setRequired(false)
    .setMaxLength(500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(title),
    new ActionRowBuilder().addComponents(description),
    new ActionRowBuilder().addComponents(image)
  );

  await interaction.showModal(modal);
}

async function handleAnnouncementInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("announcement_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const announcement = getGuildData(interaction.guild.id).announcements;

  if (interaction.isButton()) {
    if (id === "announcement_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "announcement_create") {
      if (!announcement.channelId) {
        await safeReply(interaction, {
          content: "Selecione o canal de anúncios primeiro.",
          ephemeral: true
        });
        return true;
      }

      await showAnnouncementModal(interaction);
      return true;
    }
  }

  if (interaction.isChannelSelectMenu() && id === "announcement_channel") {
    const channelId = interaction.values?.[0];
    const channel = channelId
      ? await interaction.guild.channels.fetch(channelId).catch(() => null)
      : null;

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Selecione um canal de texto válido.",
        ephemeral: true
      });
      return true;
    }

    announcement.channelId = channel.id;
    saveData();

    await safeUpdate(interaction, buildAnnouncementConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isModalSubmit() && id === "announcement_create_modal") {
    if (!announcement.channelId) {
      await safeReply(interaction, {
        content: "Configure o canal de anúncios primeiro.",
        ephemeral: true
      });
      return true;
    }

    const channel = await interaction.guild.channels.fetch(
      announcement.channelId
    ).catch(() => null);

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "O canal de anúncios configurado não existe.",
        ephemeral: true
      });
      return true;
    }

    const title = cleanText(
      interaction.fields.getTextInputValue("announcement_title"),
      100
    );

    const description = cleanText(
      interaction.fields.getTextInputValue("announcement_description"),
      3000
    );

    const rawImage = interaction.fields.getTextInputValue("announcement_image").trim();
    const image = rawImage ? getImageUrl(rawImage) : null;

    if (rawImage && !image) {
      await safeReply(interaction, {
        content: "URL da imagem inválida. Use HTTP ou HTTPS.",
        ephemeral: true
      });
      return true;
    }

    const embed = makeEmbed(title, description);

    if (image) embed.setImage(image);

    await channel.send({
      embeds: [embed],
      allowedMentions: { parse: [] }
    });

    await safeReply(interaction, {
      content: `Anúncio enviado em ${channel}.`,
      ephemeral: true
    });

    await sendTextLog(
      interaction.guild,
      "general",
      "Anúncio publicado",
      `Autor: ${interaction.user.tag}\nCanal: ${channel}\nTítulo: ${title}`
    );

    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 12/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 13/18
// SEGURANÇA E ANTI-PALAVRÃO
// ==========================================

function getSecuritySettings(guild) {
  const gd = getGuildData(guild.id);

  gd.security ||= {};

  gd.security.enabled ??= true;
  gd.security.antiLink ??= false;
  gd.security.antiFlood ??= false;
  gd.security.antiSpam ??= false;
  gd.security.honeypot ??= false;
  gd.security.logChannelId ??= null;
  gd.security.blockedWords ??= [];
  gd.security.honeypotChannelId ??= null;

  return gd.security;
}

function buildSecurityConfigPanel(guild) {
  const security = getSecuritySettings(guild);

  return {
    embeds: [
      makeEmbed(
        "Segurança — Configuração",
        [
          `**Sistema:** ${security.enabled ? "Ativado" : "Desativado"}`,
          `**Anti-link:** ${security.antiLink ? "Ativado" : "Desativado"}`,
          `**Anti-flood:** ${security.antiFlood ? "Ativado" : "Desativado"}`,
          `**Anti-spam:** ${security.antiSpam ? "Ativado" : "Desativado"}`,
          `**Honeypot:** ${security.honeypot ? "Ativado" : "Desativado"}`,
          `**Canal de logs:** ${getChannelMention(security.logChannelId)}`,
          `**Palavras bloqueadas:** ${security.blockedWords.length}`,
          "",
          "As palavras bloqueadas são configuradas individualmente."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("security_toggle_main", "Ativar/desativar segurança"),
        makeButton("security_toggle_link", "Anti-link"),
        makeButton("security_toggle_flood", "Anti-flood"),
        makeButton("security_toggle_spam", "Anti-spam"),
        makeButton("security_toggle_honeypot", "Honeypot")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect(
          "security_log_channel",
          "Canal de logs",
          [ChannelType.GuildText]
        )
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect(
          "security_honeypot_channel",
          "Canal honeypot",
          [ChannelType.GuildText]
        )
      ),
      new ActionRowBuilder().addComponents(
        makeButton("security_words", "Editar palavras bloqueadas"),
        makeButton("security_back", "Voltar")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function showBlockedWordsModal(interaction) {
  const security = getSecuritySettings(interaction.guild);

  const modal = new ModalBuilder()
    .setCustomId("security_words_modal")
    .setTitle("Palavras bloqueadas");

  const words = new TextInputBuilder()
    .setCustomId("blocked_words")
    .setLabel("Separe as palavras por vírgula")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(false)
    .setMaxLength(1500)
    .setValue(security.blockedWords.join(", "));

  modal.addComponents(
    new ActionRowBuilder().addComponents(words)
  );

  await interaction.showModal(modal);
}

async function handleSecurityConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("security_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const security = getSecuritySettings(interaction.guild);

  if (interaction.isButton()) {
    const toggles = {
      security_toggle_main: "enabled",
      security_toggle_link: "antiLink",
      security_toggle_flood: "antiFlood",
      security_toggle_spam: "antiSpam",
      security_toggle_honeypot: "honeypot"
    };

    if (toggles[id]) {
      const key = toggles[id];

      security[key] = !security[key];

      saveData();

      await safeUpdate(
        interaction,
        buildSecurityConfigPanel(interaction.guild)
      );

      return true;
    }

    if (id === "security_words") {
      await showBlockedWordsModal(interaction);
      return true;
    }

    if (id === "security_back") {
      await safeUpdate(
        interaction,
        buildConfigPanel(interaction.guild)
      );

      return true;
    }
  }

  if (interaction.isChannelSelectMenu()) {
    const channelId = interaction.values?.[0];

    const channel = channelId
      ? await interaction.guild.channels.fetch(channelId).catch(() => null)
      : null;

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Selecione um canal de texto válido.",
        ephemeral: true
      });

      return true;
    }

    if (id === "security_log_channel") {
      security.logChannelId = channel.id;
    } else if (id === "security_honeypot_channel") {
      security.honeypotChannelId = channel.id;
    } else {
      return false;
    }

    saveData();

    await safeUpdate(
      interaction,
      buildSecurityConfigPanel(interaction.guild)
    );

    return true;
  }

  if (
    interaction.isModalSubmit() &&
    id === "security_words_modal"
  ) {
    const raw = interaction.fields.getTextInputValue("blocked_words");

    security.blockedWords = [
      ...new Set(
        raw.split(",")
          .map(word => cleanText(word.trim().toLowerCase(), 40))
          .filter(Boolean)
      )
    ].slice(0, 100);

    saveData();

    await safeReply(interaction, {
      content: "Lista de palavras bloqueadas atualizada.",
      ephemeral: true
    });

    return true;
  }

  return false;
}

async function sendSecurityLog(guild, title, description) {
  const security = getSecuritySettings(guild);
  const channelId = security.logChannelId;

  if (!channelId) return;

  const channel = await guild.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) return;

  await channel.send({
    embeds: [
      makeEmbed(title, description)
    ],
    allowedMentions: { parse: [] }
  }).catch(error => {
    console.error(
      "[ZYPhor] Erro ao enviar log de segurança:",
      error
    );
  });
}

async function handleSecurityMessage(message) {
  if (!message.guild || message.author.bot) return false;

  const security = getSecuritySettings(message.guild);

  if (!security.enabled) return false;

  const content = message.content.toLowerCase();

  // ANTI-LINK
  if (
    security.antiLink &&
    /(https?:\/\/|discord\.gg\/|www\.)/i.test(content)
  ) {
    await message.delete().catch(() => null);

    await sendSecurityLog(
      message.guild,
      "Link bloqueado",
      [
        `Usuário: ${message.author.tag} (${message.author.id})`,
        `Canal: ${message.channel}`,
        `Conteúdo: ${cleanText(message.content, 700)}`
      ].join("\n")
    );

    return true;
  }

  // ANTI-FLOOD
  if (
    security.antiFlood &&
    message.content.length > 1500
  ) {
    await message.delete().catch(() => null);

    await sendSecurityLog(
      message.guild,
      "Mensagem muito longa",
      `Usuário: ${message.author.tag}\nCanal: ${message.channel}`
    );

    return true;
  }

  // ANTI-SPAM
  if (security.antiSpam) {
    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();

    const history = SPAM_TRACKER.get(key) || [];

    history.push(now);

    const recent = history.filter(
      time => now - time < 7000
    );

    SPAM_TRACKER.set(key, recent);

    if (recent.length >= 6) {
      await message.delete().catch(() => null);

      await sendSecurityLog(
        message.guild,
        "Possível spam",
        [
          `Usuário: ${message.author.tag}`,
          `Canal: ${message.channel}`,
          `Mensagens recentes: ${recent.length}`
        ].join("\n")
      );

      return true;
    }
  }

  // PALAVRAS BLOQUEADAS
  const normalizedContent = content.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const matchedWord = security.blockedWords.find(word => {
    const normalizedWord = word.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    return normalizedWord &&
      normalizedContent.includes(normalizedWord);
  });

  if (matchedWord) {
    await message.delete().catch(() => null);

    const guildData = getGuildData(message.guild.id);

    guildData.blacklist ||= [];

    if (!guildData.blacklist.includes(message.author.id)) {
      guildData.blacklist.push(message.author.id);
      saveData();
    }

    await sendSecurityLog(
      message.guild,
      "Blacklist — palavra bloqueada",
      [
        `Usuário: ${message.author.tag} (${message.author.id})`,
        `Canal: ${message.channel}`,
        `Palavra detectada: ${matchedWord}`,
        `Mensagem: ${cleanText(message.content, 500)}`,
        "A mensagem foi removida e o usuário foi colocado na blacklist deste servidor."
      ].join("\n")
    );

    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 13/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 14/18
// MODERAÇÃO DO SERVIDOR
// ==========================================

function getModerationSettings(guild) {
  const gd = getGuildData(guild.id);

  gd.moderation ||= {
    warnings: {},
    staffRoleId: null,
    leaderRoleId: null
  };

  gd.moderation.warnings ||= {};

  return gd.moderation;
}

function canModerateMember(actor, target, guild) {
  if (!actor || !target) return false;
  if (actor.id === target.id) return false;
  if (target.id === guild.ownerId) return false;

  if (
    actor.id !== guild.ownerId &&
    actor.roles.highest.comparePositionTo(target.roles.highest) <= 0
  ) {
    return false;
  }

  return actor.permissions.has(PermissionsBitField.Flags.ModerateMembers) ||
    actor.permissions.has(PermissionsBitField.Flags.KickMembers) ||
    actor.permissions.has(PermissionsBitField.Flags.BanMembers);
}

async function sendPunishmentNotice(guild, user, type, reason, options = {}) {
  const gd = getGuildData(guild.id);
  const settings = gd.punishmentMessages ||= {};

  const config = settings[type] || {};

  if (config.enabled === false) return;

  const embed = makeEmbed(
    config.title || `Você foi ${type === "ban" ? "banido" : type === "kick" ? "expulso" : "punido"}`,
    [
      `**Servidor:** ${guild.name}`,
      `**Punição:** ${type}`,
      `**Motivo:** ${cleanText(reason || "Não informado", 500)}`,
      "",
      config.appealLink
        ? `**Recurso/contestação:** ${config.appealLink}`
        : "Se acredita que houve um engano, procure a equipe do servidor."
    ].join("\n")
  );

  const image = getImageUrl(config.imageUrl);
  if (image) embed.setImage(image);

  await user.send({
    embeds: [embed],
    allowedMentions: { parse: [] }
  }).catch(() => null);
}

async function sendPunishmentLog(guild, moderator, target, type, reason) {
  const gd = getGuildData(guild.id);
  const channelId = gd.logs?.moderation;

  if (!channelId) return;

  const channel = await guild.channels.fetch(channelId).catch(() => null);

  if (!channel?.isTextBased()) return;

  await channel.send({
    embeds: [
      makeEmbed(
        `Moderação — ${type}`,
        [
          `**Usuário:** ${target.tag || target.username} (${target.id})`,
          `**Moderador:** ${moderator.tag} (${moderator.id})`,
          `**Motivo:** ${cleanText(reason || "Não informado", 700)}`
        ].join("\n")
      )
    ],
    allowedMentions: { parse: [] }
  }).catch(() => null);
}

async function handleModerationCommand(message) {
  if (!message.guild || message.author.bot) return false;

  const parts = message.content.trim().split(/\s+/);
  const command = parts[0].toLowerCase();

  const commands = [
    "z!warn",
    "z!warnings",
    "z!clearwarns",
    "z!timeout",
    "z!untimeout",
    "z!kick",
    "z!ban"
  ];

  if (!commands.includes(command)) return false;

  const actor = message.member;

  if (!actor || !isStaff(actor)) {
    await message.reply({
      content: "Você não tem permissão para usar essa ação de moderação.",
      allowedMentions: { parse: [] }
    });
    return true;
  }

  const targetId = message.mentions.users.first()?.id || parts[1];
  const targetUser = targetId
    ? await client.users.fetch(targetId).catch(() => null)
    : null;

  if (command === "z!warnings") {
    const settings = getModerationSettings(message.guild);
    const id = targetUser?.id || message.author.id;
    const warnings = settings.warnings[id] || [];

    await message.reply({
      embeds: [
        makeEmbed(
          "Advertências",
          warnings.length
            ? warnings.map((item, index) =>
              `**${index + 1}.** ${cleanText(item.reason, 250)} — ${item.by}`
            ).join("\n")
            : "Nenhuma advertência registrada."
        )
      ],
      allowedMentions: { parse: [] }
    });

    return true;
  }

  if (command === "z!clearwarns") {
    if (!targetUser) {
      await message.reply("Informe um usuário válido.");
      return true;
    }

    const settings = getModerationSettings(message.guild);
    settings.warnings[targetUser.id] = [];
    saveData();

    await message.reply("Advertências removidas.");
    return true;
  }

  if (!targetUser) {
    await message.reply("Informe um usuário válido.");
    return true;
  }

  const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);

  if (
    targetMember &&
    !canModerateMember(actor, targetMember, message.guild)
  ) {
    await message.reply({
      content: "Você não pode aplicar essa punição nesse membro.",
      allowedMentions: { parse: [] }
    });
    return true;
  }

  let reasonIndex = message.mentions.users.first() ? 2 : 2;
  let reason = parts.slice(reasonIndex).join(" ") || "Não informado";

  if (command === "z!warn") {
    const settings = getModerationSettings(message.guild);
    settings.warnings[targetUser.id] ||= [];

    settings.warnings[targetUser.id].push({
      reason: cleanText(reason, 500),
      by: message.author.tag,
      at: Date.now()
    });

    saveData();

    await targetUser.send({
      embeds: [
        makeEmbed(
          "Advertência recebida",
          `Você recebeu uma advertência no servidor **${message.guild.name}**.\n**Motivo:** ${cleanText(reason, 500)}`
        )
      ]
    }).catch(() => null);

    await message.reply("Advertência registrada.");
    await sendPunishmentLog(message.guild, message.author, targetUser, "warn", reason);
    return true;
  }

  if (command === "z!timeout") {
    const durationText = parts[2];
    const duration = parseDuration(durationText);

    if (!duration || duration > 28 * 24 * 60 * 60 * 1000) {
      await message.reply("Use uma duração válida, como `10m`, `2h` ou `1d`.");
      return true;
    }

    reason = parts.slice(3).join(" ") || "Não informado";

    if (!targetMember) {
      await message.reply("Esse usuário não está no servidor.");
      return true;
    }

    await targetMember.timeout(duration, reason);
    await targetUser.send({
      embeds: [
        makeEmbed(
          "Tempo de espera aplicado",
          `Servidor: **${message.guild.name}**\nDuração: **${durationText}**\nMotivo: ${cleanText(reason, 500)}`
        )
      ]
    }).catch(() => null);

    await message.reply("Timeout aplicado.");
    await sendPunishmentLog(message.guild, message.author, targetUser, "timeout", reason);
    return true;
  }

  if (command === "z!untimeout") {
    if (!targetMember) {
      await message.reply("Esse usuário não está no servidor.");
      return true;
    }

    await targetMember.timeout(null, "Timeout removido");
    await message.reply("Timeout removido.");
    await sendPunishmentLog(message.guild, message.author, targetUser, "untimeout", reason);
    return true;
  }

  if (command === "z!kick") {
    if (!targetMember) {
      await message.reply("Esse usuário não está no servidor.");
      return true;
    }

    await sendPunishmentNotice(message.guild, targetUser, "kick", reason);
    await targetMember.kick(reason);

    await message.reply("Membro expulso.");
    await sendPunishmentLog(message.guild, message.author, targetUser, "kick", reason);
    return true;
  }

  if (command === "z!ban") {
    await sendPunishmentNotice(message.guild, targetUser, "ban", reason);

    await message.guild.members.ban(targetUser.id, {
      reason,
      deleteMessageSeconds: 0
    });

    await message.reply("Membro banido.");
    await sendPunishmentLog(message.guild, message.author, targetUser, "ban", reason);
    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 14/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 15/18
// JOGOS E INTERAÇÕES
// ==========================================

const ZYPHOR_GAME_SESSIONS = new Map();

const ZYPHOR_QUIZ = [
  {
    question: "Qual é o planeta conhecido como planeta vermelho?",
    answers: ["marte", "mars"]
  },
  {
    question: "Quantos lados tem um hexágono?",
    answers: ["6", "seis"]
  },
  {
    question: "Qual é o maior oceano da Terra?",
    answers: ["pacifico", "pacífico"]
  },
  {
    question: "Qual linguagem é usada neste bot?",
    answers: ["javascript", "js"]
  },
  {
    question: "Qual é o satélite natural da Terra?",
    answers: ["lua"]
  }
];

function normalizeGameAnswer(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

async function startQuiz(message) {
  const key = `${message.guild.id}:${message.author.id}`;

  if (ZYPHOR_GAME_SESSIONS.has(key)) {
    await message.reply("Você já tem uma pergunta em andamento.");
    return;
  }

  const question = ZYPHOR_QUIZ[
    Math.floor(Math.random() * ZYPHOR_QUIZ.length)
  ];

  ZYPHOR_GAME_SESSIONS.set(key, {
    answers: question.answers,
    channelId: message.channel.id,
    startedAt: Date.now()
  });

  await message.reply({
    embeds: [
      makeEmbed(
        "Quiz ZYPhor",
        `${question.question}\n\nResponda nesta conversa.`
      )
    ],
    allowedMentions: { parse: [] }
  });
}

async function handleQuizAnswer(message) {
  if (!message.guild || message.author.bot) return false;

  const key = `${message.guild.id}:${message.author.id}`;
  const session = ZYPHOR_GAME_SESSIONS.get(key);

  if (!session || session.channelId !== message.channel.id) return false;

  const answer = normalizeGameAnswer(message.content);

  if (session.answers.includes(answer)) {
    ZYPHOR_GAME_SESSIONS.delete(key);

    await message.reply({
      content: "Resposta correta! Boa!",
      allowedMentions: { parse: [] }
    });
  } else if (Date.now() - session.startedAt > 60000) {
    ZYPHOR_GAME_SESSIONS.delete(key);

    await message.reply({
      content: "O tempo dessa pergunta terminou. Tente novamente com `z!quiz`.",
      allowedMentions: { parse: [] }
    });
  }

  return true;
}

async function handleGameCommands(message) {
  if (!message.guild || message.author.bot) return false;

  const command = message.content.trim().toLowerCase();

  if (command === "z!quiz") {
    await startQuiz(message);
    return true;
  }

  if (command === "z!moeda") {
    const result = Math.random() < 0.5 ? "Cara" : "Coroa";

    await message.reply({
      embeds: [makeEmbed("Jogo da moeda", `Resultado: **${result}**`)],
      allowedMentions: { parse: [] }
    });

    return true;
  }

  if (command === "z!jogos") {
    await message.reply({
      embeds: [
        makeEmbed(
          "Jogos disponíveis",
          [
            "`z!quiz` — responda uma pergunta.",
            "`z!moeda` — cara ou coroa."
          ].join("\n")
        )
      ],
      allowedMentions: { parse: [] }
    });

    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 15/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 16/18
// PAINEL GLOBAL DO PROPRIETÁRIO
// ==========================================

function buildOwnerPanel() {
  const global = data.global;
  const guilds = [...client.guilds.cache.values()];

  const blacklistCount = global.blacklist.length;

  const embed = makeEmbed(
    "ZYPhor — Painel Global",
    [
      `**Proprietário:** <@${OWNER_ID}>`,
      `**Servidores:** ${guilds.length}`,
      `**Blacklist global:** ${blacklistCount} usuário(s)`,
      `**Manutenção:** ${global.maintenance ? "Ativada" : "Desativada"}`,
      `**Status:** ${global.statusMode === "auto" ? "Automático" : "Personalizado"}`,
      `**Texto do status:** ${cleanText(global.statusText, 100)}`,
      "",
      "Este painel controla as configurações globais do ZYPhor."
    ].join("\n")
  );

  const rows = [
    new ActionRowBuilder().addComponents(
      makeButton("owner_maintenance", "Manutenção"),
      makeButton("owner_blacklist_add", "Adicionar blacklist"),
      makeButton("owner_blacklist_remove", "Remover blacklist"),
      makeButton("owner_status", "Alternar status")
    ),
    new ActionRowBuilder().addComponents(
      makeButton("owner_servers", "Lista de servidores"),
      makeButton("owner_blacklist_log", "Canal de logs"),
      makeButton("owner_refresh", "Atualizar")
    )
  ];

  return {
    embeds: [embed],
    components: rows,
    allowedMentions: { parse: [] }
  };
}

async function showOwnerBlacklistModal(interaction, action) {
  const modal = new ModalBuilder()
    .setCustomId(`owner_blacklist_${action}_modal`)
    .setTitle(action === "add" ? "Adicionar à blacklist" : "Remover da blacklist");

  const userId = new TextInputBuilder()
    .setCustomId("owner_blacklist_user")
    .setLabel("ID do usuário")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(25);

  const reason = new TextInputBuilder()
    .setCustomId("owner_blacklist_reason")
    .setLabel("Motivo")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(action === "add")
    .setMaxLength(500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(userId),
    new ActionRowBuilder().addComponents(reason)
  );

  await interaction.showModal(modal);
}

async function showOwnerStatusModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("owner_status_modal")
    .setTitle("Texto do status");

  const textInput = new TextInputBuilder()
    .setCustomId("owner_status_text")
    .setLabel("Novo texto do status")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100)
    .setValue(data.global.statusText || "Melhorando seu servidor");

  modal.addComponents(
    new ActionRowBuilder().addComponents(textInput)
  );

  await interaction.showModal(modal);
}

function buildOwnerServerList() {
  const guilds = [...client.guilds.cache.values()].slice(0, 25);

  const description = guilds.length
    ? guilds.map((guild, index) =>
      `**${index + 1}.** ${cleanText(guild.name, 80)} — \`${guild.id}\``
    ).join("\n")
    : "O bot ainda não está em nenhum servidor.";

  const components = [];

  if (guilds.length) {
    const select = new StringSelectMenuBuilder()
      .setCustomId("owner_server_select")
      .setPlaceholder("Escolha um servidor")
      .addOptions(
        guilds.map(guild => ({
          label: cleanText(guild.name, 100),
          description: `ID: ${guild.id}`,
          value: guild.id
        }))
      );

    components.push(new ActionRowBuilder().addComponents(select));
  }

  components.push(
    new ActionRowBuilder().addComponents(
      makeButton("owner_back", "Voltar")
    )
  );

  return {
    embeds: [
      makeEmbed(
        "Servidores do ZYPhor",
        `${description}\n\nSelecione um servidor para sair dele.`
      )
    ],
    components,
    allowedMentions: { parse: [] }
  };
}

async function handleOwnerInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("owner_")) return false;

  if (!isOwner(interaction.user.id)) {
    await safeReply(interaction, {
      content: "Este painel é exclusivo do proprietário global.",
      ephemeral: true
    });
    return true;
  }

  if (interaction.isButton()) {
    if (id === "owner_refresh") {
      await safeUpdate(interaction, buildOwnerPanel());
      return true;
    }

    if (id === "owner_back") {
      await safeUpdate(interaction, buildOwnerPanel());
      return true;
    }

    if (id === "owner_maintenance") {
      data.global.maintenance = !data.global.maintenance;
      saveData();

      await safeUpdate(interaction, buildOwnerPanel());
      return true;
    }

    if (id === "owner_blacklist_add") {
      await showOwnerBlacklistModal(interaction, "add");
      return true;
    }

    if (id === "owner_blacklist_remove") {
      await showOwnerBlacklistModal(interaction, "remove");
      return true;
    }

    if (id === "owner_status") {
      await showOwnerStatusModal(interaction);
      return true;
    }

    if (id === "owner_servers") {
      await safeUpdate(interaction, buildOwnerServerList());
      return true;
    }

    if (id === "owner_blacklist_log") {
      await interaction.reply({
        content: "Selecione o canal de logs da blacklist global:",
        components: [
          new ActionRowBuilder().addComponents(
            makeChannelSelect(
              "owner_blacklist_log_channel",
              "Canal de logs",
              [ChannelType.GuildText]
            )
          )
        ],
        ephemeral: true
      });
      return true;
    }
  }

  if (interaction.isStringSelectMenu() && id === "owner_server_select") {
    const guildId = interaction.values[0];
    const guild = client.guilds.cache.get(guildId);

    if (!guild) {
      await safeReply(interaction, {
        content: "Esse servidor não está mais disponível.",
        ephemeral: true
      });
      return true;
    }

    await safeReply(interaction, {
      content: `Confirme a saída do servidor **${cleanText(guild.name, 100)}**.`,
      components: [
        new ActionRowBuilder().addComponents(
          makeButton(`owner_leave_${guild.id}`, "Sair do servidor"),
          makeButton("owner_cancel_leave", "Cancelar")
        )
      ],
      ephemeral: true
    });

    return true;
  }

  if (interaction.isButton() && id.startsWith("owner_leave_")) {
    const guildId = id.slice("owner_leave_".length);
    const guild = client.guilds.cache.get(guildId);

    if (!guild) {
      await safeReply(interaction, {
        content: "Servidor não encontrado.",
        ephemeral: true
      });
      return true;
    }

    await guild.leave();

    await safeReply(interaction, {
      content: "O bot saiu do servidor.",
      ephemeral: true
    });

    return true;
  }

  if (interaction.isButton() && id === "owner_cancel_leave") {
    await safeReply(interaction, {
      content: "Ação cancelada.",
      ephemeral: true
    });
    return true;
  }

  if (interaction.isChannelSelectMenu() && id === "owner_blacklist_log_channel") {
    data.global.blacklistLogChannelId = interaction.values[0];
    saveData();

    await safeReply(interaction, {
      content: "Canal de logs globais configurado.",
      ephemeral: true
    });
    return true;
  }

  if (interaction.isModalSubmit()) {
    if (id === "owner_status_modal") {
      data.global.statusText = cleanText(
        interaction.fields.getTextInputValue("owner_status_text"),
        100
      );

      data.global.statusMode = "custom";
      saveData();

      await safeReply(interaction, {
        content: "Texto do status atualizado. Ele será aplicado pelo sistema de presença.",
        ephemeral: true
      });
      return true;
    }

    if (
      id === "owner_blacklist_add_modal" ||
      id === "owner_blacklist_remove_modal"
    ) {
      const userId = interaction.fields
        .getTextInputValue("owner_blacklist_user")
        .trim();

      const reason = interaction.fields.fields.has("owner_blacklist_reason")
        ? interaction.fields.getTextInputValue("owner_blacklist_reason")
        : "Remoção solicitada pelo proprietário";

      if (!/^\d{17,20}$/.test(userId)) {
        await safeReply(interaction, {
          content: "ID de usuário inválido.",
          ephemeral: true
        });
        return true;
      }

      if (id === "owner_blacklist_add_modal") {
        addGlobalBlacklist(userId, reason, interaction.user.id);
      } else {
        removeGlobalBlacklist(userId, interaction.user.id);
      }

      const logChannelId = data.global.blacklistLogChannelId;
      const logChannel = logChannelId
        ? await client.channels.fetch(logChannelId).catch(() => null)
        : null;

      if (logChannel?.isTextBased()) {
        await logChannel.send({
          embeds: [
            makeEmbed(
              id === "owner_blacklist_add_modal"
                ? "Blacklist global — Adicionado"
                : "Blacklist global — Removido",
              `Usuário: <@${userId}> (\`${userId}\`)\nResponsável: <@${interaction.user.id}>\nMotivo: ${cleanText(reason, 500)}`
            )
          ],
          allowedMentions: { parse: [] }
        }).catch(() => null);
      }

      await safeReply(interaction, {
        content: "Operação de blacklist processada.",
        ephemeral: true
      });

      return true;
    }
  }

  return false;
}

// ==========================================
// FIM DA PARTE 16/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 17/18
// INTEGRAÇÃO E EVENTOS
// ==========================================

const RECENT_MESSAGES = new Map();

function parseDuration(value) {
  if (!value) return null;

  const match = String(value).toLowerCase().match(/^(\d+)(s|m|h|d)$/);

  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2];

  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  };

  const duration = amount * multipliers[unit];

  if (!Number.isSafeInteger(duration) || duration <= 0) return null;

  return duration;
}

function replaceWelcomeVariables(text, member) {
  return String(text || "")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", cleanText(member.user.username, 80))
    .replaceAll("{server}", cleanText(member.guild.name, 100))
    .replaceAll("{members}", String(member.guild.memberCount));
}

async function handleMemberJoin(member) {
  const gd = getGuildData(member.guild.id);

  if (gd.welcome?.enabled && gd.welcome.channelId) {
    const channel = await member.guild.channels.fetch(
      gd.welcome.channelId
    ).catch(() => null);

    if (channel?.isTextBased()) {
      const embed = makeEmbed(
        gd.welcome.title || "Bem-vindo(a)!",
        replaceWelcomeVariables(
          gd.welcome.message || "Seja bem-vindo(a), {user}!",
          member
        )
      );

      const image = getImageUrl(gd.welcome.imageUrl);
      if (image) embed.setImage(image);

      await channel.send({
        content: `<@${member.id}>`,
        embeds: [embed],
        allowedMentions: { users: [member.id] }
      }).catch(() => null);
    }
  }

  await sendLog(
    member.guild,
    "memberJoin",
    makeEmbed(
      "Membro entrou",
      `Usuário: ${member.user.tag}\nID: ${member.id}`
    )
  );
}

async function handleMemberLeave(member) {
  await sendLog(
    member.guild,
    "memberLeave",
    makeEmbed(
      "Membro saiu",
      `Usuário: ${member.user?.tag || "Desconhecido"}\nID: ${member.id}`
    )
  );
}

async function handleTermsAccept(interaction) {
  const gd = getGuildData(interaction.guild.id);
  const terms = gd.terms;

  if (!terms.enabled || !terms.roleId) {
    await safeReply(interaction, {
      content: "O sistema de termos não está configurado.",
      ephemeral: true
    });
    return;
  }

  const member = await interaction.guild.members.fetch(
    interaction.user.id
  ).catch(() => null);

  const role = await interaction.guild.roles.fetch(
    terms.roleId
  ).catch(() => null);

  if (!member || !role) {
    await safeReply(interaction, {
      content: "Não consegui localizar o membro ou o cargo configurado.",
      ephemeral: true
    });
    return;
  }

  if (member.roles.cache.has(role.id)) {
    await safeReply(interaction, {
      content: "Você já aceitou os termos.",
      ephemeral: true
    });
    return;
  }

  try {
    await member.roles.add(role, "Aceitou os termos do servidor");

    await safeReply(interaction, {
      content: "Termos aceitos! Seu cargo foi liberado.",
      ephemeral: true
    });
  } catch (error) {
    console.error("[ZYPhor] Erro ao entregar cargo dos termos:", error);

    await safeReply(interaction, {
      content: "Não consegui entregar o cargo. A equipe precisa conferir minhas permissões.",
      ephemeral: true
    });
  }
}

async function handleTicketAI(message) {
  if (!message.guild || message.author.bot) return false;

  const info = getTicketInfo(message.channel);

  if (!info || info.status === "claimed") return false;
  if (info.owner !== message.author.id) return false;

  const gd = getGuildData(message.guild.id);

  if (!gd.ai?.enabled || !gd.ai?.ticketAI) return false;

  const member = message.member;

  if (member && (isSupport(member) || isStaff(member))) {
    return false;
  }

  const key = getAIHistoryKey("ticket", message.channel.id);

  if (isOnAICooldown(key)) return true;

  await message.channel.sendTyping().catch(() => null);

  try {
    const answer = await askAI(
      "ticket",
      message.channel.id,
      message.content,
      GENERAL_AI_PROMPT
    );

    if (answer) {
      await message.reply({
        content: cleanText(answer, 1900),
        allowedMentions: { users: [message.author.id] }
      });
    }
  } catch (error) {
    console.error("[ZYPhor] Erro na Maia do ticket:", error);
  }

  return true;
}

async function handleGuildBlacklist(message) {
  const gd = getGuildData(message.guild.id);

  gd.blacklist ||= [];

  if (!gd.blacklist.includes(message.author.id)) return false;

  await message.reply({
    content: "Você não pode utilizar os recursos do bot neste servidor.",
    allowedMentions: { parse: [] }
  }).catch(() => null);

  return true;
}

async function routeInteraction(interaction) {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "config") {
      await openConfigPanel(interaction);
      return;
    }
  }

  if (!interaction.customId) return;

  const id = interaction.customId;

  if (id.startsWith("owner_")) {
    await handleOwnerInteraction(interaction);
    return;
  }

  if (id === "terms_accept") {
    await handleTermsAccept(interaction);
    return;
  }

  if (id === "ticket_open") {
    await openTicket(interaction);
    return;
  }

  if (id === "ticket_claim") {
    await claimTicket(interaction);
    return;
  }

  if (id === "ticket_close") {
    await closeTicket(interaction);
    return;
  }

  if (id.startsWith("cfg_")) {
    await handleConfigNavigation(interaction);
    return;
  }

  if (id.startsWith("ai_")) {
    await handleAIConfigInteraction(interaction);
    return;
  }

  if (id.startsWith("ticket_")) {
    const handled = await handleTicketConfigInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("clean_")) {
    const handled = await handleCleaningInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("welcome_") || id.startsWith("terms_")) {
    const handled = await handleWelcomeTermsInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("announcement_")) {
    const handled = await handleAnnouncementInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("security_")) {
    const handled = await handleSecurityConfigInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("moderation_")) {
    await safeReply(interaction, {
      content: "Use os comandos de moderação disponíveis no servidor.",
      ephemeral: true
    });
    return;
  }

  if (id.startsWith("logs_")) {
    const handled = await handleLogsConfigInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("blacklist_")) {
    const handled = await handleBlacklistConfigInteraction(interaction);
    if (handled) return;
  }

  if (id.startsWith("permissions_")) {
    const handled = await handlePermissionsConfigInteraction(interaction);
    if (handled) return;
  }
}

client.on("interactionCreate", async interaction => {
  try {
    await routeInteraction(interaction);
  } catch (error) {
    console.error("[ZYPhor] Erro em interação:", error);

    await safeReply(interaction, {
      content: "Ocorreu um erro ao executar essa ação. Confira o console do bot.",
      ephemeral: true
    }).catch(() => null);
  }
});

client.on("messageCreate", async message => {
  try {
    if (message.author.bot) return;

    RECENT_MESSAGES.set(message.id, {
      authorId: message.author.id,
      authorTag: message.author.tag,
      channelId: message.channel.id,
      guildId: message.guild?.id || null,
      content: message.content,
      attachments: [...message.attachments.values()].map(file => file.url),
      createdAt: message.createdTimestamp
    });

    if (RECENT_MESSAGES.size > 2000) {
      const oldest = RECENT_MESSAGES.keys().next().value;
      RECENT_MESSAGES.delete(oldest);
    }

    if (!message.guild) {
      await handleDMMessage(message);
      return;
    }

    if (isBlacklisted(message.author.id)) {
      await message.reply({
        content: "Seu acesso aos recursos globais do ZYPhor está bloqueado.",
        allowedMentions: { parse: [] }
      }).catch(() => null);
      return;
    }

    if (
      data.global.maintenance &&
      !isOwner(message.author.id)
    ) {
      await message.reply({
        content: "O ZYPhor está em manutenção no momento.",
        allowedMentions: { parse: [] }
      }).catch(() => null);
      return;
    }

    if (await handleGuildBlacklist(message)) return;

    if (await handleModerationCommand(message)) return;

    if (await handleGameCommands(message)) return;

    if (await handleQuizAnswer(message)) return;

    if (await handleSecurityMessage(message)) return;

    const ticketHandled = await handleTicketAI(message);
    if (ticketHandled) return;

    await handleGuildAIMessage(message);
  } catch (error) {
    console.error("[ZYPhor] Erro em messageCreate:", error);
  }
});

client.on("messageDelete", async message => {
  try {
    const saved = RECENT_MESSAGES.get(message.id);

    const guildId = message.guild?.id || saved?.guildId;
    if (!guildId) return;

    const guild = client.guilds.cache.get(guildId);
    if (!guild) return;

    const content = saved?.content || message.content || "Conteúdo não disponível";
    const author = saved?.authorTag || message.author?.tag || "Desconhecido";
    const channelId = saved?.channelId || message.channelId;

    await sendLog(
      guild,
      "messageDelete",
      makeEmbed(
        "Mensagem apagada",
        [
          `**Autor:** ${author}`,
          `**Canal:** <#${channelId}>`,
          `**Mensagem:** ${cleanText(content, 1200)}`
        ].join("\n")
      )
    );

    RECENT_MESSAGES.delete(message.id);
  } catch (error) {
    console.error("[ZYPhor] Erro em messageDelete:", error);
  }
});

client.on("messageUpdate", async (oldMessage, newMessage) => {
  try {
    if (!newMessage.guild) return;
    if (newMessage.author?.bot) return;

    const before = oldMessage.content || "Conteúdo anterior indisponível";
    const after = newMessage.content || "Conteúdo novo indisponível";

    if (before === after) return;

    await sendLog(
      newMessage.guild,
      "messageEdit",
      makeEmbed(
        "Mensagem editada",
        [
          `**Autor:** ${newMessage.author?.tag || "Desconhecido"}`,
          `**Canal:** ${newMessage.channel}`,
          `**Antes:** ${cleanText(before, 900)}`,
          `**Depois:** ${cleanText(after, 900)}`
        ].join("\n")
      )
    );
  } catch (error) {
    console.error("[ZYPhor] Erro em messageUpdate:", error);
  }
});

client.on("guildMemberAdd", async member => {
  try {
    await handleMemberJoin(member);
  } catch (error) {
    console.error("[ZYPhor] Erro em guildMemberAdd:", error);
  }
});

client.on("guildMemberRemove", async member => {
  try {
    await handleMemberLeave(member);
  } catch (error) {
    console.error("[ZYPhor] Erro em guildMemberRemove:", error);
  }
});

client.on("guildCreate", async guild => {
  console.log(`[ZYPhor] Entrou no servidor: ${guild.name} (${guild.id})`);
  getGuildData(guild.id);
  saveData();
});

client.on("guildDelete", guild => {
  console.log(`[ZYPhor] Saiu do servidor: ${guild.name} (${guild.id})`);
});

// ==========================================
// FIM DA PARTE 17/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 18/18
// PAINÉIS FINAIS E INICIALIZAÇÃO
// ==========================================

// ---------- PAINEL DE SEGURANÇA ----------

function zySecurityPanel(guild) {
  return buildSecurityConfigPanel(guild);
}

// ---------- PAINEL DE MODERAÇÃO ----------

function zyModerationContainer(guild) {
  const gd = getGuildData(guild.id);

  return {
    embeds: [
      makeEmbed(
        "Moderação",
        [
          "**Comandos disponíveis:**",
          "`z!warn @usuário motivo`",
          "`z!warnings @usuário`",
          "`z!clearwarns @usuário`",
          "`z!timeout @usuário 10m motivo`",
          "`z!untimeout @usuário`",
          "`z!kick @usuário motivo`",
          "`z!ban @usuário motivo`",
          "",
          `**Canal de logs:** ${getChannelMention(gd.logs?.moderation)}`
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("moderation_back", "Voltar")
      )
    ]
  };
}

// ---------- PAINEL DE LOGS ----------

function buildLogsConfigPanel(guild) {
  const gd = getGuildData(guild.id);
  const labels = {
    messageDelete: "Mensagens apagadas",
    messageEdit: "Mensagens editadas",
    memberJoin: "Entradas",
    memberLeave: "Saídas",
    moderation: "Moderação",
    tickets: "Tickets",
    security: "Segurança",
    blacklist: "Blacklist",
    config: "Configurações"
  };

  const lines = Object.entries(labels).map(([key, label]) =>
    `**${label}:** ${getChannelMention(gd.logs[key])}`
  );

  const typeSelect = new StringSelectMenuBuilder()
    .setCustomId("logs_type")
    .setPlaceholder("Escolher categoria de log")
    .addOptions(
      Object.entries(labels).map(([value, label]) => ({
        label,
        value
      }))
    );

  return {
    embeds: [
      makeEmbed(
        "Logs — Configuração",
        [
          ...lines,
          "",
          "Escolha uma categoria e depois selecione o canal."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(typeSelect),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("logs_channel", "Canal para a categoria escolhida", [ChannelType.GuildText])
      ),
      new ActionRowBuilder().addComponents(
        makeButton("logs_back", "Voltar")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function handleLogsConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("logs_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const gd = getGuildData(interaction.guild.id);
  gd.logs ||= {};

  if (interaction.isButton() && id === "logs_back") {
    await safeUpdate(interaction, buildConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isStringSelectMenu() && id === "logs_type") {
    const type = interaction.values[0];

    const validTypes = [
      "messageDelete", "messageEdit", "memberJoin",
      "memberLeave", "moderation", "tickets",
      "security", "blacklist", "config"
    ];

    if (!validTypes.includes(type)) return true;

    gd.logs.pendingType = type;
    saveData();

    await safeReply(interaction, {
      content: `Categoria selecionada: **${type}**. Agora escolha o canal no painel.`,
      ephemeral: true
    });

    return true;
  }

  if (interaction.isChannelSelectMenu() && id === "logs_channel") {
    const type = gd.logs.pendingType;

    if (!type) {
      await safeReply(interaction, {
        content: "Escolha primeiro uma categoria de log.",
        ephemeral: true
      });
      return true;
    }

    const channel = await interaction.guild.channels.fetch(
      interaction.values[0]
    ).catch(() => null);

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Canal inválido.",
        ephemeral: true
      });
      return true;
    }

    gd.logs[type] = channel.id;
    delete gd.logs.pendingType;
    saveData();

    await safeUpdate(interaction, buildLogsConfigPanel(interaction.guild));
    return true;
  }

  return false;
}

// ---------- PAINEL DE BLACKLIST DO SERVIDOR ----------

function buildBlacklistConfigPanel(guild) {
  const security = getSecuritySettings(guild);

  return {
    embeds: [
      makeEmbed(
        "Blacklist — Servidor",
        [
          `**Palavras bloqueadas:** ${security.blockedWords.length}`,
          `**Canal de registros:** ${getChannelMention(security.logChannelId)}`,
          "",
          "A blacklist deste painel vale somente para este servidor.",
          "A blacklist global continua sendo controlada exclusivamente pelo proprietário."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeButton("blacklist_words", "Editar palavras"),
        makeButton("blacklist_back", "Voltar")
      ),
      new ActionRowBuilder().addComponents(
        makeChannelSelect("blacklist_channel", "Canal de registros", [ChannelType.GuildText])
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function handleBlacklistConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("blacklist_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const security = getSecuritySettings(interaction.guild);

  if (interaction.isButton()) {
    if (id === "blacklist_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "blacklist_words") {
      await showBlockedWordsModal(interaction);
      return true;
    }
  }

  if (interaction.isChannelSelectMenu() && id === "blacklist_channel") {
    const channel = await interaction.guild.channels.fetch(
      interaction.values[0]
    ).catch(() => null);

    if (!channel || channel.type !== ChannelType.GuildText) {
      await safeReply(interaction, {
        content: "Canal inválido.",
        ephemeral: true
      });
      return true;
    }

    security.logChannelId = channel.id;
    saveData();

    await safeUpdate(interaction, buildBlacklistConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isModalSubmit() && id === "security_words_modal") {
    const raw = interaction.fields.getTextInputValue("blocked_words");

    security.blockedWords = [
      ...new Set(
        raw.split(",")
          .map(word => cleanText(word.trim().toLowerCase(), 40))
          .filter(Boolean)
      )
    ].slice(0, 100);

    saveData();

    await safeReply(interaction, {
      content: "Palavras bloqueadas atualizadas.",
      ephemeral: true
    });
    return true;
  }

  return false;
}

// ---------- PAINEL DE PERMISSÕES ----------

function buildPermissionsConfigPanel(guild) {
  const permissions = getGuildData(guild.id).permissions;

  return {
    embeds: [
      makeEmbed(
        "Permissões — Configuração",
        [
          `**Administradores por cargo:** ${permissions.adminRoleIds.length}`,
          `**Administradores por usuário:** ${permissions.adminUserIds.length}`,
          `**Líderes da equipe:** ${permissions.leaderRoleIds.length}`,
          `**Equipe:** ${permissions.staffRoleIds.length}`,
          `**Suporte:** ${permissions.supportRoleIds.length}`,
          "",
          "Administradores podem acessar o /config deste servidor.",
          "Somente o proprietário global acessa o painel z!painel."
        ].join("\n")
      )
    ],
    components: [
      new ActionRowBuilder().addComponents(
        makeRoleSelect("permissions_admin_role", "Cargo administrador")
      ),
      new ActionRowBuilder().addComponents(
        makeRoleSelect("permissions_leader_role", "Cargo líder da equipe")
      ),
      new ActionRowBuilder().addComponents(
        makeRoleSelect("permissions_staff_role", "Cargo da equipe")
      ),
      new ActionRowBuilder().addComponents(
        makeButton("permissions_admin_user", "Adicionar administrador por ID"),
        makeButton("permissions_back", "Voltar")
      )
    ],
    allowedMentions: { parse: [] }
  };
}

async function showAdminUserModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("permissions_admin_user_modal")
    .setTitle("Administrador do servidor");

  const userId = new TextInputBuilder()
    .setCustomId("permissions_user_id")
    .setLabel("ID do usuário")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(25);

  modal.addComponents(
    new ActionRowBuilder().addComponents(userId)
  );

  await interaction.showModal(modal);
}

async function handlePermissionsConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id.startsWith("permissions_")) return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  const permissions = getGuildData(interaction.guild.id).permissions;

  if (interaction.isButton()) {
    if (id === "permissions_back") {
      await safeUpdate(interaction, buildConfigPanel(interaction.guild));
      return true;
    }

    if (id === "permissions_admin_user") {
      await showAdminUserModal(interaction);
      return true;
    }
  }

  if (interaction.isRoleSelectMenu()) {
    const roleId = interaction.values[0];

    if (!roleId || !interaction.guild.roles.cache.has(roleId)) {
      await safeReply(interaction, {
        content: "Cargo inválido.",
        ephemeral: true
      });
      return true;
    }

    const roleSettings = {
      permissions_admin_role: "adminRoleIds",
      permissions_leader_role: "leaderRoleIds",
      permissions_staff_role: "staffRoleIds"
    };

    const property = roleSettings[id];

    if (!property) return false;

    permissions[property] = [roleId];
    saveData();

    await safeUpdate(interaction, buildPermissionsConfigPanel(interaction.guild));
    return true;
  }

  if (interaction.isModalSubmit() && id === "permissions_admin_user_modal") {
    const userId = interaction.fields
      .getTextInputValue("permissions_user_id")
      .trim();

    if (!/^\d{17,20}$/.test(userId)) {
      await safeReply(interaction, {
        content: "ID inválido.",
        ephemeral: true
      });
      return true;
    }

    if (!permissions.adminUserIds.includes(userId)) {
      permissions.adminUserIds.push(userId);
    }

    saveData();

    await safeReply(interaction, {
      content: "Administrador adicionado para este servidor.",
      ephemeral: true
    });

    return true;
  }

  return false;
}

// ---------- PAINEL DE MODERAÇÃO: VOLTAR ----------

async function handleModerationPanelInteraction(interaction) {
  if (interaction.customId !== "moderation_back") return false;

  if (!interaction.guild || !canManageBotConfig(interaction.member)) {
    await denyConfigAccess(interaction);
    return true;
  }

  await safeUpdate(interaction, buildConfigPanel(interaction.guild));
  return true;
}

// ---------- PRESENÇA ROXA ----------

const STATUS_ROTATION = [
  "Melhorando seu servidor",
  "Protegendo sua comunidade",
  "Cuidando do seu servidor"
];

function updateZyphorPresence() {
  if (!client.user) return;

  const text = data.global.statusMode === "custom"
    ? data.global.statusText
    : STATUS_ROTATION[statusIndex % STATUS_ROTATION.length];

  client.user.setPresence({
    activities: [
      {
        name: cleanText(text, 100),
        type: ActivityType.Streaming,
        url: "https://www.twitch.tv/discord"
      }
    ],
    status: "online"
  });

  statusIndex++;
}

function startZyphorStatusRotation() {
  if (statusTimer) clearInterval(statusTimer);

  updateZyphorPresence();

  statusTimer = setInterval(() => {
    if (data.global.statusMode === "auto") {
      updateZyphorPresence();
    }
  }, 30000);
}

// ---------- COMANDO GLOBAL z!painel ----------

client.on("messageCreate", async message => {
  if (message.author.bot || !message.guild) return;

  if (message.content.trim().toLowerCase() !== "z!painel") return;

  if (!isOwner(message.author.id)) {
    await message.reply({
      content: "Somente o proprietário global pode abrir esse painel.",
      allowedMentions: { parse: [] }
    });
    return;
  }

  await message.reply(buildOwnerPanel());
});

// ---------- COMANDO /config ----------

async function registerZyphorCommands() {
  const command = new SlashCommandBuilder()
    .setName("config")
    .setDescription("Abrir o painel de configuração do ZYPhor.");

  await client.application.commands.set([command]);
}

// ---------- INICIALIZAÇÃO ----------

client.once("ready", async () => {
  if (readyOnce) return;
  readyOnce = true;

  console.log("----------------------------------");
  console.log("ZYPhor Bot iniciado.");
  console.log(`Usuário: ${client.user.tag}`);
  console.log(`Servidores: ${client.guilds.cache.size}`);
  console.log(`Maia: ${groq ? "Preparada" : "Sem GROQ_API_KEY"}`);
  console.log("----------------------------------");

  for (const guild of client.guilds.cache.values()) {
    getGuildData(guild.id);
  }

  saveData();

  startZyphorStatusRotation();

  try {
    await registerZyphorCommands();
    console.log("[ZYPhor] Comando /config registrado.");
  } catch (error) {
    console.error("[ZYPhor] Erro ao registrar /config:", error);
  }
});

client.on("error", error => {
  console.error("[ZYPhor] Erro do Discord:", error);
});

process.on("unhandledRejection", error => {
  console.error("[ZYPhor] Promise rejeitada:", error);
});

process.on("uncaughtException", error => {
  console.error("[ZYPhor] Exceção não tratada:", error);
});

process.on("SIGTERM", () => {
  shuttingDown = true;

  if (statusTimer) clearInterval(statusTimer);

  saveData();
  client.destroy();
});

process.on("SIGINT", () => {
  shuttingDown = true;

  if (statusTimer) clearInterval(statusTimer);

  saveData();
  client.destroy();
});

if (!TOKEN) {
  console.error("[ZYPhor] Configure DISCORD_TOKEN nas variáveis da hospedagem.");
} else {
  client.login(TOKEN).catch(error => {
    console.error("[ZYPhor] Não foi possível iniciar:", error);
  });
}

// ==========================================
// FIM DA PARTE 18/18
// FIM DO INDEX.JS
// ==========================================
