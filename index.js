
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
  MessageFlags,
  ActivityType,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder
} = require("discord.js");

const Groq = require("groq-sdk");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PREFIX = "z!";
const OWNER_ID = "1533306874513068093";

const SUPPORT_LINK = "https://discord.gg/ABUc7zh2AG";
const FRIENDSHIP_LINK = "https://discord.gg/nMummAPr";

const DATA_PATH = path.join(__dirname, "data.json");

const TOKEN = process.env.DISCORD_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

// ÚNICA DECLARAÇÃO DE AI_SETTINGS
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

const AI_SESSIONS = new Map();
const AI_HISTORY = new Map();
const AI_COOLDOWNS = new Map();
const SPAM_TRACKER = new Map();
const USER_ACTION_COOLDOWNS = new Map();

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
  "Você é a inteligência artificial do ZYPhor Bot. Responda de forma educada, útil e natural. Não diga que é uma pessoa real. Responda no idioma do usuário.";

const ADMIN_AI_PROMPT =
  "Você é o assistente administrativo do ZYPhor Bot. Ajude administradores a entender configurações. Nunca altere configurações sem confirmação explícita e autorização.";

// ==========================================
// FIM DA PARTE 1/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 2/18
// SISTEMA DE DADOS
// ==========================================

function defaultGuildData() {
  return {
    config: {
      secondOwnerRole: null,
      adminRole: null,
      language: "pt"
    },

    ai: {
      enabled: true,
      memberChannel: null,
      adminChannel: null,
      mentionEnabled: true
    },

    tickets: {
      enabled: false,
      panelChannel: null,
      category: null,
      supportRole: null,
      logsChannel: null,
      title: "Central de atendimento",
      description: "Selecione abaixo o tipo de atendimento.",
      image: null,
      options: [
        {
          id: "duvida",
          label: "Dúvidas",
          description: "Preciso de ajuda",
          emoji: null
        }
      ]
    },

    welcome: {
      enabled: false,
      channel: null,
      message: "Bem-vindo(a), {user}, ao servidor {server}!",
      image: null
    },

    goodbye: {
      enabled: false,
      channel: null,
      message: "{username} saiu do servidor."
    },

    terms: {
      enabled: false,
      channel: null,
      role: null,
      text: "Leia e aceite os termos para continuar."
    },

    announcements: {
      channel: null
    },

    cleaning: {
      channel: null,
      usage: {},
      enabled: true
    },

    security: {
      enabled: true,
      antiSpam: true,
      antiInvite: true,
      antiMassMention: true,
      honeypot: false,
      honeypotAction: "timeout",
      blockedWords: [],
      ignoredChannels: [],
      ignoredRoles: [],
      logsChannel: null
    },

    moderation: {
      warnings: {},
      logsChannel: null
    }
  };
}

function defaultData() {
  return {
    version: 5,

    global: {
      maintenance: false,
      blacklist: [],
      statusMode: "auto",
      statusText: "Melhorando seu servidor"
    },

    guilds: {},
    users: {}
  };
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      fs.writeFileSync(
        DATA_PATH,
        JSON.stringify(defaultData(), null, 2)
      );
    }

    const parsed = JSON.parse(
      fs.readFileSync(DATA_PATH, "utf8")
    );

    const base = defaultData();

    return {
      ...base,
      ...parsed,

      global: {
        ...base.global,
        ...(parsed.global || {})
      },

      guilds: parsed.guilds || {},
      users: parsed.users || {}
    };

  } catch (error) {
    console.error(
      "[ZYPhor] Erro ao carregar data.json:",
      error
    );

    return defaultData();
  }
}

let data = loadData();

function saveData() {
  try {
    const temporaryPath = DATA_PATH + ".tmp";

    fs.writeFileSync(
      temporaryPath,
      JSON.stringify(data, null, 2)
    );

    fs.renameSync(temporaryPath, DATA_PATH);

    return true;

  } catch (error) {
    console.error(
      "[ZYPhor] Erro ao salvar dados:",
      error
    );

    return false;
  }
}

function getGuildData(guildId) {
  if (!data.guilds[guildId]) {
    data.guilds[guildId] = defaultGuildData();
    saveData();
  }

  const defaults = defaultGuildData();
  const current = data.guilds[guildId];

  for (const [key, value] of Object.entries(defaults)) {
    if (
      current[key] === undefined ||
      current[key] === null
    ) {
      current[key] = structuredClone(value);
      continue;
    }

    if (
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      current[key] = {
        ...value,
        ...current[key]
      };
    }
  }

  return current;
}

// ==========================================
// FIM DA PARTE 2/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 3/18
// SISTEMA DE COMPONENTES V2
// ==========================================

function makeContainer(title, description = "") {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `# ${title}\n${description}`
    )
  );

  return container;
}

function makeButton(
  customId,
  label,
  emoji = null,
  disabled = false
) {
  const button = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(disabled);

  if (emoji) {
    button.setEmoji(emoji);
  }

  return button;
}

function makeRow(...components) {
  return new ActionRowBuilder().addComponents(
    components
  );
}

async function sendV2(channel, components, extra = {}) {
  return channel.send({
    components,
    flags: MessageFlags.IsComponentsV2,
    ...extra
  });
}

async function replyV2(
  interaction,
  components,
  ephemeral = true
) {
  let flags = MessageFlags.IsComponentsV2;

  if (ephemeral) {
    flags |= MessageFlags.Ephemeral;
  }

  const payload = {
    components,
    flags
  };

  if (interaction.deferred || interaction.replied) {
    return interaction.followUp(payload);
  }

  return interaction.reply(payload);
}

async function safeReply(message, components) {
  try {
    return await message.reply({
      components,
      flags: MessageFlags.IsComponentsV2
    });

  } catch (error) {
    console.error(
      "[ZYPhor] Erro ao responder:",
      error
    );

    return null;
  }
}

function cleanText(value, maxLength = 1800) {
  return String(value || "")
    .replace(/@everyone/gi, "@ everyone")
    .replace(/@here/gi, "@ here")
    .slice(0, maxLength);
}

function replaceVariables(text, member) {
  return String(text || "")
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name)
    .replaceAll(
      "{members}",
      String(member.guild.memberCount)
    );
}

function getTextChannel(guild, channelId) {
  if (!channelId) return null;

  const channel = guild.channels.cache.get(channelId);

  return channel && channel.isTextBased()
    ? channel
    : null;
}

async function logEvent(guild, text) {
  try {
    const settings = getGuildData(guild.id);

    const channel =
      getTextChannel(
        guild,
        settings.security.logsChannel
      ) ||
      getTextChannel(
        guild,
        settings.moderation.logsChannel
      );

    if (!channel) return;

    await sendV2(channel, [
      makeContainer(
        "Registro do servidor",
        cleanText(text)
      )
    ]);

  } catch (error) {
    console.error(
      "[ZYPhor] Erro no registro:",
      error
    );
  }
}

// ==========================================
// FIM DA PARTE 3/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 4/18
// PERMISSÕES E UTILIDADES
// ==========================================

function isGlobalOwner(userId) {
  return userId === OWNER_ID;
}

function isServerManager(member) {
  if (!member) return false;

  if (isGlobalOwner(member.id)) {
    return true;
  }

  const settings = getGuildData(member.guild.id);

  return (
    member.permissions.has(
      PermissionsBitField.Flags.Administrator
    ) ||
    member.permissions.has(
      PermissionsBitField.Flags.ManageGuild
    ) ||
    (
      settings.config.secondOwnerRole &&
      member.roles.cache.has(
        settings.config.secondOwnerRole
      )
    )
  );
}

function hasPermission(member, permission) {
  return Boolean(
    member &&
    member.permissions &&
    member.permissions.has(permission)
  );
}

function canManageTarget(
  executor,
  target,
  botMember
) {
  if (!executor || !target || !botMember) {
    return false;
  }

  if (target.id === executor.id) return false;
  if (target.id === OWNER_ID) return false;
  if (target.id === botMember.id) return false;

  if (executor.guild.ownerId === target.id) {
    return false;
  }

  if (
    executor.id !== executor.guild.ownerId &&
    executor.roles.highest.comparePositionTo(
      target.roles.highest
    ) <= 0
  ) {
    return false;
  }

  return (
    botMember.roles.highest.comparePositionTo(
      target.roles.highest
    ) > 0
  );
}

function parseUserId(value) {
  const match = String(value || "").match(
    /\d{17,20}/
  );

  return match ? match[0] : null;
}

async function getMemberFromMessage(message, value) {
  const id = parseUserId(value);

  if (!id) return null;

  try {
    return await message.guild.members.fetch(id);
  } catch {
    return null;
  }
}

function parseDuration(value) {
  const number = Number(value);

  if (!Number.isFinite(number) || number <= 0) {
    return null;
  }

  return Math.min(number, 40320) * 60 * 1000;
}

function isOnAICooldown(userId) {
  const now = Date.now();

  const last = AI_COOLDOWNS.get(userId) || 0;

  if (now - last < AI_SETTINGS.cooldown) {
    return true;
  }

  AI_COOLDOWNS.set(userId, now);

  return false;
}

function isBlacklisted(userId) {
  return data.global.blacklist.includes(userId);
}

function isServerAdmin(member) {
  return Boolean(
    member &&
    (
      isServerManager(member) ||
      hasPermission(
        member,
        PermissionsBitField.Flags.ManageMessages
      ) ||
      hasPermission(
        member,
        PermissionsBitField.Flags.ModerateMembers
      )
    )
  );
}

function isSupportStaff(member, settings) {
  if (!member) return false;

  return (
    isServerManager(member) ||
    hasPermission(
      member,
      PermissionsBitField.Flags.ManageChannels
    ) ||
    Boolean(
      settings.tickets.supportRole &&
      member.roles.cache.has(
        settings.tickets.supportRole
      )
    )
  );
}

async function getBotMember(guild) {
  return (
    guild.members.me ||
    await guild.members.fetch(client.user.id)
  );
}

// ==========================================
// FIM DA PARTE 4/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 5/18
// ZYPHOR INTELLIGENCE — GROQ
// ==========================================

async function generateAIReply(
  messages,
  systemPrompt = GENERAL_AI_PROMPT
) {
  if (!groq) {
    throw new Error("GROQ_API_KEY não configurada.");
  }

  const response = await groq.chat.completions.create({
    model: AI_SETTINGS.model,
    messages: [
      { role: "system", content: systemPrompt },
      ...messages
    ],
    temperature: AI_SETTINGS.temperature,
    max_tokens: AI_SETTINGS.maxTokens
  });

  return (
    response.choices?.[0]?.message?.content?.trim() ||
    "Não consegui formular uma resposta agora."
  );
}

function getHistoryKey(type, id) {
  return `${type}:${id}`;
}

