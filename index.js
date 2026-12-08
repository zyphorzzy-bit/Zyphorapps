
// INÍCIO — PARTE 01/18
// ZYPhor Bot — Base, imports, configurações e emojis personalizados

const {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  ActivityType,
  ButtonStyle,
  TextInputStyle,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder
} = require("discord.js");

const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const TOKEN = process.env.DISCORD_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

const OWNER_ID = "1533306874513068093";
const PREFIX = "z!";
const SUPPORT_LINK = "https://discord.gg/ABUc7zh2AG";
const FRIENDSHIP_LINK = "https://discord.gg/nMummAPr";

const DATA_PATH = path.join(__dirname, "data.json");
const GROQ_MODEL = "openai/gpt-oss-120b";

// Somente emojis personalizados fornecidos pelo proprietário.
const EMOJI = Object.freeze({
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
  carrinho: "<:carrinho:1552009619046531154>",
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
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages
  ],
  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User,
    Partials.GuildMember
  ]
});

// Estados temporários mantidos apenas durante a execução.
const AI_QUEUE = [];
const AI_COOLDOWNS = new Map();
const AI_SESSIONS = new Map();
const AI_HISTORY = new Map();
const ACTIVE_TICKETS = new Set();
const CLEANING_LOCKS = new Set();
const SPAM_TRACKER = new Map();
const PENDING_CONFIG = new Map();
const USER_ACTION_COOLDOWNS = new Map();

let data;
let aiQueueRunning = false;
let statusTimer = null;
let statusIndex = 0;
let readyOnce = false;
let shuttingDown = false;

// Utilitários básicos.
function isGlobalOwner(userId) {
  return String(userId) === OWNER_ID;
}

function cleanText(value, maxLength = 2000) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .slice(0, maxLength)
    .trim();
}

function parseUserId(value) {
  const match = String(value ?? "").match(/\d{17,20}/);
  return match ? match[0] : null;
}

function localDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(part => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function makeText(text) {
  return new TextDisplayBuilder().setContent(
    cleanText(text, 4000)
  );
}

function makeContainer(title, description = "", components = []) {
  const container = new ContainerBuilder();

  container.addTextDisplayComponents(
    makeText(`## ${cleanText(title, 150)}`)
  );

  if (description) {
    container.addTextDisplayComponents(
      makeText(description)
    );
  }

  for (const component of components) {
    container.addActionRowComponents(component);
  }

  return container;
}

function makeButton(customId, label, emoji, disabled = false) {
  const button = new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(cleanText(label, 80))
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(Boolean(disabled));

  if (emoji) {
    button.setEmoji(emoji);
  }

  return button;
}

function makeRow(...buttons) {
  return new ActionRowBuilder().addComponents(buttons);
}

async function sendV2(channel, container, extra = {}) {
  return channel.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    ...extra
  });
}

async function replyV2(interaction, container, ephemeral = false) {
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

async function safeReply(interaction, message) {
  const container = makeContainer(
    "ZYPhor",
    `${EMOJI.alerta} ${cleanText(message, 1500)}`
  );

  if (interaction.deferred || interaction.replied) {
    return interaction.followUp({
      components: [container],
      flags:
        MessageFlags.IsComponentsV2 |
        MessageFlags.Ephemeral
    });
  }

  return interaction.reply({
    components: [container],
    flags:
      MessageFlags.IsComponentsV2 |
      MessageFlags.Ephemeral
  });
}

function makeModalInput(id, label, placeholder, maxLength = 1000) {
  return new ActionRowBuilder().addComponents(
    new TextInputBuilder()
      .setCustomId(id)
      .setLabel(cleanText(label, 45))
      .setPlaceholder(cleanText(placeholder, 100))
      .setStyle(TextInputStyle.Paragraph)
      .setMaxLength(maxLength)
      .setRequired(true)
  );
}

// INÍCIO — proteção contra configurações inválidas
function ensureObject(value, fallback = {}) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value
    : fallback;
}

function ensureArray(value) {
  return Array.isArray(value) ? value : [];
}
// FINAL DA PARTE 01/18
// ============================================================
// INÍCIO — PARTE 02/18
// Estrutura padrão, carregamento e salvamento do data.json
// ============================================================

function defaultGuildData() {
  return {
    config: {
      secondOwnerRole: null,
      supportRole: null,
      adminRole: null,
      logChannel: null
    },
    ai: {
      enabled: true,
      memberEnabled: true,
      adminEnabled: true,
      ticketEnabled: true,
      memberChannel: null,
      adminChannel: null,
      maxHistory: 12
    },
    tickets: {
      enabled: false,
      panelChannel: null,
      category: null,
      logChannel: null,
      title: "Central de atendimento",
      description: "Escolha uma opção para abrir seu atendimento.",
      image: null,
      options: [
        {
          id: "support",
          label: "Atendimento geral",
          description: "Dúvidas e ajuda",
          emoji: EMOJI.comentario
        }
      ]
    },
    cleaning: {
      panelChannel: null,
      usage: {}
    },
    welcome: {
      enabled: false,
      channel: null,
      text: "Seja bem-vindo(a), {user}, ao servidor {server}!",
      image: null
    },
    goodbye: {
      enabled: false,
      channel: null,
      text: "{username} saiu do servidor."
    },
    terms: {
      enabled: false,
      channel: null,
      title: "Regras do servidor",
      description: "Leia as regras e confirme que concorda.",
      accepted: {}
    },
    announcements: {
      channel: null
    },
    security: {
      enabled: false,
      antiSpam: true,
      antiInvite: true,
      antiMassMention: true,
      honeypot: false,
      honeypotAction: "timeout",
      blockedWords: [],
      ignoredChannels: [],
      ignoredRoles: [],
      spamLimit: 5,
      spamWindow: 7000
    },
    moderation: {
      warnings: {},
      warningRoles: [],
      logChannel: null
    },
    games: {
      enabled: true
    }
  };
}

function defaultData() {
  return {
    version: 1,
    global: {
      blacklist: [],
      maintenance: false,
      automaticStatus: true,
      customStatus: "Melhorando seu servidor"
    },
    guilds: {}
  };
}

function normalizeGuildData(input) {
  const base = defaultGuildData();
  const source = ensureObject(input, {});

  for (const key of Object.keys(base)) {
    if (
      base[key] &&
      typeof base[key] === "object" &&
      !Array.isArray(base[key])
    ) {
      source[key] = {
        ...base[key],
        ...ensureObject(source[key], {})
      };
    } else if (source[key] === undefined) {
      source[key] = base[key];
    }
  }

  source.tickets.options = ensureArray(source.tickets.options);
  source.security.blockedWords = ensureArray(source.security.blockedWords);
  source.security.ignoredChannels = ensureArray(source.security.ignoredChannels);
  source.security.ignoredRoles = ensureArray(source.security.ignoredRoles);
  source.moderation.warningRoles = ensureArray(source.moderation.warningRoles);

  return source;
}

function loadData() {
  try {
    if (!fs.existsSync(DATA_PATH)) {
      const fresh = defaultData();
      fs.writeFileSync(DATA_PATH, JSON.stringify(fresh, null, 2));
      return fresh;
    }

    const parsed = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
    const fresh = defaultData();

    parsed.global = {
      ...fresh.global,
      ...ensureObject(parsed.global, {})
    };

    parsed.global.blacklist = ensureArray(parsed.global.blacklist);
    parsed.guilds = ensureObject(parsed.guilds, {});

    for (const [guildId, settings] of Object.entries(parsed.guilds)) {
      parsed.guilds[guildId] = normalizeGuildData(settings);
    }

    return parsed;
  } catch (error) {
    console.error("[ZYPhor] Erro ao ler data.json:", error);
    throw new Error("O arquivo data.json está inválido. Corrija o JSON antes de iniciar.");
  }
}

function saveData() {
  const temporaryPath = `${DATA_PATH}.tmp`;

  fs.writeFileSync(
    temporaryPath,
    JSON.stringify(data, null, 2),
    "utf8"
  );

  fs.renameSync(temporaryPath, DATA_PATH);
}

data = loadData();

function getGuildData(guildId) {
  if (!data.guilds[guildId]) {
    data.guilds[guildId] = defaultGuildData();
    saveData();
  }

  data.guilds[guildId] = normalizeGuildData(data.guilds[guildId]);
  return data.guilds[guildId];
}

// FINAL DA PARTE 02/18


// ============================================================
// INÍCIO — PARTE 03/18
// Permissões, cargos, canais e variáveis de mensagens
// ============================================================

function isServerManager(member, settings) {
  if (!member) return false;

  if (isGlobalOwner(member.id)) return true;

  if (member.permissions?.has(PermissionFlagsBits.Administrator)) {
    return true;
  }

  if (
    settings?.config?.secondOwnerRole &&
    member.roles?.cache?.has(settings.config.secondOwnerRole)
  ) {
    return true;
  }

  return false;
}

function isSupport(member, settings) {
  if (!member) return false;

  if (isServerManager(member, settings)) return true;

  const roleId = settings?.config?.supportRole;
  return Boolean(roleId && member.roles?.cache?.has(roleId));
}

function canManageTarget(actor, target, botMember) {
  if (!actor || !target || !botMember) return false;
  if (actor.id === target.id) return false;
  if (target.id === OWNER_ID) return false;

  if (
    actor.id !== target.guild.ownerId &&
    actor.roles.highest.position <= target.roles.highest.position
  ) {
    return false;
  }

  if (botMember.roles.highest.position <= target.roles.highest.position) {
    return false;
  }

  return true;
}

function replaceVariables(text, member) {
  const guild = member.guild;

  return cleanText(text, 1800)
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", guild.name)
    .replaceAll("{members}", String(guild.memberCount));
}

function getTextChannel(guild, channelId) {
  if (!channelId) return null;

  const channel = guild.channels.cache.get(channelId);

  if (!channel || !channel.isTextBased()) return null;

  return channel;
}