async function askAI(
  type,
  id,
  text,
  systemPrompt = GENERAL_AI_PROMPT
) {
  const key = getHistoryKey(type, id);

  if (!AI_HISTORY.has(key)) {
    AI_HISTORY.set(key, []);
  }

  const history = AI_HISTORY.get(key);

  history.push({
    role: "user",
    content: cleanText(text, 3000)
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

  AI_HISTORY.set(key, limitedHistory.slice(-12));

  return answer;
}

async function answerGuildAI(
  message,
  userText = message.content
) {
  const answer = await askAI(
    "guild",
    `${message.guild.id}:${message.author.id}`,
    userText
  );

  await sendV2(message.channel, [
    makeContainer(
      "ZYPhor Intelligence",
      cleanText(answer)
    )
  ]);
}

async function handleGuildAIMessage(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);

  if (!settings.ai.enabled) return;
  if (isBlacklisted(message.author.id)) return;

  if (
    settings.ai.memberChannel &&
    message.channel.id === settings.ai.memberChannel
  ) {
    if (isOnAICooldown(message.author.id)) return;

    await answerGuildAI(message);
    return;
  }

  if (
    settings.ai.adminChannel &&
    message.channel.id === settings.ai.adminChannel
  ) {
    if (!isServerManager(message.member)) return;
    if (isOnAICooldown(message.author.id)) return;

    const answer = await askAI(
      "admin",
      `${message.guild.id}:${message.author.id}`,
      message.content,
      ADMIN_AI_PROMPT
    );

    await sendV2(message.channel, [
      makeContainer(
        "ZYPhor — Assistente administrativo",
        cleanText(answer)
      )
    ]);

    return;
  }

  if (
    settings.ai.mentionEnabled &&
    message.mentions.has(client.user) &&
    !message.mentions.everyone
  ) {
    if (isOnAICooldown(message.author.id)) return;

    const cleaned = message.content
      .replace(
        new RegExp(`<@!?${client.user.id}>`, "g"),
        ""
      )
      .trim();

    if (cleaned) {
      await answerGuildAI(message, cleaned);
    }
  }
}

async function handleDMMessage(message) {
  if (message.guild || message.author.bot) return;
  if (isBlacklisted(message.author.id)) return;

  const text = message.content.trim();
  if (!text) return;

  const command = text.toLowerCase();

  if (command === "z!conversar") {
    AI_HISTORY.delete(getHistoryKey("dm", message.author.id));
    AI_SESSIONS.set(message.author.id, true);

    await sendV2(message.channel, [
      makeContainer(
        "ZYPhor — Conversa iniciada",
        "Pode mandar sua mensagem. Estou aqui para ajudar.\n\nComunidade: " +
        FRIENDSHIP_LINK
      )
    ]);
    return;
  }

  if (command === "z!stop") {
    AI_HISTORY.delete(getHistoryKey("dm", message.author.id));
    AI_SESSIONS.delete(message.author.id);

    await sendV2(message.channel, [
      makeContainer(
        "Conversa encerrada",
        "Seu histórico temporário desta conversa foi limpo."
      )
    ]);
    return;
  }

  if (["z!ajuda", "z!help", "z!ayuda"].includes(command)) {
    await sendV2(message.channel, [
      makeContainer(
        "ZYPhor — Ajuda",
        "`z!conversar` — iniciar conversa\n" +
        "`z!stop` — encerrar conversa\n" +
        "`z!ajuda` — mostrar ajuda\n\n" +
        "Comunidade: " + FRIENDSHIP_LINK + "\n" +
        "Suporte: " + SUPPORT_LINK
      )
    ]);
    return;
  }

  if (isOnAICooldown(message.author.id)) return;

  try {
    AI_SESSIONS.set(message.author.id, true);

    const answer = await askAI(
      "dm",
      message.author.id,
      text,
      GENERAL_AI_PROMPT
    );

    await sendV2(message.channel, [
      makeContainer(
        "ZYPhor Intelligence",
        cleanText(answer)
      )
    ]);
  } catch (error) {
    console.error("[ZYPhor AI DM]", error);

    await sendV2(message.channel, [
      makeContainer(
        "IA temporariamente indisponível",
        "Tente novamente mais tarde."
      )
    ]);
  }
}

// ==========================================
// FIM DA PARTE 5/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 6/18
// PAINEL PRINCIPAL /CONFIG
// ==========================================

function buildConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = makeContainer(
    "ZYPhor — Central de configurações",
    "Configure os sistemas do seu servidor por este painel.\n\n" +
    `${EMOJI.config} **Servidor:** ${guild.name}\n` +
    `${EMOJI.online} **IA:** ${settings.ai.enabled ? "Ativada" : "Desativada"}\n` +
    `${EMOJI.protegido} **Segurança:** ${settings.security.enabled ? "Ativada" : "Desativada"}\n` +
    `${EMOJI.documento} **Tickets:** ${settings.tickets.enabled ? "Ativados" : "Desativados"}`
  );

  container.addSeparatorComponents(
    new SeparatorBuilder()
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("cfg_ai", "Inteligência artificial", EMOJI.config),
      makeButton("cfg_tickets", "Tickets", EMOJI.documento)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("cfg_welcome", "Boas-vindas", EMOJI.posse),
      makeButton("cfg_terms", "Termos", EMOJI.regras)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("cfg_security", "Segurança", EMOJI.protegido),
      makeButton("cfg_cleaning", "Limpeza", EMOJI.lixo)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("cfg_announcements", "Avisos", EMOJI.alerta),
      makeButton("cfg_moderation", "Moderação", EMOJI.ban)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("cfg_refresh", "Atualizar painel", EMOJI.procurar)
    )
  );

  return container;
}

async function openConfigPanel(interaction) {
  if (!interaction.guild) {
    return replyV2(interaction, [
      makeContainer(
        "Configuração indisponível",
        "Use `/config` dentro de um servidor."
      )
    ]);
  }

  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer(
        "Acesso negado",
        "Você precisa ter permissão de administrador ou ser responsável autorizado pelo servidor."
      )
    ]);
  }

  return replyV2(
    interaction,
    [buildConfigPanel(interaction.guild)]
  );
}

// ==========================================
// FIM DA PARTE 6/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 7/18
// CONFIGURAÇÃO DA IA
// ==========================================

function buildAIConfigPanel(guild) {
  const settings = getGuildData(guild.id);

  const container = makeContainer(
    "ZYPhor — Inteligência artificial",
    "Configure os canais de atendimento inteligente.\n\n" +
    `**Sistema:** ${settings.ai.enabled ? "Ativado" : "Desativado"}\n` +
    `**Canal dos membros:** ${settings.ai.memberChannel ? `<#${settings.ai.memberChannel}>` : "Não configurado"}\n` +
    `**Canal dos administradores:** ${settings.ai.adminChannel ? `<#${settings.ai.adminChannel}>` : "Não configurado"}\n` +
    `**Respostas por menção:** ${settings.ai.mentionEnabled ? "Ativadas" : "Desativadas"}`
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "ai_toggle",
        settings.ai.enabled ? "Desativar IA" : "Ativar IA",
        settings.ai.enabled ? EMOJI.desativado : EMOJI.ativado
      )
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("ai_member_channel")
        .setPlaceholder("Selecionar canal dos membros")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("ai_admin_channel")
        .setPlaceholder("Selecionar canal dos administradores")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "ai_mentions",
        settings.ai.mentionEnabled
          ? "Desativar respostas por menção"
          : "Ativar respostas por menção",
        EMOJI.comentario
      ),
      makeButton("ai_back", "Voltar", EMOJI.config)
    )
  );

  return container;
}

async function handleAIConfigInteraction(interaction) {
  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer(
        "Acesso negado",
        "Somente a equipe autorizada pode configurar a IA."
      )
    ]);
  }

  if (interaction.customId === "cfg_ai") {
    return replyV2(
      interaction,
      [buildAIConfigPanel(interaction.guild)]
    );
  }

  if (interaction.customId === "ai_toggle") {
    settings.ai.enabled = !settings.ai.enabled;
    saveData();

    return replyV2(
      interaction,
      [buildAIConfigPanel(interaction.guild)]
    );
  }

  if (interaction.customId === "ai_mentions") {
    settings.ai.mentionEnabled =
      !settings.ai.mentionEnabled;

    saveData();

    return replyV2(
      interaction,
      [buildAIConfigPanel(interaction.guild)]
    );
  }

  if (
    interaction.customId === "ai_member_channel" ||
    interaction.customId === "ai_admin_channel"
  ) {
    const selected = interaction.channels.first();

    const field =
      interaction.customId === "ai_member_channel"
        ? "memberChannel"
        : "adminChannel";

    settings.ai[field] = selected?.id || null;
    saveData();

    return replyV2(
      interaction,
      [buildAIConfigPanel(interaction.guild)]
    );
  }

  if (interaction.customId === "ai_back") {
    return replyV2(
      interaction,
      [buildConfigPanel(interaction.guild)]
    );
  }
}

// ==========================================
// FIM DA PARTE 7/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 8/18
// SISTEMA DE TICKETS — PAINEL
// ==========================================

function buildTicketConfigPanel(guild) {
  const ticket = getGuildData(guild.id).tickets;

  const container = makeContainer(
    "ZYPhor — Configuração de tickets",
    `**Sistema:** ${ticket.enabled ? "Ativado" : "Desativado"}\n` +
    `**Canal do painel:** ${ticket.panelChannel ? `<#${ticket.panelChannel}>` : "Não configurado"}\n` +
    `**Categoria:** ${ticket.category ? `<#${ticket.category}>` : "Não configurada"}\n` +
    `**Equipe:** ${ticket.supportRole ? `<@&${ticket.supportRole}>` : "Não configurada"}\n` +
    `**Registros:** ${ticket.logsChannel ? `<#${ticket.logsChannel}>` : "Não configurado"}\n` +
    `**Título:** ${ticket.title}`
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "ticket_toggle",
        ticket.enabled ? "Desativar tickets" : "Ativar tickets",
        ticket.enabled ? EMOJI.desativado : EMOJI.ativado
      ),
      makeButton(
        "ticket_edit_text",
        "Editar texto",
        EMOJI.digitar
      )
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("ticket_panel_channel")
        .setPlaceholder("Canal onde ficará o painel")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("ticket_category")
        .setPlaceholder("Categoria dos tickets")
        .setChannelTypes(ChannelType.GuildCategory)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId("ticket_support_role")
        .setPlaceholder("Cargo da equipe de suporte")
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("ticket_logs_channel")
        .setPlaceholder("Canal de registros")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "ticket_publish",
        "Publicar painel",
        EMOJI.documento
      ),
      makeButton("ticket_back", "Voltar", EMOJI.config)
    )
  );

  return container;
}

function buildTicketPanel(guild) {
  const ticket = getGuildData(guild.id).tickets;

  const container = makeContainer(
    ticket.title || "Central de atendimento",
    ticket.description ||
      "Selecione abaixo para abrir um atendimento."
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "ticket_open",
        "Abrir atendimento",
        EMOJI.documento
      )
    )
  );

  return container;
}

async function publishTicketPanel(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const ticket = settings.tickets;

  if (!ticket.enabled) {
    return replyV2(interaction, [
      makeContainer(
        "Tickets desativados",
        "Ative o sistema antes de publicar o painel."
      )
    ]);
  }

  const channel = getTextChannel(
    interaction.guild,
    ticket.panelChannel
  );

  if (!channel) {
    return replyV2(interaction, [
      makeContainer(
        "Canal não configurado",
        "Selecione um canal de texto para publicar o painel."
      )
    ]);
  }

  await sendV2(
    channel,
    [buildTicketPanel(interaction.guild)]
  );

  return replyV2(interaction, [
    makeContainer(
      "Painel publicado",
      `O painel de tickets foi enviado em ${channel}.`
    )
  ]);
}

// ==========================================
// FIM DA PARTE 8/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 9/18
// TICKETS — ABRIR, ATENDER E FECHAR
// ==========================================

function getTicketInfo(channel) {
  if (!channel?.topic) return null;

  const match = channel.topic.match(
    /^zyphor-ticket\|owner=(\d{17,20})\|status=(open|claimed)\|staff=(\d{17,20}|none)$/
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
    if (channel.type !== ChannelType.GuildText) return false;

    const info = getTicketInfo(channel);

    return (
      info &&
      info.ownerId === userId &&
      ["open", "claimed"].includes(info.status)
    );
  }) || null;
}

function buildTicketControls() {
  const container = makeContainer(
    "Atendimento ZYPhor",
    "A equipe poderá assumir seu atendimento. Depois que alguém assumir, a IA deixará de responder neste ticket."
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("ticket_claim", "Assumir atendimento", EMOJI.posse),
      makeButton("ticket_close", "Fechar atendimento", EMOJI.lixo)
    )
  );

  return container;
}

async function openTicket(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const ticket = settings.tickets;
  const guild = interaction.guild;

  if (!ticket.enabled) {
    return replyV2(interaction, [
      makeContainer("Tickets desativados", "O sistema de atendimento está desativado.")
    ]);
  }

  const existing = findOpenTicket(guild, interaction.user.id);

  if (existing) {
    return replyV2(interaction, [
      makeContainer("Você já possui um atendimento", `Seu ticket atual está em ${existing}.`)
    ]);
  }

  const botMember = await getBotMember(guild);

  const permissionOverwrites = [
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
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.EmbedLinks
      ]
    },
    {
      id: botMember.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
        PermissionsBitField.Flags.ManageChannels,
        PermissionsBitField.Flags.ManageMessages
      ]
    }
  ];

  if (ticket.supportRole) {
    permissionOverwrites.push({
      id: ticket.supportRole,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.ReadMessageHistory
      ]
    });
  }

  const possibleCategory = ticket.category
    ? guild.channels.cache.get(ticket.category)
    : null;

  const category =
    possibleCategory?.type === ChannelType.GuildCategory
      ? possibleCategory.id
      : null;

  const safeUsername = interaction.user.username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .slice(0, 18) || "membro";

  const channel = await guild.channels.create({
    name: `ticket-${safeUsername}`,
    type: ChannelType.GuildText,
    parent: category,
    topic: `zyphor-ticket|owner=${interaction.user.id}|status=open|staff=none`,
    permissionOverwrites,
    reason: `Ticket aberto por ${interaction.user.tag}`
  });

  await sendV2(channel, [
    makeContainer(
      "Atendimento aberto",
      `Olá <@${interaction.user.id}>! Explique seu problema com detalhes.\n\nA equipe poderá assumir este atendimento. Enquanto ninguém assumir, a IA poderá ajudar.`
    ),
    buildTicketControls()
  ]);

  await replyV2(interaction, [
    makeContainer("Ticket criado", `Seu atendimento está disponível em ${channel}.`)
  ]);

  await logEvent(
    guild,
    `Ticket aberto por ${interaction.user.tag} (${interaction.user.id}). Canal: ${channel}.`
  );
}

async function claimTicket(interaction) {
  const channel = interaction.channel;
  const info = getTicketInfo(channel);

  if (!info) {
    return replyV2(interaction, [
      makeContainer("Ticket inválido", "Este canal não foi reconhecido como ticket do ZYPhor.")
    ]);
  }

  const settings = getGuildData(interaction.guild.id);

  if (!isSupportStaff(interaction.member, settings)) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Somente a equipe de suporte pode assumir este ticket.")
    ]);
  }

  if (info.status === "claimed") {
    return replyV2(interaction, [
      makeContainer("Ticket já assumido", `Este atendimento já foi assumido por <@${info.staffId}>.`)
    ]);
  }

  await channel.setTopic(
    `zyphor-ticket|owner=${info.ownerId}|status=claimed|staff=${interaction.user.id}`
  );

  await sendV2(channel, [
    makeContainer(
      "Atendimento assumido",
      `Este ticket foi assumido por <@${interaction.user.id}>.\nA IA automática foi desativada neste atendimento.`
    )
  ]);

  return replyV2(interaction, [
    makeContainer("Atendimento assumido", "O ticket agora está sob sua responsabilidade.")
  ]);
}

async function createTicketTranscript(channel, info) {
  const messages = [];
  let before;

  for (let page = 0; page < 10; page++) {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(before ? { before } : {})
    });

    if (!batch.size) break;

    messages.push(...batch.values());
    before = batch.last().id;

    if (batch.size < 100) break;
  }

  messages.sort(
    (a, b) => a.createdTimestamp - b.createdTimestamp
  );

  const lines = messages.map(message => {
    const content = cleanText(
      message.content || "[Mensagem sem texto]",
      1000
    );

    return (
      `[${new Date(message.createdTimestamp).toISOString()}] ` +
      `${message.author.tag}: ${content}`
    );
  });

  return [
    `Transcrição do ticket: ${channel.name}`,
    `Responsável: ${info.ownerId}`,
    `Atendente: ${info.staffId || "Ninguém assumiu"}`,
    "",
    ...lines
  ].join("\n").slice(0, 90000);
}

async function closeTicket(interaction) {
  const channel = interaction.channel;
  const info = getTicketInfo(channel);

  if (!info) {
    return replyV2(interaction, [
      makeContainer("Ticket inválido", "Este canal não é um ticket reconhecido.")
    ]);
  }

  const settings = getGuildData(interaction.guild.id);
  const isOwner = interaction.user.id === info.ownerId;
  const isStaff = isSupportStaff(interaction.member, settings);

  if (!isOwner && !isStaff) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Somente o autor do ticket ou a equipe de suporte pode fechá-lo.")
    ]);
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  let transcript;

  try {
    transcript = await createTicketTranscript(channel, info);
  } catch (error) {
    console.error("[ZYPhor] Erro na transcrição:", error);
    transcript = "Não foi possível gerar a transcrição deste ticket.";
  }

  const logs = getTextChannel(
    interaction.guild,
    settings.tickets.logsChannel
  );

  if (logs) {
    const header = makeContainer(
      "Ticket encerrado",
      `**Canal:** ${channel.name}\n` +
      `**Autor:** <@${info.ownerId}>\n` +
      `**Atendente:** ${info.staffId ? `<@${info.staffId}>` : "Não assumido"}\n` +
      `**Fechado por:** <@${interaction.user.id}>`
    );

    await sendV2(logs, [header]);

    const chunks = transcript.match(/[\s\S]{1,1700}/g) || [];

    for (let i = 0; i < chunks.length; i++) {
      await sendV2(logs, [
        makeContainer(
          `Transcrição — parte ${i + 1}/${chunks.length}`,
          chunks[i]
        )
      ]);
    }
  }

  await interaction.editReply({
    components: [
      makeContainer("Ticket encerrado", "O canal será removido.")
    ],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  await channel.delete(
    `Ticket encerrado por ${interaction.user.tag}`
  );
}

// ==========================================
// FIM DA PARTE 9/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 10/18
// SISTEMA DE LIMPEZA DE MENSAGENS
// ==========================================

const CLEANING_LOCKS = new Set();

function buildCleaningConfigPanel(guild) {
  const cleaning = getGuildData(guild.id).cleaning;

  const container = makeContainer(
    "ZYPhor — Limpeza",
    `**Sistema:** ${cleaning.enabled ? "Ativado" : "Desativado"}\n` +
    `**Canal configurado:** ${cleaning.channel ? `<#${cleaning.channel}>` : "Não configurado"}\n\n` +
    "Cada membro pode realizar uma limpeza por dia, removendo até 500 mensagens próprias."
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "clean_toggle",
        cleaning.enabled ? "Desativar limpeza" : "Ativar limpeza",
        cleaning.enabled ? EMOJI.desativado : EMOJI.ativado
      ),
      makeButton("clean_publish", "Publicar painel", EMOJI.lixo)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("clean_channel")
        .setPlaceholder("Selecionar canal de limpeza")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("clean_back", "Voltar", EMOJI.config)
    )
  );

  return container;
}

function buildCleaningPublicPanel() {
  const container = makeContainer(
    "Limpeza de mensagens",
    "Você pode apagar mensagens que você mesmo enviou neste canal.\n\nLimite: até 500 mensagens por limpeza e uma limpeza por dia."
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("clean_start", "Iniciar limpeza", EMOJI.lixo)
    )
  );

  return container;
}

async function publishCleaningPanel(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const channel = getTextChannel(
    interaction.guild,
    settings.cleaning.channel
  );

  if (!settings.cleaning.enabled) {
    return replyV2(interaction, [
      makeContainer("Limpeza desativada", "Ative o sistema antes de publicar.")
    ]);
  }

  if (!channel) {
    return replyV2(interaction, [
      makeContainer("Canal não configurado", "Selecione o canal onde ficará o painel.")
    ]);
  }

  await sendV2(channel, [buildCleaningPublicPanel()]);

  return replyV2(interaction, [
    makeContainer("Painel publicado", `O painel foi enviado em ${channel}.`)
  ]);
}

async function showCleaningModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("clean_amount_modal")
    .setTitle("Limpeza de mensagens");

  const amountInput = new TextInputBuilder()
    .setCustomId("clean_amount")
    .setLabel("Quantas mensagens próprias deseja apagar? (1–500)")
    .setStyle(TextInputStyle.Short)
    .setPlaceholder("Exemplo: 100")
    .setRequired(true)
    .setMinLength(1)
    .setMaxLength(3);

  modal.addComponents(
    new ActionRowBuilder().addComponents(amountInput)
  );

  return interaction.showModal(modal);
}

async function executeCleaning(channel, userId, amount) {
  if (CLEANING_LOCKS.has(channel.id)) {
    throw new Error("Já existe uma limpeza em andamento neste canal.");
  }

  CLEANING_LOCKS.add(channel.id);

  try {
    const guildSettings = getGuildData(channel.guild.id);
    const usage = guildSettings.cleaning.usage;

    const today = new Date().toISOString().slice(0, 10);

    if (usage[userId] === today) {
      throw new Error("Você já utilizou sua limpeza hoje.");
    }

    // A utilização diária é registrada antes da operação
    // para impedir que erros sejam usados para repetir a limpeza.
    usage[userId] = today;
    saveData();

    let deletedCount = 0;
    let before;
    let scanned = 0;
    const maxScan = 2000;
    const fourteenDays = 14 * 24 * 60 * 60 * 1000;

    while (
      deletedCount < amount &&
      scanned < maxScan
    ) {
      const batch = await channel.messages.fetch({
        limit: 100,
        ...(before ? { before } : {})
      });

      if (!batch.size) break;

      before = batch.last().id;
      scanned += batch.size;

      const ownMessages = [...batch.values()].filter(message =>
        message.author.id === userId &&
        !message.pinned
      );

      const recent = ownMessages.filter(message =>
        Date.now() - message.createdTimestamp < fourteenDays
      );

      const old = ownMessages.filter(message =>
        Date.now() - message.createdTimestamp >= fourteenDays
      );

      const remaining = amount - deletedCount;
      const selectedRecent = recent.slice(0, remaining);

      for (let i = 0; i < selectedRecent.length; i += 100) {
        const group = selectedRecent.slice(i, i + 100);

        if (group.length === 1) {
          await group[0].delete().catch(() => null);
          deletedCount += 1;
        } else if (group.length > 1) {
          const result = await channel.bulkDelete(
            group,
            true
          );

          deletedCount += result.size;
        }
      }

      const remainingAfterRecent = amount - deletedCount;

      if (remainingAfterRecent > 0) {
        const selectedOld = old.slice(0, remainingAfterRecent);

        for (const message of selectedOld) {
          try {
            await message.delete();
            deletedCount += 1;
          } catch {
            // Mensagens antigas podem não estar mais disponíveis.
          }

          if (deletedCount >= amount) break;
        }
      }

      if (batch.size < 100) break;
    }

    return {
      deleted: deletedCount,
      requested: amount,
      scanned
    };

  } finally {
    CLEANING_LOCKS.delete(channel.id);
  }
}

async function handleCleaningModal(interaction) {
  const settings = getGuildData(interaction.guild.id);

  if (!settings.cleaning.enabled) {
    return replyV2(interaction, [
      makeContainer("Limpeza desativada", "Este sistema está desativado.")
    ]);
  }

  const configuredChannel = settings.cleaning.channel;

  if (configuredChannel !== interaction.channel.id) {
    return replyV2(interaction, [
      makeContainer("Canal incorreto", "Use o painel no canal configurado.")
    ]);
  }

  const amount = Number(
    interaction.fields.getTextInputValue("clean_amount")
  );

  if (
    !Number.isInteger(amount) ||
    amount < 1 ||
    amount > 500
  ) {
    return replyV2(interaction, [
      makeContainer("Quantidade inválida", "Digite um número inteiro entre 1 e 500.")
    ]);
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  try {
    const result = await executeCleaning(
      interaction.channel,
      interaction.user.id,
      amount
    );

    return interaction.editReply({
      components: [
        makeContainer(
          "Limpeza concluída",
          `Mensagens apagadas: **${result.deleted}**\n` +
          `Quantidade solicitada: **${result.requested}**\n` +
          "Você poderá utilizar a limpeza novamente amanhã."
        )
      ],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });

  } catch (error) {
    return interaction.editReply({
      components: [
        makeContainer(
          "Não foi possível concluir",
          cleanText(error.message)
        )
      ],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
    });
  }
}

// ==========================================
// FIM DA PARTE 10/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 11/18
// BOAS-VINDAS E TERMOS
// ==========================================

function buildWelcomeConfigPanel(guild) {
  const settings = getGuildData(guild.id);
  const welcome = settings.welcome;

  const container = makeContainer(
    "ZYPhor — Boas-vindas",
    `**Sistema:** ${welcome.enabled ? "Ativado" : "Desativado"}\n` +
    `**Canal:** ${welcome.channel ? `<#${welcome.channel}>` : "Não configurado"}\n` +
    `**Mensagem:** ${cleanText(welcome.message, 500)}\n\n` +
    "Variáveis disponíveis: `{user}`, `{username}`, `{server}`, `{members}`."
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "welcome_toggle",
        welcome.enabled ? "Desativar" : "Ativar",
        welcome.enabled ? EMOJI.desativado : EMOJI.ativado
      ),
      makeButton("welcome_edit", "Editar mensagem", EMOJI.digitar)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("welcome_channel")
        .setPlaceholder("Selecionar canal de boas-vindas")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("welcome_back", "Voltar", EMOJI.config)
    )
  );

  return container;
}