async function logEvent(guild, title, description) {
  try {
    const settings = getGuildData(guild.id);
    const channelId =
      settings.moderation.logChannel ||
      settings.config.logChannel ||
      settings.tickets.logChannel;

    const channel = getTextChannel(guild, channelId);
    if (!channel) return;

    await sendV2(
      channel,
      makeContainer(
        title,
        cleanText(description, 3000)
      )
    );
  } catch (error) {
    console.error("[ZYPhor Log]", error);
  }
}

function getMemberFromMessage(message) {
  return message.mentions.members.first() || null;
}

function parseDuration(value) {
  const minutes = Number(value);
  if (!Number.isInteger(minutes)) return null;
  if (minutes < 1 || minutes > 40320) return null;
  return minutes * 60 * 1000;
}

// FINAL DA PARTE 03/18


// ============================================================
// INÍCIO — PARTE 04/18
// Integração Groq, fila de respostas e histórico da IA
// ============================================================

async function askGroq(messages, temperature = 0.7) {
  if (!GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY não foi configurada.");
  }

  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${GROQ_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      temperature,
      max_tokens: 900
    })
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error("[ZYPhor Groq]", result);
    throw new Error(
      result?.error?.message || `Groq respondeu HTTP ${response.status}.`
    );
  }

  const answer = result?.choices?.[0]?.message?.content;

  if (!answer || typeof answer !== "string") {
    throw new Error("A IA não retornou uma resposta válida.");
  }

  return cleanText(answer, 3500);
}

function enqueueAI(task) {
  return new Promise((resolve, reject) => {
    AI_QUEUE.push({ task, resolve, reject });
    processAIQueue();
  });
}

async function processAIQueue() {
  if (aiQueueRunning) return;

  aiQueueRunning = true;

  while (AI_QUEUE.length > 0) {
    const item = AI_QUEUE.shift();

    try {
      const result = await item.task();
      item.resolve(result);
    } catch (error) {
      item.reject(error);
    }

    await new Promise(resolve => setTimeout(resolve, 900));
  }

  aiQueueRunning = false;
}

function getAIHistory(key, maxHistory = 12) {
  const history = AI_HISTORY.get(key) || [];
  return history.slice(-maxHistory);
}

function saveAIHistory(key, userText, assistantText, maxHistory = 12) {
  const history = AI_HISTORY.get(key) || [];

  history.push(
    { role: "user", content: cleanText(userText, 1500) },
    { role: "assistant", content: cleanText(assistantText, 3500) }
  );

  AI_HISTORY.set(key, history.slice(-maxHistory * 2));
}

function aiCooldownKey(userId, scope) {
  return `${scope}:${userId}`;
}

function isOnAICooldown(userId, scope, duration = 5000) {
  const key = aiCooldownKey(userId, scope);
  const now = Date.now();
  const previous = AI_COOLDOWNS.get(key) || 0;

  if (now - previous < duration) return true;

  AI_COOLDOWNS.set(key, now);
  return false;
}

async function generateAIReply({
  key,
  userText,
  systemPrompt,
  maxHistory = 12
}) {
  const history = getAIHistory(key, maxHistory);

  const messages = [
    {
      role: "system",
      content: systemPrompt
    },
    ...history,
    {
      role: "user",
      content: cleanText(userText, 1500)
    }
  ];

  const answer = await enqueueAI(() => askGroq(messages));

  saveAIHistory(key, userText, answer, maxHistory);
  return answer;
}

const GENERAL_AI_PROMPT =
  "Você é a assistente virtual do ZYPhor Bot. Responda de forma clara, educada e útil. " +
  "Acompanhe o idioma da mensagem: português, inglês ou espanhol. " +
  "Não diga que é uma pessoa real. Não solicite senhas, tokens ou dados privados. " +
  "Em assuntos de configuração, explique os passos sem afirmar que alterou configurações.";

const ADMIN_AI_PROMPT =
  "Você é o assistente administrativo do ZYPhor Bot. Ajude administradores a entender " +
  "as configurações do servidor. Você pode explicar e sugerir mudanças, mas nunca afirme " +
  "que alterou uma configuração. Toda alteração deve ser feita pelo painel e confirmada " +
  "por um administrador autorizado. Nunca peça tokens ou senhas.";

// FINAL DA PARTE 04/18


// ============================================================
// INÍCIO — PARTE 05/18
// Registro do único comando slash: /config
// ============================================================

async function registerSlashCommands() {
  const command = new SlashCommandBuilder()
    .setName("config")
    .setDescription("Abrir o painel de configurações do ZYPhor");

  const rest = new REST({ version: "10" }).setToken(TOKEN);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    { body: [command.toJSON()] }
  );

  console.log("[ZYPhor] Comando /config registrado.");
}

function configHomeContainer(guild, settings) {
  const ticketState = settings.tickets.enabled
    ? EMOJI.ativado
    : EMOJI.desativado;

  const securityState = settings.security.enabled
    ? EMOJI.ativado
    : EMOJI.desativado;

  const aiState = settings.ai.enabled
    ? EMOJI.ativado
    : EMOJI.desativado;

  const description = [
    `Servidor: **${cleanText(guild.name, 100)}**`,
    "",
    `${EMOJI.config} **Central de configurações**`,
    `${ticketState} Tickets`,
    `${securityState} Segurança`,
    `${aiState} Inteligência artificial`,
    "",
    "Selecione uma categoria abaixo para configurar os sistemas."
  ].join("\n");

  const menu = new StringSelectMenuBuilder()
    .setCustomId("cfg_main_menu")
    .setPlaceholder("Escolha uma categoria")
    .addOptions(
      {
        label: "Tickets",
        value: "tickets",
        description: "Painel, categoria, equipe e registros"
      },
      {
        label: "Inteligência artificial",
        value: "ai",
        description: "Canais de membros e administradores"
      },
      {
        label: "Limpeza de mensagens",
        value: "cleaning",
        description: "Painel de limpeza com limite diário"
      },
      {
        label: "Boas-vindas e saída",
        value: "welcome",
        description: "Mensagens de entrada e saída"
      },
      {
        label: "Regras e termos",
        value: "terms",
        description: "Painel de regras e aceite"
      },
      {
        label: "Avisos",
        value: "announcements",
        description: "Configurar canal de avisos"
      },
      {
        label: "Segurança",
        value: "security",
        description: "Proteção contra spam e convites"
      },
      {
        label: "Moderação",
        value: "moderation",
        description: "Registros e ferramentas de moderação"
      }
    );

  return makeContainer(
    "ZYPhor • Configurações",
    description,
    [
      new ActionRowBuilder().addComponents(menu),
      makeRow(
        makeButton("cfg_refresh", "Atualizar painel", EMOJI.procurar)
      )
    ]
  );
}

async function openConfigPanel(interaction) {
  if (!interaction.guild) {
    return safeReply(interaction, "Use este comando dentro de um servidor.");
  }

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Somente administradores ou o segundo responsável configurado podem usar este painel.");
  }

  return replyV2(
    interaction,
    configHomeContainer(interaction.guild, settings),
    true
  );
}

// FINAL DA PARTE 05/18


// ============================================================
// INÍCIO — PARTE 06/18
// Subpainéis e ações de configuração
// ============================================================