function buildTermsConfigPanel(guild) {
  const terms = getGuildData(guild.id).terms;

  const container = makeContainer(
    "ZYPhor — Termos do servidor",
    `**Sistema:** ${terms.enabled ? "Ativado" : "Desativado"}\n` +
    `**Canal:** ${terms.channel ? `<#${terms.channel}>` : "Não configurado"}\n` +
    `**Cargo após aceitar:** ${terms.role ? `<@&${terms.role}>` : "Não configurado"}\n\n` +
    `**Texto:** ${cleanText(terms.text, 700)}`
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "terms_toggle",
        terms.enabled ? "Desativar termos" : "Ativar termos",
        terms.enabled ? EMOJI.desativado : EMOJI.ativado
      ),
      makeButton("terms_edit", "Editar termos", EMOJI.digitar)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("terms_channel")
        .setPlaceholder("Selecionar canal dos termos")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId("terms_role")
        .setPlaceholder("Selecionar cargo após aceitar")
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton("terms_publish", "Publicar termos", EMOJI.documento),
      makeButton("terms_back", "Voltar", EMOJI.config)
    )
  );

  return container;
}

async function showWelcomeEditModal(interaction) {
  const current = getGuildData(interaction.guild.id).welcome.message;

  const modal = new ModalBuilder()
    .setCustomId("welcome_edit_modal")
    .setTitle("Editar boas-vindas");

  const input = new TextInputBuilder()
    .setCustomId("welcome_message")
    .setLabel("Mensagem de boas-vindas")
    .setStyle(TextInputStyle.Paragraph)
    .setValue(String(current).slice(0, 1800))
    .setMaxLength(1800)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  return interaction.showModal(modal);
}

async function showTermsEditModal(interaction) {
  const current = getGuildData(interaction.guild.id).terms.text;

  const modal = new ModalBuilder()
    .setCustomId("terms_edit_modal")
    .setTitle("Editar termos");

  const input = new TextInputBuilder()
    .setCustomId("terms_text")
    .setLabel("Texto dos termos")
    .setStyle(TextInputStyle.Paragraph)
    .setValue(String(current).slice(0, 1800))
    .setMaxLength(1800)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  return interaction.showModal(modal);
}

function buildPublicTermsPanel(guild) {
  const terms = getGuildData(guild.id).terms;

  const container = makeContainer(
    "Termos e condições",
    cleanText(terms.text, 1800)
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "terms_accept",
        "Aceitar termos",
        EMOJI.aceito
      )
    )
  );

  return container;
}

async function publishTermsPanel(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const terms = settings.terms;

  if (!terms.enabled) {
    return replyV2(interaction, [
      makeContainer("Termos desativados", "Ative o sistema antes de publicar.")
    ]);
  }

  const channel = getTextChannel(
    interaction.guild,
    terms.channel
  );

  if (!channel) {
    return replyV2(interaction, [
      makeContainer("Canal não configurado", "Selecione um canal de texto.")
    ]);
  }

  await sendV2(channel, [
    buildPublicTermsPanel(interaction.guild)
  ]);

  return replyV2(interaction, [
    makeContainer("Termos publicados", `Os termos foram enviados em ${channel}.`)
  ]);
}

async function handleTermsAccept(interaction) {
  const settings = getGuildData(interaction.guild.id);
  const terms = settings.terms;

  if (!terms.enabled) {
    return replyV2(interaction, [
      makeContainer("Termos indisponíveis", "O sistema de termos está desativado.")
    ]);
  }

  if (!terms.role) {
    return replyV2(interaction, [
      makeContainer("Cargo não configurado", "A equipe ainda não configurou o cargo de aceitação.")
    ]);
  }

  const role = interaction.guild.roles.cache.get(terms.role);

  if (!role) {
    return replyV2(interaction, [
      makeContainer("Cargo não encontrado", "O cargo configurado não existe mais.")
    ]);
  }

  const botMember = await getBotMember(interaction.guild);

  if (
    botMember.roles.highest.comparePositionTo(role) <= 0 ||
    !botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)
  ) {
    return replyV2(interaction, [
      makeContainer("Permissão insuficiente", "Coloque o cargo do bot acima do cargo de aceitação e permita que ele gerencie cargos.")
    ]);
  }

  const member = await interaction.guild.members.fetch(
    interaction.user.id
  );

  if (member.roles.cache.has(role.id)) {
    return replyV2(interaction, [
      makeContainer("Você já aceitou", "Seu cargo já está atribuído.")
    ]);
  }

  await member.roles.add(
    role,
    "Aceitou os termos do servidor"
  );

  const userKey = `${interaction.guild.id}:${interaction.user.id}`;

  data.users[userKey] = {
    ...(data.users[userKey] || {}),
    termsAccepted: true,
    termsAcceptedAt: new Date().toISOString()
  };

  saveData();

  return replyV2(interaction, [
    makeContainer("Termos aceitos", "Seu cargo foi atribuído com sucesso.")
  ]);
}

async function handleWelcomeTermsModal(interaction) {
  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Você não pode editar estas configurações.")
    ]);
  }

  if (interaction.customId === "welcome_edit_modal") {
    settings.welcome.message = cleanText(
      interaction.fields.getTextInputValue("welcome_message"),
      1800
    );

    saveData();

    return replyV2(interaction, [
      buildWelcomeConfigPanel(interaction.guild)
    ]);
  }

  if (interaction.customId === "terms_edit_modal") {
    settings.terms.text = cleanText(
      interaction.fields.getTextInputValue("terms_text"),
      1800
    );

    saveData();

    return replyV2(interaction, [
      buildTermsConfigPanel(interaction.guild)
    ]);
  }
}

// ==========================================
// FIM DA PARTE 11/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 12/18
// SISTEMA DE AVISOS E ANÚNCIOS
// ==========================================

function buildAnnouncementConfigPanel(guild) {
  const announcements = getGuildData(guild.id).announcements;

  const container = makeContainer(
    "ZYPhor — Central de avisos",
    `**Canal configurado:** ${announcements.channel ? `<#${announcements.channel}>` : "Não configurado"}\n\n` +
    "Crie avisos com título, mensagem e imagem opcional."
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("announcement_channel")
        .setPlaceholder("Selecionar canal de avisos")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "announcement_create",
        "Criar aviso",
        EMOJI.alerta
      ),
      makeButton(
        "announcement_back",
        "Voltar",
        EMOJI.config
      )
    )
  );

  return container;
}

async function showAnnouncementModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("announcement_create_modal")
    .setTitle("Criar anúncio");

  const titleInput = new TextInputBuilder()
    .setCustomId("announcement_title")
    .setLabel("Título do anúncio")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const messageInput = new TextInputBuilder()
    .setCustomId("announcement_message")
    .setLabel("Mensagem do anúncio")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1800)
    .setRequired(true);

  const imageInput = new TextInputBuilder()
    .setCustomId("announcement_image")
    .setLabel("URL da imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false)
    .setPlaceholder("https://exemplo.com/imagem.png");

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(messageInput),
    new ActionRowBuilder().addComponents(imageInput)
  );

  return interaction.showModal(modal);
}

function buildAnnouncementComponents(title, message, imageUrl) {
  const container = makeContainer(
    cleanText(title, 100),
    cleanText(message, 1800)
  );

  if (imageUrl) {
    const {
      MediaGalleryBuilder,
      MediaGalleryItemBuilder
    } = require("discord.js");

    const gallery = new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(imageUrl)
    );

    container.addMediaGalleryComponents(gallery);
  }

  return container;
}

async function handleAnnouncementModal(interaction) {
  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Você não pode publicar avisos.")
    ]);
  }

  const settings = getGuildData(interaction.guild.id);
  const channel = getTextChannel(
    interaction.guild,
    settings.announcements.channel
  );

  if (!channel) {
    return replyV2(interaction, [
      makeContainer("Canal não configurado", "Selecione o canal de avisos no painel.")
    ]);
  }

  const title = cleanText(
    interaction.fields.getTextInputValue("announcement_title"),
    100
  );

  const message = cleanText(
    interaction.fields.getTextInputValue("announcement_message"),
    1800
  );

  const rawImage = interaction.fields.getTextInputValue(
    "announcement_image"
  ).trim();

  let imageUrl = null;

  if (rawImage) {
    try {
      const parsed = new URL(rawImage);

      if (parsed.protocol !== "https:") {
        throw new Error("A imagem precisa usar HTTPS.");
      }

      imageUrl = parsed.toString();

    } catch {
      return replyV2(interaction, [
        makeContainer(
          "URL de imagem inválida",
          "Envie um endereço HTTPS válido ou deixe o campo vazio."
        )
      ]);
    }
  }

  await sendV2(channel, [
    buildAnnouncementComponents(
      title,
      message,
      imageUrl
    )
  ]);

  return replyV2(interaction, [
    makeContainer(
      "Aviso publicado",
      `Seu anúncio foi enviado em ${channel}.`
    )
  ]);
}

// ==========================================
// FIM DA PARTE 12/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 12/18
// SISTEMA DE AVISOS E ANÚNCIOS
// ==========================================

function buildAnnouncementConfigPanel(guild) {
  const announcements = getGuildData(guild.id).announcements;

  const container = makeContainer(
    "ZYPhor — Central de avisos",
    `**Canal configurado:** ${announcements.channel ? `<#${announcements.channel}>` : "Não configurado"}\n\n` +
    "Crie avisos com título, mensagem e imagem opcional."
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("announcement_channel")
        .setPlaceholder("Selecionar canal de avisos")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "announcement_create",
        "Criar aviso",
        EMOJI.alerta
      ),
      makeButton(
        "announcement_back",
        "Voltar",
        EMOJI.config
      )
    )
  );

  return container;
}

async function showAnnouncementModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("announcement_create_modal")
    .setTitle("Criar anúncio");

  const titleInput = new TextInputBuilder()
    .setCustomId("announcement_title")
    .setLabel("Título do anúncio")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const messageInput = new TextInputBuilder()
    .setCustomId("announcement_message")
    .setLabel("Mensagem do anúncio")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1800)
    .setRequired(true);

  const imageInput = new TextInputBuilder()
    .setCustomId("announcement_image")
    .setLabel("URL da imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false)
    .setPlaceholder("https://exemplo.com/imagem.png");

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(messageInput),
    new ActionRowBuilder().addComponents(imageInput)
  );

  return interaction.showModal(modal);
}

function buildAnnouncementComponents(title, message, imageUrl) {
  const container = makeContainer(
    cleanText(title, 100),
    cleanText(message, 1800)
  );

  if (imageUrl) {
    const {
      MediaGalleryBuilder,
      MediaGalleryItemBuilder
    } = require("discord.js");

    const gallery = new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(imageUrl)
    );

    container.addMediaGalleryComponents(gallery);
  }

  return container;
}

async function handleAnnouncementModal(interaction) {
  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Você não pode publicar avisos.")
    ]);
  }

  const settings = getGuildData(interaction.guild.id);
  const channel = getTextChannel(
    interaction.guild,
    settings.announcements.channel
  );

  if (!channel) {
    return replyV2(interaction, [
      makeContainer("Canal não configurado", "Selecione o canal de avisos no painel.")
    ]);
  }

  const title = cleanText(
    interaction.fields.getTextInputValue("announcement_title"),
    100
  );

  const message = cleanText(
    interaction.fields.getTextInputValue("announcement_message"),
    1800
  );

  const rawImage = interaction.fields.getTextInputValue(
    "announcement_image"
  ).trim();

  let imageUrl = null;

  if (rawImage) {
    try {
      const parsed = new URL(rawImage);

      if (parsed.protocol !== "https:") {
        throw new Error("A imagem precisa usar HTTPS.");
      }

      imageUrl = parsed.toString();

    } catch {
      return replyV2(interaction, [
        makeContainer(
          "URL de imagem inválida",
          "Envie um endereço HTTPS válido ou deixe o campo vazio."
        )
      ]);
    }
  }

  await sendV2(channel, [
    buildAnnouncementComponents(
      title,
      message,
      imageUrl
    )
  ]);

  return replyV2(interaction, [
    makeContainer(
      "Aviso publicado",
      `Seu anúncio foi enviado em ${channel}.`
    )
  ]);
}

// ==========================================
// FIM DA PARTE 12/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 12/18
// SISTEMA DE AVISOS E ANÚNCIOS
// ==========================================

function buildAnnouncementConfigPanel(guild) {
  const announcements = getGuildData(guild.id).announcements;

  const container = makeContainer(
    "ZYPhor — Central de avisos",
    `**Canal configurado:** ${announcements.channel ? `<#${announcements.channel}>` : "Não configurado"}\n\n` +
    "Crie avisos com título, mensagem e imagem opcional."
  );

  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId("announcement_channel")
        .setPlaceholder("Selecionar canal de avisos")
        .setChannelTypes(ChannelType.GuildText)
        .setMinValues(0)
        .setMaxValues(1)
    )
  );

  container.addActionRowComponents(
    makeRow(
      makeButton(
        "announcement_create",
        "Criar aviso",
        EMOJI.alerta
      ),
      makeButton(
        "announcement_back",
        "Voltar",
        EMOJI.config
      )
    )
  );

  return container;
}

async function showAnnouncementModal(interaction) {
  const modal = new ModalBuilder()
    .setCustomId("announcement_create_modal")
    .setTitle("Criar anúncio");

  const titleInput = new TextInputBuilder()
    .setCustomId("announcement_title")
    .setLabel("Título do anúncio")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const messageInput = new TextInputBuilder()
    .setCustomId("announcement_message")
    .setLabel("Mensagem do anúncio")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1800)
    .setRequired(true);

  const imageInput = new TextInputBuilder()
    .setCustomId("announcement_image")
    .setLabel("URL da imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false)
    .setPlaceholder("https://exemplo.com/imagem.png");

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(messageInput),
    new ActionRowBuilder().addComponents(imageInput)
  );

  return interaction.showModal(modal);
}

function buildAnnouncementComponents(title, message, imageUrl) {
  const container = makeContainer(
    cleanText(title, 100),
    cleanText(message, 1800)
  );

  if (imageUrl) {
    const {
      MediaGalleryBuilder,
      MediaGalleryItemBuilder
    } = require("discord.js");

    const gallery = new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(imageUrl)
    );

    container.addMediaGalleryComponents(gallery);
  }

  return container;
}

async function handleAnnouncementModal(interaction) {
  if (!isServerManager(interaction.member)) {
    return replyV2(interaction, [
      makeContainer("Acesso negado", "Você não pode publicar avisos.")
    ]);
  }

  const settings = getGuildData(interaction.guild.id);
  const channel = getTextChannel(
    interaction.guild,
    settings.announcements.channel
  );

  if (!channel) {
    return replyV2(interaction, [
      makeContainer("Canal não configurado", "Selecione o canal de avisos no painel.")
    ]);
  }

  const title = cleanText(
    interaction.fields.getTextInputValue("announcement_title"),
    100
  );

  const message = cleanText(
    interaction.fields.getTextInputValue("announcement_message"),
    1800
  );

  const rawImage = interaction.fields.getTextInputValue(
    "announcement_image"
  ).trim();

  let imageUrl = null;

  if (rawImage) {
    try {
      const parsed = new URL(rawImage);

      if (parsed.protocol !== "https:") {
        throw new Error("A imagem precisa usar HTTPS.");
      }

      imageUrl = parsed.toString();

    } catch {
      return replyV2(interaction, [
        makeContainer(
          "URL de imagem inválida",
          "Envie um endereço HTTPS válido ou deixe o campo vazio."
        )
      ]);
    }
  }

  await sendV2(channel, [
    buildAnnouncementComponents(
      title,
      message,
      imageUrl
    )
  ]);

  return replyV2(interaction, [
    makeContainer(
      "Aviso publicado",
      `Seu anúncio foi enviado em ${channel}.`
    )
  ]);
}

// ==========================================
// FIM DA PARTE 12/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 13/18
// ZYPhor BOT — SEGURANÇA
// ==========================================

function zyGetSecurity(guild) {
  const gd = getGuildData(guild);

  if (!gd.security) {
    gd.security = {
      enabled: false,
      antiLink: false,
      antiFlood: false,
      antiSpam: false,
      antiSpawn: false,
      honeypot: false,
      honeypotChannelId: null,
      honeypotAction: "timeout",
      logChannelId: null,
      blockedWords: [],
      minAccountAgeDays: 7
    };
  }

  return gd.security;
}

function zySecurityPanel(guild) {
  const s = zyGetSecurity(guild);

  const state = value => value ? EMOJI.ativado : EMOJI.desativado;

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJI.protegido} Segurança do ZYPhor\n` +
        `Configure as proteções deste servidor.\n\n` +
        `**Sistema:** ${state(s.enabled)}\n` +
        `**Anti-link:** ${state(s.antiLink)}\n` +
        `**Anti-flood:** ${state(s.antiFlood)}\n` +
        `**Anti-spam:** ${state(s.antiSpam)}\n` +
        `**Anti-contas recentes:** ${state(s.antiSpawn)}\n` +
        `**Honeypot:** ${state(s.honeypot)}\n` +
        `**Palavras bloqueadas:** ${s.blockedWords.length}\n` +
        `**Canal de registros:** ${s.logChannelId ? `<#${s.logChannelId}>` : "Não configurado"}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("security_toggle_main")
          .setLabel("Ativar/desativar sistema")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("security_toggle_link")
          .setLabel("Anti-link")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("security_toggle_flood")
          .setLabel("Anti-flood")
          .setStyle(ButtonStyle.Secondary)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("security_toggle_spam")
          .setLabel("Anti-spam")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("security_toggle_spawn")
          .setLabel("Contas recentes")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("security_toggle_honeypot")
          .setLabel("Honeypot")
          .setStyle(ButtonStyle.Secondary)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId("security_log_channel")
          .setPlaceholder("Selecionar canal de registros")
          .setChannelTypes(ChannelType.GuildText)
          .setMinValues(0)
          .setMaxValues(1)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId("security_honeypot_channel")
          .setPlaceholder("Selecionar canal honeypot")
          .setChannelTypes(ChannelType.GuildText)
          .setMinValues(0)
          .setMaxValues(1)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("security_words")
          .setLabel("Editar palavras bloqueadas")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("security_back")
          .setLabel("Voltar")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  return container;
}

async function zySecurityReply(interaction, container) {
  const payload = {
    components: [container],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  };

  if (interaction.deferred || interaction.replied) {
    return interaction.editReply(payload);
  }

  return interaction.reply(payload);
}