function configSubpanel(guild, section, settings) {
  const channelButton = (id, label) =>
    makeButton(id, label, EMOJI.config);

  if (section === "tickets") {
    return makeContainer(
      "Configurações • Tickets",
      [
        `Sistema: ${settings.tickets.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        `Canal do painel: ${settings.tickets.panelChannel || "Não definido"}`,
        `Categoria: ${settings.tickets.category || "Não definida"}`,
        `Cargo de suporte: ${settings.config.supportRole || "Não definido"}`,
        `Canal de registros: ${settings.tickets.logChannel || "Não definido"}`,
        "",
        "Configure os canais e publique o painel quando terminar."
      ].join("\n"),
      [
        makeRow(
          channelButton("cfg_ticket_panel_channel", "Canal do painel"),
          channelButton("cfg_ticket_category", "Categoria")
        ),
        makeRow(
          channelButton("cfg_ticket_support_role", "Cargo de suporte"),
          channelButton("cfg_ticket_log_channel", "Canal de registros")
        ),
        makeRow(
          makeButton("cfg_ticket_edit_text", "Editar texto", EMOJI.digitar),
          makeButton("cfg_ticket_publish", "Publicar painel", EMOJI.documento)
        ),
        makeRow(
          makeButton("cfg_ticket_toggle", "Ativar/desativar", EMOJI.ativado),
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "ai") {
    return makeContainer(
      "Configurações • Inteligência artificial",
      [
        `IA geral: ${settings.ai.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        `Canal dos membros: ${settings.ai.memberChannel || "Não definido"}`,
        `Canal dos administradores: ${settings.ai.adminChannel || "Não definido"}`,
        `IA em tickets: ${settings.ai.ticketEnabled ? EMOJI.ativado : EMOJI.desativado}`
      ].join("\n"),
      [
        makeRow(
          channelButton("cfg_ai_member_channel", "Canal dos membros"),
          channelButton("cfg_ai_admin_channel", "Canal dos administradores")
        ),
        makeRow(
          makeButton("cfg_ai_toggle", "Ativar/desativar IA", EMOJI.ativado),
          makeButton("cfg_ai_ticket_toggle", "IA em tickets", EMOJI.comentario)
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "cleaning") {
    return makeContainer(
      "Configurações • Limpeza",
      `Canal do painel: ${settings.cleaning.panelChannel || "Não definido"}\nLimite por limpeza: **500 mensagens próprias**\nFrequência: **uma limpeza por usuário por dia**`,
      [
        makeRow(
          channelButton("cfg_clean_panel_channel", "Canal do painel"),
          makeButton("cfg_clean_publish", "Publicar painel", EMOJI.documento)
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "welcome") {
    return makeContainer(
      "Configurações • Boas-vindas e saída",
      [
        `Boas-vindas: ${settings.welcome.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        `Canal: ${settings.welcome.channel || "Não definido"}`,
        `Saída: ${settings.goodbye.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        "",
        `Texto de entrada: ${settings.welcome.text}`,
        `Texto de saída: ${settings.goodbye.text}`
      ].join("\n"),
      [
        makeRow(
          channelButton("cfg_welcome_channel", "Canal"),
          makeButton("cfg_welcome_edit", "Editar entrada", EMOJI.digitar)
        ),
        makeRow(
          makeButton("cfg_goodbye_edit", "Editar saída", EMOJI.digitar),
          makeButton("cfg_welcome_toggle", "Ativar entrada", EMOJI.ativado)
        ),
        makeRow(
          makeButton("cfg_goodbye_toggle", "Ativar saída", EMOJI.ativado),
          makeButton("cfg_welcome_preview", "Prévia", EMOJI.procurar)
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "terms") {
    return makeContainer(
      "Configurações • Regras e termos",
      [
        `Sistema: ${settings.terms.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        `Canal: ${settings.terms.channel || "Não definido"}`,
        `Título: ${settings.terms.title}`,
        `Descrição: ${settings.terms.description}`
      ].join("\n"),
      [
        makeRow(
          channelButton("cfg_terms_channel", "Canal"),
          makeButton("cfg_terms_edit", "Editar texto", EMOJI.digitar)
        ),
        makeRow(
          makeButton("cfg_terms_publish", "Publicar regras", EMOJI.documento),
          makeButton("cfg_terms_toggle", "Ativar/desativar", EMOJI.ativado)
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "announcements") {
    return makeContainer(
      "Configurações • Avisos",
      `Canal de avisos: ${settings.announcements.channel || "Não definido"}`,
      [
        makeRow(
          channelButton("cfg_announcement_channel", "Escolher canal"),
          makeButton("cfg_announcement_send", "Criar aviso", EMOJI.comentario)
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "security") {
    return makeContainer(
      "Configurações • Segurança",
      [
        `Sistema: ${settings.security.enabled ? EMOJI.ativado : EMOJI.desativado}`,
        `Anti-spam: ${settings.security.antiSpam ? EMOJI.ativado : EMOJI.desativado}`,
        `Anti-convite: ${settings.security.antiInvite ? EMOJI.ativado : EMOJI.desativado}`,
        `Anti-menção em massa: ${settings.security.antiMassMention ? EMOJI.ativado : EMOJI.desativado}`,
        `Honeypot: ${settings.security.honeypot ? EMOJI.ativado : EMOJI.desativado}`
      ].join("\n"),
      [
        makeRow(
          makeButton("cfg_security_toggle", "Ativar/desativar", EMOJI.ativado),
          makeButton("cfg_security_spam", "Anti-spam", EMOJI.protegido)
        ),
        makeRow(
          makeButton("cfg_security_invite", "Anti-convite", EMOJI.link),
          makeButton("cfg_security_mentions", "Anti-menção", EMOJI.alerta)
        ),
        makeRow(
          makeButton("cfg_security_honeypot", "Honeypot", EMOJI.protegido),
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  if (section === "moderation") {
    return makeContainer(
      "Configurações • Moderação",
      [
        `Canal de registros: ${settings.moderation.logChannel || "Não definido"}`,
        `Cargos de aviso configurados: ${settings.moderation.warningRoles.length}`
      ].join("\n"),
      [
        makeRow(
          channelButton("cfg_moderation_log_channel", "Canal de registros")
        ),
        makeRow(
          makeButton("cfg_back", "Voltar", EMOJI.republica)
        )
      ]
    );
  }

  return configHomeContainer(guild, settings);
}

async function handleConfigButton(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão para alterar configurações.");
  }

  const id = interaction.customId;

  if (id === "cfg_refresh" || id === "cfg_back") {
    return replyV2(
      interaction,
      configHomeContainer(interaction.guild, settings),
      true
    );
  }

  const sectionMap = {
    cfg_ticket_panel_channel: "tickets",
    cfg_ticket_category: "tickets",
    cfg_ticket_support_role: "tickets",
    cfg_ticket_log_channel: "tickets",
    cfg_ticket_edit_text: "tickets",
    cfg_ticket_publish: "tickets",
    cfg_ticket_toggle: "tickets",
    cfg_ai_member_channel: "ai",
    cfg_ai_admin_channel: "ai",
    cfg_ai_toggle: "ai",
    cfg_ai_ticket_toggle: "ai",
    cfg_clean_panel_channel: "cleaning",
    cfg_clean_publish: "cleaning",
    cfg_welcome_channel: "welcome",
    cfg_welcome_edit: "welcome",
    cfg_goodbye_edit: "welcome",
    cfg_welcome_toggle: "welcome",
    cfg_goodbye_toggle: "welcome",
    cfg_welcome_preview: "welcome",
    cfg_terms_channel: "terms",
    cfg_terms_edit: "terms",
    cfg_terms_publish: "terms",
    cfg_terms_toggle: "terms",
    cfg_announcement_channel: "announcements",
    cfg_announcement_send: "announcements",
    cfg_security_toggle: "security",
    cfg_security_spam: "security",
    cfg_security_invite: "security",
    cfg_security_mentions: "security",
    cfg_security_honeypot: "security",
    cfg_moderation_log_channel: "moderation"
  };

  const section = sectionMap[id];

  if (!section) {
    return safeReply(interaction, "Ação de configuração desconhecida.");
  }

  if (id.endsWith("_toggle")) {
    if (id === "cfg_ticket_toggle") settings.tickets.enabled = !settings.tickets.enabled;
    if (id === "cfg_ai_toggle") settings.ai.enabled = !settings.ai.enabled;
    if (id === "cfg_ai_ticket_toggle") settings.ai.ticketEnabled = !settings.ai.ticketEnabled;
    if (id === "cfg_welcome_toggle") settings.welcome.enabled = !settings.welcome.enabled;
    if (id === "cfg_goodbye_toggle") settings.goodbye.enabled = !settings.goodbye.enabled;
    if (id === "cfg_terms_toggle") settings.terms.enabled = !settings.terms.enabled;
    if (id === "cfg_security_toggle") settings.security.enabled = !settings.security.enabled;
    saveData();

    return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
  }

  if (id === "cfg_security_spam") {
    settings.security.antiSpam = !settings.security.antiSpam;
    saveData();
    return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
  }

  if (id === "cfg_security_invite") {
    settings.security.antiInvite = !settings.security.antiInvite;
    saveData();
    return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
  }

  if (id === "cfg_security_mentions") {
    settings.security.antiMassMention = !settings.security.antiMassMention;
    saveData();
    return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
  }

  if (id === "cfg_security_honeypot") {
    settings.security.honeypot = !settings.security.honeypot;
    saveData();
    return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
  }

  if (id === "cfg_ticket_publish") return publishTicketPanel(interaction, settings);
  if (id === "cfg_clean_publish") return publishCleaningPanel(interaction, settings);
  if (id === "cfg_terms_publish") return publishTermsPanel(interaction, settings);
  if (id === "cfg_welcome_preview") return publishWelcomePreview(interaction, settings);
  if (id === "cfg_announcement_send") return publishAnnouncement(interaction, settings);

  if (id === "cfg_ticket_edit_text") return showConfigModal(interaction, "ticket_text");
  if (id === "cfg_welcome_edit") return showConfigModal(interaction, "welcome_text");
  if (id === "cfg_goodbye_edit") return showConfigModal(interaction, "goodbye_text");
  if (id === "cfg_terms_edit") return showConfigModal(interaction, "terms_text");

  const channelSelects = {
    cfg_ticket_panel_channel: "ticket_panel",
    cfg_ticket_category: "ticket_category",
    cfg_ticket_log_channel: "ticket_log",
    cfg_ai_member_channel: "ai_member",
    cfg_ai_admin_channel: "ai_admin",
    cfg_clean_panel_channel: "clean_panel",
    cfg_welcome_channel: "welcome",
    cfg_terms_channel: "terms",
    cfg_announcement_channel: "announcement",
    cfg_moderation_log_channel: "moderation_log"
  };

  if (channelSelects[id]) {
    return showConfigChannelSelect(interaction, channelSelects[id]);
  }

  if (id === "cfg_ticket_support_role") {
    return showConfigRoleSelect(interaction, "support");
  }

  return replyV2(interaction, configSubpanel(interaction.guild, section, settings), true);
}

// FINAL DA PARTE 06/18


// ============================================================
// INÍCIO — PARTE 07/18
// Seleção de canais/cargos e modais de configuração
// ============================================================

async function showConfigChannelSelect(interaction, type) {
  const select = new ChannelSelectMenuBuilder()
    .setCustomId(`cfg_channel_${type}`)
    .setPlaceholder("Selecione um canal")
    .setMinValues(1)
    .setMaxValues(1)
    .addChannelTypes(ChannelType.GuildText);

  if (type === "ticket_category") {
    select.setChannelTypes(ChannelType.GuildCategory);
  }

  if (type === "ticket_category") {
    select.setPlaceholder("Selecione a categoria de tickets");
    select.setChannelTypes(ChannelType.GuildCategory);
  }

  return replyV2(
    interaction,
    makeContainer(
      "Selecionar canal",
      "Escolha o canal ou categoria no menu abaixo.",
      [new ActionRowBuilder().addComponents(select)]
    ),
    true
  );
}

async function showConfigRoleSelect(interaction, type) {
  const select = new RoleSelectMenuBuilder()
    .setCustomId(`cfg_role_${type}`)
    .setPlaceholder("Selecione um cargo")
    .setMinValues(1)
    .setMaxValues(1);

  return replyV2(
    interaction,
    makeContainer(
      "Selecionar cargo",
      "Escolha o cargo que terá a função indicada.",
      [new ActionRowBuilder().addComponents(select)]
    ),
    true
  );
}

async function handleChannelSelect(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão.");
  }

  const channel = interaction.channels.first();
  if (!channel) return safeReply(interaction, "Nenhum canal foi selecionado.");

  const type = interaction.customId.replace("cfg_channel_", "");

  const destinations = {
    ticket_panel: () => settings.tickets.panelChannel = channel.id,
    ticket_category: () => settings.tickets.category = channel.id,
    ticket_log: () => settings.tickets.logChannel = channel.id,
    ai_member: () => settings.ai.memberChannel = channel.id,
    ai_admin: () => settings.ai.adminChannel = channel.id,
    clean_panel: () => settings.cleaning.panelChannel = channel.id,
    welcome: () => settings.welcome.channel = channel.id,
    terms: () => settings.terms.channel = channel.id,
    announcement: () => settings.announcements.channel = channel.id,
    moderation_log: () => settings.moderation.logChannel = channel.id
  };

  if (!destinations[type]) {
    return safeReply(interaction, "Tipo de canal desconhecido.");
  }

  destinations[type]();
  saveData();

  return safeReply(interaction, `Configuração salva: **${channel.name}**.`);
}

async function handleConfigRoleSelect(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão.");
  }

  const role = interaction.roles.first();
  if (!role) return safeReply(interaction, "Nenhum cargo foi selecionado.");

  const type = interaction.customId.replace("cfg_role_", "");

  if (type === "support") {
    settings.config.supportRole = role.id;
  } else {
    return safeReply(interaction, "Tipo de cargo desconhecido.");
  }

  saveData();
  return safeReply(interaction, `Cargo configurado: **${role.name}**.`);
}

async function showConfigModal(interaction, type) {
  const settings = getGuildData(interaction.guild.id);

  const modal = new ModalBuilder()
    .setCustomId(`cfg_modal_${type}`)
    .setTitle("Editar configuração");

  let fields = [];

  if (type === "ticket_text") {
    modal.setTitle("Editar painel de tickets");
    fields = [
      ["title", "Título do painel", settings.tickets.title, 100],
      ["description", "Descrição do painel", settings.tickets.description, 1000]
    ];
  } else if (type === "welcome_text") {
    modal.setTitle("Editar boas-vindas");
    fields = [
      ["text", "Mensagem de entrada", settings.welcome.text, 1000]
    ];
  } else if (type === "goodbye_text") {
    modal.setTitle("Editar mensagem de saída");
    fields = [
      ["text", "Mensagem de saída", settings.goodbye.text, 1000]
    ];
  } else if (type === "terms_text") {
    modal.setTitle("Editar regras e termos");
    fields = [
      ["title", "Título", settings.terms.title, 100],
      ["description", "Descrição", settings.terms.description, 1000]
    ];
  } else {
    return safeReply(interaction, "Modal desconhecido.");
  }

  for (const [id, label, value, maxLength] of fields) {
    const input = new TextInputBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setStyle(maxLength > 200 ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setMaxLength(maxLength)
      .setRequired(true)
      .setValue(cleanText(value, maxLength));

    modal.addComponents(
      new ActionRowBuilder().addComponents(input)
    );
  }

  return interaction.showModal(modal);
}

async function handleConfigModal(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão.");
  }

  const type = interaction.customId.replace("cfg_modal_", "");

  if (type === "ticket_text") {
    settings.tickets.title = cleanText(
      interaction.fields.getTextInputValue("title"),
      100
    );
    settings.tickets.description = cleanText(
      interaction.fields.getTextInputValue("description"),
      1000
    );
  } else if (type === "welcome_text") {
    settings.welcome.text = cleanText(
      interaction.fields.getTextInputValue("text"),
      1000
    );
  } else if (type === "goodbye_text") {
    settings.goodbye.text = cleanText(
      interaction.fields.getTextInputValue("text"),
      1000
    );
  } else if (type === "terms_text") {
    settings.terms.title = cleanText(
      interaction.fields.getTextInputValue("title"),
      100
    );
    settings.terms.description = cleanText(
      interaction.fields.getTextInputValue("description"),
      1000
    );
  } else {
    return safeReply(interaction, "Tipo de edição desconhecido.");
  }

  saveData();
  return safeReply(interaction, "Alterações salvas.");
}

// FINAL DA PARTE 07/18


// ============================================================
// INÍCIO — PARTE 08/18
// Sistema de tickets: painel, opções e criação
// ============================================================

function ticketPanelContainer(settings) {
  const options = ensureArray(settings.tickets.options);

  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket_select")
    .setPlaceholder("Escolha o tipo de atendimento")
    .setMinValues(1)
    .setMaxValues(1);

  for (const option of options.slice(0, 25)) {
    menu.addOptions({
      label: cleanText(option.label, 100),
      value: cleanText(option.id, 100),
      description: cleanText(option.description || "Abrir atendimento", 100)
    });
  }

  return makeContainer(
    settings.tickets.title,
    settings.tickets.description,
    [
      new ActionRowBuilder().addComponents(menu)
    ]
  );
}

async function publishTicketPanel(interaction, settings) {
  if (!settings.tickets.panelChannel) {
    return safeReply(interaction, "Configure o canal do painel de tickets primeiro.");
  }

  if (!settings.tickets.enabled) {
    return safeReply(interaction, "Ative o sistema de tickets antes de publicar.");
  }

  const channel = getTextChannel(
    interaction.guild,
    settings.tickets.panelChannel
  );

  if (!channel) {
    return safeReply(interaction, "O canal configurado não está disponível.");
  }

  await sendV2(channel, ticketPanelContainer(settings));

  return safeReply(interaction, "Painel de tickets publicado.");
}

async function findOpenTicket(guild, userId) {
  const channels = await guild.channels.fetch();

  return channels.find(channel =>
    channel &&
    channel.type === ChannelType.GuildText &&
    channel.topic?.includes(`zyphor-ticket:${userId}:open`)
  ) || null;
}

async function createTicketFromSelect(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!settings.tickets.enabled) {
    return safeReply(interaction, "O sistema de tickets está desativado.");
  }

  const selectedId = interaction.values[0];
  const option = settings.tickets.options.find(item => item.id === selectedId);

  if (!option) {
    return safeReply(interaction, "Essa opção de atendimento não existe mais.");
  }

  const existing = await findOpenTicket(
    interaction.guild,
    interaction.user.id
  );

  if (existing) {
    return safeReply(interaction, `Você já possui um atendimento aberto: ${existing}`);
  }

  if (!settings.tickets.category) {
    return safeReply(interaction, "A categoria de tickets ainda não foi configurada.");
  }

  const category = interaction.guild.channels.cache.get(
    settings.tickets.category
  );

  if (!category || category.type !== ChannelType.GuildCategory) {
    return safeReply(interaction, "A categoria configurada não é válida.");
  }

  const botMember = interaction.guild.members.me;

  if (!botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
    return safeReply(interaction, "O bot precisa da permissão Gerenciar Canais.");
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  const safeName = interaction.user.username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 18) || "membro";

  const channel = await interaction.guild.channels.create({
    name: `ticket-${safeName}`,
    type: ChannelType.GuildText,
    parent: category.id,
    topic: `zyphor-ticket:${interaction.user.id}:open`,
    permissionOverwrites: [
      {
        id: interaction.guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel]
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles
        ]
      },
      {
        id: botMember.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels
        ]
      },
      ...(settings.config.supportRole ? [{
        id: settings.config.supportRole,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory
        ]
      }] : [])
    ],
    reason: `Ticket aberto por ${interaction.user.tag}`
  });

  const controls = makeRow(
    makeButton("ticket_claim", "Atender", EMOJI.posse),
    makeButton("ticket_close", "Fechar", EMOJI.lixo)
  );

  await sendV2(
    channel,
    makeContainer(
      `Atendimento • ${cleanText(option.label, 80)}`,
      [
        `Membro: <@${interaction.user.id}>`,
        `Assunto: **${cleanText(option.description, 150)}**`,
        "",
        "A equipe de suporte poderá assumir este atendimento."
      ].join("\n"),
      [controls]
    )
  );

  await interaction.editReply({
    content: `Atendimento criado: ${channel}`
  });
}

// FINAL DA PARTE 08/18


// ============================================================
// INÍCIO — PARTE 09/18
// Assumir, fechar, registrar e gerar transcript dos tickets
// ============================================================

async function collectTicketTranscript(channel) {
  const collected = [];
  let before;

  for (let page = 0; page < 10; page++) {
    const batch = await channel.messages.fetch({
      limit: 100,
      ...(before ? { before } : {})
    });

    if (!batch.size) break;

    collected.push(...batch.values());
    before = batch.last().id;

    if (batch.size < 100) break;
  }

  collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  return collected.map(message => {
    const timestamp = new Date(message.createdTimestamp).toISOString();
    const content = cleanText(message.content || "[Mensagem sem texto]", 1500);
    const attachments = [...message.attachments.values()]
      .map(file => file.url)
      .join(" ");

    return `[${timestamp}] ${message.author.tag}: ${content}${attachments ? ` | Arquivos: ${attachments}` : ""}`;
  }).join("\n");
}

async function handleTicketButton(interaction) {
  if (!interaction.guild || !interaction.channel) return;

  const settings = getGuildData(interaction.guild.id);
  const topic = interaction.channel.topic || "";

  if (!topic.startsWith("zyphor-ticket:")) {
    return safeReply(interaction, "Este canal não é um ticket válido.");
  }

  const openerId = topic.split(":")[1];
  const status = topic.split(":")[2];

  if (status !== "open") {
    return safeReply(interaction, "Este ticket já foi assumido ou fechado.");
  }

  if (!isSupport(interaction.member, settings)) {
    return safeReply(interaction, "Somente a equipe de suporte pode fazer isso.");
  }

  if (interaction.customId === "ticket_claim") {
    await interaction.channel.setTopic(
      `zyphor-ticket:${openerId}:claimed:${interaction.user.id}`
    );

    const claimedContainer = makeContainer(
      "Atendimento assumido",
      `Este ticket foi assumido por <@${interaction.user.id}>.\nA IA automática foi desativada neste atendimento.`
    );

    await replyV2(interaction, claimedContainer, true);

    await sendV2(
      interaction.channel,
      makeContainer(
        "Equipe de suporte",
        `O atendimento agora está sob responsabilidade de <@${interaction.user.id}>.`
      )
    );

    return;
  }

  if (interaction.customId === "ticket_close") {
    await interaction.deferReply({
      flags: MessageFlags.Ephemeral
    });

    const transcript = await collectTicketTranscript(interaction.channel);
    const logChannel = getTextChannel(
      interaction.guild,
      settings.tickets.logChannel || settings.config.logChannel
    );

    if (logChannel) {
      const preview = transcript.slice(0, 3500) || "Sem mensagens registradas.";

      await sendV2(
        logChannel,
        makeContainer(
          "Ticket encerrado",
          [
            `Canal: **${interaction.channel.name}**`,
            `Aberto por: <@${openerId}>`,
            `Fechado por: <@${interaction.user.id}>`,
            "",
            "**Transcript (trecho):**",
            preview
          ].join("\n")
        )
      );
    }

    await interaction.editReply({
      content: "Ticket encerrado. O canal será removido."
    });

    await interaction.channel.delete(
      `Ticket fechado por ${interaction.user.tag}`
    );
  }
}

// FINAL DA PARTE 09/18


// ============================================================
// INÍCIO — PARTE 10/18
// Limpeza controlada de mensagens próprias
// ============================================================

function cleaningPanelContainer() {
  return makeContainer(
    "Limpeza de mensagens",
    [
      `${EMOJI.lixo} Use o painel para limpar mensagens suas em um canal.`,
      "",
      "Limites:",
      "• Até 500 mensagens por limpeza.",
      "• Uma limpeza por usuário a cada dia.",
      "• Somente mensagens do próprio usuário serão removidas.",
      "• Mensagens fixadas e o painel não serão removidos."
    ].join("\n"),
    [
      makeRow(
        makeButton("clean_start", "Iniciar limpeza", EMOJI.lixo)
      )
    ]
  );
}

async function publishCleaningPanel(interaction, settings) {
  if (!settings.cleaning.panelChannel) {
    return safeReply(interaction, "Configure o canal do painel de limpeza primeiro.");
  }

  const channel = getTextChannel(
    interaction.guild,
    settings.cleaning.panelChannel
  );

  if (!channel) {
    return safeReply(interaction, "O canal configurado não está disponível.");
  }

  await sendV2(channel, cleaningPanelContainer());

  return safeReply(interaction, "Painel de limpeza publicado.");
}

async function startCleaning(interaction) {
  if (!interaction.guild) {
    return safeReply(interaction, "A limpeza só funciona dentro de servidores.");
  }

  const settings = getGuildData(interaction.guild.id);
  const today = localDateKey();

  if (settings.cleaning.usage[interaction.user.id] === today) {
    return safeReply(interaction, "Você já utilizou sua limpeza diária.");
  }

  const channelSelect = new ChannelSelectMenuBuilder()
    .setCustomId("clean_channel")
    .setPlaceholder("Escolha o canal")
    .setMinValues(1)
    .setMaxValues(1)
    .addChannelTypes(ChannelType.GuildText);

  return replyV2(
    interaction,
    makeContainer(
      "Escolher canal",
      "Selecione o canal em que deseja procurar suas mensagens.",
      [new ActionRowBuilder().addComponents(channelSelect)]
    ),
    true
  );
}

async function openCleaningQuantityModal(interaction, channelId) {
  const modal = new ModalBuilder()
    .setCustomId(`clean_quantity_${channelId}`)
    .setTitle("Quantidade de mensagens");

  const input = new TextInputBuilder()
    .setCustomId("quantity")
    .setLabel("Quantidade (1 até 500)")
    .setPlaceholder("Exemplo: 100")
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(3)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  return interaction.showModal(modal);
}

async function executeCleaning(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);
  const channelId = interaction.customId.replace("clean_quantity_", "");
  const quantity = Number(
    interaction.fields.getTextInputValue("quantity")
  );

  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    return safeReply(interaction, "Informe um número inteiro entre 1 e 500.");
  }

  const today = localDateKey();

  if (settings.cleaning.usage[interaction.user.id] === today) {
    return safeReply(interaction, "Você já utilizou sua limpeza diária.");
  }

  const lockKey = `${interaction.guild.id}:${interaction.user.id}`;

  if (CLEANING_LOCKS.has(lockKey)) {
    return safeReply(interaction, "Sua limpeza já está em andamento.");
  }

  const channel = interaction.guild.channels.cache.get(channelId);

  if (!channel || channel.type !== ChannelType.GuildText) {
    return safeReply(interaction, "O canal selecionado não é válido.");
  }

  if (
    !channel.permissionsFor(interaction.guild.members.me)
      ?.has(PermissionFlagsBits.ManageMessages)
  ) {
    return safeReply(interaction, "O bot precisa da permissão Gerenciar Mensagens nesse canal.");
  }

  CLEANING_LOCKS.add(lockKey);

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  try {
    let before;
    let scanned = 0;
    let deleted = 0;
    let reachedLimit = false;

    while (scanned < 5000 && deleted < quantity) {
      const batch = await channel.messages.fetch({
        limit: 100,
        ...(before ? { before } : {})
      });

      if (!batch.size) break;

      before = batch.last().id;

      const ownMessages = batch.filter(message =>
        message.author.id === interaction.user.id &&
        !message.pinned &&
        message.id !== interaction.message?.id
      );

      scanned += batch.size;

      const recent = ownMessages.filter(message =>
        Date.now() - message.createdTimestamp < 14 * 24 * 60 * 60 * 1000
      );

      const old = ownMessages.filter(message =>
        Date.now() - message.createdTimestamp >= 14 * 24 * 60 * 60 * 1000
      );

      for (const message of old.values()) {
        if (deleted >= quantity) break;

        await message.delete().catch(() => null);
        deleted++;
      }

      const remaining = quantity - deleted;

      if (remaining > 0 && recent.size > 0) {
        const selected = [...recent.values()].slice(0, remaining);

        if (selected.length === 1) {
          await selected[0].delete().catch(() => null);
          deleted++;
        } else if (selected.length > 1) {
          const result = await channel.bulkDelete(selected, true).catch(() => null);
          deleted += result?.size || 0;
        }
      }

      if (batch.size < 100) break;
      if (scanned >= 5000) reachedLimit = true;
    }

    if (deleted > 0) {
      settings.cleaning.usage[interaction.user.id] = today;
      saveData();
    }

    await interaction.editReply({
      content: [
        `Limpeza concluída em ${channel}.`,
        `Mensagens removidas: **${deleted}**.`,
        `Mensagens analisadas: **${scanned}**.`,
        deleted > 0
          ? "Sua limpeza diária foi utilizada."
          : "Nenhuma mensagem sua foi encontrada para remover.",
        reachedLimit
          ? "A busca atingiu o limite de segurança de 5.000 mensagens analisadas."
          : ""
      ].filter(Boolean).join("\n")
    });
  } catch (error) {
    console.error("[ZYPhor Cleaning]", error);

    await interaction.editReply({
      content: `Não foi possível concluir a limpeza. Verifique as permissões do bot. Suporte: ${SUPPORT_LINK}`
    });
  } finally {
    CLEANING_LOCKS.delete(lockKey);
  }
}

// FINAL DA PARTE 10/18
// ============================================================
// INÍCIO — PARTE 11/18
// IA nos servidores, tickets e conversas privadas
// ============================================================

async function answerGuildAI(message, scope, systemPrompt) {
  const settings = getGuildData(message.guild.id);
  const key = `${message.guild.id}:${scope}:${message.author.id}`;

  if (isOnAICooldown(message.author.id, key, 5000)) return;

  try {
    const prompt = await generateAIReply({
      key,
      userText: message.content,
      systemPrompt,
      maxHistory: settings.ai.maxHistory
    });

    await sendV2(
      message.channel,
      makeContainer("ZYPhor Intelligence", prompt)
    );
  } catch (error) {
    console.error("[ZYPhor Guild AI]", error);

    await sendV2(
      message.channel,
      makeContainer(
        "ZYPhor Intelligence",
        `Não consegui responder agora. Verifique a configuração da IA. Suporte: ${SUPPORT_LINK}`
      )
    ).catch(() => {});
  }
}

async function handleGuildAIMessage(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);
  if (!settings.ai.enabled) return;

  const channelId = message.channel.id;
  const isMemberChannel = settings.ai.memberEnabled &&
    settings.ai.memberChannel === channelId;

  const isAdminChannel = settings.ai.adminEnabled &&
    settings.ai.adminChannel === channelId;

  const ticketTopic = message.channel.topic || "";
  const ticketMatch = ticketTopic.match(/^zyphor-ticket:(\d+):(open|claimed)/);
  const isOpenTicket = Boolean(
    ticketMatch &&
    ticketMatch[2] === "open" &&
    settings.ai.ticketEnabled &&
    ticketMatch[1] === message.author.id
  );

  const mentioned = message.mentions.has(client.user);

  if (isOpenTicket) {
    return answerGuildAI(
      message,
      `ticket:${message.channel.id}`,
      GENERAL_AI_PROMPT
    );
  }

  if (isAdminChannel) {
    if (!isServerManager(message.member, settings)) return;

    return answerGuildAI(
      message,
      `admin:${message.channel.id}`,
      ADMIN_AI_PROMPT
    );
  }

  if (isMemberChannel) {
    return answerGuildAI(
      message,
      `member:${message.channel.id}`,
      GENERAL_AI_PROMPT
    );
  }

  if (mentioned) {
    const cleaned = message.content
      .replace(/<@!?\d+>/g, "")
      .trim();

    if (!cleaned) return;

    const proxyMessage = {
      ...message,
      content: cleaned
    };

    return answerGuildAI(
      proxyMessage,
      `mention:${message.channel.id}`,
      GENERAL_AI_PROMPT
    );
  }
}

async function handleDMMessage(message) {
  if (!message.author || message.author.bot) return;

  const userId = message.author.id;
  const content = cleanText(message.content, 1500);

  if (!content) return;

  if (content.toLowerCase() === `${PREFIX}ajuda`) {
    return sendV2(
      message.channel,
      makeContainer(
        "ZYPhor • Conversa privada",
        [
          `${EMOJI.comentario} Envie uma mensagem para conversar com a IA.`,
          `${EMOJI.ativado} **${PREFIX}conversar** — iniciar ou reiniciar a conversa.`,
          `${EMOJI.desativado} **${PREFIX}stop** — encerrar e limpar o histórico.`,
          `${EMOJI.link} Comunidade: ${FRIENDSHIP_LINK}`
        ].join("\n")
      )
    );
  }

  if (content.toLowerCase() === `${PREFIX}conversar`) {
    AI_SESSIONS.set(userId, true);
    AI_HISTORY.delete(`dm:${userId}`);

    return sendV2(
      message.channel,
      makeContainer(
        "ZYPhor Intelligence",
        `Conversa iniciada. Pode mandar sua mensagem. Se quiser encerrar, use **${PREFIX}stop**.`
      )
    );
  }

  if (content.toLowerCase() === `${PREFIX}stop`) {
    AI_SESSIONS.delete(userId);
    AI_HISTORY.delete(`dm:${userId}`);

    return sendV2(
      message.channel,
      makeContainer(
        "Conversa encerrada",
        "O histórico temporário desta conversa foi limpo."
      )
    );
  }

  if (!AI_SESSIONS.has(userId)) {
    AI_SESSIONS.set(userId, true);
  }

  if (isOnAICooldown(userId, "dm", 5000)) return;

  try {
    const answer = await generateAIReply({
      key: `dm:${userId}`,
      userText: content,
      systemPrompt:
        GENERAL_AI_PROMPT +
        " Nesta conversa privada, seja acolhedora e respeitosa. " +
        "Você é uma IA, não uma pessoa real. Incentive o usuário a procurar pessoas de confiança quando precisar de apoio humano. " +
        `Comunidade para conversar: ${FRIENDSHIP_LINK}`,
      maxHistory: 12
    });

    await sendV2(
      message.channel,
      makeContainer("ZYPhor Intelligence", answer)
    );
  } catch (error) {
    console.error("[ZYPhor DM AI]", error);

    await sendV2(
      message.channel,
      makeContainer(
        "ZYPhor Intelligence",
        `Não consegui responder agora. Tente novamente mais tarde. Suporte: ${SUPPORT_LINK}`
      )
    ).catch(() => {});
  }
}

// FINAL DA PARTE 11/18


// ============================================================
// INÍCIO — PARTE 12/18
// Boas-vindas, saída, termos, aceite e avisos
// ============================================================

async function sendWelcome(member) {
  const settings = getGuildData(member.guild.id);
  if (!settings.welcome.enabled) return;

  const channel = getTextChannel(
    member.guild,
    settings.welcome.channel
  );

  if (!channel) return;

  await sendV2(
    channel,
    makeContainer(
      "Boas-vindas",
      replaceVariables(settings.welcome.text, member)
    )
  );
}

async function sendGoodbye(member) {
  const settings = getGuildData(member.guild.id);
  if (!settings.goodbye.enabled) return;

  const channel = getTextChannel(
    member.guild,
    settings.goodbye.channel
  );

  if (!channel) return;

  await sendV2(
    channel,
    makeContainer(
      "Saída de membro",
      replaceVariables(settings.goodbye.text, member)
    )
  );
}

function termsPanelContainer(settings) {
  return makeContainer(
    settings.terms.title,
    settings.terms.description,
    [
      makeRow(
        makeButton(
          "terms_accept",
          "Aceitar regras",
          EMOJI.aceito
        )
      )
    ]
  );
}

async function publishTermsPanel(interaction, settings) {
  if (!settings.terms.channel) {
    return safeReply(interaction, "Configure o canal das regras primeiro.");
  }

  const channel = getTextChannel(
    interaction.guild,
    settings.terms.channel
  );

  if (!channel) {
    return safeReply(interaction, "O canal das regras não está disponível.");
  }

  await sendV2(channel, termsPanelContainer(settings));

  return safeReply(interaction, "Painel de regras publicado.");
}

async function handleTermsAccept(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  settings.terms.accepted[interaction.user.id] = {
    acceptedAt: new Date().toISOString()
  };

  saveData();

  return safeReply(
    interaction,
    "Seu aceite das regras foi registrado."
  );
}

async function publishWelcomePreview(interaction, settings) {
  const exampleMember = interaction.member;

  const preview = replaceVariables(
    settings.welcome.text,
    exampleMember
  );

  return replyV2(
    interaction,
    makeContainer("Prévia de boas-vindas", preview),
    true
  );
}

async function publishAnnouncement(interaction, settings) {
  const modal = new ModalBuilder()
    .setCustomId("announcement_modal")
    .setTitle("Criar aviso");

  const titleInput = new TextInputBuilder()
    .setCustomId("title")
    .setLabel("Título do aviso")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(100)
    .setRequired(true);

  const bodyInput = new TextInputBuilder()
    .setCustomId("body")
    .setLabel("Mensagem")
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(2500)
    .setRequired(true);

  const imageInput = new TextInputBuilder()
    .setCustomId("image")
    .setLabel("Link de imagem (opcional)")
    .setStyle(TextInputStyle.Short)
    .setMaxLength(500)
    .setRequired(false);

  modal.addComponents(
    new ActionRowBuilder().addComponents(titleInput),
    new ActionRowBuilder().addComponents(bodyInput),
    new ActionRowBuilder().addComponents(imageInput)
  );

  return interaction.showModal(modal);
}

async function handleAnnouncementModal(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão para publicar avisos.");
  }

  const channel = getTextChannel(
    interaction.guild,
    settings.announcements.channel
  );

  if (!channel) {
    return safeReply(interaction, "Configure o canal de avisos primeiro.");
  }

  const title = cleanText(
    interaction.fields.getTextInputValue("title"),
    100
  );

  const body = cleanText(
    interaction.fields.getTextInputValue("body"),
    2500
  );

  const image = cleanText(
    interaction.fields.getTextInputValue("image"),
    500
  );

  if (image) {
    try {
      const parsed = new URL(image);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("URL inválida");
      }
    } catch {
      return safeReply(interaction, "O link da imagem não é válido.");
    }
  }

  await sendV2(
    channel,
    makeContainer(
      title,
      `${body}${image ? `\n\n${image}` : ""}`
    )
  );

  return safeReply(interaction, "Aviso publicado.");
}

// FINAL DA PARTE 12/18


// ============================================================
// INÍCIO — PARTE 13/18
// Segurança: spam, convites, menções e palavras bloqueadas
// ============================================================

function isSecurityIgnored(message, settings) {
  if (settings.security.ignoredChannels.includes(message.channel.id)) {
    return true;
  }

  return message.member.roles.cache.some(role =>
    settings.security.ignoredRoles.includes(role.id)
  );
}

async function applySecurityAction(message, reason) {
  await message.delete().catch(() => null);

  await sendV2(
    message.channel,
    makeContainer(
      "Proteção do servidor",
      `${EMOJI.alerta} <@${message.author.id}>, sua mensagem foi removida pela proteção automática.\nMotivo: **${cleanText(reason, 200)}**`
    )
  );

  await logEvent(
    message.guild,
    "Alerta de segurança",
    [
      `Usuário: <@${message.author.id}>`,
      `Canal: ${message.channel}`,
      `Motivo: ${cleanText(reason, 200)}`,
      `ID da mensagem: ${message.id}`
    ].join("\n")
  );
}

async function handleHoneypotMessage(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);

  if (!settings.security.enabled || !settings.security.honeypot) {
    return;
  }

  // O canal deve ser nomeado "honeypot" para ativar a detecção.
  if (message.channel.name !== "honeypot") return;

  const member = message.member;
  const botMember = message.guild.members.me;

  if (!member || !botMember) return;
  if (isServerManager(member, settings)) return;

  await message.delete().catch(() => null);

  const action = settings.security.honeypotAction;

  try {
    if (
      action === "kick" &&
      canManageTarget(botMember, member, botMember)
    ) {
      await member.kick("Honeypot do ZYPhor");
    } else if (
      action === "ban" &&
      canManageTarget(botMember, member, botMember)
    ) {
      await member.ban({ reason: "Honeypot do ZYPhor" });
    } else if (
      canManageTarget(botMember, member, botMember)
    ) {
      await member.timeout(
        7 * 24 * 60 * 60 * 1000,
        "Honeypot do ZYPhor"
      );
    }
  } catch (error) {
    console.error("[ZYPhor Honeypot]", error);
  }

  await logEvent(
    message.guild,
    "Honeypot acionado",
    `Usuário: <@${member.id}>\nAção configurada: **${action}**`
  );
}

async function handleSecurityMessage(message) {
  if (!message.guild || message.author.bot) return;

  const settings = getGuildData(message.guild.id);
  const security = settings.security;

  if (!security.enabled || isSecurityIgnored(message, settings)) {
    return;
  }

  if (isServerManager(message.member, settings)) return;

  const content = message.content || "";

  if (
    security.antiInvite &&
    /(discord\.gg\/|discord\.com\/invite\/|discordapp\.com\/invite\/)/i.test(content)
  ) {
    return applySecurityAction(message, "Convite de servidor não permitido.");
  }

  if (
    security.antiMassMention &&
    (
      message.mentions.everyone ||
      message.mentions.users.size >= 5 ||
      message.mentions.roles.size >= 5
    )
  ) {
    return applySecurityAction(message, "Menções em massa.");
  }

  if (security.blockedWords.length > 0) {
    const normalized = content.toLocaleLowerCase();

    const blocked = security.blockedWords.find(word =>
      normalized.includes(String(word).toLocaleLowerCase())
    );

    if (blocked) {
      await applySecurityAction(
        message,
        `Palavra bloqueada: ${cleanText(blocked, 80)}`
      );
      return;
    }
  }

  if (security.antiSpam) {
    const key = `${message.guild.id}:${message.author.id}`;
    const now = Date.now();

    const entries = SPAM_TRACKER.get(key) || [];
    const recent = entries.filter(
      timestamp => now - timestamp < security.spamWindow
    );

    recent.push(now);
    SPAM_TRACKER.set(key, recent);

    if (recent.length >= security.spamLimit) {
      SPAM_TRACKER.set(key, []);
      return applySecurityAction(message, "Envio excessivo de mensagens.");
    }
  }
}

// FINAL DA PARTE 13/18


// ============================================================
// INÍCIO — PARTE 14/18
// Moderação por prefixo: ban, kick, warn, unban e timeout
// ============================================================

async function moderationReply(message, title, description) {
  return sendV2(
    message.channel,
    makeContainer(title, description)
  );
}

async function handlePrefixCommand(message) {
  if (!message.guild || message.author.bot) return;

  const content = message.content.trim();
  if (!content.toLowerCase().startsWith(PREFIX)) return;

  const settings = getGuildData(message.guild.id);

  const [rawCommand, ...args] = content.slice(PREFIX.length).split(/\s+/);
  const command = (rawCommand || "").toLowerCase();

  if (command === "jogar") {
    return handleGameCommand(message, args);
  }

  const moderationCommands = [
    "ban",
    "kick",
    "warn",
    "unban",
    "timeout"
  ];

  if (!moderationCommands.includes(command)) return;

  if (
    !message.member.permissions.has(PermissionFlagsBits.ModerateMembers) &&
    !isServerManager(message.member, settings)
  ) {
    return moderationReply(
      message,
      "Permissão insuficiente",
      "Você não tem permissão para usar esse comando."
    );
  }

  if (command === "unban") {
    const userId = parseUserId(args[0]);

    if (!userId) {
      return moderationReply(
        message,
        "Uso incorreto",
        `Use: **${PREFIX}unban ID**`
      );
    }

    try {
      await message.guild.members.unban(
        userId,
        `Comando executado por ${message.author.tag}`
      );

      await logEvent(
        message.guild,
        "Usuário desbanido",
        `ID: **${userId}**\nResponsável: <@${message.author.id}>`
      );

      return moderationReply(
        message,
        "Desbanimento concluído",
        `O usuário com ID **${userId}** foi desbanido.`
      );
    } catch {
      return moderationReply(
        message,
        "Não foi possível desbanir",
        "Confira o ID e se o usuário está na lista de banidos."
      );
    }
  }

  const target = getMemberFromMessage(message);

  if (!target) {
    return moderationReply(
      message,
      "Membro não encontrado",
      `Mencione um membro. Exemplo: **${PREFIX}${command} @membro motivo**`
    );
  }

  const reason = cleanText(
    args.filter(arg => !/^<@!?\d+>$/.test(arg)).join(" ") ||
    "Nenhum motivo informado",
    500
  );

  const botMember = message.guild.members.me;

  if (!canManageTarget(message.member, target, botMember)) {
    return moderationReply(
      message,
      "Ação não permitida",
      "Não posso moderar esse membro por causa da hierarquia de cargos."
    );
  }

  try {
    if (command === "ban") {
      if (!message.member.permissions.has(PermissionFlagsBits.BanMembers)) {
        return moderationReply(message, "Permissão insuficiente", "Você precisa da permissão Banir membros.");
      }

      await target.ban({
        reason: `${reason} | Responsável: ${message.author.tag}`
      });
    }

    if (command === "kick") {
      if (!message.member.permissions.has(PermissionFlagsBits.KickMembers)) {
        return moderationReply(message, "Permissão insuficiente", "Você precisa da permissão Expulsar membros.");
      }

      await target.kick(
        `${reason} | Responsável: ${message.author.tag}`
      );
    }

    if (command === "warn") {
      settings.moderation.warnings[target.id] =
        settings.moderation.warnings[target.id] || [];

      settings.moderation.warnings[target.id].push({
        reason,
        moderator: message.author.id,
        date: new Date().toISOString()
      });

      saveData();
    }

    if (command === "timeout") {
      if (!message.member.permissions.has(PermissionFlagsBits.ModerateMembers)) {
        return moderationReply(message, "Permissão insuficiente", "Você precisa da permissão Moderar membros.");
      }

      const minutes = Number(args.find(arg => /^\d+$/.test(arg)));
      const duration = parseDuration(minutes);

      if (!duration) {
        return moderationReply(
          message,
          "Duração inválida",
          `Use: **${PREFIX}timeout @membro minutos motivo** (1 a 40320 minutos).`
        );
      }

      await target.timeout(
        duration,
        `${reason} | Responsável: ${message.author.tag}`
      );
    }

    await logEvent(
      message.guild,
      "Ação de moderação",
      [
        `Comando: **${command}**`,
        `Membro: <@${target.id}>`,
        `Responsável: <@${message.author.id}>`,
        `Motivo: ${reason}`
      ].join("\n")
    );

    return moderationReply(
      message,
      "Moderação concluída",
      `Ação: **${command}**\nMembro: <@${target.id}>\nMotivo: ${reason}`
    );
  } catch (error) {
    console.error("[ZYPhor Moderation]", error);

    return moderationReply(
      message,
      "Erro na moderação",
      "Não foi possível executar a ação. Confira as permissões e a hierarquia do bot."
    );
  }
}

// FINAL DA PARTE 14/18


// ============================================================
// INÍCIO — PARTE 15/18
// Jogos simples por prefixo
// ============================================================

async function handleGameCommand(message, args) {
  const settings = getGuildData(message.guild.id);

  if (!settings.games.enabled) {
    return moderationReply(
      message,
      "Jogos desativados",
      "Os jogos estão desativados neste servidor."
    );
  }

  const game = (args[0] || "").toLowerCase();
  const choice = (args[1] || "").toLowerCase();

  const cooldownKey = `game:${message.author.id}`;
  const now = Date.now();
  const previous = USER_ACTION_COOLDOWNS.get(cooldownKey) || 0;

  if (now - previous < 3000) {
    return moderationReply(
      message,
      "Aguarde",
      "Espere alguns segundos antes de jogar novamente."
    );
  }

  USER_ACTION_COOLDOWNS.set(cooldownKey, now);

  if (game === "moeda") {
    const result = crypto.randomInt(0, 2) === 0
      ? "Cara"
      : "Coroa";

    return moderationReply(
      message,
      "Jogo da moeda",
      `Resultado: **${result}**`
    );
  }

  if (game === "dado") {
    const result = crypto.randomInt(1, 7);

    return moderationReply(
      message,
      "Jogo do dado",
      `Resultado: **${result}**`
    );
  }

  if (game === "numero") {
    const chosen = Number(choice);

    if (!Number.isInteger(chosen) || chosen < 1 || chosen > 10) {
      return moderationReply(
        message,
        "Número inválido",
        `Use: **${PREFIX}jogar numero 1** até **${PREFIX}jogar numero 10**.`
      );
    }

    const result = crypto.randomInt(1, 11);

    return moderationReply(
      message,
      "Adivinhe o número",
      chosen === result
        ? `Você acertou! O número era **${result}**.`
        : `Não foi dessa vez. O número era **${result}**.`
    );
  }

  if (game === "ppt") {
    const choices = ["pedra", "papel", "tesoura"];

    if (!choices.includes(choice)) {
      return moderationReply(
        message,
        "Pedra, papel ou tesoura",
        `Use: **${PREFIX}jogar ppt pedra**, **papel** ou **tesoura**.`
      );
    }

    const botChoice = choices[crypto.randomInt(0, choices.length)];

    let result = "Empate";

    if (
      (choice === "pedra" && botChoice === "tesoura") ||
      (choice === "papel" && botChoice === "pedra") ||
      (choice === "tesoura" && botChoice === "papel")
    ) {
      result = "Você venceu";
    } else if (choice !== botChoice) {
      result = "ZYPhor venceu";
    }

    return moderationReply(
      message,
      "Pedra, papel ou tesoura",
      `Sua escolha: **${choice}**\nMinha escolha: **${botChoice}**\nResultado: **${result}**`
    );
  }

  return moderationReply(
    message,
    "Jogos disponíveis",
    [
      `**${PREFIX}jogar moeda**`,
      `**${PREFIX}jogar dado**`,
      `**${PREFIX}jogar numero 1-10**`,
      `**${PREFIX}jogar ppt pedra/papel/tesoura**`
    ].join("\n")
  );
}

// FINAL DA PARTE 15/18


// ============================================================
// INÍCIO — PARTE 16/18
// Painel global exclusivo do proprietário
// ============================================================

function globalPanelContainer() {
  const guildCount = client.guilds.cache.size;
  const blacklist = data.global.blacklist;

  return makeContainer(
    "ZYPhor • Painel global",
    [
      `Proprietário: <@${OWNER_ID}>`,
      `Servidores conectados: **${guildCount}**`,
      `Usuários na blacklist: **${blacklist.length}**`,
      `Manutenção: ${data.global.maintenance ? EMOJI.ativado : EMOJI.desativado}`,
      `Status automático: ${data.global.automaticStatus ? EMOJI.ativado : EMOJI.desativado}`
    ].join("\n"),
    [
      makeRow(
        makeButton("global_maintenance", "Manutenção", EMOJI.config),
        makeButton("global_status", "Status", EMOJI.online)
      ),
      makeRow(
        makeButton("global_blacklist_add", "Adicionar blacklist", EMOJI.ban),
        makeButton("global_blacklist_remove", "Remover blacklist", EMOJI.lixo)
      ),
      makeRow(
        makeButton("global_servers", "Servidores", EMOJI.procurar),
        makeButton("global_refresh", "Atualizar", EMOJI.config)
      )
    ]
  );
}

async function openGlobalPanel(message) {
  if (!isGlobalOwner(message.author.id)) return;

  return sendV2(
    message.channel,
    globalPanelContainer()
  );
}

async function openGlobalUserModal(interaction, operation) {
  const modal = new ModalBuilder()
    .setCustomId(`global_modal_${operation}`)
    .setTitle(
      operation === "add"
        ? "Adicionar à blacklist"
        : "Remover da blacklist"
    );

  const userInput = new TextInputBuilder()
    .setCustomId("user_id")
    .setLabel("ID do usuário")
    .setStyle(TextInputStyle.Short)
    .setMinLength(17)
    .setMaxLength(20)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(userInput)
  );

  return interaction.showModal(modal);
}

async function handleGlobalModal(interaction) {
  if (!isGlobalOwner(interaction.user.id)) {
    return safeReply(interaction, "Acesso negado.");
  }

  const operation = interaction.customId.replace(
    "global_modal_",
    ""
  );

  const userId = parseUserId(
    interaction.fields.getTextInputValue("user_id")
  );

  if (!userId) {
    return safeReply(interaction, "ID inválido.");
  }

  if (userId === OWNER_ID) {
    return safeReply(interaction, "O proprietário não pode entrar na blacklist.");
  }

  if (operation === "add") {
    if (!data.global.blacklist.includes(userId)) {
      data.global.blacklist.push(userId);
    }
  } else if (operation === "remove") {
    data.global.blacklist = data.global.blacklist.filter(
      id => id !== userId
    );
  } else {
    return safeReply(interaction, "Operação inválida.");
  }

  saveData();

  return safeReply(
    interaction,
    operation === "add"
      ? "Usuário adicionado à blacklist global."
      : "Usuário removido da blacklist global."
  );
}

async function handleGlobalButton(interaction) {
  if (!isGlobalOwner(interaction.user.id)) {
    return safeReply(interaction, "Você não tem acesso ao painel global.");
  }

  const id = interaction.customId;

  if (id === "global_refresh") {
    return replyV2(interaction, globalPanelContainer(), true);
  }

  if (id === "global_maintenance") {
    data.global.maintenance = !data.global.maintenance;
    saveData();

    return replyV2(interaction, globalPanelContainer(), true);
  }

  if (id === "global_blacklist_add") {
    return openGlobalUserModal(interaction, "add");
  }

  if (id === "global_blacklist_remove") {
    return openGlobalUserModal(interaction, "remove");
  }

  if (id === "global_status") {
    const modal = new ModalBuilder()
      .setCustomId("global_status_modal")
      .setTitle("Definir status global");

    const statusInput = new TextInputBuilder()
      .setCustomId("status")
      .setLabel("Texto do status")
      .setStyle(TextInputStyle.Short)
      .setMaxLength(100)
      .setRequired(true)
      .setValue(
        data.global.customStatus || "Melhorando seu servidor"
      );

    modal.addComponents(
      new ActionRowBuilder().addComponents(statusInput)
    );

    return interaction.showModal(modal);
  }

  if (id === "global_servers") {
    const servers = [...client.guilds.cache.values()]
      .slice(0, 40)
      .map(guild =>
        `• **${cleanText(guild.name, 80)}** — ${guild.memberCount} membros — \`${guild.id}\``
      )
      .join("\n");

    return replyV2(
      interaction,
      makeContainer(
        "Servidores conectados",
        servers || "Nenhum servidor encontrado."
      ),
      true
    );
  }
}

async function handleGlobalStatusModal(interaction) {
  if (!isGlobalOwner(interaction.user.id)) {
    return safeReply(interaction, "Acesso negado.");
  }

  data.global.customStatus = cleanText(
    interaction.fields.getTextInputValue("status"),
    100
  );

  data.global.automaticStatus = false;
  saveData();

  await applyBotStatus();

  return safeReply(interaction, "Status global atualizado.");
}

// FINAL DA PARTE 16/18


// ============================================================
// INÍCIO — PARTE 17/18
// Roteamento de botões, menus, modais e eventos
// ============================================================

async function handleConfigSelect(interaction) {
  if (!interaction.guild) return;

  const settings = getGuildData(interaction.guild.id);

  if (!isServerManager(interaction.member, settings)) {
    return safeReply(interaction, "Você não tem permissão.");
  }

  if (interaction.customId === "cfg_main_menu") {
    const section = interaction.values[0];

    return replyV2(
      interaction,
      configSubpanel(interaction.guild, section, settings),
      true
    );
  }
}

async function handleInteraction(interaction) {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName === "config") {
        return openConfigPanel(interaction);
      }

      return;
    }

    if (interaction.isButton()) {
      const id = interaction.customId;

      if (id.startsWith("global_")) {
        return handleGlobalButton(interaction);
      }

      if (id === "ticket_claim" || id === "ticket_close") {
        return handleTicketButton(interaction);
      }

      if (id === "clean_start") {
        return startCleaning(interaction);
      }

      if (id === "terms_accept") {
        return handleTermsAccept(interaction);
      }

      if (id.startsWith("cfg_")) {
        return handleConfigButton(interaction);
      }

      return;
    }

    if (interaction.isStringSelectMenu()) {
      if (interaction.customId === "cfg_main_menu") {
        return handleConfigSelect(interaction);
      }

      if (interaction.customId === "ticket_select") {
        return createTicketFromSelect(interaction);
      }

      return;
    }

    if (interaction.isChannelSelectMenu()) {
      if (interaction.customId === "clean_channel") {
        const selectedChannel = interaction.channels.first();

        if (!selectedChannel) {
          return safeReply(interaction, "Nenhum canal selecionado.");
        }

        return openCleaningQuantityModal(
          interaction,
          selectedChannel.id
        );
      }

      if (interaction.customId.startsWith("cfg_channel_")) {
        return handleChannelSelect(interaction);
      }

      return;
    }

    if (interaction.isRoleSelectMenu()) {
      return handleConfigRoleSelect(interaction);
    }

    if (interaction.isModalSubmit()) {
      if (interaction.customId.startsWith("clean_quantity_")) {
        return executeCleaning(interaction);
      }

      if (interaction.customId.startsWith("cfg_modal_")) {
        return handleConfigModal(interaction);
      }

      if (interaction.customId === "announcement_modal") {
        return handleAnnouncementModal(interaction);
      }

      if (interaction.customId.startsWith("global_modal_")) {
        return handleGlobalModal(interaction);
      }

      if (interaction.customId === "global_status_modal") {
        return handleGlobalStatusModal(interaction);
      }
    }
  } catch (error) {
    console.error("[ZYPhor Interaction]", error);

    if (interaction.isRepliable()) {
      await safeReply(
        interaction,
        `Ocorreu um erro ao processar essa ação. Suporte: ${SUPPORT_LINK}`
      ).catch(() => {});
    }
  }
}

client.on("interactionCreate", handleInteraction);

client.on("guildMemberAdd", async member => {
  try {
    await sendWelcome(member);
  } catch (error) {
    console.error("[ZYPhor Welcome]", error);
  }
});

client.on("guildMemberRemove", async member => {
  try {
    await sendGoodbye(member);
  } catch (error) {
    console.error("[ZYPhor Goodbye]", error);
  }
});

client.on("messageCreate", async message => {
  try {
    if (message.author.bot) return;

    if (!message.guild) {
      if (
        isGlobalOwner(message.author.id) &&
        message.content.trim() === "zyphor-global"
      ) {
        return openGlobalPanel(message);
      }

      return handleDMMessage(message);
    }

    if (data.global.blacklist.includes(message.author.id)) {
      return;
    }

    if (
      data.global.maintenance &&
      !isGlobalOwner(message.author.id)
    ) {
      return;
    }

    await handleHoneypotMessage(message);

    if (message.deleted) return;

    await handleSecurityMessage(message);

    await handlePrefixCommand(message);

    await handleGuildAIMessage(message);
  } catch (error) {
    console.error("[ZYPhor Message]", error);
  }
});

// FINAL DA PARTE 17/18


// ============================================================
// INÍCIO — PARTE 18/18
// Presença, inicialização, encerramento e login
// ============================================================

const automaticStatuses = [
  "Melhorando seu servidor",
  "Protegendo sua comunidade",
  "Organizando seu servidor",
  "Cuidando da sua comunidade"
];

async function applyBotStatus() {
  if (!client.user) return;

  const status = data.global.automaticStatus
    ? automaticStatuses[
        statusIndex % automaticStatuses.length
      ]
    : data.global.customStatus || "Melhorando seu servidor";

  await client.user.setPresence({
    activities: [
      {
        name: status,
        type: ActivityType.Playing
      }
    ],
    status: "online"
  }).catch(error => {
    console.error("[ZYPhor Presence]", error);
  });
}

function startStatusRotation() {
  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }

  if (!data.global.automaticStatus) {
    return applyBotStatus();
  }

  statusIndex = 0;
  applyBotStatus();

  statusTimer = setInterval(() => {
    statusIndex =
      (statusIndex + 1) % automaticStatuses.length;

    applyBotStatus();
  }, 60000);
}

async function verifyStartup() {
  if (!TOKEN) {
    throw new Error(
      "A variável DISCORD_TOKEN não foi configurada no Fadehost."
    );
  }

  if (!GROQ_API_KEY) {
    console.warn(
      "[ZYPhor] GROQ_API_KEY ausente. Os recursos de IA não funcionarão."
    );
  }

  if (!fs.existsSync(DATA_PATH)) {
    data = defaultData();
    saveData();
  }

  if (!data.global || !data.guilds) {
    throw new Error("A estrutura de data.json está inválida.");
  }

  console.log("[ZYPhor] Verificação inicial concluída.");
}

client.once("ready", async () => {
  if (readyOnce) return;

  readyOnce = true;

  console.log("--------------------------------");
  console.log("ZYPhor Bot iniciado");
  console.log(`Bot: ${client.user.tag}`);
  console.log(`Proprietário global: ${OWNER_ID}`);
  console.log(`Servidores: ${client.guilds.cache.size}`);
  console.log("--------------------------------");

  try {
    await registerSlashCommands();
  } catch (error) {
    console.error(
      "[ZYPhor] Erro ao registrar /config:",
      error
    );
  }

  startStatusRotation();
});

client.on("guildCreate", guild => {
  getGuildData(guild.id);

  console.log(
    `[ZYPhor] Entrou no servidor: ${guild.name}`
  );
});

client.on("guildDelete", guild => {
  console.log(
    `[ZYPhor] Saiu do servidor: ${guild.name}`
  );
});

client.on("error", error => {
  console.error("[ZYPhor Discord Error]", error);
});

process.on("unhandledRejection", error => {
  console.error("[ZYPhor Unhandled Rejection]", error);
});

process.on("uncaughtException", error => {
  console.error("[ZYPhor Uncaught Exception]", error);
});

async function shutdown(signal) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`[ZYPhor] Encerrando: ${signal}`);

  if (statusTimer) {
    clearInterval(statusTimer);
    statusTimer = null;
  }

  try {
    saveData();
  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar dados:", error);
  }

  client.destroy();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

(async () => {
  try {
    await verifyStartup();
    await client.login(TOKEN);
  } catch (error) {
    console.error("[ZYPhor] Falha ao iniciar:", error);
    process.exitCode = 1;
  }
})();

// FINAL DA PARTE 18/18