async function handleSecurityConfigInteraction(interaction) {
  const id = interaction.customId;

  if (!id || !id.startsWith("security_")) return false;
  if (!interaction.guild) return true;

  const s = zyGetSecurity(interaction.guild);

  const toggles = {
    security_toggle_main: "enabled",
    security_toggle_link: "antiLink",
    security_toggle_flood: "antiFlood",
    security_toggle_spam: "antiSpam",
    security_toggle_spawn: "antiSpawn",
    security_toggle_honeypot: "honeypot"
  };

  if (toggles[id]) {
    if (
      !interaction.memberPermissions?.has(
        PermissionsBitField.Flags.ManageGuild
      )
    ) {
      await interaction.reply({
        content: "Você precisa da permissão Gerenciar servidor.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    s[toggles[id]] = !s[toggles[id]];
    saveData();

    await zySecurityReply(interaction, zySecurityPanel(interaction.guild));
    return true;
  }

  if (id === "security_log_channel") {
    if (!interaction.memberPermissions?.has(
      PermissionsBitField.Flags.ManageGuild
    )) {
      await interaction.reply({
        content: "Você não tem permissão para alterar essa configuração.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    s.logChannelId = interaction.values?.[0] || null;
    saveData();

    await zySecurityReply(interaction, zySecurityPanel(interaction.guild));
    return true;
  }

  if (id === "security_honeypot_channel") {
    if (!interaction.memberPermissions?.has(
      PermissionsBitField.Flags.ManageGuild
    )) {
      await interaction.reply({
        content: "Você não tem permissão para alterar essa configuração.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    s.honeypotChannelId = interaction.values?.[0] || null;
    saveData();

    await zySecurityReply(interaction, zySecurityPanel(interaction.guild));
    return true;
  }

  if (id === "security_words") {
    const modal = new ModalBuilder()
      .setCustomId("security_words_modal")
      .setTitle("Palavras bloqueadas");

    const input = new TextInputBuilder()
      .setCustomId("words")
      .setLabel("Separe as palavras por vírgula")
      .setStyle(TextInputStyle.Paragraph)
      .setRequired(false)
      .setMaxLength(1500)
      .setValue(s.blockedWords.join(", "));

    modal.addComponents(
      new ActionRowBuilder().addComponents(input)
    );

    await interaction.showModal(modal);
    return true;
  }

  if (id === "security_back") {
    await interaction.update({
      components: [buildConfigPanel(interaction.guild)],
      flags: MessageFlags.IsComponentsV2
    });
    return true;
  }

  return false;
}

async function handleSecurityModal(interaction) {
  if (interaction.customId !== "security_words_modal") return false;

  if (!interaction.memberPermissions?.has(
    PermissionsBitField.Flags.ManageGuild
  )) {
    await interaction.reply({
      content: "Você não tem permissão para alterar essa configuração.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const s = zyGetSecurity(interaction.guild);
  const raw = interaction.fields.getTextInputValue("words");

  s.blockedWords = [...new Set(
    raw.split(",")
      .map(word => word.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 100)
  )];

  saveData();

  await zySecurityReply(interaction, zySecurityPanel(interaction.guild));
  return true;
}

async function zySecurityLog(guild, text) {
  const s = zyGetSecurity(guild);
  if (!s.logChannelId) return;

  const channel = guild.channels.cache.get(s.logChannelId);
  if (!channel || !channel.isTextBased()) return;

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJI.alerta} Registro de segurança\n${text}`
      )
    );

  await channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => {});
}

async function handleSecurityMessage(message) {
  if (!message.guild || message.author.bot || message.webhookId) return false;

  const s = zyGetSecurity(message.guild);
  if (!s.enabled) return false;

  const content = message.content || "";
  const normalized = content
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  // Honeypot: mensagens no canal configurado acionam a proteção.
  if (s.honeypot && s.honeypotChannelId === message.channel.id) {
    await message.delete().catch(() => {});

    const member = await message.guild.members
      .fetch(message.author.id)
      .catch(() => null);

    if (member && member.moderatable) {
      if (s.honeypotAction === "kick" && member.kickable) {
        await member.kick("Canal honeypot do ZYPhor").catch(() => {});
      } else {
        await member.timeout(
          7 * 24 * 60 * 60 * 1000,
          "Canal honeypot do ZYPhor"
        ).catch(() => {});
      }
    }

    await zySecurityLog(
      message.guild,
      `Honeypot acionado por <@${message.author.id}> em <#${message.channel.id}>.`
    );

    return true;
  }

  // Palavras bloqueadas.
  const blocked = s.blockedWords.find(word =>
    word && normalized.includes(
      word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    )
  );

  if (blocked) {
    await message.delete().catch(() => {});
    await zySecurityLog(
      message.guild,
      `Palavra bloqueada detectada de <@${message.author.id}> em <#${message.channel.id}>.`
    );
    return true;
  }

  // Anti-link.
  if (
    s.antiLink &&
    /https?:\/\/|www\.|discord\.gg\/|discord\.com\/invite\//i.test(content)
  ) {
    await message.delete().catch(() => {});
    await zySecurityLog(
      message.guild,
      `Link removido de <@${message.author.id}> em <#${message.channel.id}>.`
    );
    return true;
  }

  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const previous = SPAM_TRACKER.get(key) || [];

  const recent = previous.filter(item => now - item.time < 15000);
  recent.push({
    time: now,
    content: normalized.slice(0, 300)
  });

  SPAM_TRACKER.set(key, recent);

  // Anti-flood: muitas mensagens em pouco tempo.
  if (s.antiFlood) {
    const lastEightSeconds = recent.filter(
      item => now - item.time < 8000
    );

    if (lastEightSeconds.length >= 7) {
      await message.delete().catch(() => {});

      const member = await message.guild.members
        .fetch(message.author.id)
        .catch(() => null);

      if (member?.moderatable) {
        await member.timeout(
          60 * 1000,
          "Anti-flood do ZYPhor"
        ).catch(() => {});
      }

      await zySecurityLog(
        message.guild,
        `Anti-flood acionado por <@${message.author.id}>.`
      );
      return true;
    }
  }

  // Anti-spam: mensagens repetidas.
  if (s.antiSpam) {
    const repeated = recent.filter(
      item => item.content === normalized.slice(0, 300)
    );

    if (repeated.length >= 4) {
      await message.delete().catch(() => {});
      await zySecurityLog(
        message.guild,
        `Anti-spam acionado por <@${message.author.id}>.`
      );
      return true;
    }
  }

  return false;
}

async function handleSecurityMemberJoin(member) {
  const s = zyGetSecurity(member.guild);
  if (!s.enabled || !s.antiSpawn) return;

  const age = Date.now() - member.user.createdTimestamp;
  const minimumAge = (s.minAccountAgeDays || 7) * 24 * 60 * 60 * 1000;

  if (age >= minimumAge) return;

  if (member.moderatable) {
    await member.timeout(
      10 * 60 * 1000,
      "Conta recente — proteção anti-contas recentes do ZYPhor"
    ).catch(() => {});
  }

  await zySecurityLog(
    member.guild,
    `Conta recente detectada: <@${member.id}>.`
  );
}

// ==========================================
// FIM DA PARTE 13/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 14/18
// ZYPhor BOT — MODERAÇÃO
// ==========================================

function zyCanModerate(member, guildData) {
  if (!member) return false;
  if (member.id === OWNER_ID) return true;

  if (
    member.permissions.has(PermissionsBitField.Flags.Administrator) ||
    member.permissions.has(PermissionsBitField.Flags.ManageMessages) ||
    member.permissions.has(PermissionsBitField.Flags.ModerateMembers)
  ) {
    return true;
  }

  const secondOwnerRoleId = guildData.secondOwnerRoleId;
  return Boolean(
    secondOwnerRoleId &&
    member.roles.cache.has(secondOwnerRoleId)
  );
}

function zyModerationContainer(text) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(text)
    );
}

async function zyModerationSend(channel, text) {
  if (!channel?.isTextBased()) return;

  await channel.send({
    components: [zyModerationContainer(text)],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => {});
}

function zyGetModeration(guild) {
  const gd = getGuildData(guild);

  if (!gd.moderation) {
    gd.moderation = {
      warnings: {}
    };
  }

  if (!gd.moderation.warnings) {
    gd.moderation.warnings = {};
  }

  return gd.moderation;
}

function zyParseDuration(value) {
  const match = String(value || "").match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();

  const multiplier = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000
  }[unit];

  const result = amount * multiplier;

  if (!Number.isFinite(result) || result < 1000) return null;
  if (result > 28 * 24 * 60 * 60 * 1000) return null;

  return result;
}

async function handleModerationCommand(message) {
  if (!message.guild || message.author.bot) return false;

  const content = message.content.trim();
  const parts = content.split(/\s+/);
  const command = (parts[0] || "").toLowerCase();

  const supported = [
    "z!warn",
    "z!warnings",
    "z!clearwarns",
    "z!timeout",
    "z!untimeout",
    "z!kick",
    "z!ban"
  ];

  if (!supported.includes(command)) return false;

  const gd = getGuildData(message.guild);

  if (!zyCanModerate(message.member, gd)) {
    await zyModerationSend(
      message.channel,
      `${EMOJI.alerta} Você não tem permissão para usar esse comando.`
    );
    return true;
  }

  const targetId = message.mentions.users.first()?.id || parts[1];
  const targetMember = targetId
    ? await message.guild.members.fetch(targetId).catch(() => null)
    : null;

  const reason = parts.slice(
    command === "z!timeout" ? 3 : 2
  ).join(" ") || "Não informado";

  if (command === "z!warnings") {
    if (!targetId) {
      await zyModerationSend(
        message.channel,
        "Use: `z!warnings @membro`"
      );
      return true;
    }

    const mod = zyGetModeration(message.guild);
    const list = mod.warnings[targetId] || [];

    const lines = list.length
      ? list.slice(-15).map((item, index) =>
          `**${index + 1}.** ${cleanText(item.reason || "Sem motivo")} — <@${item.by}>`
        ).join("\n")
      : "Esse membro não possui advertências registradas.";

    await zyModerationSend(
      message.channel,
      `# ${EMOJI.documento} Advertências de <@${targetId}>\n${lines}`
    );
    return true;
  }

  if (command === "z!clearwarns") {
    if (!targetId) {
      await zyModerationSend(
        message.channel,
        "Use: `z!clearwarns @membro`"
      );
      return true;
    }

    const mod = zyGetModeration(message.guild);
    delete mod.warnings[targetId];
    saveData();

    await zyModerationSend(
      message.channel,
      `${EMOJI.aceito} Advertências de <@${targetId}> removidas.`
    );
    return true;
  }

  if (!targetMember) {
    await zyModerationSend(
      message.channel,
      "Não encontrei esse membro. Confira a menção ou o ID."
    );
    return true;
  }

  if (targetMember.id === message.author.id) {
    await zyModerationSend(
      message.channel,
      "Você não pode aplicar essa ação em si mesmo."
    );
    return true;
  }

  if (
    targetMember.id === OWNER_ID ||
    targetMember.roles.highest.position >= message.member.roles.highest.position
  ) {
    await zyModerationSend(
      message.channel,
      "Não posso moderar esse membro por causa da hierarquia de cargos."
    );
    return true;
  }

  if (command === "z!warn") {
    const mod = zyGetModeration(message.guild);

    if (!mod.warnings[targetMember.id]) {
      mod.warnings[targetMember.id] = [];
    }

    mod.warnings[targetMember.id].push({
      reason: cleanText(parts.slice(2).join(" ") || "Não informado"),
      by: message.author.id,
      at: Date.now()
    });

    saveData();

    await zyModerationSend(
      message.channel,
      `${EMOJI.alerta} <@${targetMember.id}> recebeu uma advertência.\n**Motivo:** ${cleanText(parts.slice(2).join(" ") || "Não informado")}`
    );
    return true;
  }

  if (command === "z!timeout") {
    const duration = zyParseDuration(parts[2]);

    if (!duration) {
      await zyModerationSend(
        message.channel,
        "Use: `z!timeout @membro 10m motivo`.\nDuração máxima: 28 dias."
      );
      return true;
    }

    if (!targetMember.moderatable) {
      await zyModerationSend(
        message.channel,
        "Não consigo aplicar timeout nesse membro. Confira as permissões e a hierarquia."
      );
      return true;
    }

    await targetMember.timeout(duration, reason).catch(() => null);

    await zyModerationSend(
      message.channel,
      `${EMOJI.aceito} Timeout aplicado em <@${targetMember.id}>.\n**Motivo:** ${cleanText(reason)}`
    );
    return true;
  }

  if (command === "z!untimeout") {
    if (!targetMember.moderatable) {
      await zyModerationSend(
        message.channel,
        "Não consigo remover o timeout desse membro."
      );
      return true;
    }

    await targetMember.timeout(null, "Timeout removido pela equipe")
      .catch(() => null);

    await zyModerationSend(
      message.channel,
      `${EMOJI.aceito} Timeout removido de <@${targetMember.id}>.`
    );
    return true;
  }

  if (command === "z!kick") {
    if (!targetMember.kickable) {
      await zyModerationSend(
        message.channel,
        "Não consigo expulsar esse membro. Confira a hierarquia."
      );
      return true;
    }

    await targetMember.kick(reason).catch(() => null);

    await zyModerationSend(
      message.channel,
      `${EMOJI.aceito} <@${targetMember.id}> foi expulso.\n**Motivo:** ${cleanText(reason)}`
    );
    return true;
  }

  if (command === "z!ban") {
    if (!targetMember.bannable) {
      await zyModerationSend(
        message.channel,
        "Não consigo banir esse membro. Confira a hierarquia."
      );
      return true;
    }

    await targetMember.ban({
      reason,
      deleteMessageSeconds: 0
    }).catch(() => null);

    await zyModerationSend(
      message.channel,
      `${EMOJI.ban} <@${targetMember.id}> foi banido.\n**Motivo:** ${cleanText(reason)}`
    );
    return true;
  }

  return true;
}

// ==========================================
// FIM DA PARTE 14/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 15/18
// ZYPhor BOT — JOGOS
// ==========================================

const ZYPHOR_GAME_SESSIONS = new Map();

const ZYPHOR_QUIZ_QUESTIONS = [
  {
    question: "Qual é o maior planeta do Sistema Solar?",
    answer: ["jupiter", "júpiter"]
  },
  {
    question: "Quantos lados tem um hexágono?",
    answer: ["6", "seis"]
  },
  {
    question: "Qual é o resultado de 9 × 8?",
    answer: ["72", "setenta e dois"]
  },
  {
    question: "Qual é o satélite natural da Terra?",
    answer: ["lua"]
  },
  {
    question: "Qual é a estrela mais próxima da Terra?",
    answer: ["sol"]
  },
  {
    question: "Quantos minutos existem em uma hora?",
    answer: ["60", "sessenta"]
  }
];

function zyGameContainer(text) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(text)
    );
}

async function zyGameSend(channel, text) {
  if (!channel?.isTextBased()) return;

  await channel.send({
    components: [zyGameContainer(text)],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => {});
}

async function handleGameCommand(message) {
  if (!message.guild || message.author.bot) return false;

  const parts = message.content.trim().split(/\s+/);
  const command = (parts[0] || "").toLowerCase();

  if (command === "z!quiz") {
    const question =
      ZYPHOR_QUIZ_QUESTIONS[
        crypto.randomInt(0, ZYPHOR_QUIZ_QUESTIONS.length)
      ];

    ZYPHOR_GAME_SESSIONS.set(
      `${message.guild.id}:${message.channel.id}`,
      {
        userId: message.author.id,
        answers: question.answer,
        createdAt: Date.now()
      }
    );

    await zyGameSend(
      message.channel,
      `# ${EMOJI.procurar} Quiz do ZYPhor\n` +
      `**Pergunta:** ${question.question}\n\n` +
      `Responda usando: \`z!responder sua resposta\`\n` +
      `A pergunta fica ativa por 60 segundos.`
    );

    return true;
  }

  if (command === "z!responder") {
    const key = `${message.guild.id}:${message.channel.id}`;
    const session = ZYPHOR_GAME_SESSIONS.get(key);

    if (!session || Date.now() - session.createdAt > 60000) {
      ZYPHOR_GAME_SESSIONS.delete(key);

      await zyGameSend(
        message.channel,
        "Não existe um quiz ativo neste canal. Comece com `z!quiz`."
      );
      return true;
    }

    if (session.userId !== message.author.id) {
      await zyGameSend(
        message.channel,
        "Esse quiz foi iniciado por outro membro. Inicie um novo para jogar."
      );
      return true;
    }

    const answer = parts.slice(1).join(" ")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

    if (!answer) {
      await zyGameSend(
        message.channel,
        "Digite sua resposta depois do comando."
      );
      return true;
    }

    const accepted = session.answers.some(item =>
      item.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase() === answer
    );

    ZYPHOR_GAME_SESSIONS.delete(key);

    if (accepted) {
      await zyGameSend(
        message.channel,
        `${EMOJI.aceito} **Resposta correta!** Parabéns, <@${message.author.id}>.`
      );
    } else {
      await zyGameSend(
        message.channel,
        `${EMOJI.alerta} Não foi dessa vez, <@${message.author.id}>. A resposta correta era **${session.answers[0]}**.`
      );
    }

    return true;
  }

  if (command === "z!moeda") {
    const result = crypto.randomInt(0, 2) === 0
      ? "Cara"
      : "Coroa";

    await zyGameSend(
      message.channel,
      `# Resultado da moeda\n${EMOJI.online} A moeda caiu em: **${result}**`
    );

    return true;
  }

  if (command === "z!jogos") {
    await zyGameSend(
      message.channel,
      `# ${EMOJI.config} Jogos do ZYPhor\n` +
      `**\`z!quiz\`** — inicia uma pergunta de conhecimentos gerais.\n` +
      `**\`z!responder resposta\`** — responde ao quiz ativo.\n` +
      `**\`z!moeda\`** — lança uma moeda virtual.`
    );

    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 15/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 16/18
// ZYPhor BOT — PAINEL GLOBAL DO OWNER
// ==========================================

const ZYPHOR_OWNER_PENDING_LEAVE = new Map();

function zyOwnerContainer() {
  const global = data.global;
  const guilds = [...client.guilds.cache.values()];
  const blacklist = global.blacklist || [];

  const blacklistText = blacklist.length
    ? blacklist.slice(0, 15).map(id => `• \`${id}\``).join("\n")
    : "Nenhum usuário na blacklist.";

  const inviteUrl = client.user
    ? `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&integration_type=0&scope=bot%20applications.commands`
    : "Disponível quando o bot estiver online.";

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJI.config} ZYPhor — Painel global\n` +
        `**Proprietário principal:** <@${OWNER_ID}>\n` +
        `**Servidores:** ${guilds.length}\n` +
        `**Blacklist global:** ${blacklist.length} usuários\n` +
        `**Manutenção:** ${global.maintenance ? EMOJI.ativado : EMOJI.desativado}\n` +
        `**Modo de status:** ${global.statusMode || "auto"}\n` +
        `**Texto do status:** ${cleanText(global.statusText || "Melhorando seu servidor")}\n\n` +
        `**Blacklist:**\n${blacklistText}\n\n` +
        `**Convite do bot:**\n${inviteUrl}`
      )
    )
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("owner_stats")
          .setLabel("Atualizar estatísticas")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("owner_maintenance")
          .setLabel("Manutenção")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("owner_status_auto")
          .setLabel("Status automático")
          .setStyle(ButtonStyle.Secondary)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("owner_status_custom")
          .setLabel("Editar status")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("owner_blacklist_add")
          .setLabel("Adicionar à blacklist")
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId("owner_blacklist_remove")
          .setLabel("Remover da blacklist")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  if (guilds.length) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId("owner_server_select")
          .setPlaceholder("Selecionar servidor para sair")
          .setMinValues(1)
          .setMaxValues(1)
          .addOptions(
            guilds.slice(0, 25).map(guild => ({
              label: guild.name.slice(0, 100),
              description: `Membros: ${guild.memberCount || "?"}`,
              value: guild.id
            }))
          )
      )
    );
  }

  return container;
}

async function zyOwnerReply(interaction) {
  const payload = {
    components: [zyOwnerContainer()],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  };

  if (interaction.deferred || interaction.replied) {
    return interaction.editReply(payload);
  }

  return interaction.reply(payload);
}

async function handleOwnerCommand(message) {
  if (!message.content.trim().toLowerCase().startsWith("z!painel")) {
    return false;
  }

  if (message.author.id !== OWNER_ID) {
    await message.reply({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `${EMOJI.alerta} Este painel é exclusivo do proprietário principal.`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2
    }).catch(() => {});
    return true;
  }

  await message.reply({
    components: [zyOwnerContainer()],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => {});

  return true;
}

async function zyApplyOwnerStatus() {
  if (!client.user) return;

  const global = data.global;

  if (global.statusMode === "custom") {
    client.user.setPresence({
      activities: [{
        name: cleanText(global.statusText || "Melhorando seu servidor"),
        type: ActivityType.Playing
      }],
      status: "online"
    });
    return;
  }

  const text = STATUS_MESSAGES[statusIndex % STATUS_MESSAGES.length];

  client.user.setPresence({
    activities: [{
      name: text,
      type: ActivityType.Playing
    }],
    status: "online"
  });
}

async function handleOwnerPanelInteraction(interaction) {
  const id = interaction.customId;

  if (!id || !id.startsWith("owner_")) return false;

  if (interaction.user.id !== OWNER_ID) {
    await interaction.reply({
      content: "Você não tem autorização para usar o painel global.",
      flags: MessageFlags.Ephemeral
    }).catch(() => {});
    return true;
  }

  if (id === "owner_stats") {
    await zyOwnerReply(interaction);
    return true;
  }

  if (id === "owner_maintenance") {
    data.global.maintenance = !data.global.maintenance;
    saveData();
    await zyOwnerReply(interaction);
    return true;
  }

  if (id === "owner_status_auto") {
    data.global.statusMode = "auto";
    saveData();
    await zyApplyOwnerStatus();
    await zyOwnerReply(interaction);
    return true;
  }

  if (id === "owner_status_custom") {
    const modal = new ModalBuilder()
      .setCustomId("owner_status_modal")
      .setTitle("Editar status do ZYPhor");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("status_text")
          .setLabel("Novo texto do status")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
          .setValue(data.global.statusText || "Melhorando seu servidor")
      )
    );

    await interaction.showModal(modal);
    return true;
  }

  if (id === "owner_blacklist_add" || id === "owner_blacklist_remove") {
    const adding = id === "owner_blacklist_add";

    const modal = new ModalBuilder()
      .setCustomId(
        adding ? "owner_blacklist_add_modal" : "owner_blacklist_remove_modal"
      )
      .setTitle(adding ? "Adicionar à blacklist" : "Remover da blacklist");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("user_id")
          .setLabel("ID do usuário")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMinLength(17)
          .setMaxLength(20)
      )
    );

    await interaction.showModal(modal);
    return true;
  }

  if (id === "owner_server_select") {
    const guildId = interaction.values?.[0];
    const guild = client.guilds.cache.get(guildId);

    if (!guild) {
      await interaction.reply({
        content: "Não encontrei esse servidor.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    ZYPHOR_OWNER_PENDING_LEAVE.set(interaction.user.id, guildId);

    const confirmation = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${EMOJI.alerta} Confirmar saída\n` +
          `O ZYPhor vai sair do servidor **${cleanText(guild.name)}**.\n` +
          `Confirme somente se tiver certeza.`
        )
      )
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("owner_leave_confirm")
            .setLabel("Confirmar saída")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId("owner_leave_cancel")
            .setLabel("Cancelar")
            .setStyle(ButtonStyle.Secondary)
        )
      );

    await interaction.update({
      components: [confirmation],
      flags: MessageFlags.IsComponentsV2
    });
    return true;
  }

  if (id === "owner_leave_cancel") {
    ZYPHOR_OWNER_PENDING_LEAVE.delete(interaction.user.id);
    await zyOwnerReply(interaction);
    return true;
  }

  if (id === "owner_leave_confirm") {
    const guildId = ZYPHOR_OWNER_PENDING_LEAVE.get(interaction.user.id);
    ZYPHOR_OWNER_PENDING_LEAVE.delete(interaction.user.id);

    const guild = guildId ? client.guilds.cache.get(guildId) : null;

    if (!guild) {
      await interaction.reply({
        content: "O servidor não está mais disponível.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    await interaction.update({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `Saindo do servidor **${cleanText(guild.name)}**...`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2
    });

    await guild.leave().catch(() => {});
    return true;
  }

  return false;
}

async function handleOwnerModal(interaction) {
  if (!interaction.customId?.startsWith("owner_")) return false;

  if (interaction.user.id !== OWNER_ID) {
    await interaction.reply({
      content: "Você não tem autorização para isso.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  if (interaction.customId === "owner_status_modal") {
    const value = cleanText(
      interaction.fields.getTextInputValue("status_text")
    );

    data.global.statusText = value;
    data.global.statusMode = "custom";
    saveData();

    await zyApplyOwnerStatus();
    await zyOwnerReply(interaction);
    return true;
  }

  if (
    interaction.customId === "owner_blacklist_add_modal" ||
    interaction.customId === "owner_blacklist_remove_modal"
  ) {
    const userId = interaction.fields
      .getTextInputValue("user_id")
      .trim();

    if (!/^\d{17,20}$/.test(userId)) {
      await interaction.reply({
        content: "Esse ID não parece ser válido.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    if (!Array.isArray(data.global.blacklist)) {
      data.global.blacklist = [];
    }

    if (interaction.customId === "owner_blacklist_add_modal") {
      if (!data.global.blacklist.includes(userId)) {
        data.global.blacklist.push(userId);
      }
    } else {
      data.global.blacklist =
        data.global.blacklist.filter(id => id !== userId);
    }

    saveData();
    await zyOwnerReply(interaction);
    return true;
  }

  return false;
}

// ==========================================
// FIM DA PARTE 16/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 17/18
// ZYPhor BOT — EVENTOS E CONEXÕES
// ==========================================

async function zyUpdatePanel(interaction, container) {
  const payload = {
    components: [container],
    flags: MessageFlags.IsComponentsV2
  };

  if (interaction.deferred || interaction.replied) {
    return interaction.editReply(payload);
  }

  return interaction.update(payload);
}

async function handleZYPhorConfigNavigation(interaction) {
  const id = interaction.customId;
  if (!id || !id.startsWith("cfg_")) return false;

  if (!interaction.guild) return true;

  if (id === "cfg_refresh") {
    await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
    return true;
  }

  const panels = {
    cfg_ai: () => buildAIConfigPanel(interaction.guild),
    cfg_tickets: () => buildTicketConfigPanel(interaction.guild),
    cfg_welcome: () => buildWelcomeConfigPanel(interaction.guild),
    cfg_terms: () => buildTermsConfigPanel(interaction.guild),
    cfg_security: () => zySecurityPanel(interaction.guild),
    cfg_cleaning: () => buildCleaningConfigPanel(interaction.guild),
    cfg_announcements: () => buildAnnouncementConfigPanel(interaction.guild)
  };

  if (panels[id]) {
    if (!interaction.memberPermissions?.has(
      PermissionsBitField.Flags.ManageGuild
    )) {
      await interaction.reply({
        content: "Você precisa da permissão Gerenciar servidor.",
        flags: MessageFlags.Ephemeral
      });
      return true;
    }

    await zyUpdatePanel(interaction, panels[id]());
    return true;
  }

  if (id === "cfg_moderation") {
    const panel = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${EMOJI.config} Moderação\n` +
          `Os comandos de moderação estão disponíveis para a equipe autorizada.\n\n` +
          `**Advertir:** \`z!warn @membro motivo\`\n` +
          `**Ver advertências:** \`z!warnings @membro\`\n` +
          `**Limpar advertências:** \`z!clearwarns @membro\`\n` +
          `**Timeout:** \`z!timeout @membro 10m motivo\`\n` +
          `**Remover timeout:** \`z!untimeout @membro\`\n` +
          `**Expulsar:** \`z!kick @membro motivo\`\n` +
          `**Banir:** \`z!ban @membro motivo\``
        )
      )
      .addActionRowComponents(
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("cfg_refresh")
            .setLabel("Voltar")
            .setStyle(ButtonStyle.Secondary)
        )
      );

    await zyUpdatePanel(interaction, panel);
    return true;
  }

  return false;
}

async function handleZYPhorTicketConfig(interaction) {
  const id = interaction.customId;
  if (!id || !id.startsWith("ticket_")) return false;
  if (!interaction.guild) return true;

  if (id === "ticket_open") {
    await openTicket(interaction);
    return true;
  }

  if (id === "ticket_claim") {
    await claimTicket(interaction);
    return true;
  }

  if (id === "ticket_close") {
    await closeTicket(interaction);
    return true;
  }

  if (![
    "ticket_toggle",
    "ticket_panel_channel",
    "ticket_category",
    "ticket_support_role",
    "ticket_logs_channel",
    "ticket_publish",
    "ticket_back",
    "ticket_edit_text"
  ].includes(id)) {
    return false;
  }

  if (!interaction.memberPermissions?.has(
    PermissionsBitField.Flags.ManageGuild
  )) {
    await interaction.reply({
      content: "Você precisa da permissão Gerenciar servidor.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const gd = getGuildData(interaction.guild);
  if (!gd.tickets) gd.tickets = {};

  if (id === "ticket_toggle") {
    gd.tickets.enabled = !gd.tickets.enabled;
    saveData();
    await zyUpdatePanel(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_panel_channel") {
    gd.tickets.panelChannelId = interaction.values?.[0] || null;
    saveData();
    await zyUpdatePanel(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_category") {
    gd.tickets.categoryId = interaction.values?.[0] || null;
    saveData();
    await zyUpdatePanel(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_support_role") {
    gd.tickets.supportRoleId = interaction.values?.[0] || null;
    saveData();
    await zyUpdatePanel(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_logs_channel") {
    gd.tickets.logsChannelId = interaction.values?.[0] || null;
    saveData();
    await zyUpdatePanel(interaction, buildTicketConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_publish") {
    await publishTicketPanel(interaction);
    return true;
  }

  if (id === "ticket_back") {
    await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
    return true;
  }

  if (id === "ticket_edit_text") {
    const modal = new ModalBuilder()
      .setCustomId("ticket_edit_text_modal")
      .setTitle("Editar painel de tickets");

    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("ticket_title")
          .setLabel("Título do painel")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100)
          .setValue(gd.tickets.title || "Central de atendimento")
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("ticket_description")
          .setLabel("Descrição")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(1000)
          .setValue(gd.tickets.description || "Abra um ticket para falar com a equipe.")
      )
    );

    await interaction.showModal(modal);
    return true;
  }

  return false;
}

async function handleZYPhorTicketModal(interaction) {
  if (interaction.customId !== "ticket_edit_text_modal") return false;

  if (!interaction.guild || !interaction.memberPermissions?.has(
    PermissionsBitField.Flags.ManageGuild
  )) {
    await interaction.reply({
      content: "Você não tem permissão para alterar o painel.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const gd = getGuildData(interaction.guild);
  if (!gd.tickets) gd.tickets = {};

  gd.tickets.title = cleanText(
    interaction.fields.getTextInputValue("ticket_title")
  );

  gd.tickets.description = cleanText(
    interaction.fields.getTextInputValue("ticket_description")
  );

  saveData();

  await interaction.reply({
    components: [buildTicketConfigPanel(interaction.guild)],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });

  return true;
}

async function handleZYPhorCleaningConfig(interaction) {
  const id = interaction.customId;
  if (!id || !id.startsWith("clean_")) return false;
  if (!interaction.guild) return true;

  if (id === "clean_start") {
    await showCleaningModal(interaction);
    return true;
  }

  if (id === "clean_amount_modal") {
    return false;
  }

  if (!interaction.memberPermissions?.has(
    PermissionsBitField.Flags.ManageGuild
  )) {
    await interaction.reply({
      content: "Você precisa da permissão Gerenciar servidor.",
      flags: MessageFlags.Ephemeral
    });
    return true;
  }

  const gd = getGuildData(interaction.guild);
  if (!gd.cleaning) {
    gd.cleaning = {
      enabled: false,
      channelId: null
    };
  }

  if (id === "clean_toggle") {
    gd.cleaning.enabled = !gd.cleaning.enabled;
    saveData();
    await zyUpdatePanel(interaction, buildCleaningConfigPanel(interaction.guild));
    return true;
  }

  if (id === "clean_channel") {
    gd.cleaning.channelId = interaction.values?.[0] || null;
    saveData();
    await zyUpdatePanel(interaction, buildCleaningConfigPanel(interaction.guild));
    return true;
  }

  if (id === "clean_publish") {
    await publishCleaningPanel(interaction);
    return true;
  }

  if (id === "clean_back") {
    await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
    return true;
  }

  return false;
}

async function handleZYPhorInteraction(interaction) {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "config") {
        await openConfigPanel(interaction);
        return;
      }
      return;
    }

    if (interaction.isButton() || interaction.isStringSelectMenu() ||
        interaction.isChannelSelectMenu() || interaction.isRoleSelectMenu()) {

      if (await handleOwnerPanelInteraction(interaction)) return;
      if (await handleZYPhorConfigNavigation(interaction)) return;
      if (await handleAIConfigInteraction(interaction)) return;
      if (await handleZYPhorTicketConfig(interaction)) return;
      if (await handleZYPhorCleaningConfig(interaction)) return;
      if (await handleSecurityConfigInteraction(interaction)) return;

      if (interaction.customId === "terms_accept") {
        await handleTermsAccept(interaction);
        return;
      }

      if (interaction.customId === "terms_publish") {
        await publishTermsPanel(interaction);
        return;
      }

      if (interaction.customId === "announcement_create") {
        await showAnnouncementModal(interaction);
        return;
      }

      if (interaction.customId === "announcement_back") {
        await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
        return;
      }

      if (
        interaction.customId === "announcement_channel" &&
        interaction.guild
      ) {
        const gd = getGuildData(interaction.guild);
        if (!gd.announcements) gd.announcements = {};
        gd.announcements.channelId = interaction.values?.[0] || null;
        saveData();

        await zyUpdatePanel(
          interaction,
          buildAnnouncementConfigPanel(interaction.guild)
        );
        return;
      }

      if (interaction.customId === "welcome_back") {
        await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
        return;
      }

      if (interaction.customId === "welcome_toggle") {
        const gd = getGuildData(interaction.guild);
        if (!gd.welcome) gd.welcome = {};
        gd.welcome.enabled = !gd.welcome.enabled;
        saveData();

        await zyUpdatePanel(
          interaction,
          buildWelcomeConfigPanel(interaction.guild)
        );
        return;
      }

      if (interaction.customId === "welcome_edit") {
        await showWelcomeEditModal(interaction);
        return;
      }

      if (interaction.customId === "welcome_channel") {
        const gd = getGuildData(interaction.guild);
        if (!gd.welcome) gd.welcome = {};
        gd.welcome.channelId = interaction.values?.[0] || null;
        saveData();

        await zyUpdatePanel(
          interaction,
          buildWelcomeConfigPanel(interaction.guild)
        );
        return;
      }

      if (interaction.customId === "terms_back") {
        await zyUpdatePanel(interaction, buildConfigPanel(interaction.guild));
        return;
      }

      if (interaction.customId === "terms_edit") {
        await showTermsEditModal(interaction);
        return;
      }

      if (interaction.customId === "terms_channel") {
        const gd = getGuildData(interaction.guild);
        if (!gd.terms) gd.terms = {};
        gd.terms.channelId = interaction.values?.[0] || null;
        saveData();

        await zyUpdatePanel(
          interaction,
          buildTermsConfigPanel(interaction.guild)
        );
        return;
      }

      if (interaction.customId === "terms_role") {
        const gd = getGuildData(interaction.guild);
        if (!gd.terms) gd.terms = {};
        gd.terms.roleId = interaction.values?.[0] || null;
        saveData();

        await zyUpdatePanel(
          interaction,
          buildTermsConfigPanel(interaction.guild)
        );
        return;
      }
    }

    if (interaction.isModalSubmit()) {
      if (await handleOwnerModal(interaction)) return;
      if (await handleZYPhorTicketModal(interaction)) return;
      if (await handleAIConfigInteraction(interaction)) return;
      if (await handleCleaningModal(interaction)) return;
      if (await handleSecurityModal(interaction)) return;
      if (await handleWelcomeTermsModal(interaction)) return;
      if (await handleAnnouncementModal(interaction)) return;
    }
  } catch (error) {
    console.error("[ZYPhor] Erro em interação:", error);

    const payload = {
      content: "Ocorreu um erro ao processar essa interação. Tente novamente.",
      flags: MessageFlags.Ephemeral
    };

    if (interaction.deferred || interaction.replied) {
      await interaction.followUp(payload).catch(() => {});
    } else {
      await interaction.reply(payload).catch(() => {});
    }
  }
}

function zyIsGloballyBlacklisted(userId) {
  return Array.isArray(data.global.blacklist) &&
    data.global.blacklist.includes(userId);
}

client.on("interactionCreate", handleZYPhorInteraction);

client.on("messageCreate", async message => {
  try {
    if (message.author.bot || message.webhookId) return;

    if (!message.guild) {
      if (zyIsGloballyBlacklisted(message.author.id)) return;
      await handleDMMessage(message);
      return;
    }

    if (zyIsGloballyBlacklisted(message.author.id)) return;

    if (data.global.maintenance && message.author.id !== OWNER_ID) {
      return;
    }

    if (await handleOwnerCommand(message)) return;
    if (await handleSecurityMessage(message)) return;
    if (await handleModerationCommand(message)) return;
    if (await handleGameCommand(message)) return;

    await handleGuildAIMessage(message);
  } catch (error) {
    console.error("[ZYPhor] Erro ao processar mensagem:", error);
  }
});

client.on("guildMemberAdd", async member => {
  try {
    await handleSecurityMemberJoin(member);

    const gd = getGuildData(member.guild);
    const welcome = gd.welcome || {};

    if (!welcome.enabled || !welcome.channelId) return;

    const channel = member.guild.channels.cache.get(welcome.channelId);
    if (!channel?.isTextBased()) return;

    const template = welcome.message ||
      "Bem-vindo(a), {user}, ao servidor {server}!";

    const text = template
      .replaceAll("{user}", `<@${member.id}>`)
      .replaceAll("{username}", member.user.username)
      .replaceAll("{server}", member.guild.name)
      .replaceAll("{members}", String(member.guild.memberCount));

    await channel.send({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(text)
        )
      ],
      flags: MessageFlags.IsComponentsV2
    });
  } catch (error) {
    console.error("[ZYPhor] Erro no evento de entrada:", error);
  }
});

// ==========================================
// FIM DA PARTE 17/18
// ==========================================
// ==========================================
// INÍCIO DA PARTE 18/18
// ZYPhor BOT — INICIALIZAÇÃO FINAL
// ==========================================

client.once("ready", async () => {
  if (readyOnce) return;
  readyOnce = true;

  console.log("==================================");
  console.log("ZYPhor BOT iniciado com sucesso!");
  console.log(`Bot: ${client.user.tag}`);
  console.log(`ID: ${client.user.id}`);
  console.log(`Servidores: ${client.guilds.cache.size}`);
  console.log("==================================");

  // Garantir estrutura global.
  if (!data.global) {
    data.global = {
      maintenance: false,
      blacklist: [],
      statusMode: "auto",
      statusText: "Melhorando seu servidor"
    };
  }

  if (!Array.isArray(data.global.blacklist)) {
    data.global.blacklist = [];
  }

  saveData();

  // Registrar somente o comando /config.
  try {
    await client.application.commands.set([
      {
        name: "config",
        description: "Abrir o painel de configurações do servidor"
      }
    ]);

    console.log("[ZYPhor] Comando /config registrado.");
  } catch (error) {
    console.error("[ZYPhor] Erro ao registrar /config:", error);
  }

  // Aplicar status inicial.
  statusIndex = 0;
  await zyApplyOwnerStatus();

  // Alternar status automaticamente.
  if (statusTimer) clearInterval(statusTimer);

  statusTimer = setInterval(async () => {
    if (shuttingDown) return;
    if (data.global.statusMode === "custom") return;

    statusIndex = (statusIndex + 1) % STATUS_MESSAGES.length;
    await zyApplyOwnerStatus();
  }, 30000);

  console.log("[ZYPhor] Sistemas carregados.");
  console.log("[ZYPhor] IA:", groq ? "Disponível" : "Sem GROQ_API_KEY");
  console.log("[ZYPhor] Tickets: carregados");
  console.log("[ZYPhor] Segurança: carregada");
  console.log("[ZYPhor] Moderação: carregada");
  console.log("[ZYPhor] Painel global: carregado");
});

client.on("guildCreate", guild => {
  console.log(`[ZYPhor] Entrou no servidor: ${guild.name} (${guild.id})`);
});

client.on("guildDelete", guild => {
  console.log(`[ZYPhor] Saiu do servidor: ${guild.name} (${guild.id})`);
});

client.on("error", error => {
  console.error("[ZYPhor] Erro do Discord:", error);
});

client.on("shardError", error => {
  console.error("[ZYPhor] Erro de conexão:", error);
});

process.on("unhandledRejection", error => {
  console.error("[ZYPhor] Promise rejeitada:", error);
});

process.on("uncaughtException", error => {
  console.error("[ZYPhor] Erro não tratado:", error);
});

async function zyShutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`[ZYPhor] Encerrando por ${signal}...`);

  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }

  try {
    saveData();
    client.destroy();
  } catch (error) {
    console.error("[ZYPhor] Erro ao encerrar:", error);
  }

  process.exit(0);
}

process.once("SIGINT", () => zyShutdown("SIGINT"));
process.once("SIGTERM", () => zyShutdown("SIGTERM"));

// Verificar as variáveis de ambiente.
if (!TOKEN) {
  console.error("[ZYPhor] DISCORD_TOKEN não foi configurado.");
  process.exit(1);
}

if (!GROQ_API_KEY) {
  console.warn("[ZYPhor] GROQ_API_KEY não configurada. Recursos de IA ficarão indisponíveis.");
}

// Conectar ao Discord.
client.login(TOKEN).catch(error => {
  console.error("[ZYPhor] Não foi possível conectar ao Discord:", error);
  process.exit(1);
});

// ==========================================
// FIM DA PARTE 18/18
// ==========================================
