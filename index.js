
"use strict";

/*
 * ==========================================
 * ZYPhor BOT — RECONSTRUÇÃO
 * PARTE 1/16 — BASE PRINCIPAL
 * ==========================================
 */

const {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  ActivityType
} = require("discord.js");

const Groq = require("groq-sdk");
const fs = require("node:fs");
const path = require("node:path");

// ==========================================
// CONFIGURAÇÕES PRINCIPAIS
// ==========================================

const BOT_NAME = "ZYPhor";
const BOT_VERSION = "3.0.0";

const OWNER_ID = "1533306874513068093";

const DATA_FILE = path.join(__dirname, "data.json");

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

// ==========================================
// EMOJIS PERSONALIZADOS
// ==========================================

const EMOJIS = {
  desativado: "<:desativado:1566094072622358694>",
  ativado: "<:ativado:1566094070969933924>",
  brazil: "<:brazil:1566094058601062541>",
  unitedStates: "<:unitedstates:1566094060924571871>",
  opalTag: "<:OpalTag:1566094067266363452>",
  vazio: "<:vazio:1566093437336428555>",
  abelha: "<:abelha:1566093426343018676>",
  alerta: "<:alerta:1566093412296294580>",
  block: "<:block:1566094066129571880>",
  cadeado: "<:cadeado:1566093424044675182>",
  certo: "<:certo:1566093416213905559>",
  cleanViews: "<:clean_views:1566094063801999641>",
  comentario: "<:cometrio:1566093407242428446>",
  config: "<:config:1566093414976716951>",
  coracao: "<:corao:1566093410593407089>",
  digital: "<:digital:1566093427916148826>",
  erro: "<:erro:1566093417400766604>",
  escudo: "<:escudo:1566093425303093398>",
  estrela: "<:estrela:1566093409280720939>",
  favorito: "<:favorito:1566093433213296862>",
  filme: "<:filme:1566093422626869279>",
  info: "<:i_:1566093413735206922>",
  lixo: "<:lixo:1566093431632302160>",
  lupa: "<:lupa:1566093429467783199>",
  mais: "<:mais:1566093419024089199>",
  menos: "<:menos:1566093421150470164>",
  negativo: "<:negativo:1566094056874024>",
  positivo: "<:positivo:1566094055450869980>",
  repetir: "<:repetir:1566093443980202114>",
  sino: "<:sino:1566093434815783173>",
  ticket: "<:ticket_fallens:1566094076267208834>",
  voltarD: "<:voltard:1566093439345623201>",
  voltarE: "<:voltare:1566093441660747977>",
  voz: "<:voz:1566094074241486862>",
  zayra: "<:zayra:1566093445519642654>",
  zayra2: "<:zayra:1566093447172202568>"
};

// ==========================================
// ESTRUTURA PADRÃO DOS DADOS
// ==========================================

function createDefaultGuildData() {
  return {
    ownerId: null,

    delegatedOwners: [],
    delegatedRoles: [],

    channels: {
      memberAI: null,
      adminAI: null,
      ticketCategory: null,
      ticketLogs: null,
      ticketPanel: null,
      securityLogs: null,
      instagram: null,
      welcome: null,
      goodbye: null,
      announcements: null
    },

    ai: {
      enabled: true,
      model: "llama-3.3-70b-versatile",
      memberAI: {
        enabled: true,
        cooldown: 8,
        maxMessagesPerMinute: 5
      },
      adminAI: {
        enabled: true,
        cooldown: 3,
        maxMessagesPerMinute: 10
      },
      history: {},
      blockedUsers: {}
    },

    tickets: {
      enabled: false,
      categoryId: null,
      supportRoleId: null,
      logChannelId: null,
      panelMessageId: null,
      openTickets: {}
    },

    security: {
      enabled: true,
      antiSpam: true,
      antiFlood: true,
      antiInvite: false,
      antiLinks: false,
      antiMassMention: true,
      antiRaid: true
    },

    instagram: {
      enabled: false,
      posts: {},
      uploadChannelId: null
    },

    messages: {
      welcome: {
        enabled: false,
        title: null,
        description: null,
        image: null
      },
      goodbye: {
        enabled: false,
        title: null,
        description: null,
        image: null
      }
    },

    panels: {},
    warnings: {},
    statistics: {
      tickets: 0,
      messages: 0,
      warnings: 0,
      posts: 0
    }
  };
}

function createDefaultData() {
  return {
    version: 3,

    ownerId: OWNER_ID,

    guilds: {},

    global: {
      blacklist: {},
      securityReviews: {},

      status: {
        enabled: true,
        interval: 15000,
        type: "STREAMING",
        url: "https://www.twitch.tv/discord",
        activities: [
          "ZYPhor",
          "Tickets",
          "Segurança",
          "Comunidade",
          "Instagram",
          "Sistemas"
        ],
        currentIndex: 0
      },

      central: {
        guildId: null,
        logChannelId: null
      }
    },

    feedbacks: {},

    statistics: {
      totalTickets: 0,
      totalWarnings: 0,
      totalPosts: 0,
      totalBlacklistEntries: 0
    }
  };
}

// ==========================================
// SISTEMA DE ARMAZENAMENTO JSON
// ==========================================

function loadData() {
  try {
    if (!fs.existsSync(DATA_FILE)) {
      const initialData = createDefaultData();

      fs.writeFileSync(
        DATA_FILE,
        JSON.stringify(initialData, null, 2),
        "utf8"
      );

      console.log("[ZYPhor] data.json criado.");
      return initialData;
    }

    const rawData = fs.readFileSync(DATA_FILE, "utf8");
    const parsedData = JSON.parse(rawData);

    if (!parsedData || typeof parsedData !== "object") {
      throw new Error("Estrutura inválida no data.json.");
    }

    const defaults = createDefaultData();

    parsedData.version = defaults.version;
    parsedData.ownerId = OWNER_ID;

    parsedData.guilds ||= {};
    parsedData.global ||= defaults.global;
    parsedData.feedbacks ||= {};
    parsedData.statistics ||= defaults.statistics;

    parsedData.global.blacklist ||= {};
    parsedData.global.securityReviews ||= {};
    parsedData.global.status ||= defaults.global.status;
    parsedData.global.central ||= defaults.global.central;

    return parsedData;

  } catch (error) {
    console.error("[ZYPhor] Erro ao carregar data.json:");
    console.error(error);

    throw new Error(
      "Não foi possível carregar os dados. Verifique o data.json."
    );
  }
}

let data = loadData();

function saveData() {
  try {
    fs.writeFileSync(
      DATA_FILE,
      JSON.stringify(data, null, 2),
      "utf8"
    );

    return true;

  } catch (error) {
    console.error("[ZYPhor] Erro ao salvar dados:", error);
    return false;
  }
}

// ==========================================
// ACESSO AOS DADOS DOS SERVIDORES
// ==========================================

function getGuildData(guildId) {
  if (!guildId) {
    throw new Error("ID do servidor não informado.");
  }

  if (!data.guilds[guildId]) {
    data.guilds[guildId] = createDefaultGuildData();
    saveData();
  }

  return data.guilds[guildId];
}

// ==========================================
// FUNÇÕES GERAIS
// ==========================================

function isGlobalOwner(userId) {
  return userId === OWNER_ID;
}

function isGloballyBlacklisted(userId) {
  return Boolean(data.global.blacklist[userId]);
}

function sleep(milliseconds) {
  return new Promise(resolve => {
    setTimeout(resolve, milliseconds);
  });
}

function logInfo(message) {
  console.log(`[${BOT_NAME}] ${message}`);
}

function logError(context, error) {
  console.error(`[${BOT_NAME}] ${context}`);

  if (error) {
    console.error(error);
  }
}

function getTextChannel(guild, channelId) {
  if (!guild || !channelId) return null;

  return guild.channels.cache.get(channelId) || null;
}

// ==========================================
// GROQ — INTELIGÊNCIA ARTIFICIAL
// ==========================================

const groq = GROQ_API_KEY
  ? new Groq({
      apiKey: GROQ_API_KEY
    })
  : null;

if (!groq) {
  console.warn(
    "[ZYPhor] GROQ_API_KEY não configurada. A IA ficará indisponível."
  );
}

// ==========================================
// CLIENT DISCORD
// ==========================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages
  ],

  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.Reaction,
    Partials.User
  ]
});

// ==========================================
// EVENTOS PRINCIPAIS
// ==========================================

client.once(Events.ClientReady, readyClient => {
  logInfo("--------------------------------");
  logInfo(`${BOT_NAME} conectado com sucesso.`);
  logInfo(`Versão: ${BOT_VERSION}`);
  logInfo(`Bot: ${readyClient.user.tag}`);
  logInfo(`Servidores: ${readyClient.guilds.cache.size}`);
  logInfo(`Proprietário global: ${OWNER_ID}`);
  logInfo("--------------------------------");
});

client.on(Events.GuildCreate, guild => {
  getGuildData(guild.id);

  logInfo(`Novo servidor conectado: ${guild.name}`);
});

client.on(Events.GuildDelete, guild => {
  logInfo(`Bot removido do servidor: ${guild.name}`);
});

client.on(Events.Warn, warning => {
  console.warn("[Discord Warning]", warning);
});

client.on(Events.Error, error => {
  logError("Erro do cliente Discord", error);
});

// ==========================================
// TRATAMENTO DE ERROS
// ==========================================

process.on("unhandledRejection", error => {
  logError("Promise rejeitada sem tratamento", error);
});

process.on("uncaughtException", error => {
  logError("Erro inesperado no processo", error);
});

process.on("SIGINT", () => {
  logInfo("Encerrando bot...");

  saveData();
  client.destroy();

  process.exit(0);
});

process.on("SIGTERM", () => {
  logInfo("Servidor solicitou encerramento.");

  saveData();
  client.destroy();

  process.exit(0);
});

// ==========================================
// INICIALIZAÇÃO
// ==========================================

async function startBot() {
  if (!DISCORD_TOKEN) {
    throw new Error(
      "A variável DISCORD_TOKEN não foi configurada na hospedagem."
    );
  }

  logInfo("Iniciando conexão com Discord...");

  await client.login(DISCORD_TOKEN);
}

startBot().catch(error => {
  logError("Não foi possível iniciar o bot", error);
  process.exitCode = 1;
});

// ==========================================
// PRÓXIMAS PARTES SERÃO ADICIONADAS ABAIXO
// ==========================================
// ==========================================
// PARTE 2/16 — GERENCIAMENTO DE DADOS
// ==========================================

// ==========================================
// NORMALIZAÇÃO DAS CONFIGURAÇÕES
// ==========================================

function normalizeGuildData(guildId) {
  const defaults = createDefaultGuildData();

  if (!data.guilds[guildId]) {
    data.guilds[guildId] = defaults;
    saveData();
    return data.guilds[guildId];
  }

  const current = data.guilds[guildId];

  current.channels ||= {};
  current.ai ||= {};
  current.tickets ||= {};
  current.security ||= {};
  current.instagram ||= {};
  current.messages ||= {};
  current.panels ||= {};
  current.warnings ||= {};
  current.statistics ||= {};

  // Canais
  current.channels = {
    ...defaults.channels,
    ...current.channels
  };

  // Inteligência artificial
  current.ai = {
    ...defaults.ai,
    ...current.ai
  };

  current.ai.memberAI = {
    ...defaults.ai.memberAI,
    ...(current.ai.memberAI || {})
  };

  current.ai.adminAI = {
    ...defaults.ai.adminAI,
    ...(current.ai.adminAI || {})
  };

  current.ai.history ||= {};
  current.ai.blockedUsers ||= {};

  // Tickets
  current.tickets = {
    ...defaults.tickets,
    ...current.tickets
  };

  // Compatibilidade com versões antigas
  if (Array.isArray(current.tickets.openTickets)) {
    current.tickets.openTickets = {};
  }

  // Segurança
  current.security = {
    ...defaults.security,
    ...current.security
  };

  // Instagram
  current.instagram = {
    ...defaults.instagram,
    ...current.instagram
  };

  current.instagram.posts ||= {};

  // Mensagens
  current.messages.welcome = {
    ...defaults.messages.welcome,
    ...(current.messages.welcome || {})
  };

  current.messages.goodbye = {
    ...defaults.messages.goodbye,
    ...(current.messages.goodbye || {})
  };

  // Estatísticas
  current.statistics = {
    ...defaults.statistics,
    ...current.statistics
  };

  current.panels ||= {};
  current.warnings ||= {};

  current.delegatedOwners = Array.isArray(current.delegatedOwners)
    ? current.delegatedOwners
    : [];

  current.delegatedRoles = Array.isArray(current.delegatedRoles)
    ? current.delegatedRoles
    : [];

  return current;
}

// ==========================================
// ACESSO SEGURO AOS DADOS
// ==========================================

function getGuildConfig(guildId) {
  return normalizeGuildData(guildId);
}

function updateGuildConfig(guildId, callback) {
  if (typeof callback !== "function") {
    throw new TypeError("A atualização precisa ser uma função.");
  }

  const config = getGuildConfig(guildId);

  const result = callback(config);

  if (result && typeof result.then === "function") {
    throw new Error(
      "updateGuildConfig não aceita funções assíncronas."
    );
  }

  const saved = saveData();

  if (!saved) {
    throw new Error("Não foi possível salvar a configuração.");
  }

  return config;
}

// ==========================================
// SISTEMA DE CONFIGURAÇÕES DE CANAIS
// ==========================================

const CHANNEL_CONFIG_KEYS = [
  "memberAI",
  "adminAI",
  "ticketCategory",
  "ticketLogs",
  "ticketPanel",
  "securityLogs",
  "instagram",
  "welcome",
  "goodbye",
  "announcements"
];

function setGuildChannel(guildId, channelKey, channelId) {
  if (!CHANNEL_CONFIG_KEYS.includes(channelKey)) {
    throw new Error("Tipo de canal não permitido.");
  }

  return updateGuildConfig(guildId, config => {
    config.channels[channelKey] = channelId || null;
  });
}

function getGuildChannel(guildId, channelKey) {
  if (!CHANNEL_CONFIG_KEYS.includes(channelKey)) {
    return null;
  }

  return getGuildConfig(guildId).channels[channelKey] || null;
}

function clearGuildChannel(guildId, channelKey) {
  return setGuildChannel(guildId, channelKey, null);
}

// ==========================================
// SISTEMA DE CONFIGURAÇÃO DE CARGOS
// ==========================================

function setSupportRole(guildId, roleId) {
  return updateGuildConfig(guildId, config => {
    config.tickets.supportRoleId = roleId || null;
  });
}

function getSupportRole(guildId) {
  return getGuildConfig(guildId).tickets.supportRoleId || null;
}

function setDelegatedRole(guildId, roleId, enabled = true) {
  return updateGuildConfig(guildId, config => {
    const roles = config.delegatedRoles;

    if (enabled && !roles.includes(roleId)) {
      roles.push(roleId);
    }

    if (!enabled) {
      config.delegatedRoles = roles.filter(id => id !== roleId);
    }
  });
}

// ==========================================
// PROPRIETÁRIO E PERMISSÕES POR SERVIDOR
// ==========================================

function isGuildOwner(member, guildId) {
  if (!member || !guildId) return false;

  if (isGlobalOwner(member.id)) {
    return true;
  }

  const guild = member.guild;

  if (!guild || guild.id !== guildId) {
    return false;
  }

  if (guild.ownerId === member.id) {
    return true;
  }

  const config = getGuildConfig(guildId);

  return config.ownerId === member.id ||
    config.delegatedOwners.includes(member.id);
}

function hasGuildAdminPermission(member, guildId) {
  if (!member || !guildId) return false;

  if (isGuildOwner(member, guildId)) {
    return true;
  }

  if (member.permissions?.has("Administrator")) {
    return true;
  }

  const config = getGuildConfig(guildId);

  return config.delegatedRoles.some(roleId =>
    member.roles?.cache?.has(roleId)
  );
}

function canManageGuildConfig(member, guildId) {
  return hasGuildAdminPermission(member, guildId);
}

// ==========================================
// MEMÓRIA DE CONVERSA POR SERVIDOR
// ==========================================

function getAIHistory(guildId, userId, type = "member") {
  const config = getGuildConfig(guildId);

  if (!["member", "admin", "ticket"].includes(type)) {
    throw new Error("Tipo de histórico inválido.");
  }

  const key = `${type}:${userId}`;

  if (!Array.isArray(config.ai.history[key])) {
    config.ai.history[key] = [];
  }

  return config.ai.history[key];
}

function saveAIHistory(guildId, userId, messages, type = "member") {
  if (!Array.isArray(messages)) {
    throw new TypeError("O histórico precisa ser uma lista.");
  }

  const config = getGuildConfig(guildId);
  const key = `${type}:${userId}`;

  config.ai.history[key] = messages.slice(-20);

  return saveData();
}

function clearAIHistory(guildId, userId, type = "member") {
  const config = getGuildConfig(guildId);
  const key = `${type}:${userId}`;

  delete config.ai.history[key];

  return saveData();
}

// ==========================================
// CONFIGURAÇÃO DE LIMITES DA IA
// ==========================================

function setAICooldown(guildId, type, seconds) {
  if (!["member", "admin"].includes(type)) {
    throw new Error("Tipo de IA inválido.");
  }

  if (!Number.isFinite(seconds) || seconds < 1 || seconds > 300) {
    throw new Error("Cooldown deve ficar entre 1 e 300 segundos.");
  }

  return updateGuildConfig(guildId, config => {
    config.ai[`${type}AI`].cooldown = seconds;
  });
}

function setAIMaxMessages(guildId, type, amount) {
  if (!["member", "admin"].includes(type)) {
    throw new Error("Tipo de IA inválido.");
  }

  if (!Number.isInteger(amount) || amount < 1 || amount > 60) {
    throw new Error("O limite deve ficar entre 1 e 60 mensagens.");
  }

  return updateGuildConfig(guildId, config => {
    config.ai[`${type}AI`].maxMessagesPerMinute = amount;
  });
}

// ==========================================
// CONSULTA DE CONFIGURAÇÃO
// ==========================================

function getGuildSummary(guildId) {
  const config = getGuildConfig(guildId);

  return {
    guildId,

    memberAIChannel: config.channels.memberAI,
    adminAIChannel: config.channels.adminAI,

    ticketEnabled: config.tickets.enabled,
    securityEnabled: config.security.enabled,
    instagramEnabled: config.instagram.enabled,

    memberCooldown: config.ai.memberAI.cooldown,
    adminCooldown: config.ai.adminAI.cooldown,

    delegatedOwners: config.delegatedOwners.length,
    delegatedRoles: config.delegatedRoles.length
  };
}

// ==========================================
// SINCRONIZAÇÃO INICIAL DOS SERVIDORES
// ==========================================

function synchronizeGuildData() {
  let changed = false;

  for (const guildId of Object.keys(data.guilds)) {
    normalizeGuildData(guildId);
    changed = true;
  }

  if (changed) {
    saveData();
  }

  logInfo(
    `Dados sincronizados: ${Object.keys(data.guilds).length} servidor(es).`
  );
}

synchronizeGuildData();

// ==========================================
// FIM DA PARTE 2/16
// ==========================================
// ==========================================
// PARTE 3/16 — PERMISSÕES E CONTROLE DE ACESSO
// ==========================================

// ==========================================
// PROPRIETÁRIO GLOBAL
// ==========================================

function isOwner(userId) {
  return userId === OWNER_ID;
}

function requireGlobalOwner(userId) {
  if (!isOwner(userId)) {
    return {
      allowed: false,
      reason: "Somente o proprietário global pode utilizar esta função."
    };
  }

  return {
    allowed: true,
    reason: null
  };
}

// ==========================================
// PROPRIETÁRIO DO SERVIDOR
// ==========================================

function getGuildOwnerId(guildId) {
  const config = getGuildConfig(guildId);
  return config.ownerId || null;
}

function setGuildOwner(guildId, userId, executorId) {
  if (!guildId || !userId || !executorId) {
    throw new Error("Informações incompletas.");
  }

  if (!isOwner(executorId)) {
    throw new Error(
      "Somente o proprietário global pode executar esta operação."
    );
  }

  return updateGuildConfig(guildId, config => {
    config.ownerId = userId;
  });
}

// ==========================================
// PROPRIETÁRIOS DELEGADOS
// ==========================================

function addDelegatedOwner(guildId, userId, executor) {
  if (!executor || !executor.guild) {
    throw new Error("Operação disponível apenas dentro do servidor.");
  }

  if (!isGuildOwner(executor, guildId)) {
    throw new Error(
      "Somente o proprietário do servidor pode delegar acesso."
    );
  }

  if (userId === OWNER_ID) {
    return false;
  }

  return updateGuildConfig(guildId, config => {
    if (!config.delegatedOwners.includes(userId)) {
      config.delegatedOwners.push(userId);
    }
  });
}

function removeDelegatedOwner(guildId, userId, executor) {
  if (!executor || !executor.guild) {
    throw new Error("Operação disponível apenas dentro do servidor.");
  }

  if (!isGuildOwner(executor, guildId)) {
    throw new Error(
      "Somente o proprietário do servidor pode remover delegações."
    );
  }

  return updateGuildConfig(guildId, config => {
    config.delegatedOwners =
      config.delegatedOwners.filter(id => id !== userId);
  });
}

// ==========================================
// PERMISSÕES DE ADMINISTRAÇÃO
// ==========================================

function canUseAdminAI(member, guildId) {
  if (!member || !guildId) return false;

  if (isGuildOwner(member, guildId)) {
    return true;
  }

  if (member.permissions?.has("Administrator")) {
    return true;
  }

  const config = getGuildConfig(guildId);

  return config.delegatedRoles.some(roleId =>
    member.roles.cache.has(roleId)
  );
}

function canManageTickets(member, guildId) {
  if (!member || !guildId) return false;

  if (canUseAdminAI(member, guildId)) {
    return true;
  }

  const supportRoleId = getSupportRole(guildId);

  return Boolean(
    supportRoleId && member.roles.cache.has(supportRoleId)
  );
}

function canManageSecurity(member, guildId) {
  return canUseAdminAI(member, guildId);
}

function canManageInstagram(member, guildId) {
  return canUseAdminAI(member, guildId);
}

// ==========================================
// VERIFICAÇÃO DO CANAL ADMINISTRATIVO
// ==========================================

function isAdminAIChannel(channel, guildId) {
  if (!channel || !guildId) return false;

  const config = getGuildConfig(guildId);

  return channel.id === config.channels.adminAI;
}

function isMemberAIChannel(channel, guildId) {
  if (!channel || !guildId) return false;

  const config = getGuildConfig(guildId);

  return channel.id === config.channels.memberAI;
}

function canAccessAdminAI(member, channel) {
  if (!member || !channel || !member.guild) {
    return false;
  }

  if (!isAdminAIChannel(channel, member.guild.id)) {
    return false;
  }

  return canUseAdminAI(member, member.guild.id);
}

// ==========================================
// BLACKLIST GLOBAL
// ==========================================

function addGlobalBlacklist(userId, reason, executorId) {
  if (!isOwner(executorId)) {
    throw new Error(
      "Somente o proprietário global pode administrar a blacklist."
    );
  }

  if (!userId || userId === OWNER_ID) {
    throw new Error("Usuário inválido.");
  }

  data.global.blacklist[userId] = {
    reason: String(reason || "Motivo não informado").slice(0, 500),
    addedBy: executorId,
    addedAt: Date.now()
  };

  data.statistics.totalBlacklistEntries =
    Object.keys(data.global.blacklist).length;

  return saveData();
}

function removeGlobalBlacklist(userId, executorId) {
  if (!isOwner(executorId)) {
    throw new Error(
      "Somente o proprietário global pode administrar a blacklist."
    );
  }

  delete data.global.blacklist[userId];

  data.statistics.totalBlacklistEntries =
    Object.keys(data.global.blacklist).length;

  return saveData();
}

function getGlobalBlacklistEntry(userId) {
  return data.global.blacklist[userId] || null;
}

// ==========================================
// BLOQUEIO DE USUÁRIO DA IA POR SERVIDOR
// ==========================================

function blockGuildAIUser(guildId, userId, reason, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Você não pode bloquear usuários da IA.");
  }

  if (!userId) {
    throw new Error("Usuário não informado.");
  }

  return updateGuildConfig(guildId, config => {
    config.ai.blockedUsers[userId] = {
      reason: String(reason || "Não informado").slice(0, 500),
      addedBy: executor.id,
      addedAt: Date.now()
    };
  });
}

function unblockGuildAIUser(guildId, userId, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Você não pode desbloquear usuários da IA.");
  }

  return updateGuildConfig(guildId, config => {
    delete config.ai.blockedUsers[userId];
  });
}

function isAIUserBlocked(guildId, userId) {
  const config = getGuildConfig(guildId);

  return Boolean(
    config.ai.blockedUsers[userId] ||
    isGloballyBlacklisted(userId)
  );
}

// ==========================================
// VERIFICAÇÃO CENTRAL DE ACESSO
// ==========================================

function checkAccess(member, action, guildId) {
  if (!member || !guildId) {
    return {
      allowed: false,
      reason: "Não foi possível verificar sua identidade."
    };
  }

  if (member.guild?.id !== guildId) {
    return {
      allowed: false,
      reason: "Servidor inválido."
    };
  }

  if (isGloballyBlacklisted(member.id)) {
    return {
      allowed: false,
      reason: "Seu acesso à IA da ZYPhor está bloqueado."
    };
  }

  const permissions = {
    config: canUseAdminAI,
    adminAI: canUseAdminAI,
    tickets: canManageTickets,
    security: canManageSecurity,
    instagram: canManageInstagram
  };

  const permissionCheck = permissions[action];

  if (!permissionCheck) {
    return {
      allowed: false,
      reason: "Ação não reconhecida."
    };
  }

  if (!permissionCheck(member, guildId)) {
    return {
      allowed: false,
      reason: "Você não tem permissão para realizar esta ação."
    };
  }

  return {
    allowed: true,
    reason: null
  };
}

// ==========================================
// VERIFICAÇÃO DE PERMISSÕES DOS CANAIS
// ==========================================

function validateAIChannelPermissions(channel, guildId, type) {
  if (!channel || channel.guildId !== guildId) {
    return {
      valid: false,
      reason: "O canal não pertence a este servidor."
    };
  }

  if (!["member", "admin"].includes(type)) {
    return {
      valid: false,
      reason: "Tipo de canal inválido."
    };
  }

  const config = getGuildConfig(guildId);

  const botMember = channel.guild.members.me;

  if (!botMember) {
    return {
      valid: false,
      reason: "Não foi possível verificar as permissões do bot."
    };
  }

  const permissions = channel.permissionsFor(botMember);

  if (!permissions) {
    return {
      valid: false,
      reason: "Não foi possível consultar as permissões do canal."
    };
  }

  const requiredPermissions = [
    "ViewChannel",
    "SendMessages",
    "ReadMessageHistory"
  ];

  const missing = requiredPermissions.filter(permission =>
    !permissions.has(permission)
  );

  if (missing.length > 0) {
    return {
      valid: false,
      reason: `Permissões ausentes: ${missing.join(", ")}`
    };
  }

  if (type === "admin") {
    const adminRoleIds = [
      ...config.delegatedRoles
    ];

    const everyoneRole = channel.guild.roles.everyone;

    if (!everyoneRole) {
      return {
        valid: false,
        reason: "Não foi possível verificar o acesso do canal."
      };
    }

    const everyonePermissions =
      channel.permissionsFor(everyoneRole);

    if (everyonePermissions?.has("ViewChannel")) {
      return {
        valid: false,
        reason: "O canal administrativo está visível para @everyone."
      };
    }

    for (const roleId of adminRoleIds) {
      const role = channel.guild.roles.cache.get(roleId);

      if (!role) continue;

      const rolePermissions = channel.permissionsFor(role);

      if (!rolePermissions?.has("ViewChannel")) {
        continue;
      }
    }
  }

  return {
    valid: true,
    reason: null
  };
}

// ==========================================
// FIM DA PARTE 3/16
// ==========================================
// ==========================================
// PARTE 4/16 — CONFIG E PAINEL PRINCIPAL
// ==========================================

const {
  REST,
  Routes,
  SlashCommandBuilder,
  MessageFlags,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

// ==========================================
// IDENTIFICADORES DOS BOTÕES
// ==========================================

const CONFIG_IDS = {
  HOME: "zyphor:config:home",
  INTELLIGENCE: "zyphor:config:intelligence",
  TICKETS: "zyphor:config:tickets",
  SECURITY: "zyphor:config:security",
  INSTAGRAM: "zyphor:config:instagram",
  MESSAGES: "zyphor:config:messages",
  STATISTICS: "zyphor:config:statistics",
  CLOSE: "zyphor:config:close"
};

// ==========================================
// CONSTRUÇÃO DE BOTÕES
// ==========================================

function configButton(label, customId, emoji) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(ButtonStyle.Secondary)
    .setEmoji(emoji);
}

// ==========================================
// CONTAINER PRINCIPAL
// ==========================================

function createConfigHome(guild) {
  const config = getGuildConfig(guild.id);

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.config} ZYPhor — Central de Configuração\n` +
        `Bem-vindo à central de gerenciamento do servidor **${guild.name}**.\n` +
        `Configure os sistemas e personalize o funcionamento da ZYPhor.`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${EMOJIS.positivo} Sistemas disponíveis\n\n` +
        `${EMOJIS.zayra} **ZYPhor Intelligence**\n` +
        `Configure os canais de IA para membros e administradores.\n\n` +
        `${EMOJIS.ticket} **Tickets**\n` +
        `Configure atendimento, cargos e registros.\n\n` +
        `${EMOJIS.escudo} **Segurança**\n` +
        `Configure proteções e moderação.\n\n` +
        `${EMOJIS.digital} **Instagram**\n` +
        `Configure o sistema de publicações.\n\n` +
        `${EMOJIS.sino} **Mensagens**\n` +
        `Configure avisos, boas-vindas e despedidas.\n\n` +
        `${EMOJIS.estrela} **Estatísticas**\n` +
        `Acompanhe os dados do servidor.`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `## ${EMOJIS.info} Estado da configuração\n\n` +
        `IA: ${config.ai.enabled ? EMOJIS.ativado : EMOJIS.desativado}\n` +
        `Tickets: ${config.tickets.enabled ? EMOJIS.ativado : EMOJIS.desativado}\n` +
        `Segurança: ${config.security.enabled ? EMOJIS.ativado : EMOJIS.desativado}\n` +
        `Instagram: ${config.instagram.enabled ? EMOJIS.ativado : EMOJIS.desativado}`
      )
    );

  return container;
}

// ==========================================
// PAINÉIS DOS SISTEMAS
// ==========================================

function createSystemPanel(guild, system) {
  const config = getGuildConfig(guild.id);

  const panels = {
    intelligence: {
      title: `${EMOJIS.zayra} ZYPhor Intelligence`,
      description:
        "Configure a inteligência artificial do seu servidor.\n\n" +
        `Canal dos membros: ${config.channels.memberAI ? `<#${config.channels.memberAI}>` : "Não configurado"}\n` +
        `Canal dos administradores: ${config.channels.adminAI ? `<#${config.channels.adminAI}>` : "Não configurado"}\n\n` +
        `Cooldown dos membros: ${config.ai.memberAI.cooldown}s\n` +
        `Cooldown dos administradores: ${config.ai.adminAI.cooldown}s\n\n` +
        "A configuração detalhada dos canais e limites será adicionada nas próximas partes."
    },

    tickets: {
      title: `${EMOJIS.ticket} Sistema de Tickets`,
      description:
        "Gerencie o atendimento do servidor.\n\n" +
        `Status: ${config.tickets.enabled ? "Ativado" : "Desativado"}\n` +
        `Cargo de suporte: ${config.tickets.supportRoleId ? `<@&${config.tickets.supportRoleId}>` : "Não configurado"}\n` +
        `Categoria: ${config.tickets.categoryId ? `<#${config.tickets.categoryId}>` : "Não configurada"}\n` +
        `Registros: ${config.tickets.logChannelId ? `<#${config.tickets.logChannelId}>` : "Não configurados"}`
    },

    security: {
      title: `${EMOJIS.escudo} Segurança`,
      description:
        "Visualize as configurações de proteção.\n\n" +
        `Sistema: ${config.security.enabled ? "Ativado" : "Desativado"}\n` +
        `Anti-spam: ${config.security.antiSpam ? "Ativado" : "Desativado"}\n` +
        `Anti-flood: ${config.security.antiFlood ? "Ativado" : "Desativado"}\n` +
        `Anti-invite: ${config.security.antiInvite ? "Ativado" : "Desativado"}\n` +
        `Anti-links: ${config.security.antiLinks ? "Ativado" : "Desativado"}`
    },

    instagram: {
      title: `${EMOJIS.digital} Instagram`,
      description:
        "Gerencie o sistema de publicações.\n\n" +
        `Status: ${config.instagram.enabled ? "Ativado" : "Desativado"}\n` +
        `Canal: ${config.channels.instagram ? `<#${config.channels.instagram}>` : "Não configurado"}`
    },

    messages: {
      title: `${EMOJIS.sino} Mensagens`,
      description:
        "Configure as mensagens automáticas.\n\n" +
        `Boas-vindas: ${config.messages.welcome.enabled ? "Ativadas" : "Desativadas"}\n` +
        `Despedidas: ${config.messages.goodbye.enabled ? "Ativadas" : "Desativadas"}`
    },

    statistics: {
      title: `${EMOJIS.estrela} Estatísticas`,
      description:
        `Tickets: ${config.statistics.tickets}\n` +
        `Avisos: ${config.statistics.warnings}\n` +
        `Publicações: ${config.statistics.posts}\n` +
        `Usuários bloqueados da IA: ${Object.keys(config.ai.blockedUsers).length}`
    }
  };

  const panel = panels[system];

  if (!panel) {
    throw new Error("Painel não encontrado.");
  }

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${panel.title}\n${panel.description}`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder().setDivider(true)
    )
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${EMOJIS.info} As opções de edição serão conectadas aos controles específicos de cada sistema nas próximas partes.`
      )
    );
}

// ==========================================
// RESPOSTAS COMPONENTS V2
// ==========================================

async function showConfigHome(interaction) {
  const container = createConfigHome(interaction.guild);

  const row1 = new ActionRowBuilder().addComponents(
    configButton(
      "Intelligence",
      CONFIG_IDS.INTELLIGENCE,
      EMOJIS.zayra
    ),
    configButton(
      "Tickets",
      CONFIG_IDS.TICKETS,
      EMOJIS.ticket
    )
  );

  const row2 = new ActionRowBuilder().addComponents(
    configButton(
      "Segurança",
      CONFIG_IDS.SECURITY,
      EMOJIS.escudo
    ),
    configButton(
      "Instagram",
      CONFIG_IDS.INSTAGRAM,
      EMOJIS.digital
    )
  );

  const row3 = new ActionRowBuilder().addComponents(
    configButton(
      "Mensagens",
      CONFIG_IDS.MESSAGES,
      EMOJIS.sino
    ),
    configButton(
      "Estatísticas",
      CONFIG_IDS.STATISTICS,
      EMOJIS.estrela
    )
  );

  const row4 = new ActionRowBuilder().addComponents(
    configButton(
      "Fechar",
      CONFIG_IDS.CLOSE,
      EMOJIS.lixo
    )
  );

  await interaction.reply({
    components: [
      container,
      row1,
      row2,
      row3,
      row4
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });
}

// ==========================================
// MOSTRAR PAINEL DE SISTEMA
// ==========================================

async function showSystemPanel(interaction, system) {
  const container = createSystemPanel(
    interaction.guild,
    system
  );

  const row = new ActionRowBuilder().addComponents(
    configButton(
      "Voltar",
      CONFIG_IDS.HOME,
      EMOJIS.voltarE
    ),
    configButton(
      "Fechar",
      CONFIG_IDS.CLOSE,
      EMOJIS.lixo
    )
  );

  await interaction.update({
    components: [
      container,
      row
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });
}

// ==========================================
// REGISTRO DO COMANDO /CONFIG
// ==========================================

const configCommand = new SlashCommandBuilder()
  .setName("config")
  .setDescription("Abre a central de configuração da ZYPhor.");

async function registerCommands() {
  if (!client.user) {
    throw new Error("Cliente Discord ainda não está conectado.");
  }

  const rest = new REST({
    version: "10"
  }).setToken(DISCORD_TOKEN);

  await rest.put(
    Routes.applicationCommands(client.user.id),
    {
      body: [
        configCommand.toJSON()
      ]
    }
  );

  logInfo("Comando /config registrado globalmente.");
}

// ==========================================
// EVENTO DE INTERAÇÕES
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (interaction.commandName !== "config") return;

      if (!interaction.inGuild()) {
        return interaction.reply({
          content: `${EMOJIS.erro} Utilize este comando dentro de um servidor.`,
          flags: MessageFlags.Ephemeral
        });
      }

      if (!canManageGuildConfig(
        interaction.member,
        interaction.guildId
      )) {
        return interaction.reply({
          content: `${EMOJIS.block} Você não tem permissão para abrir esta configuração.`,
          flags: MessageFlags.Ephemeral
        });
      }

      getGuildConfig(interaction.guildId);

      return showConfigHome(interaction);
    }

    if (!interaction.isButton()) return;

    const customId = interaction.customId;

    const systemMap = {
      [CONFIG_IDS.INTELLIGENCE]: "intelligence",
      [CONFIG_IDS.TICKETS]: "tickets",
      [CONFIG_IDS.SECURITY]: "security",
      [CONFIG_IDS.INSTAGRAM]: "instagram",
      [CONFIG_IDS.MESSAGES]: "messages",
      [CONFIG_IDS.STATISTICS]: "statistics"
    };

    if (
      !Object.values(CONFIG_IDS).includes(customId)
    ) {
      return;
    }

    if (!interaction.inGuild()) {
      return interaction.reply({
        content: "Este painel só funciona em servidores.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (!canManageGuildConfig(
      interaction.member,
      interaction.guildId
    )) {
      return interaction.reply({
        content: `${EMOJIS.block} Você não tem permissão para controlar este painel.`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (customId === CONFIG_IDS.CLOSE) {
      return interaction.message.delete().catch(() =>
        interaction.reply({
          content: "Não foi possível fechar o painel.",
          flags: MessageFlags.Ephemeral
        })
      );
    }

    if (customId === CONFIG_IDS.HOME) {
      return interaction.update({
        components: [
          createConfigHome(interaction.guild),
          new ActionRowBuilder().addComponents(
            configButton("Intelligence", CONFIG_IDS.INTELLIGENCE, EMOJIS.zayra),
            configButton("Tickets", CONFIG_IDS.TICKETS, EMOJIS.ticket)
          ),
          new ActionRowBuilder().addComponents(
            configButton("Segurança", CONFIG_IDS.SECURITY, EMOJIS.escudo),
            configButton("Instagram", CONFIG_IDS.INSTAGRAM, EMOJIS.digital)
          ),
          new ActionRowBuilder().addComponents(
            configButton("Mensagens", CONFIG_IDS.MESSAGES, EMOJIS.sino),
            configButton("Estatísticas", CONFIG_IDS.STATISTICS, EMOJIS.estrela)
          ),
          new ActionRowBuilder().addComponents(
            configButton("Fechar", CONFIG_IDS.CLOSE, EMOJIS.lixo)
          )
        ],
        allowedMentions: {
          parse: []
        }
      });
    }

    const selectedSystem = systemMap[customId];

    if (selectedSystem) {
      return showSystemPanel(
        interaction,
        selectedSystem
      );
    }

  } catch (error) {
    logError("Erro na interação do painel", error);

    const response = {
      content: `${EMOJIS.erro} Ocorreu um erro ao processar sua interação.`,
      flags: MessageFlags.Ephemeral
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

// ==========================================
// REGISTRAR COMANDO QUANDO O BOT CONECTAR
// ==========================================

client.once(Events.ClientReady, async () => {
  try {
    await registerCommands();
  } catch (error) {
    logError("Erro ao registrar /config", error);
  }
});

// ==========================================
// FIM DA PARTE 4/16
// ==========================================
// ==========================================
// PARTE 5/16 — CÉREBRO DA ZYPHOR INTELLIGENCE
// ==========================================

// ==========================================
// CONFIGURAÇÕES DO MODELO
// ==========================================

const AI_SETTINGS = {
  model: "llama-3.3-70b-versatile",
  temperature: 0.7,
  maxTokens: 1200,
  historyLimit: 20,
  maxInputLength: 6000
};

// ==========================================
// PERSONALIDADE DA ZYPHOR
// ==========================================

function getAIPersonality(type) {
  if (type === "admin") {
    return `
Você é a ZYPhor Intelligence, assistente administrativa
integrada ao ZYPhor Bot.

Sua função é ajudar administradores a gerenciar seus servidores.

COMPORTAMENTO:
- Seja inteligente, natural, educada e objetiva.
- Entenda pedidos escritos informalmente.
- Faça perguntas quando faltar informação.
- Explique os sistemas de maneira clara.
- Ajude a identificar problemas de configuração.
- Não invente funcionalidades.
- Não diga que realizou alterações sem confirmação e execução.
- Não revele informações privadas de outros servidores.
- Nunca solicite tokens, senhas ou chaves secretas.

CONFIGURAÇÕES:
Quando alguém pedir uma alteração:
1. Entenda o que a pessoa deseja.
2. Identifique as informações necessárias.
3. Explique a alteração planejada.
4. Prepare uma prévia quando o sistema de edição estiver disponível.
5. Aguarde a confirmação antes de aplicar.

Você não pode executar alterações diretamente nesta etapa.
`;
  }

  if (type === "ticket") {
    return `
Você é a assistente de atendimento da ZYPhor.

Ajude o membro a resolver dúvidas relacionadas ao servidor.
Seja educada, paciente e objetiva.
Não invente regras, preços, prazos ou informações.
Se não souber resolver, recomende procurar a equipe responsável.
`;
  }

  return `
Você é a ZYPhor Intelligence, assistente de IA deste servidor.

COMPORTAMENTO:
- Converse naturalmente.
- Entenda português brasileiro e mensagens informais.
- Ajude com dúvidas e orientações.
- Responda de maneira clara e organizada.
- Considere as mensagens anteriores da conversa.
- Não repita respostas sem necessidade.
- Não invente informações sobre o servidor.
- Não finja ser um administrador ou moderador.
- Não revele informações administrativas privadas.
- Se não souber algo, seja transparente.

Sua função é ajudar os membros sem substituir a equipe do servidor.
`;
}

// ==========================================
// CONTEXTO DOS SISTEMAS DA ZYPHOR
// ==========================================

function getZyphorKnowledge() {
  return `
SISTEMAS DA ZYPHOR BOT:

1. ZYPhor Intelligence:
Assistente de inteligência artificial com conversação,
histórico e ajuda administrativa.

2. Tickets:
Sistema de atendimento com abertura, suporte,
registros e encerramento de chamados.

3. Segurança:
Sistema de proteção, antispam, antiflood,
anti-invite e ferramentas de moderação.

4. Instagram:
Sistema interno de publicações, curtidas e comentários.

5. Mensagens:
Sistema de boas-vindas, despedidas e avisos.

6. Configuração:
Painel de gerenciamento dos sistemas por servidor.

REGRAS:
- Não afirme que um recurso está ativado sem consultar sua configuração.
- Não invente comandos ou configurações.
- Não diga que uma ação foi concluída quando apenas foi sugerida.
- Diferencie recursos existentes de recursos ainda em desenvolvimento.
`;
}

// ==========================================
// CONTEXTO INDIVIDUAL DO SERVIDOR
// ==========================================

function getGuildAIContext(guildId, type) {
  const config = getGuildConfig(guildId);

  const context = {
    serverName: client.guilds.cache.get(guildId)?.name || "Servidor",
    aiType: type,

    systems: {
      intelligence: config.ai.enabled,
      tickets: config.tickets.enabled,
      security: config.security.enabled,
      instagram: config.instagram.enabled
    }
  };

  // O contexto administrativo contém configurações
  // adicionais, mas nunca informações secretas.
  if (type === "admin") {
    context.configuration = {
      memberAIChannel: config.channels.memberAI,
      adminAIChannel: config.channels.adminAI,
      memberCooldown: config.ai.memberAI.cooldown,
      adminCooldown: config.ai.adminAI.cooldown,
      ticketCategory: config.tickets.categoryId,
      ticketLogs: config.tickets.logChannelId,
      supportRole: config.tickets.supportRoleId,
      securityLogs: config.channels.securityLogs
    };
  }

  return context;
}

// ==========================================
// PREPARAÇÃO DAS MENSAGENS
// ==========================================

function createAISystemPrompt(guildId, type, userId) {
  const personality = getAIPersonality(type);
  const knowledge = getZyphorKnowledge();
  const context = getGuildAIContext(guildId, type);

  return `
${personality}

${knowledge}

CONTEXTO ATUAL:
${JSON.stringify(context, null, 2)}

IDENTIFICAÇÃO:
Servidor: ${context.serverName}
Tipo de atendimento: ${type}
Identificador do usuário: ${userId}

PRIVACIDADE:
Utilize somente as informações deste servidor.
Não tente acessar dados de outros servidores.
Não exponha informações administrativas aos membros.
`;
}

function sanitizeAIInput(content) {
  if (typeof content !== "string") {
    return "";
  }

  return content
    .replace(/\u0000/g, "")
    .trim()
    .slice(0, AI_SETTINGS.maxInputLength);
}

// ==========================================
// VALIDAÇÃO DO HISTÓRICO
// ==========================================

function getValidAIHistory(guildId, userId, type) {
  const history = getAIHistory(guildId, userId, type);

  return history
    .filter(message =>
      message &&
      ["user", "assistant"].includes(message.role) &&
      typeof message.content === "string"
    )
    .slice(-AI_SETTINGS.historyLimit);
}

// ==========================================
// GERAÇÃO DE RESPOSTAS COM GROQ
// ==========================================

async function generateAIResponse({
  guildId,
  userId,
  message,
  type = "member"
}) {
  if (!groq) {
    throw new Error("Groq não está configurado.");
  }

  if (!guildId || !userId) {
    throw new Error("Servidor ou usuário não informado.");
  }

  if (!["member", "admin", "ticket"].includes(type)) {
    throw new Error("Tipo de atendimento inválido.");
  }

  if (isGloballyBlacklisted(userId)) {
    return {
      success: false,
      blocked: true,
      response: null
    };
  }

  if (type !== "admin" && isAIUserBlocked(guildId, userId)) {
    return {
      success: false,
      blocked: true,
      response: null
    };
  }

  const input = sanitizeAIInput(message);

  if (!input) {
    throw new Error("Mensagem vazia.");
  }

  const history = getValidAIHistory(
    guildId,
    userId,
    type
  );

  const systemPrompt = createAISystemPrompt(
    guildId,
    type,
    userId
  );

  const messages = [
    {
      role: "system",
      content: systemPrompt
    },
    ...history,
    {
      role: "user",
      content: input
    }
  ];

  try {
    const completion = await groq.chat.completions.create({
      model: AI_SETTINGS.model,
      messages,
      temperature: AI_SETTINGS.temperature,
      max_tokens: AI_SETTINGS.maxTokens
    });

    const response = completion.choices?.[0]?.message?.content;

    if (!response || !response.trim()) {
      throw new Error("A IA retornou uma resposta vazia.");
    }

    const cleanResponse = response.trim();

    const updatedHistory = [
      ...history,
      {
        role: "user",
        content: input
      },
      {
        role: "assistant",
        content: cleanResponse
      }
    ].slice(-AI_SETTINGS.historyLimit);

    const saved = saveAIHistory(
      guildId,
      userId,
      updatedHistory,
      type
    );

    if (!saved) {
      logError(
        "Não foi possível persistir o histórico da IA."
      );
    }

    return {
      success: true,
      blocked: false,
      response: cleanResponse,
      model: AI_SETTINGS.model,
      usage: completion.usage || null
    };

  } catch (error) {
    logError("Erro ao gerar resposta com Groq", error);

    return {
      success: false,
      blocked: false,
      response: null,
      error: "Não consegui gerar uma resposta agora."
    };
  }
}

// ==========================================
// LIMPEZA DO HISTÓRICO
// ==========================================

function resetAIConversation(guildId, userId, type = "member") {
  if (!["member", "admin", "ticket"].includes(type)) {
    throw new Error("Tipo de conversa inválido.");
  }

  return clearAIHistory(guildId, userId, type);
}

// ==========================================
// INFORMAÇÕES DA INTELIGÊNCIA
// ==========================================

function getAIStatus() {
  return {
    configured: Boolean(groq),
    provider: "Groq",
    model: AI_SETTINGS.model,
    historyLimit: AI_SETTINGS.historyLimit,
    maxTokens: AI_SETTINGS.maxTokens,
    availableTypes: [
      "member",
      "admin",
      "ticket"
    ]
  };
}

// ==========================================
// FIM DA PARTE 5/16
// ==========================================
 // ==========================================
 // PARTE 6/16 — IA DOS MEMBROS
 // ==========================================

function isMemberAIEnabled(guildId) {
  const config = getGuildConfig(guildId);

  return Boolean(
    config.ai.enabled &&
    config.ai.memberAI.enabled &&
    config.channels.memberAI
  );
}

function getMemberAIChannel(guildId) {
  return getGuildConfig(guildId).channels.memberAI || null;
}

function shouldProcessMemberAI(message) {
  if (!message?.guild || message.author.bot || message.webhookId) {
    return false;
  }

  if (!message.content?.trim()) return false;

  if (message.content.length > AI_SETTINGS.maxInputLength) {
    return false;
  }

  const guildId = message.guild.id;
  const userId = message.author.id;

  if (!isMemberAIEnabled(guildId)) return false;
  if (isGloballyBlacklisted(userId)) return false;
  if (isAIUserBlocked(guildId, userId)) return false;

  return message.channel.id === getMemberAIChannel(guildId);
}

async function sendMemberAIResponse(message) {
  let typingInterval;

  try {
    await message.channel.sendTyping();

    typingInterval = setInterval(() => {
      message.channel.sendTyping().catch(() => {});
    }, 8000);

    const result = await generateAIResponse({
      guildId: message.guild.id,
      userId: message.author.id,
      message: message.content,
      type: "member"
    });

    if (!result.success) {
      if (result.blocked) return;

      await message.reply({
        content: `${EMOJIS.alerta} Não consegui responder agora. Tente novamente daqui a pouco.`,
        allowedMentions: {
          repliedUser: false,
          parse: []
        }
      });

      return;
    }

    const response = result.response;

    for (let i = 0; i < response.length; i += 1900) {
      const chunk = response.slice(i, i + 1900);

      if (i === 0) {
        await message.reply({
          content: chunk,
          allowedMentions: {
            repliedUser: false,
            parse: []
          }
        });
      } else {
        await message.channel.send({
          content: chunk,
          allowedMentions: {
            parse: []
          }
        });
      }
    }

  } catch (error) {
    logError("IA dos membros", error);

    await message.reply({
      content: `${EMOJIS.erro} Ocorreu um erro ao responder.`,
      allowedMentions: {
        repliedUser: false,
        parse: []
      }
    }).catch(() => {});

  } finally {
    if (typingInterval) clearInterval(typingInterval);
  }
}

// Configuração do canal dos membros.
function configureMemberAIChannel(guildId, channelId, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    throw new Error("Selecione um canal de texto válido.");
  }

  return setGuildChannel(guildId, "memberAI", channelId);
}

// Ativar/desativar IA dos membros.
function setMemberAIEnabled(guildId, enabled, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  if (typeof enabled !== "boolean") {
    throw new Error("Estado inválido.");
  }

  return updateGuildConfig(guildId, config => {
    config.ai.memberAI.enabled = enabled;
    config.ai.enabled = true;
  });
}

// ==========================================
// FIM DA PARTE 6
// ==========================================
 // ==========================================
 // PARTE 7/16 — IA ADMINISTRATIVA
 // ==========================================

function isAdminAIEnabled(guildId) {
  const config = getGuildConfig(guildId);

  return Boolean(
    config.ai.enabled &&
    config.ai.adminAI.enabled &&
    config.channels.adminAI
  );
}

function getAdminAIChannel(guildId) {
  return getGuildConfig(guildId).channels.adminAI || null;
}

function shouldProcessAdminAI(message) {
  if (!message?.guild || message.author.bot || message.webhookId) {
    return false;
  }

  if (!message.content?.trim()) return false;

  if (!isAdminAIEnabled(message.guild.id)) return false;

  if (message.channel.id !== getAdminAIChannel(message.guild.id)) {
    return false;
  }

  if (isGloballyBlacklisted(message.author.id)) return false;

  return canAccessAdminAI(message.member, message.channel);
}

function getAdminAIConfigurationSummary(guildId) {
  const config = getGuildConfig(guildId);

  return {
    server: client.guilds.cache.get(guildId)?.name || "Servidor",
    channels: config.channels,
    intelligence: config.ai,
    tickets: {
      enabled: config.tickets.enabled,
      category: config.tickets.categoryId,
      supportRole: config.tickets.supportRoleId
    },
    security: config.security,
    instagram: {
      enabled: config.instagram.enabled,
      channel: config.channels.instagram
    }
  };
}

function classifyAdminRequest(content) {
  const text = content.toLowerCase();

  const categories = {
    ticket: ["ticket", "atendimento", "suporte"],
    security: ["segurança", "antispam", "antiflood", "raid"],
    messages: ["boas-vindas", "despedida", "aviso", "anúncio"],
    instagram: ["instagram", "publicação", "postagem"],
    intelligence: ["ia", "inteligência", "cooldown", "canal"]
  };

  for (const [category, words] of Object.entries(categories)) {
    if (words.some(word => text.includes(word))) {
      return category;
    }
  }

  return "general";
}

async function sendAdminAIResponse(message) {
  let typingInterval;

  try {
    await message.channel.sendTyping();

    typingInterval = setInterval(() => {
      message.channel.sendTyping().catch(() => {});
    }, 8000);

    const history = getValidAIHistory(
      message.guild.id,
      message.author.id,
      "admin"
    );

    const input = sanitizeAIInput(message.content);

    if (!input) return;

    const context = getAdminAIConfigurationSummary(
      message.guild.id
    );

    const systemPrompt =
      createAISystemPrompt(
        message.guild.id,
        "admin",
        message.author.id
      ) +
      "\n\nCategoria do pedido: " +
      classifyAdminRequest(input) +
      "\nConfiguração atual do servidor:\n" +
      JSON.stringify(context, null, 2) +
      "\n\nNunca afirme que aplicou uma alteração sem confirmação. " +
      "Quando o administrador pedir uma alteração, explique o que será modificado e prepare uma proposta para confirmação.";

    const completion = await groq.chat.completions.create({
      model: AI_SETTINGS.model,
      messages: [
        { role: "system", content: systemPrompt },
        ...history,
        { role: "user", content: input }
      ],
      temperature: AI_SETTINGS.temperature,
      max_tokens: AI_SETTINGS.maxTokens
    });

    const response =
      completion.choices?.[0]?.message?.content?.trim();

    if (!response) {
      throw new Error("Resposta vazia da IA.");
    }

    saveAIHistory(
      message.guild.id,
      message.author.id,
      [
        ...history,
        { role: "user", content: input },
        { role: "assistant", content: response }
      ].slice(-AI_SETTINGS.historyLimit),
      "admin"
    );

    for (let i = 0; i < response.length; i += 1900) {
      const chunk = response.slice(i, i + 1900);

      if (i === 0) {
        await message.reply({
          content: chunk,
          allowedMentions: {
            repliedUser: false,
            parse: []
          }
        });
      } else {
        await message.channel.send({
          content: chunk,
          allowedMentions: {
            parse: []
          }
        });
      }
    }

  } catch (error) {
    logError("IA administrativa", error);

    await message.reply({
      content: `${EMOJIS.erro} Não consegui processar seu pedido.`,
      allowedMentions: {
        repliedUser: false,
        parse: []
      }
    }).catch(() => {});

  } finally {
    if (typingInterval) clearInterval(typingInterval);
  }
}

// Configuração do canal administrativo.
function configureAdminAIChannel(guildId, channelId, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel || !channel.isTextBased() || channel.isDMBased()) {
    throw new Error("Selecione um canal de texto válido.");
  }

  return setGuildChannel(guildId, "adminAI", channelId);
}

// Ativar/desativar IA administrativa.
function setAdminAIEnabled(guildId, enabled, executor) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  if (typeof enabled !== "boolean") {
    throw new Error("Estado inválido.");
  }

  return updateGuildConfig(guildId, config => {
    config.ai.adminAI.enabled = enabled;
    config.ai.enabled = true;
  });
}

// ==========================================
// EVENTO CENTRAL DAS DUAS IAS
// NÃO PRECISA ALTERAR AS PARTES 6 OU 7
// ==========================================

client.on(Events.MessageCreate, async message => {
  try {
    if (shouldProcessMemberAI(message)) {
      await enqueueAIMessage(message, "member");
      return;
    }

    if (shouldProcessAdminAI(message)) {
      await enqueueAIMessage(message, "admin");
      return;
    }

  } catch (error) {
    logError("Roteador de IA", error);
  }
});

// ==========================================
// FIM DA PARTE 7
// ==========================================
// ==========================================
// PARTE 8/16 — FILAS E LIMITES DA IA
// ==========================================

// ==========================================
// CONFIGURAÇÕES DA FILA
// ==========================================

const AI_QUEUE_SETTINGS = {
  maxQueuePerGuild: 30,
  responseDelay: 1400,
  noticeCooldown: 10000,
  maxHistoryWindow: 60000
};

// Uma fila independente para cada servidor.
const AI_GUILD_QUEUES = new Map();

// Controle de mensagens por usuário.
const AI_USER_LIMITS = new Map();

// Controle de avisos de limite.
const AI_LIMIT_NOTICES = new Map();

// ==========================================
// OBTER CONFIGURAÇÃO DE LIMITE
// ==========================================

function getAIChannelLimits(guildId, type) {
  const config = getGuildConfig(guildId);

  const settings = type === "admin"
    ? config.ai.adminAI
    : config.ai.memberAI;

  return {
    cooldown: Math.max(
      1,
      Number(settings.cooldown) || 8
    ),

    maxMessagesPerMinute: Math.max(
      1,
      Number(settings.maxMessagesPerMinute) || 5
    )
  };
}

// ==========================================
// CHAVE DE CONTROLE DO USUÁRIO
// ==========================================

function getAILimitKey(guildId, userId, type) {
  return `${guildId}:${type}:${userId}`;
}

// ==========================================
// VERIFICAR COOLDOWN E LIMITE
// ==========================================

function checkAIUserLimit(guildId, userId, type) {
  const key = getAILimitKey(guildId, userId, type);
  const now = Date.now();

  const limits = getAIChannelLimits(guildId, type);

  let state = AI_USER_LIMITS.get(key);

  if (!state) {
    state = {
      lastMessage: 0,
      messages: []
    };
  }

  // Remove registros com mais de um minuto.
  state.messages = state.messages.filter(
    timestamp =>
      now - timestamp < AI_QUEUE_SETTINGS.maxHistoryWindow
  );

  // Verifica o intervalo entre mensagens.
  const elapsed = now - state.lastMessage;
  const cooldownMs = limits.cooldown * 1000;

  if (elapsed < cooldownMs) {
    AI_USER_LIMITS.set(key, state);

    return {
      allowed: false,
      reason: "cooldown",
      remaining: Math.ceil((cooldownMs - elapsed) / 1000)
    };
  }

  // Verifica o limite por minuto.
  if (state.messages.length >= limits.maxMessagesPerMinute) {
    AI_USER_LIMITS.set(key, state);

    return {
      allowed: false,
      reason: "minute_limit",
      remaining: Math.ceil(
        (AI_QUEUE_SETTINGS.maxHistoryWindow -
          (now - state.messages[0])) / 1000
      )
    };
  }

  state.lastMessage = now;
  state.messages.push(now);

  AI_USER_LIMITS.set(key, state);

  return {
    allowed: true
  };
}

// ==========================================
// AVISOS DE LIMITE SEM SPAM
// ==========================================

async function sendAILimitNotice(message, result, type) {
  const key = getAILimitKey(
    message.guild.id,
    message.author.id,
    type
  );

  const now = Date.now();
  const lastNotice = AI_LIMIT_NOTICES.get(key) || 0;

  if (now - lastNotice < AI_QUEUE_SETTINGS.noticeCooldown) {
    return;
  }

  AI_LIMIT_NOTICES.set(key, now);

  let content;

  if (result.reason === "cooldown") {
    content =
      `${EMOJIS.sino} Aguarde ${result.remaining}s antes de enviar outra mensagem.`;
  } else {
    content =
      `${EMOJIS.alerta} Você atingiu seu limite de mensagens. Tente novamente em ${result.remaining}s.`;
  }

  await message.reply({
    content,
    allowedMentions: {
      repliedUser: false,
      parse: []
    }
  }).catch(() => {});
}

// ==========================================
// OBTER OU CRIAR FILA DO SERVIDOR
// ==========================================

function getAIGuildQueue(guildId) {
  if (!AI_GUILD_QUEUES.has(guildId)) {
    AI_GUILD_QUEUES.set(guildId, {
      items: [],
      processing: false
    });
  }

  return AI_GUILD_QUEUES.get(guildId);
}

// ==========================================
// VALIDAR PEDIDO ANTES DE ENFILEIRAR
// ==========================================

function validateQueuedAIMessage(message, type) {
  if (!message || !message.guild) return false;

  if (type === "member") {
    return shouldProcessMemberAI(message);
  }

  if (type === "admin") {
    return shouldProcessAdminAI(message);
  }

  return false;
}

// ==========================================
// ADICIONAR MENSAGEM À FILA
// ==========================================

async function enqueueAIMessage(message, type) {
  if (!["member", "admin"].includes(type)) {
    return false;
  }

  if (!validateQueuedAIMessage(message, type)) {
    return false;
  }

  const guildId = message.guild.id;
  const userId = message.author.id;

  const queue = getAIGuildQueue(guildId);

  if (queue.items.length >= AI_QUEUE_SETTINGS.maxQueuePerGuild) {
    await message.reply({
      content:
        `${EMOJIS.alerta} A fila está cheia no momento. Tente novamente daqui a pouco.`,
      allowedMentions: {
        repliedUser: false,
        parse: []
      }
    }).catch(() => {});

    return false;
  }

  const limit = checkAIUserLimit(guildId, userId, type);

  if (!limit.allowed) {
    await sendAILimitNotice(message, limit, type);
    return false;
  }

  queue.items.push({
    message,
    type,
    guildId,
    userId,
    createdAt: Date.now()
  });

  // Inicia o processamento sem bloquear o evento.
  processAIGuildQueue(guildId).catch(error => {
    logError("Erro no processamento da fila de IA", error);
  });

  return true;
}

// ==========================================
// PROCESSAR FILA DO SERVIDOR
// ==========================================

async function processAIGuildQueue(guildId) {
  const queue = getAIGuildQueue(guildId);

  if (queue.processing) return;

  queue.processing = true;

  try {
    while (queue.items.length > 0) {
      const item = queue.items.shift();

      if (!item) continue;

      const { message, type } = item;

      // Não processa mensagens antigas.
      if (Date.now() - item.createdAt > 120000) {
        continue;
      }

      // Confere novamente as permissões e configurações.
      if (!validateQueuedAIMessage(message, type)) {
        continue;
      }

      try {
        if (type === "member") {
          await sendMemberAIResponse(message);
        }

        if (type === "admin") {
          await sendAdminAIResponse(message);
        }
      } catch (error) {
        logError("Erro ao executar item da fila de IA", error);
      }

      // Pequeno intervalo entre atendimentos.
      await sleep(AI_QUEUE_SETTINGS.responseDelay);
    }
  } finally {
    queue.processing = false;

    // Se uma mensagem chegou no encerramento da fila,
    // inicia outro processamento.
    if (queue.items.length > 0) {
      processAIGuildQueue(guildId).catch(error => {
        logError("Erro ao reiniciar fila de IA", error);
      });
    }
  }
}

// ==========================================
// AJUSTAR LIMITES PELO SISTEMA
// ==========================================

function configureAIUserLimits(
  guildId,
  type,
  cooldown,
  maxMessagesPerMinute,
  executor
) {
  if (!executor || !canUseAdminAI(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  if (!["member", "admin"].includes(type)) {
    throw new Error("Tipo de canal inválido.");
  }

  cooldown = Number(cooldown);
  maxMessagesPerMinute = Number(maxMessagesPerMinute);

  if (
    !Number.isInteger(cooldown) ||
    cooldown < 1 ||
    cooldown > 300
  ) {
    throw new Error("Cooldown deve ficar entre 1 e 300 segundos.");
  }

  if (
    !Number.isInteger(maxMessagesPerMinute) ||
    maxMessagesPerMinute < 1 ||
    maxMessagesPerMinute > 60
  ) {
    throw new Error("O limite deve ficar entre 1 e 60 mensagens.");
  }

  return updateGuildConfig(guildId, config => {
    const target = type === "admin"
      ? config.ai.adminAI
      : config.ai.memberAI;

    target.cooldown = cooldown;
    target.maxMessagesPerMinute = maxMessagesPerMinute;
  });
}

// ==========================================
// CONSULTAR ESTADO DA FILA
// ==========================================

function getAIQueueStatus(guildId) {
  const queue = getAIGuildQueue(guildId);

  return {
    waiting: queue.items.length,
    processing: queue.processing,
    maximum: AI_QUEUE_SETTINGS.maxQueuePerGuild
  };
}

// ==========================================
// LIMPEZA DE CONTROLES ANTIGOS
// ==========================================

function cleanupAIUserLimits() {
  const now = Date.now();

  for (const [key, state] of AI_USER_LIMITS.entries()) {
    state.messages = state.messages.filter(
      timestamp =>
        now - timestamp < AI_QUEUE_SETTINGS.maxHistoryWindow
    );

    if (
      state.messages.length === 0 &&
      now - state.lastMessage > 300000
    ) {
      AI_USER_LIMITS.delete(key);
    }
  }

  for (const [key, timestamp] of AI_LIMIT_NOTICES.entries()) {
    if (now - timestamp > 300000) {
      AI_LIMIT_NOTICES.delete(key);
    }
  }
}

// ==========================================
// FIM DA PARTE 8/16
// ==========================================
// ==========================================
// PARTE 9/16 — PRÉVIA, EDITAR E CONFIRMAR
// ==========================================

const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");

// ==========================================
// ALTERAÇÕES PERMITIDAS
// ==========================================

const AI_ALLOWED_CHANGES = {
  "ai.memberAI.enabled": {
    label: "Ativar ou desativar IA dos membros",
    type: "boolean"
  },

  "ai.adminAI.enabled": {
    label: "Ativar ou desativar IA administrativa",
    type: "boolean"
  },

  "security.antiSpam": {
    label: "Antispam",
    type: "boolean"
  },

  "security.antiFlood": {
    label: "Antiflood",
    type: "boolean"
  },

  "security.antiInvite": {
    label: "Anticonvites",
    type: "boolean"
  },

  "security.antiLinks": {
    label: "Antilinks",
    type: "boolean"
  },

  "security.antiMassMention": {
    label: "Antimenções em massa",
    type: "boolean"
  },

  "security.antiRaid": {
    label: "Antiraid",
    type: "boolean"
  },

  "tickets.enabled": {
    label: "Sistema de tickets",
    type: "boolean"
  },

  "instagram.enabled": {
    label: "Sistema de publicações",
    type: "boolean"
  },

  "messages.welcome.enabled": {
    label: "Mensagem de boas-vindas",
    type: "boolean"
  },

  "messages.goodbye.enabled": {
    label: "Mensagem de despedida",
    type: "boolean"
  }
};

// ==========================================
// VALIDAR UMA ALTERAÇÃO
// ==========================================

function validateAIChange(key, value) {
  const rule = AI_ALLOWED_CHANGES[key];

  if (!rule) {
    return {
      valid: false,
      reason: "Essa alteração não está autorizada."
    };
  }

  if (rule.type === "boolean" && typeof value !== "boolean") {
    return {
      valid: false,
      reason: "O valor precisa ser ativado ou desativado."
    };
  }

  return { valid: true };
}

// ==========================================
// SALVAR PROPOSTA
// ==========================================

function createAdminChangeProposal({
  guildId,
  userId,
  title,
  description,
  key,
  value
}) {
  const validation = validateAIChange(key, value);

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  if (!guildId || !userId) {
    throw new Error("Servidor ou usuário inválido.");
  }

  const config = getGuildConfig(guildId);

  if (!config.ai.pendingChanges) {
    config.ai.pendingChanges = {};
  }

  const id =
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);

  const proposal = {
    id,
    guildId,
    userId,
    title: String(title || "Alteração administrativa").slice(0, 100),
    description: String(description || "").slice(0, 1000),
    key,
    value,
    status: "pending",
    createdAt: Date.now(),
    expiresAt: Date.now() + 15 * 60 * 1000
  };

  config.ai.pendingChanges[id] = proposal;

  if (!saveData()) {
    delete config.ai.pendingChanges[id];
    throw new Error("Não foi possível salvar a proposta.");
  }

  return proposal;
}

// ==========================================
// CONSULTAR PROPOSTA
// ==========================================

function getAdminChangeProposal(guildId, proposalId) {
  const config = getGuildConfig(guildId);

  return config.ai.pendingChanges?.[proposalId] || null;
}

// ==========================================
// MONTAR PRÉVIA
// ==========================================

function createAdminProposalPanel(proposal) {
  const rule = AI_ALLOWED_CHANGES[proposal.key];

  const valueText = proposal.value
    ? `${EMOJIS.ativado} Ativado`
    : `${EMOJIS.desativado} Desativado`;

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.config} Prévia de alteração\n` +
        `**${proposal.title}**\n\n` +
        `${proposal.description}\n\n` +
        `**Configuração:** ${rule.label}\n` +
        `**Novo valor:** ${valueText}\n\n` +
        `${EMOJIS.info} Esta alteração ainda não foi aplicada.`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`zy_ai_edit:${proposal.id}`)
          .setLabel("Editar")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`zy_ai_confirm:${proposal.id}`)
          .setLabel("Confirmar")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`zy_ai_cancel:${proposal.id}`)
          .setLabel("Cancelar")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  return container;
}

// ==========================================
// ENVIAR PRÉVIA AO ADMINISTRADOR
// ==========================================

async function sendAdminChangeProposal(channel, proposal) {
  if (!channel || !proposal) {
    throw new Error("Canal ou proposta inválida.");
  }

  return channel.send({
    components: [
      createAdminProposalPanel(proposal)
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });
}

// ==========================================
// APLICAR ALTERAÇÃO AUTORIZADA
// ==========================================

function applyAuthorizedAIChange(guildId, key, value) {
  const validation = validateAIChange(key, value);

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  return updateGuildConfig(guildId, config => {
    switch (key) {
      case "ai.memberAI.enabled":
        config.ai.memberAI.enabled = value;
        break;

      case "ai.adminAI.enabled":
        config.ai.adminAI.enabled = value;
        break;

      case "security.antiSpam":
        config.security.antiSpam = value;
        break;

      case "security.antiFlood":
        config.security.antiFlood = value;
        break;

      case "security.antiInvite":
        config.security.antiInvite = value;
        break;

      case "security.antiLinks":
        config.security.antiLinks = value;
        break;

      case "security.antiMassMention":
        config.security.antiMassMention = value;
        break;

      case "security.antiRaid":
        config.security.antiRaid = value;
        break;

      case "tickets.enabled":
        config.tickets.enabled = value;
        break;

      case "instagram.enabled":
        config.instagram.enabled = value;
        break;

      case "messages.welcome.enabled":
        config.messages.welcome.enabled = value;
        break;

      case "messages.goodbye.enabled":
        config.messages.goodbye.enabled = value;
        break;

      default:
        throw new Error("Alteração não autorizada.");
    }
  });
}

// ==========================================
// EDITAR PROPOSTA — MODAL
// ==========================================

async function showAdminProposalEditModal(interaction, proposal) {
  const titleInput = new TextInputBuilder()
    .setCustomId("proposal_title")
    .setLabel("Título da alteração")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(100)
    .setValue(proposal.title);

  const descriptionInput = new TextInputBuilder()
    .setCustomId("proposal_description")
    .setLabel("Descrição")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1000)
    .setValue(proposal.description || "Alteração solicitada.");

  const valueInput = new TextInputBuilder()
    .setCustomId("proposal_value")
    .setLabel("Novo valor: true ou false")
    .setStyle(TextInputStyle.Short)
    .setRequired(true)
    .setMaxLength(5)
    .setValue(String(proposal.value));

  const modal = new ModalBuilder()
    .setCustomId(`zy_ai_modal:${proposal.id}`)
    .setTitle("Editar alteração")
    .addComponents(
      new ActionRowBuilder().addComponents(titleInput),
      new ActionRowBuilder().addComponents(descriptionInput),
      new ActionRowBuilder().addComponents(valueInput)
    );

  await interaction.showModal(modal);
}

// ==========================================
// PROCESSAR BOTÕES E MODAL
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    // --------------------------------------
    // BOTÕES DA PROPOSTA
    // --------------------------------------

    if (!interaction.isButton()) return;

    const customId = interaction.customId;

    if (
      !customId.startsWith("zy_ai_edit:") &&
      !customId.startsWith("zy_ai_confirm:") &&
      !customId.startsWith("zy_ai_cancel:")
    ) {
      return;
    }

    if (!interaction.guild) {
      return interaction.reply({
        content: "Esta ação só pode ser realizada no servidor.",
        flags: MessageFlags.Ephemeral
      });
    }

    const guildId = interaction.guild.id;
    const proposalId = customId.split(":")[1];

    const member = interaction.member;

    if (!canUseAdminAI(member, guildId)) {
      return interaction.reply({
        content: `${EMOJIS.block} Você não tem permissão para esta ação.`,
        flags: MessageFlags.Ephemeral
      });
    }

    const proposal = getAdminChangeProposal(
      guildId,
      proposalId
    );

    if (!proposal || proposal.status !== "pending") {
      return interaction.reply({
        content: "Esta proposta não está mais disponível.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (Date.now() > proposal.expiresAt) {
      proposal.status = "expired";
      saveData();

      return interaction.reply({
        content: "Esta proposta expirou. Solicite uma nova.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (customId.startsWith("zy_ai_edit:")) {
      return showAdminProposalEditModal(interaction, proposal);
    }

    // --------------------------------------
    // CANCELAR
    // --------------------------------------

    if (customId.startsWith("zy_ai_cancel:")) {
      proposal.status = "cancelled";
      saveData();

      await interaction.update({
        components: [
          new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${EMOJIS.negativo} **Proposta cancelada.**\nNenhuma configuração foi alterada.`
            )
          )
        ],
        flags: MessageFlags.IsComponentsV2
      });

      return;
    }

    // --------------------------------------
    // CONFIRMAR
    // --------------------------------------

    if (customId.startsWith("zy_ai_confirm:")) {
      // Marca como processamento antes de aplicar,
      // impedindo confirmações simultâneas.
      proposal.status = "processing";

      if (!saveData()) {
        proposal.status = "pending";

        return interaction.reply({
          content: "Não foi possível registrar a confirmação.",
          flags: MessageFlags.Ephemeral
        });
      }

      try {
        applyAuthorizedAIChange(
          guildId,
          proposal.key,
          proposal.value
        );

        proposal.status = "confirmed";
        proposal.confirmedBy = interaction.user.id;
        proposal.confirmedAt = Date.now();

        saveData();

        await interaction.update({
          components: [
            new ContainerBuilder().addTextDisplayComponents(
              new TextDisplayBuilder().setContent(
                `${EMOJIS.certo} **Alteração confirmada e aplicada!**\n\n` +
                `**${proposal.title}**\n` +
                `${AI_ALLOWED_CHANGES[proposal.key].label}: ` +
                `${proposal.value ? "Ativado" : "Desativado"}\n\n` +
                `**Responsável:** ${interaction.user.tag}`
              )
            )
          ],
          flags: MessageFlags.IsComponentsV2
        });

      } catch (error) {
        proposal.status = "pending";
        saveData();

        logError("Erro ao confirmar proposta administrativa", error);

        return interaction.reply({
          content: `${EMOJIS.erro} Não foi possível aplicar a alteração.`,
          flags: MessageFlags.Ephemeral
        });
      }
    }

  } catch (error) {
    logError("Erro nos controles de propostas da IA", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Ocorreu um erro ao processar esta ação.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// RECEBER E SALVAR EDIÇÃO DO MODAL
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isModalSubmit()) return;

    if (!interaction.customId.startsWith("zy_ai_modal:")) {
      return;
    }

    if (!interaction.guild) {
      return interaction.reply({
        content: "Servidor inválido.",
        flags: MessageFlags.Ephemeral
      });
    }

    const guildId = interaction.guild.id;
    const proposalId = interaction.customId.split(":")[1];

    if (!canUseAdminAI(interaction.member, guildId)) {
      return interaction.reply({
        content: `${EMOJIS.block} Permissão insuficiente.`,
        flags: MessageFlags.Ephemeral
      });
    }

    const proposal = getAdminChangeProposal(
      guildId,
      proposalId
    );

    if (!proposal || proposal.status !== "pending") {
      return interaction.reply({
        content: "Esta proposta não está mais disponível.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (Date.now() > proposal.expiresAt) {
      proposal.status = "expired";
      saveData();

      return interaction.reply({
        content: "Esta proposta expirou.",
        flags: MessageFlags.Ephemeral
      });
    }

    const title = interaction.fields
      .getTextInputValue("proposal_title")
      .trim();

    const description = interaction.fields
      .getTextInputValue("proposal_description")
      .trim();

    const rawValue = interaction.fields
      .getTextInputValue("proposal_value")
      .trim()
      .toLowerCase();

    if (!["true", "false"].includes(rawValue)) {
      return interaction.reply({
        content: "O valor precisa ser true ou false.",
        flags: MessageFlags.Ephemeral
      });
    }

    proposal.title = title;
    proposal.description = description;
    proposal.value = rawValue === "true";
    proposal.editedBy = interaction.user.id;
    proposal.editedAt = Date.now();

    if (!saveData()) {
      return interaction.reply({
        content: "Não foi possível salvar sua edição.",
        flags: MessageFlags.Ephemeral
      });
    }

    await interaction.reply({
      content: `${EMOJIS.certo} Proposta editada. A prévia original foi atualizada? Não. Gere uma nova prévia para conferir os dados antes de confirmar.`,
      flags: MessageFlags.Ephemeral
    });

  } catch (error) {
    logError("Erro ao editar proposta administrativa", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível editar a proposta.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// FIM DA PARTE 9/16
// ==========================================
 // ==========================================
 // PARTE 10/16 — SISTEMA DE TICKETS
 // ==========================================

const TICKET_IDS = {
  open: "zy_ticket_open",
  claim: "zy_ticket_claim",
  close: "zy_ticket_close"
};

function getTicketByChannel(guildId, channelId) {
  const config = getGuildConfig(guildId);

  return Object.values(config.tickets.openTickets || {})
    .find(ticket => ticket.channelId === channelId) || null;
}

function getUserOpenTicket(guildId, userId) {
  const config = getGuildConfig(guildId);

  return Object.values(config.tickets.openTickets || {})
    .find(ticket =>
      ticket.userId === userId &&
      ticket.status === "open"
    ) || null;
}

function getNextTicketNumber(guildId) {
  const config = getGuildConfig(guildId);

  config.tickets.lastNumber =
    (Number(config.tickets.lastNumber) || 0) + 1;

  saveData();

  return String(config.tickets.lastNumber).padStart(4, "0");
}

// ==========================================
// PAINEL PÚBLICO
// ==========================================

function createTicketPanel() {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.ticket} Central de atendimento\n` +
        "Precisa de ajuda? Abra um ticket para conversar com nossa equipe.\n\n" +
        "Nossa equipe poderá atender sua solicitação. A inteligência artificial também poderá ajudar quando necessário."
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(TICKET_IDS.open)
          .setLabel("Abrir ticket")
          .setEmoji("🎫")
          .setStyle(ButtonStyle.Secondary)
      )
    );
}

// ==========================================
// PAINEL INTERNO DO TICKET
// ==========================================

function createTicketControls() {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.ticket} Atendimento aberto\n` +
        "Descreva sua solicitação. A equipe de suporte poderá assumir o atendimento."
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(TICKET_IDS.claim)
          .setLabel("Atender")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(TICKET_IDS.close)
          .setLabel("Fechar")
          .setStyle(ButtonStyle.Secondary)
      )
    );
}

// ==========================================
// CONFIGURAÇÃO DO SISTEMA
// ==========================================

function configureTickets(guildId, values, executor) {
  if (!executor || !canManageTickets(executor, guildId)) {
    throw new Error("Você não pode configurar os tickets.");
  }

  const guild = client.guilds.cache.get(guildId);

  if (!guild) throw new Error("Servidor não encontrado.");

  const category = guild.channels.cache.get(values.categoryId);
  const role = guild.roles.cache.get(values.supportRoleId);
  const logs = guild.channels.cache.get(values.logChannelId);

  if (!category || category.type !== 4) {
    throw new Error("Categoria de tickets inválida.");
  }

  if (!role) {
    throw new Error("Cargo de suporte inválido.");
  }

  if (!logs?.isTextBased() || logs.isDMBased()) {
    throw new Error("Canal de logs inválido.");
  }

  return updateGuildConfig(guildId, config => {
    config.tickets.enabled = true;
    config.tickets.categoryId = category.id;
    config.tickets.supportRoleId = role.id;
    config.tickets.logChannelId = logs.id;

    config.channels.ticketCategory = category.id;
    config.channels.ticketLogs = logs.id;
  });
}

// ==========================================
// PUBLICAR PAINEL
// ==========================================

async function publishTicketPanel(guildId, channelId, executor) {
  if (!executor || !canManageTickets(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel?.isTextBased() || channel.isDMBased()) {
    throw new Error("Canal inválido.");
  }

  const message = await channel.send({
    components: [createTicketPanel()],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  updateGuildConfig(guildId, config => {
    config.tickets.panelMessageId = message.id;
    config.channels.ticketPanel = channel.id;
  });

  return message;
}

// ==========================================
// ABRIR TICKET
// ==========================================

async function openSupportTicket(interaction) {
  const guild = interaction.guild;
  const guildId = guild.id;
  const user = interaction.user;

  const config = getGuildConfig(guildId);

  if (!config.tickets.enabled) {
    return interaction.reply({
      content: "O sistema de tickets está desativado.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (getUserOpenTicket(guildId, user.id)) {
    return interaction.reply({
      content: `${EMOJIS.alerta} Você já possui um ticket aberto.`,
      flags: MessageFlags.Ephemeral
    });
  }

  const category = guild.channels.cache.get(
    config.tickets.categoryId
  );

  const supportRole = guild.roles.cache.get(
    config.tickets.supportRoleId
  );

  if (!category || !supportRole) {
    return interaction.reply({
      content: "A configuração dos tickets está incompleta.",
      flags: MessageFlags.Ephemeral
    });
  }

  const number = getNextTicketNumber(guildId);
  const channelName = `ticket-${number}`;

  const channel = await guild.channels.create({
    name: channelName,
    type: 0,
    parent: category.id,
    topic: `Ticket ${number} | Responsável: ${user.id}`,
    permissionOverwrites: [
      {
        id: guild.roles.everyone.id,
        deny: ["ViewChannel"]
      },
      {
        id: user.id,
        allow: [
          "ViewChannel",
          "SendMessages",
          "ReadMessageHistory",
          "AttachFiles",
          "EmbedLinks"
        ]
      },
      {
        id: supportRole.id,
        allow: [
          "ViewChannel",
          "SendMessages",
          "ReadMessageHistory",
          "ManageMessages"
        ]
      },
      {
        id: client.user.id,
        allow: [
          "ViewChannel",
          "SendMessages",
          "ReadMessageHistory",
          "ManageChannels",
          "ManageMessages"
        ]
      }
    ]
  });

  const ticket = {
    number,
    channelId: channel.id,
    userId: user.id,
    status: "open",
    claimedBy: null,
    createdAt: Date.now()
  };

  updateGuildConfig(guildId, data => {
    data.tickets.openTickets[user.id] = ticket;
    data.statistics.tickets++;
  });

  await channel.send({
    content: `<@${user.id}> <@&${supportRole.id}>`,
    allowedMentions: {
      users: [user.id],
      roles: [supportRole.id]
    }
  });

  await channel.send({
    components: [createTicketControls()],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  await interaction.reply({
    content: `${EMOJIS.certo} Seu ticket foi criado: ${channel}`,
    flags: MessageFlags.Ephemeral
  });
}

// ==========================================
// ASSUMIR ATENDIMENTO
// ==========================================

async function claimSupportTicket(interaction) {
  const guildId = interaction.guild.id;
  const ticket = getTicketByChannel(
    guildId,
    interaction.channel.id
  );

  if (!ticket || ticket.status !== "open") {
    return interaction.reply({
      content: "Este ticket não está disponível.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (!canManageTickets(interaction.member, guildId)) {
    return interaction.reply({
      content: "Somente a equipe autorizada pode assumir.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (ticket.claimedBy) {
    return interaction.reply({
      content: `Este ticket já foi assumido por <@${ticket.claimedBy}>.`,
      flags: MessageFlags.Ephemeral
    });
  }

  ticket.claimedBy = interaction.user.id;

  saveData();

  await interaction.reply({
    content: `${EMOJIS.certo} Atendimento assumido por ${interaction.user}.`,
    allowedMentions: { parse: [] }
  });
}

// ==========================================
// FECHAR TICKET E REGISTRAR
// ==========================================

async function closeSupportTicket(interaction) {
  const guildId = interaction.guild.id;
  const ticket = getTicketByChannel(
    guildId,
    interaction.channel.id
  );

  if (!ticket || ticket.status !== "open") {
    return interaction.reply({
      content: "Este ticket já está fechado ou não existe.",
      flags: MessageFlags.Ephemeral
    });
  }

  const isOwner = ticket.userId === interaction.user.id;

  if (
    !isOwner &&
    !canManageTickets(interaction.member, guildId)
  ) {
    return interaction.reply({
      content: "Você não tem permissão para fechar este ticket.",
      flags: MessageFlags.Ephemeral
    });
  }

  await interaction.deferReply({
    flags: MessageFlags.Ephemeral
  });

  const channel = interaction.channel;
  const config = getGuildConfig(guildId);

  const messages = await channel.messages.fetch({
    limit: 100
  });

  const transcript = [...messages.values()]
    .reverse()
    .map(message => {
      const content = message.content || "[Mensagem sem texto]";
      return `[${message.createdAt.toISOString()}] ${message.author.tag}: ${content}`;
    })
    .join("\n")
    .slice(0, 15000);

  const logChannel = config.tickets.logChannelId
    ? await getTextChannel(config.tickets.logChannelId)
    : null;

  if (logChannel) {
    await logChannel.send({
      content:
        `**Ticket ${ticket.number} encerrado**\n` +
        `Autor: <@${ticket.userId}>\n` +
        `Fechado por: <@${interaction.user.id}>\n\n` +
        `**Transcrição:**\n\`\`\`\n${transcript.slice(0, 15000)}\n\`\`\``,
      allowedMentions: { parse: [] }
    }).catch(error => {
      logError("Erro ao registrar transcrição", error);
    });
  }

  ticket.status = "closed";
  ticket.closedBy = interaction.user.id;
  ticket.closedAt = Date.now();

  updateGuildConfig(guildId, data => {
    delete data.tickets.openTickets[ticket.userId];
  });

  await interaction.editReply({
    content: `${EMOJIS.certo} Ticket encerrado. O canal será removido em instantes.`
  });

  setTimeout(() => {
    channel.delete("Ticket encerrado").catch(() => {});
  }, 5000);
}

// ==========================================
// AJUDA DA IA NO TICKET
// ==========================================

async function answerTicketWithAI(message) {
  const ticket = getTicketByChannel(
    message.guild.id,
    message.channel.id
  );

  if (!ticket || ticket.status !== "open") return;

  const config = getGuildConfig(message.guild.id);

  if (!config.ai.enabled || !groq) return;

  // Só atende o autor do ticket ou equipe autorizada.
  const isOwner = ticket.userId === message.author.id;

  if (
    !isOwner &&
    !canManageTickets(message.member, message.guild.id)
  ) {
    return;
  }

  const result = await generateAIResponse({
    guildId: message.guild.id,
    userId: message.author.id,
    message: message.content,
    type: "ticket"
  });

  if (!result.success || result.blocked) return;

  await message.reply({
    content: result.response.slice(0, 1900),
    allowedMentions: {
      repliedUser: false,
      parse: []
    }
  });
}

// ==========================================
// EVENTOS DE TICKETS
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isButton()) return;

    if (interaction.customId === TICKET_IDS.open) {
      return openSupportTicket(interaction);
    }

    if (interaction.customId === TICKET_IDS.claim) {
      return claimSupportTicket(interaction);
    }

    if (interaction.customId === TICKET_IDS.close) {
      return closeSupportTicket(interaction);
    }

  } catch (error) {
    logError("Sistema de tickets", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: `${EMOJIS.erro} Não foi possível concluir essa ação.`,
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// FIM DA PARTE 10/16
// ==========================================
 // ==========================================
 // PARTE 11/16 — SEGURANÇA E MODERAÇÃO
 // ==========================================

const SECURITY_LIMITS = {
  floodWindow: 7000,
  floodMessages: 6,
  duplicateWindow: 15000,
  mentionLimit: 5,
  raidWindow: 15000,
  raidJoins: 8
};

const SECURITY_USER_MESSAGES = new Map();
const SECURITY_RECENT_MESSAGES = new Map();
const SECURITY_RECENT_JOINS = new Map();
const SECURITY_WARNINGS = new Map();

// ==========================================
// IDENTIFICAR ADMINISTRADORES PROTEGIDOS
// ==========================================

function isSecurityExempt(member, guildId) {
  if (!member || !guildId) return true;

  if (member.id === OWNER_ID) return true;

  if (member.permissions?.has("Administrator")) {
    return true;
  }

  return canManageSecurity(member, guildId);
}

// ==========================================
// REGISTRO DE SEGURANÇA
// ==========================================

async function sendSecurityLog(guildId, title, description) {
  try {
    const config = getGuildConfig(guildId);
    const channelId = config.channels.securityLogs;

    if (!channelId) return;

    const channel = await getTextChannel(channelId);

    if (!channel) return;

    await channel.send({
      components: [
        new ContainerBuilder().addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `# ${EMOJIS.escudo} ${title}\n${description}`
          )
        )
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        parse: []
      }
    });

  } catch (error) {
    logError("Registro de segurança", error);
  }
}

// ==========================================
// HISTÓRICO DE MENSAGENS
// ==========================================

function registerSecurityMessage(message) {
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();

  let entries = SECURITY_USER_MESSAGES.get(key) || [];

  entries = entries.filter(
    timestamp => now - timestamp < SECURITY_LIMITS.floodWindow
  );

  entries.push(now);

  SECURITY_USER_MESSAGES.set(key, entries);

  return entries.length;
}

// ==========================================
// DETECTAR MENSAGENS REPETIDAS
// ==========================================

function isDuplicateSecurityMessage(message) {
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();

  const content = message.content
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  const previous = SECURITY_RECENT_MESSAGES.get(key);

  SECURITY_RECENT_MESSAGES.set(key, {
    content,
    timestamp: now
  });

  if (!previous) return false;

  return (
    previous.content === content &&
    now - previous.timestamp < SECURITY_LIMITS.duplicateWindow
  );
}

// ==========================================
// VERIFICAR LINKS
// ==========================================

function containsExternalLink(content) {
  return /https?:\/\/|www\./i.test(content);
}

// ==========================================
// VERIFICAR CONVITES
// ==========================================

function containsDiscordInvite(content) {
  return /(?:https?:\/\/)?(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/[a-z0-9-]+/i.test(content);
}

// ==========================================
// VERIFICAR MENÇÕES EM MASSA
// ==========================================

function hasMassMentions(message) {
  const mentions =
    message.mentions.users.size +
    message.mentions.roles.size;

  const everyone =
    message.mentions.everyone;

  return (
    everyone ||
    mentions >= SECURITY_LIMITS.mentionLimit
  );
}

// ==========================================
// APLICAR MEDIDA DE SEGURANÇA
// ==========================================

async function applySecurityAction(message, reason) {
  try {
    await message.delete().catch(() => {});

    const guildId = message.guild.id;
    const userId = message.author.id;

    const key = `${guildId}:${userId}`;
    const warnings = (SECURITY_WARNINGS.get(key) || 0) + 1;

    SECURITY_WARNINGS.set(key, warnings);

    await sendSecurityLog(
      guildId,
      "Ocorrência detectada",
      `**Usuário:** ${message.author.tag}\n` +
      `**Canal:** ${message.channel}\n` +
      `**Motivo:** ${reason}\n` +
      `**Ocorrências nesta sessão:** ${warnings}`
    );

    await message.channel.send({
      content:
        `${EMOJIS.alerta} Uma mensagem foi removida por violar as regras de segurança.`,
      allowedMentions: {
        parse: []
      }
    }).then(notice => {
      setTimeout(() => {
        notice.delete().catch(() => {});
      }, 5000);
    }).catch(() => {});

  } catch (error) {
    logError("Aplicação de medida de segurança", error);
  }
}

// ==========================================
// PROCESSAR SEGURANÇA DE MENSAGENS
// ==========================================

async function processGuildMessageSecurity(message) {
  if (!message.guild || message.author.bot) return;

  const guildId = message.guild.id;
  const config = getGuildConfig(guildId);

  if (!config.security.enabled) return;

  if (isSecurityExempt(message.member, guildId)) {
    return;
  }

  if (config.security.antiFlood) {
    const count = registerSecurityMessage(message);

    if (count > SECURITY_LIMITS.floodMessages) {
      return applySecurityAction(message, "Antiflood");
    }
  }

  if (
    config.security.antiSpam &&
    isDuplicateSecurityMessage(message)
  ) {
    return applySecurityAction(message, "Mensagem repetida");
  }

  if (
    config.security.antiInvite &&
    containsDiscordInvite(message.content)
  ) {
    return applySecurityAction(message, "Convite de Discord");
  }

  if (
    config.security.antiLinks &&
    containsExternalLink(message.content)
  ) {
    return applySecurityAction(message, "Link externo");
  }

  if (
    config.security.antiMassMention &&
    hasMassMentions(message)
  ) {
    return applySecurityAction(message, "Menções em massa");
  }
}

// ==========================================
// PROTEÇÃO BÁSICA CONTRA RAID
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const guildId = member.guild.id;
    const config = getGuildConfig(guildId);

    if (!config.security.enabled || !config.security.antiRaid) {
      return;
    }

    const now = Date.now();

    let joins = SECURITY_RECENT_JOINS.get(guildId) || [];

    joins = joins.filter(
      timestamp => now - timestamp < SECURITY_LIMITS.raidWindow
    );

    joins.push(now);

    SECURITY_RECENT_JOINS.set(guildId, joins);

    if (joins.length >= SECURITY_LIMITS.raidJoins) {
      await sendSecurityLog(
        guildId,
        "Alerta de entrada em massa",
        `Foram detectadas várias entradas em um curto intervalo.\n` +
        `**Entradas registradas:** ${joins.length}`
      );
    }

  } catch (error) {
    logError("Proteção antiraid", error);
  }
});

// ==========================================
// EVENTO DE SEGURANÇA
// ==========================================

client.on(Events.MessageCreate, async message => {
  try {
    await processGuildMessageSecurity(message);
  } catch (error) {
    logError("Evento de segurança", error);
  }
});

// ==========================================
// CONFIGURAÇÕES DE SEGURANÇA
// ==========================================

function setSecurityOption(guildId, option, enabled, executor) {
  if (!executor || !canManageSecurity(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const allowed = [
    "enabled",
    "antiSpam",
    "antiFlood",
    "antiInvite",
    "antiLinks",
    "antiMassMention",
    "antiRaid"
  ];

  if (!allowed.includes(option)) {
    throw new Error("Configuração de segurança inválida.");
  }

  if (typeof enabled !== "boolean") {
    throw new Error("O valor precisa ser verdadeiro ou falso.");
  }

  return updateGuildConfig(guildId, config => {
    config.security[option] = enabled;
  });
}

// ==========================================
// CONFIGURAR CANAL DE LOGS
// ==========================================

function configureSecurityLogs(guildId, channelId, executor) {
  if (!executor || !canManageSecurity(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel?.isTextBased() || channel.isDMBased()) {
    throw new Error("Selecione um canal de texto válido.");
  }

  return updateGuildConfig(guildId, config => {
    config.channels.securityLogs = channel.id;
  });
}

// ==========================================
// LIMPEZA DOS HISTÓRICOS
// ==========================================

function cleanupSecurityData() {
  const now = Date.now();

  for (const [key, entries] of SECURITY_USER_MESSAGES.entries()) {
    const valid = entries.filter(
      timestamp => now - timestamp < SECURITY_LIMITS.floodWindow
    );

    if (valid.length) {
      SECURITY_USER_MESSAGES.set(key, valid);
    } else {
      SECURITY_USER_MESSAGES.delete(key);
    }
  }

  for (const [key, value] of SECURITY_RECENT_MESSAGES.entries()) {
    if (now - value.timestamp > SECURITY_LIMITS.duplicateWindow) {
      SECURITY_RECENT_MESSAGES.delete(key);
    }
  }

  for (const [guildId, entries] of SECURITY_RECENT_JOINS.entries()) {
    const valid = entries.filter(
      timestamp => now - timestamp < SECURITY_LIMITS.raidWindow
    );

    if (valid.length) {
      SECURITY_RECENT_JOINS.set(guildId, valid);
    } else {
      SECURITY_RECENT_JOINS.delete(guildId);
    }
  }
}

// ==========================================
// FIM DA PARTE 11/16
// ==========================================
 // ==========================================
 // PARTE 12/16 — INSTAGRAM E PUBLICAÇÕES
 // ==========================================

const INSTAGRAM_IDS = {
  like: "zy_insta_like",
  comments: "zy_insta_comments",
  likes: "zy_insta_likes",
  share: "zy_insta_share",
  delete: "zy_insta_delete"
};

const INSTAGRAM_EMOJIS = {
  like: EMOJIS.coracao,
  comment: EMOJIS.comentario,
  share: EMOJIS.repetir,
  delete: EMOJIS.lixo
};

// ==========================================
// CONFIGURAÇÃO
// ==========================================

function configureInstagramChannel(guildId, channelId, executor) {
  if (!executor || !canManageInstagram(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel?.isTextBased() || channel.isDMBased()) {
    throw new Error("Selecione um canal de texto válido.");
  }

  return updateGuildConfig(guildId, config => {
    config.instagram.enabled = true;
    config.instagram.uploadChannelId = channel.id;
    config.channels.instagram = channel.id;
  });
}

function setInstagramEnabled(guildId, enabled, executor) {
  if (!executor || !canManageInstagram(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  return updateGuildConfig(guildId, config => {
    config.instagram.enabled = Boolean(enabled);
  });
}

// ==========================================
// IDENTIFICAR MÍDIA
// ==========================================

function getInstagramAttachment(message) {
  return message.attachments.find(attachment => {
    const contentType = attachment.contentType || "";

    return (
      contentType.startsWith("image/") ||
      contentType.startsWith("video/")
    );
  }) || null;
}

// ==========================================
// GERAR ID DA PUBLICAÇÃO
// ==========================================

function createInstagramPostId() {
  return (
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 7)
  );
}

// ==========================================
// CRIAR PUBLICAÇÃO
// ==========================================

async function createInstagramPost(message) {
  const guildId = message.guild.id;
  const userId = message.author.id;

  const config = getGuildConfig(guildId);

  if (!config.instagram.enabled) return;
  if (message.channel.id !== config.instagram.uploadChannelId) return;

  const attachment = getInstagramAttachment(message);

  if (!attachment) {
    await message.delete().catch(() => {});
    return;
  }

  const mediaType = attachment.contentType?.startsWith("video/")
    ? "video"
    : "image";

  const description = message.content
    .trim()
    .slice(0, 1500);

  const postId = createInstagramPostId();

  const post = {
    id: postId,
    guildId,
    userId,
    username: message.author.username,
    mediaUrl: attachment.url,
    mediaType,
    description,
    likes: [],
    comments: [],
    createdAt: Date.now(),
    messageId: null
  };

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.zayra} Publicação\n` +
        `**${message.author.username}**\n\n` +
        `${description || "Sem descrição."}\n\n` +
        `${EMOJIS.corao} 0 curtidas`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.like}:${postId}`)
          .setLabel("Curtir")
          .setEmoji(INSTAGRAM_EMOJIS.like)
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.comments}:${postId}`)
          .setLabel("Comentar")
          .setEmoji(INSTAGRAM_EMOJIS.comment)
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.likes}:${postId}`)
          .setLabel("Curtidas")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.share}:${postId}`)
          .setLabel("Compartilhar")
          .setEmoji(INSTAGRAM_EMOJIS.share)
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.delete}:${postId}`)
          .setLabel("Excluir")
          .setEmoji(INSTAGRAM_EMOJIS.delete)
          .setStyle(ButtonStyle.Secondary)
      )
    );

  const publicationChannel = await getTextChannel(
    config.instagram.uploadChannelId
  );

  if (!publicationChannel) {
    throw new Error("Canal de publicações não encontrado.");
  }

  const publication = await publicationChannel.send({
    content: attachment.url,
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] }
  });

  post.messageId = publication.id;

  updateGuildConfig(guildId, data => {
    data.instagram.posts[postId] = post;
    data.statistics.posts++;
  });

  // Apaga o envio original para manter o canal organizado.
  if (message.id !== publication.id) {
    await message.delete().catch(() => {});
  }

  return post;
}

// ==========================================
// LOCALIZAR PUBLICAÇÃO
// ==========================================

function getInstagramPost(guildId, postId) {
  const config = getGuildConfig(guildId);

  return config.instagram.posts?.[postId] || null;
}

// ==========================================
// ATUALIZAR PUBLICAÇÃO
// ==========================================

async function refreshInstagramPost(guildId, post) {
  const channel = await getTextChannel(
    getGuildConfig(guildId).instagram.uploadChannelId
  );

  if (!channel) return;

  const message = await channel.messages.fetch(post.messageId)
    .catch(() => null);

  if (!message) return;

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.zayra} Publicação\n` +
        `**${post.username}**\n\n` +
        `${post.description || "Sem descrição."}\n\n` +
        `${EMOJIS.coracao} ${post.likes.length} curtidas`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.like}:${post.id}`)
          .setLabel("Curtir")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.comments}:${post.id}`)
          .setLabel("Comentar")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.likes}:${post.id}`)
          .setLabel("Curtidas")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.share}:${post.id}`)
          .setLabel("Compartilhar")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${INSTAGRAM_IDS.delete}:${post.id}`)
          .setLabel("Excluir")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  await message.edit({
    components: [container],
    flags: MessageFlags.IsComponentsV2
  });
}

// ==========================================
// CURTIR PUBLICAÇÃO
// ==========================================

async function toggleInstagramLike(interaction, post) {
  const userId = interaction.user.id;

  const index = post.likes.indexOf(userId);

  if (index >= 0) {
    post.likes.splice(index, 1);
  } else {
    post.likes.push(userId);
  }

  saveData();

  await interaction.deferUpdate();

  await refreshInstagramPost(
    interaction.guild.id,
    post
  );
}

// ==========================================
// MOSTRAR QUEM CURTIU
// ==========================================

async function showInstagramLikes(interaction, post) {
  const names = post.likes.slice(0, 30).map(
    id => `<@${id}>`
  );

  await interaction.reply({
    content: names.length
      ? `**Curtidas:**\n${names.join("\n")}`
      : "Ainda não há curtidas.",
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] }
  });
}

// ==========================================
// MODAL DE COMENTÁRIO
// ==========================================

async function showInstagramCommentModal(interaction, post) {
  const modal = new ModalBuilder()
    .setCustomId(`zy_insta_comment:${post.id}`)
    .setTitle("Comentar publicação");

  const input = new TextInputBuilder()
    .setCustomId("comment")
    .setLabel("Seu comentário")
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(500);

  modal.addComponents(
    new ActionRowBuilder().addComponents(input)
  );

  await interaction.showModal(modal);
}

// ==========================================
// SALVAR COMENTÁRIO
// ==========================================

async function saveInstagramComment(interaction) {
  const postId = interaction.customId.split(":")[1];

  const post = getInstagramPost(
    interaction.guild.id,
    postId
  );

  if (!post) {
    return interaction.reply({
      content: "Publicação não encontrada.",
      flags: MessageFlags.Ephemeral
    });
  }

  const content = interaction.fields
    .getTextInputValue("comment")
    .trim();

  if (!content) {
    return interaction.reply({
      content: "Escreva um comentário.",
      flags: MessageFlags.Ephemeral
    });
  }

  post.comments.push({
    userId: interaction.user.id,
    username: interaction.user.username,
    content,
    createdAt: Date.now()
  });

  saveData();

  await interaction.reply({
    content: `${EMOJIS.certo} Comentário publicado.`,
    flags: MessageFlags.Ephemeral
  });
}

// ==========================================
// COMPARTILHAR PUBLICAÇÃO
// ==========================================

async function shareInstagramPost(interaction, post) {
  await interaction.reply({
    content:
      `**Publicação de ${post.username}**\n` +
      `${post.mediaUrl}\n\n` +
      `${post.description || ""}`,
    allowedMentions: { parse: [] },
    flags: MessageFlags.Ephemeral
  });
}

// ==========================================
// EXCLUIR PUBLICAÇÃO
// ==========================================

async function deleteInstagramPost(interaction, post) {
  const isAuthor = post.userId === interaction.user.id;

  if (
    !isAuthor &&
    !canManageInstagram(interaction.member, interaction.guild.id)
  ) {
    return interaction.reply({
      content: `${EMOJIS.block} Somente o autor ou um administrador autorizado pode excluir.`,
      flags: MessageFlags.Ephemeral
    });
  }

  const channel = await getTextChannel(
    getGuildConfig(interaction.guild.id).instagram.uploadChannelId
  );

  const publication = channel
    ? await channel.messages.fetch(post.messageId).catch(() => null)
    : null;

  if (publication) {
    await publication.delete().catch(() => {});
  }

  updateGuildConfig(interaction.guild.id, config => {
    delete config.instagram.posts[post.id];
  });

  await interaction.reply({
    content: `${EMOJIS.certo} Publicação excluída.`,
    flags: MessageFlags.Ephemeral
  });
}

// ==========================================
// ROTEADOR DE BOTÕES
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isButton() || !interaction.guild) return;

    const [action, postId] = interaction.customId.split(":");

    if (!Object.values(INSTAGRAM_IDS).includes(action)) return;

    const post = getInstagramPost(
      interaction.guild.id,
      postId
    );

    if (!post) {
      return interaction.reply({
        content: "Publicação não encontrada.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (action === INSTAGRAM_IDS.like) {
      return toggleInstagramLike(interaction, post);
    }

    if (action === INSTAGRAM_IDS.likes) {
      return showInstagramLikes(interaction, post);
    }

    if (action === INSTAGRAM_IDS.comments) {
      return showInstagramCommentModal(interaction, post);
    }

    if (action === INSTAGRAM_IDS.share) {
      return shareInstagramPost(interaction, post);
    }

    if (action === INSTAGRAM_IDS.delete) {
      return deleteInstagramPost(interaction, post);
    }

  } catch (error) {
    logError("Sistema de publicações", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível processar essa ação.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// RECEBER PUBLICAÇÕES
// ==========================================

client.on(Events.MessageCreate, async message => {
  try {
    if (!message.guild || message.author.bot) return;

    const config = getGuildConfig(message.guild.id);

    if (!config.instagram.enabled) return;

    if (message.channel.id !== config.instagram.uploadChannelId) {
      return;
    }

    await createInstagramPost(message);

  } catch (error) {
    logError("Recebimento de publicação", error);
  }
});

// ==========================================
// COMENTÁRIOS
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isModalSubmit()) return;

    if (!interaction.customId.startsWith("zy_insta_comment:")) {
      return;
    }

    await saveInstagramComment(interaction);

  } catch (error) {
    logError("Comentário do Instagram", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível salvar seu comentário.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// FIM DA PARTE 12/16
// ==========================================
// ==========================================
// PARTE 13/16 — MENSAGENS E ANÚNCIOS
// ==========================================

const MESSAGE_SYSTEM_IDS = {
  welcomePreview: "zy_message_welcome_preview",
  goodbyePreview: "zy_message_goodbye_preview",
  announcementPreview: "zy_announcement_preview",
  announcementConfirm: "zy_announcement_confirm",
  announcementCancel: "zy_announcement_cancel",
  announcementEdit: "zy_announcement_edit"
};

const ANNOUNCEMENT_PENDING = new Map();

// ==========================================
// FORMATAR VARIÁVEIS
// ==========================================

function formatGuildMessage(content, member) {
  if (!content) return "";

  return String(content)
    .replaceAll("{user}", member.user.username)
    .replaceAll("{mention}", `<@${member.id}>`)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount))
    .replaceAll("{userId}", member.id);
}

// ==========================================
// VALIDAR CONFIGURAÇÃO
// ==========================================

function validateGuildMessageSettings(settings) {
  if (!settings || typeof settings !== "object") {
    throw new Error("Configuração inválida.");
  }

  if (
    typeof settings.title !== "string" ||
    !settings.title.trim()
  ) {
    throw new Error("O título é obrigatório.");
  }

  if (
    typeof settings.description !== "string" ||
    !settings.description.trim()
  ) {
    throw new Error("A descrição é obrigatória.");
  }

  if (settings.title.length > 200) {
    throw new Error("O título pode ter até 200 caracteres.");
  }

  if (settings.description.length > 3000) {
    throw new Error("A descrição pode ter até 3000 caracteres.");
  }

  if (
    settings.image &&
    !/^https:\/\/\S+\.(png|jpe?g|gif|webp)(\?\S*)?$/i.test(settings.image)
  ) {
    throw new Error("A imagem precisa ser um link HTTPS válido de imagem.");
  }

  return true;
}

// ==========================================
// CONFIGURAR BOAS-VINDAS
// ==========================================

function configureWelcomeMessage(guildId, settings, executor) {
  if (!executor || !canManageGuildConfig(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  validateGuildMessageSettings(settings);

  return updateGuildConfig(guildId, config => {
    config.messages.welcome = {
      enabled: Boolean(settings.enabled),
      title: settings.title.trim(),
      description: settings.description.trim(),
      image: settings.image || null
    };
  });
}

// ==========================================
// CONFIGURAR DESPEDIDA
// ==========================================

function configureGoodbyeMessage(guildId, settings, executor) {
  if (!executor || !canManageGuildConfig(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  validateGuildMessageSettings(settings);

  return updateGuildConfig(guildId, config => {
    config.messages.goodbye = {
      enabled: Boolean(settings.enabled),
      title: settings.title.trim(),
      description: settings.description.trim(),
      image: settings.image || null
    };
  });
}

// ==========================================
// CONFIGURAR CANAIS
// ==========================================

function configureGuildMessageChannel(
  guildId,
  type,
  channelId,
  executor
) {
  if (!executor || !canManageGuildConfig(executor, guildId)) {
    throw new Error("Permissão insuficiente.");
  }

  if (!["welcome", "goodbye", "announcements"].includes(type)) {
    throw new Error("Tipo de canal inválido.");
  }

  const guild = client.guilds.cache.get(guildId);
  const channel = guild?.channels.cache.get(channelId);

  if (!channel?.isTextBased() || channel.isDMBased()) {
    throw new Error("Selecione um canal de texto válido.");
  }

  return updateGuildConfig(guildId, config => {
    if (type === "announcements") {
      config.channels.announcements = channel.id;
    } else {
      config.channels[type] = channel.id;
    }
  });
}

// ==========================================
// CRIAR MENSAGEM VISUAL
// ==========================================

function createGuildMessageContainer(title, description, image) {
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${title}\n\n${description}`
      )
    );

  if (image) {
    container.addMediaGalleryComponents(gallery =>
      gallery.addItems(item =>
        item.setURL(image)
      )
    );
  }

  return container;
}

// ==========================================
// ENVIAR BOAS-VINDAS
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  try {
    const config = getGuildConfig(member.guild.id);
    const settings = config.messages.welcome;

    if (!settings?.enabled) return;
    if (!settings.title || !settings.description) return;

    const channelId = config.channels.welcome;
    if (!channelId) return;

    const channel = await getTextChannel(channelId);
    if (!channel) return;

    const title = formatGuildMessage(settings.title, member);
    const description = formatGuildMessage(
      settings.description,
      member
    );

    await channel.send({
      components: [
        createGuildMessageContainer(
          title,
          description,
          settings.image
        )
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        users: [member.id],
        parse: []
      }
    });

  } catch (error) {
    logError("Mensagem de boas-vindas", error);
  }
});

// ==========================================
// ENVIAR DESPEDIDA
// ==========================================

client.on(Events.GuildMemberRemove, async member => {
  try {
    const config = getGuildConfig(member.guild.id);
    const settings = config.messages.goodbye;

    if (!settings?.enabled) return;
    if (!settings.title || !settings.description) return;

    const channelId = config.channels.goodbye;
    if (!channelId) return;

    const channel = await getTextChannel(channelId);
    if (!channel) return;

    const title = formatGuildMessage(settings.title, member);
    const description = formatGuildMessage(
      settings.description,
      member
    );

    await channel.send({
      components: [
        createGuildMessageContainer(
          title,
          description,
          settings.image
        )
      ],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: {
        parse: []
      }
    });

  } catch (error) {
    logError("Mensagem de despedida", error);
  }
});

// ==========================================
// CRIAR PRÉVIA DE ANÚNCIO
// ==========================================

async function createAnnouncementPreview(
  interaction,
  settings
) {
  if (!interaction.guild) {
    throw new Error("Servidor não encontrado.");
  }

  if (!canManageGuildConfig(interaction.member, interaction.guild.id)) {
    throw new Error("Permissão insuficiente.");
  }

  validateGuildMessageSettings(settings);

  const pendingId = `${interaction.user.id}:${Date.now()}`;

  ANNOUNCEMENT_PENDING.set(pendingId, {
    guildId: interaction.guild.id,
    userId: interaction.user.id,
    title: settings.title.trim(),
    description: settings.description.trim(),
    image: settings.image || null,
    createdAt: Date.now()
  });

  const preview = createGuildMessageContainer(
    settings.title,
    settings.description,
    settings.image
  );

  preview.addSeparatorComponents(
    new SeparatorBuilder()
  );

  preview.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${EMOJIS.info} **Prévia do anúncio**\n` +
      `Confirme para publicar no canal configurado.`
    )
  );

  preview.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`${MESSAGE_SYSTEM_IDS.announcementConfirm}:${pendingId}`)
        .setLabel("Confirmar publicação")
        .setStyle(ButtonStyle.Secondary),

      new ButtonBuilder()
        .setCustomId(`${MESSAGE_SYSTEM_IDS.announcementCancel}:${pendingId}`)
        .setLabel("Cancelar")
        .setStyle(ButtonStyle.Secondary)
    )
  );

  await interaction.reply({
    components: [preview],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
  });
}

// ==========================================
// PUBLICAR ANÚNCIO
// ==========================================

async function confirmAnnouncement(interaction, pendingId) {
  const pending = ANNOUNCEMENT_PENDING.get(pendingId);

  if (!pending) {
    return interaction.reply({
      content: "Esta prévia expirou.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (pending.userId !== interaction.user.id) {
    return interaction.reply({
      content: "Somente quem criou a prévia pode confirmar.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (
    !canManageGuildConfig(
      interaction.member,
      interaction.guild.id
    )
  ) {
    return interaction.reply({
      content: "Você não tem permissão para publicar anúncios.",
      flags: MessageFlags.Ephemeral
    });
  }

  const config = getGuildConfig(pending.guildId);
  const channelId = config.channels.announcements;

  if (!channelId) {
    return interaction.reply({
      content: "Configure primeiro o canal de anúncios.",
      flags: MessageFlags.Ephemeral
    });
  }

  const channel = await getTextChannel(channelId);

  if (!channel) {
    return interaction.reply({
      content: "O canal configurado não está disponível.",
      flags: MessageFlags.Ephemeral
    });
  }

  await interaction.deferUpdate();

  await channel.send({
    components: [
      createGuildMessageContainer(
        pending.title,
        pending.description,
        pending.image
      )
    ],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: {
      parse: []
    }
  });

  ANNOUNCEMENT_PENDING.delete(pendingId);

  await interaction.editReply({
    components: [
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${EMOJIS.certo} **Anúncio publicado com sucesso.**`
        )
      )
    ]
  });
}

// ==========================================
// CANCELAR ANÚNCIO
// ==========================================

async function cancelAnnouncement(interaction, pendingId) {
  const pending = ANNOUNCEMENT_PENDING.get(pendingId);

  if (!pending) {
    return interaction.reply({
      content: "Esta prévia já expirou.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (pending.userId !== interaction.user.id) {
    return interaction.reply({
      content: "Somente quem criou a prévia pode cancelar.",
      flags: MessageFlags.Ephemeral
    });
  }

  ANNOUNCEMENT_PENDING.delete(pendingId);

  await interaction.update({
    components: [
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${EMOJIS.negativo} **Publicação cancelada.**`
        )
      )
    ],
    flags: MessageFlags.IsComponentsV2
  });
}

// ==========================================
// ROTEADOR DE ANÚNCIOS
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isButton() || !interaction.guild) return;

    const [action, ...parts] = interaction.customId.split(":");
    const pendingId = parts.join(":");

    if (action === MESSAGE_SYSTEM_IDS.announcementConfirm) {
      return confirmAnnouncement(interaction, pendingId);
    }

    if (action === MESSAGE_SYSTEM_IDS.announcementCancel) {
      return cancelAnnouncement(interaction, pendingId);
    }

  } catch (error) {
    logError("Sistema de anúncios", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível processar essa ação.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// LIMPEZA DE PRÉVIAS EXPIRADAS
// ==========================================

function cleanupAnnouncementPreviews() {
  const now = Date.now();
  const expiration = 10 * 60 * 1000;

  for (const [id, pending] of ANNOUNCEMENT_PENDING.entries()) {
    if (now - pending.createdAt > expiration) {
      ANNOUNCEMENT_PENDING.delete(id);
    }
  }
}

// ==========================================
// FIM DA PARTE 13/16
// ==========================================
// ==========================================
// PARTE 14/16 — LOGS, BLACKLIST E FEEDBACK
// ==========================================

const AUDIT_LOG_TYPES = {
  messageDelete: "messageDelete",
  messageUpdate: "messageUpdate",
  memberJoin: "memberJoin",
  memberLeave: "memberLeave",
  memberBan: "memberBan",
  channelDelete: "channelDelete",
  roleDelete: "roleDelete",
  memberUpdate: "memberUpdate"
};

const FEEDBACK_IDS = {
  positive: "zy_feedback_positive",
  neutral: "zy_feedback_neutral",
  negative: "zy_feedback_negative",
  submit: "zy_feedback_submit"
};

const PENDING_FEEDBACK = new Map();

// ==========================================
// REGISTRO GERAL
// ==========================================

async function sendAuditLog(guildId, title, description) {
  try {
    const config = getGuildConfig(guildId);
    const channelId = config.channels.securityLogs;

    if (!channelId) return;

    const channel = await getTextChannel(channelId);
    if (!channel) return;

    const container = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${EMOJIS.info} ${title}\n${description}`
        )
      );

    await channel.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] }
    });

  } catch (error) {
    logError("Logs gerais", error);
  }
}

// ==========================================
// MENSAGENS APAGADAS
// ==========================================

client.on(Events.MessageDelete, async message => {
  try {
    if (!message.guild || message.author?.bot) return;

    const content = message.content
      ? message.content.slice(0, 1500)
      : "Conteúdo indisponível.";

    await sendAuditLog(
      message.guild.id,
      "Mensagem apagada",
      `**Autor:** ${message.author?.tag || "Desconhecido"}\n` +
      `**Canal:** ${message.channel}\n` +
      `**Conteúdo:** ${content}`
    );

  } catch (error) {
    logError("Log de mensagem apagada", error);
  }
});

// ==========================================
// MENSAGENS EDITADAS
// ==========================================

client.on(Events.MessageUpdate, async (oldMessage, newMessage) => {
  try {
    if (!newMessage.guild || newMessage.author?.bot) return;

    const before = oldMessage.content || "Conteúdo indisponível.";
    const after = newMessage.content || "Conteúdo indisponível.";

    if (before === after) return;

    await sendAuditLog(
      newMessage.guild.id,
      "Mensagem editada",
      `**Autor:** ${newMessage.author?.tag || "Desconhecido"}\n` +
      `**Canal:** ${newMessage.channel}\n` +
      `**Antes:** ${before.slice(0, 700)}\n` +
      `**Depois:** ${after.slice(0, 700)}`
    );

  } catch (error) {
    logError("Log de mensagem editada", error);
  }
});

// ==========================================
// MEMBRO ENTROU
// ==========================================

client.on(Events.GuildMemberAdd, async member => {
  await sendAuditLog(
    member.guild.id,
    "Novo membro",
    `**Usuário:** ${member.user.tag}\n` +
    `**ID:** ${member.id}\n` +
    `**Total de membros:** ${member.guild.memberCount}`
  );
});

// ==========================================
// MEMBRO SAIU
// ==========================================

client.on(Events.GuildMemberRemove, async member => {
  await sendAuditLog(
    member.guild.id,
    "Membro saiu",
    `**Usuário:** ${member.user?.tag || "Desconhecido"}\n` +
    `**ID:** ${member.id}`
  );
});

// ==========================================
// BANIMENTO
// ==========================================

client.on(Events.GuildBanAdd, async ban => {
  await sendAuditLog(
    ban.guild.id,
    "Banimento registrado",
    `**Usuário:** ${ban.user.tag}\n` +
    `**ID:** ${ban.user.id}`
  );
});

// ==========================================
// CANAL EXCLUÍDO
// ==========================================

client.on(Events.ChannelDelete, async channel => {
  if (!channel.guild) return;

  await sendAuditLog(
    channel.guild.id,
    "Canal excluído",
    `**Nome:** ${channel.name}\n` +
    `**ID:** ${channel.id}`
  );
});

// ==========================================
// CARGO EXCLUÍDO
// ==========================================

client.on(Events.GuildRoleDelete, async role => {
  await sendAuditLog(
    role.guild.id,
    "Cargo excluído",
    `**Cargo:** ${role.name}\n` +
    `**ID:** ${role.id}`
  );
});

// ==========================================
// ALTERAÇÃO DE MEMBRO
// ==========================================

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  try {
    const oldRoles = oldMember.roles.cache.map(role => role.id);
    const newRoles = newMember.roles.cache.map(role => role.id);

    const added = newRoles.filter(id => !oldRoles.includes(id));
    const removed = oldRoles.filter(id => !newRoles.includes(id));

    if (!added.length && !removed.length) return;

    await sendAuditLog(
      newMember.guild.id,
      "Cargos alterados",
      `**Membro:** ${newMember.user.tag}\n` +
      `**Cargos adicionados:** ${added.map(id => `<@&${id}>`).join(", ") || "Nenhum"}\n` +
      `**Cargos removidos:** ${removed.map(id => `<@&${id}>`).join(", ") || "Nenhum"}`
    );

  } catch (error) {
    logError("Log de cargos", error);
  }
});

// ==========================================
// BLACKLIST GLOBAL — SOMENTE PROPRIETÁRIO
// ==========================================

function addGlobalBlacklistEntry(userId, reason, executorId) {
  if (!isGlobalOwner(executorId)) {
    throw new Error("Somente o proprietário global pode fazer isso.");
  }

  if (!/^\d{17,20}$/.test(userId)) {
    throw new Error("ID de usuário inválido.");
  }

  if (userId === OWNER_ID) {
    throw new Error("O proprietário não pode ser adicionado à blacklist.");
  }

  const entry = {
    userId,
    reason: String(reason || "Sem motivo informado").slice(0, 1000),
    addedBy: executorId,
    createdAt: Date.now()
  };

  if (!data.global.blacklist) {
    data.global.blacklist = {};
  }

  data.global.blacklist[userId] = entry;

  if (!saveData()) {
    throw new Error("Não foi possível salvar a blacklist.");
  }

  return entry;
}

// ==========================================
// REMOVER DA BLACKLIST
// ==========================================

function removeGlobalBlacklistEntry(userId, executorId) {
  if (!isGlobalOwner(executorId)) {
    throw new Error("Somente o proprietário global pode fazer isso.");
  }

  if (!data.global.blacklist?.[userId]) {
    return false;
  }

  delete data.global.blacklist[userId];

  return saveData();
}

// ==========================================
// CONSULTAR BLACKLIST
// ==========================================

function listGlobalBlacklist(executorId) {
  if (!isGlobalOwner(executorId)) {
    throw new Error("Acesso negado.");
  }

  return Object.values(data.global.blacklist || {});
}

// ==========================================
// FEEDBACK — CRIAR SOLICITAÇÃO
// ==========================================

async function sendFeedbackRequest(user, guildId, ticketId) {
  const feedbackId = `${guildId}:${ticketId}:${user.id}`;

  PENDING_FEEDBACK.set(feedbackId, {
    userId: user.id,
    guildId,
    ticketId,
    rating: null,
    createdAt: Date.now()
  });

  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.estrela} Avaliação de atendimento\n` +
        `Como foi seu atendimento no servidor?\n` +
        `Escolha uma avaliação abaixo.`
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`${FEEDBACK_IDS.positive}:${feedbackId}`)
          .setLabel("Bom")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${FEEDBACK_IDS.neutral}:${feedbackId}`)
          .setLabel("Regular")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(`${FEEDBACK_IDS.negative}:${feedbackId}`)
          .setLabel("Ruim")
          .setStyle(ButtonStyle.Secondary)
      )
    );

  await user.send({
    components: [container],
    flags: MessageFlags.IsComponentsV2
  }).catch(() => {
    PENDING_FEEDBACK.delete(feedbackId);
  });
}

// ==========================================
// REGISTRAR FEEDBACK
// ==========================================

async function registerFeedback(interaction, feedbackId, rating) {
  const pending = PENDING_FEEDBACK.get(feedbackId);

  if (!pending) {
    return interaction.reply({
      content: "Esta avaliação não está mais disponível.",
      flags: MessageFlags.Ephemeral
    });
  }

  if (pending.userId !== interaction.user.id) {
    return interaction.reply({
      content: "Esta avaliação pertence a outro usuário.",
      flags: MessageFlags.Ephemeral
    });
  }

  const feedback = {
    id: feedbackId,
    guildId: pending.guildId,
    ticketId: pending.ticketId,
    userId: pending.userId,
    rating,
    createdAt: Date.now()
  };

  if (!data.feedbacks) data.feedbacks = {};

  data.feedbacks[feedbackId] = feedback;

  if (!saveData()) {
    return interaction.reply({
      content: "Não foi possível salvar sua avaliação.",
      flags: MessageFlags.Ephemeral
    });
  }

  PENDING_FEEDBACK.delete(feedbackId);

  await interaction.update({
    components: [
      new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${EMOJIS.certo} **Obrigado por avaliar o atendimento!**`
        )
      )
    ],
    flags: MessageFlags.IsComponentsV2
  });

  await sendAuditLog(
    pending.guildId,
    "Novo feedback",
    `**Usuário:** ${pending.userId}\n` +
    `**Ticket:** ${pending.ticketId}\n` +
    `**Avaliação:** ${rating}`
  );
}

// ==========================================
// ROTEADOR DE FEEDBACK
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isButton()) return;

    const [action, ...parts] = interaction.customId.split(":");
    const feedbackId = parts.join(":");

    const ratings = {
      [FEEDBACK_IDS.positive]: "positivo",
      [FEEDBACK_IDS.neutral]: "regular",
      [FEEDBACK_IDS.negative]: "negativo"
    };

    const rating = ratings[action];

    if (!rating) return;

    await registerFeedback(
      interaction,
      feedbackId,
      rating
    );

  } catch (error) {
    logError("Sistema de feedback", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível registrar sua avaliação.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// LIMPEZA DE FEEDBACK PENDENTE
// ==========================================

function cleanupPendingFeedback() {
  const now = Date.now();
  const expiration = 24 * 60 * 60 * 1000;

  for (const [id, pending] of PENDING_FEEDBACK.entries()) {
    if (now - pending.createdAt > expiration) {
      PENDING_FEEDBACK.delete(id);
    }
  }
}

// ==========================================
// FIM DA PARTE 14/16
// ==========================================
// ==========================================
// PARTE 15/16 — STATUS E PAINEL GLOBAL
// ==========================================

const GLOBAL_PANEL_IDS = {
  refresh: "zy_global_refresh",
  statistics: "zy_global_statistics",
  blacklist: "zy_global_blacklist",
  servers: "zy_global_servers",
  status: "zy_global_status",
  close: "zy_global_close"
};

const STATUS_ACTIVITIES = [
  "ZYPhor",
  "Tickets",
  "Segurança",
  "Comunidade",
  "Instagram",
  "Sistemas"
];

let STATUS_ROTATION_INDEX = 0;
let STATUS_ROTATION_TIMER = null;

// ==========================================
// ESTATÍSTICAS GLOBAIS
// ==========================================

function getGlobalStatistics() {
  const guilds = [...client.guilds.cache.values()];

  let members = 0;
  let tickets = 0;
  let posts = 0;
  let warnings = 0;
  let feedbacks = 0;

  for (const guild of guilds) {
    members += guild.memberCount || 0;

    const config = getGuildConfig(guild.id);

    tickets += config.statistics?.tickets || 0;
    posts += config.statistics?.posts || 0;
    warnings += config.statistics?.warnings || 0;
  }

  feedbacks = Object.keys(data.feedbacks || {}).length;

  return {
    servers: guilds.length,
    members,
    tickets,
    posts,
    warnings,
    feedbacks,
    blacklist: Object.keys(data.global.blacklist || {}).length
  };
}

// ==========================================
// ESTATÍSTICAS DE UM SERVIDOR
// ==========================================

function getGuildStatistics(guildId) {
  const guild = client.guilds.cache.get(guildId);

  if (!guild) return null;

  const config = getGuildConfig(guildId);

  return {
    name: guild.name,
    id: guild.id,
    members: guild.memberCount || 0,
    tickets: config.statistics?.tickets || 0,
    posts: config.statistics?.posts || 0,
    warnings: config.statistics?.warnings || 0,
    aiEnabled: config.ai.enabled,
    ticketsEnabled: config.tickets.enabled,
    securityEnabled: config.security.enabled,
    instagramEnabled: config.instagram.enabled
  };
}

// ==========================================
// STATUS DO BOT
// ==========================================

function getStatusActivity() {
  const activities =
    data.global.status?.activities?.length
      ? data.global.status.activities
      : STATUS_ACTIVITIES;

  const activity =
    activities[STATUS_ROTATION_INDEX % activities.length];

  STATUS_ROTATION_INDEX++;

  return activity;
}

async function updateBotPresence() {
  try {
    if (!client.user) return;

    const status = data.global.status || {};

    if (status.enabled === false) {
      client.user.setPresence({
        status: "online",
        activities: []
      });

      return;
    }

    const activity = getStatusActivity();

    client.user.setPresence({
      status: "online",
      activities: [
        {
          name: activity,
          type: ActivityType.Watching
        }
      ]
    });

  } catch (error) {
    logError("Atualização de status", error);
  }
}

// ==========================================
// INICIAR ROTAÇÃO DO STATUS
// ==========================================

function startStatusRotation() {
  if (STATUS_ROTATION_TIMER) {
    clearInterval(STATUS_ROTATION_TIMER);
  }

  updateBotPresence();

  const interval = Math.max(
    15000,
    Number(data.global.status?.interval) || 15000
  );

  STATUS_ROTATION_TIMER = setInterval(
    updateBotPresence,
    interval
  );
}

// ==========================================
// CONFIGURAR STATUS
// ==========================================

function configureGlobalStatus(settings, executorId) {
  if (!isGlobalOwner(executorId)) {
    throw new Error("Somente o proprietário global pode alterar o status.");
  }

  if (!settings || typeof settings !== "object") {
    throw new Error("Configuração inválida.");
  }

  if (
    settings.interval !== undefined &&
    (!Number.isFinite(settings.interval) ||
      settings.interval < 15000 ||
      settings.interval > 3600000)
  ) {
    throw new Error("Intervalo inválido.");
  }

  if (
    settings.activities !== undefined &&
    (
      !Array.isArray(settings.activities) ||
      settings.activities.length < 1 ||
      settings.activities.length > 20 ||
      settings.activities.some(
        item => typeof item !== "string" ||
          !item.trim() ||
          item.length > 100
      )
    )
  ) {
    throw new Error("Lista de atividades inválida.");
  }

  data.global.status = {
    ...data.global.status,
    ...settings
  };

  if (!saveData()) {
    throw new Error("Não foi possível salvar o status.");
  }

  startStatusRotation();

  return true;
}

// ==========================================
// CRIAR PAINEL GLOBAL
// ==========================================

function createGlobalPanel() {
  const stats = getGlobalStatistics();

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.config} ZYPhor — Controle global\n` +
        `Painel exclusivo do proprietário.\n\n` +
        `**Servidores:** ${stats.servers}\n` +
        `**Membros:** ${stats.members}\n` +
        `**Tickets:** ${stats.tickets}\n` +
        `**Publicações:** ${stats.posts}\n` +
        `**Avisos:** ${stats.warnings}\n` +
        `**Feedbacks:** ${stats.feedbacks}\n` +
        `**Blacklist:** ${stats.blacklist}`
      )
    )
    .addSeparatorComponents(
      new SeparatorBuilder()
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.refresh)
          .setLabel("Atualizar")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.statistics)
          .setLabel("Estatísticas")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.servers)
          .setLabel("Servidores")
          .setStyle(ButtonStyle.Secondary)
      )
    )
    .addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.blacklist)
          .setLabel("Blacklist")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.status)
          .setLabel("Status")
          .setStyle(ButtonStyle.Secondary),

        new ButtonBuilder()
          .setCustomId(GLOBAL_PANEL_IDS.close)
          .setLabel("Fechar")
          .setStyle(ButtonStyle.Secondary)
      )
    );
}

// ==========================================
// ENVIAR PAINEL GLOBAL
// ==========================================

async function sendGlobalPanel(user) {
  if (!isGlobalOwner(user.id)) {
    throw new Error("Você não possui acesso ao painel global.");
  }

  return user.send({
    components: [createGlobalPanel()],
    flags: MessageFlags.IsComponentsV2
  });
}

// ==========================================
// CONSULTAR SERVIDORES
// ==========================================

function createGlobalServersView() {
  const guilds = [...client.guilds.cache.values()]
    .slice(0, 30);

  const lines = guilds.map(guild =>
    `**${guild.name}**\n` +
    `ID: ${guild.id} • Membros: ${guild.memberCount || 0}`
  );

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.escudo} Servidores conectados\n\n` +
        (lines.join("\n\n") || "Nenhum servidor encontrado.")
      )
    );
}

// ==========================================
// CONSULTAR BLACKLIST
// ==========================================

function createGlobalBlacklistView() {
  const entries = listGlobalBlacklist(OWNER_ID);

  const lines = entries.slice(0, 25).map(entry =>
    `**Usuário:** ${entry.userId}\n` +
    `**Motivo:** ${entry.reason}\n` +
    `**Adicionado em:** <t:${Math.floor(entry.createdAt / 1000)}:f>`
  );

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.block} Blacklist global\n\n` +
        (lines.join("\n\n") || "A blacklist está vazia.")
      )
    );
}

// ==========================================
// CONSULTAR ESTATÍSTICAS
// ==========================================

function createGlobalStatisticsView() {
  const stats = getGlobalStatistics();

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.estrela} Estatísticas gerais\n\n` +
        `**Servidores:** ${stats.servers}\n` +
        `**Membros:** ${stats.members}\n` +
        `**Tickets:** ${stats.tickets}\n` +
        `**Publicações:** ${stats.posts}\n` +
        `**Avisos:** ${stats.warnings}\n` +
        `**Feedbacks:** ${stats.feedbacks}\n` +
        `**Usuários na blacklist:** ${stats.blacklist}`
      )
    );
}

// ==========================================
// CONSULTAR STATUS
// ==========================================

function createGlobalStatusView() {
  const status = data.global.status || {};

  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `# ${EMOJIS.config} Status do ZYPhor\n\n` +
        `**Ativado:** ${status.enabled !== false ? "Sim" : "Não"}\n` +
        `**Intervalo:** ${(status.interval || 15000) / 1000}s\n` +
        `**Atividades:**\n` +
        `${(status.activities || STATUS_ACTIVITIES).join("\n")}`
      )
    );
}

// ==========================================
// INTERAÇÕES DO PAINEL GLOBAL
// ==========================================

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (!interaction.isButton()) return;

    if (!Object.values(GLOBAL_PANEL_IDS).includes(interaction.customId)) {
      return;
    }

    if (!isGlobalOwner(interaction.user.id)) {
      return interaction.reply({
        content: "Acesso negado.",
        flags: MessageFlags.Ephemeral
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.close) {
      return interaction.update({
        components: [
          new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${EMOJIS.certo} Painel global fechado.`
            )
          )
        ],
        flags: MessageFlags.IsComponentsV2
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.refresh) {
      return interaction.update({
        components: [createGlobalPanel()],
        flags: MessageFlags.IsComponentsV2
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.statistics) {
      return interaction.update({
        components: [createGlobalStatisticsView()],
        flags: MessageFlags.IsComponentsV2
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.servers) {
      return interaction.update({
        components: [createGlobalServersView()],
        flags: MessageFlags.IsComponentsV2
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.blacklist) {
      return interaction.update({
        components: [createGlobalBlacklistView()],
        flags: MessageFlags.IsComponentsV2
      });
    }

    if (interaction.customId === GLOBAL_PANEL_IDS.status) {
      return interaction.update({
        components: [createGlobalStatusView()],
        flags: MessageFlags.IsComponentsV2
      });
    }

  } catch (error) {
    logError("Painel global", error);

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "Não foi possível abrir essa opção.",
        flags: MessageFlags.Ephemeral
      }).catch(() => {});
    }
  }
});

// ==========================================
// COMANDO GLOBAL Z!PAINEL
// ==========================================

client.on(Events.MessageCreate, async message => {
  try {
    if (message.author.bot || message.guild) return;

    if (message.content.trim() !== "z!painel") return;

    if (!isGlobalOwner(message.author.id)) {
      return message.reply({
        content: "Você não possui autorização para acessar esse painel."
      });
    }

    await sendGlobalPanel(message.author);

  } catch (error) {
    logError("Comando global", error);
  }
});

// ==========================================
// FIM DA PARTE 15/16
// ==========================================
// ==========================================
// PARTE 16/16 — INTEGRAÇÃO E INICIALIZAÇÃO
// ==========================================

// ==========================================
// CONFIGURAÇÕES DA INTEGRAÇÃO
// ==========================================

const ZYPHOR_RUNTIME = {
  started: false,
  cleanupTimer: null,
  statusStarted: false
};

// ==========================================
// VERIFICAR SISTEMAS ESSENCIAIS
// ==========================================

function checkZYPhorSystems() {
  const systems = {
    discord: Boolean(client),
    database: Boolean(data),
    groq: Boolean(groq),
    intelligence: typeof generateAIResponse === "function",
    memberAI: typeof sendMemberAIResponse === "function",
    adminAI: typeof sendAdminAIResponse === "function",
    queue: typeof enqueueAIMessage === "function",
    tickets: typeof openSupportTicket === "function",
    security: typeof processGuildMessageSecurity === "function",
    instagram: typeof createInstagramPost === "function",
    feedback: typeof sendFeedbackRequest === "function",
    globalPanel: typeof createGlobalPanel === "function"
  };

  for (const [system, available] of Object.entries(systems)) {
    if (available) {
      logInfo(`Sistema ${system}`, "Disponível");
    } else {
      logError(`Sistema ${system}`, "Função indisponível");
    }
  }

  return systems;
}

// ==========================================
// DETECTAR SUPORTE DISPONÍVEL
// ==========================================

function hasOnlineTicketSupportStaff(guild, config) {
  try {
    const roleId = config.tickets.supportRoleId;

    if (!roleId) return false;

    const role = guild.roles.cache.get(roleId);

    if (!role) return false;

    return role.members.some(member => {
      if (member.user.bot) return false;

      return (
        member.presence?.status === "online" ||
        member.presence?.status === "idle" ||
        member.presence?.status === "dnd"
      );
    });

  } catch (error) {
    logError("Verificação de suporte disponível", error);
    return false;
  }
}

// ==========================================
// IA DE TICKETS — SUPORTE AUTOMÁTICO
// ==========================================

client.on(Events.MessageCreate, async message => {
  try {
    if (!message.guild || message.author.bot) return;

    const ticket = getTicketByChannel(message.channel.id);

    if (!ticket || ticket.status !== "open") return;

    const config = getGuildConfig(message.guild.id);

    if (!config.ai.enabled) return;

    if (hasOnlineTicketSupportStaff(message.guild, config)) {
      return;
    }

    await answerTicketWithAI(message);

  } catch (error) {
    logError("IA automática de tickets", error);
  }
});

// ==========================================
// LIMPEZA DOS SISTEMAS TEMPORÁRIOS
// ==========================================

function runZYPhorCleanup() {
  try {
    cleanupAIUserLimits();
    cleanupSecurityData();
    cleanupAnnouncementPreviews();
    cleanupPendingFeedback();

  } catch (error) {
    logError("Limpeza automática", error);
  }
}

// ==========================================
// SINCRONIZAÇÃO DOS SERVIDORES
// ==========================================

async function synchronizeZYPhorGuilds() {
  try {
    for (const guild of client.guilds.cache.values()) {
      getGuildConfig(guild.id);
    }

    if (!saveData()) {
      logError(
        "Sincronização",
        "Não foi possível salvar os dados dos servidores."
      );
    }

  } catch (error) {
    logError("Sincronização dos servidores", error);
  }
}

// ==========================================
// INICIALIZAÇÃO DOS SISTEMAS
// ==========================================

async function initializeZYPhor() {
  if (ZYPHOR_RUNTIME.started) return;

  ZYPHOR_RUNTIME.started = true;

  logInfo(
    "ZYPhor Bot",
    "Iniciando integração dos sistemas..."
  );

  checkZYPhorSystems();

  await synchronizeZYPhorGuilds();

  if (!ZYPHOR_RUNTIME.statusStarted) {
    startStatusRotation();
    ZYPHOR_RUNTIME.statusStarted = true;
  }

  if (!ZYPHOR_RUNTIME.cleanupTimer) {
    runZYPhorCleanup();

    ZYPHOR_RUNTIME.cleanupTimer = setInterval(
      runZYPhorCleanup,
      60 * 1000
    );
  }

  logInfo(
    "ZYPhor Bot",
    "Integração inicializada."
  );
}

// ==========================================
// EVENTO PRINCIPAL DE INICIALIZAÇÃO
// ==========================================

client.once(Events.ClientReady, async () => {
  try {
    await initializeZYPhor();

    logInfo(
      "ZYPhor Bot",
      `Conectado como ${client.user.tag}`
    );

  } catch (error) {
    logError("Inicialização principal", error);
  }
});

// ==========================================
// ATUALIZAR ESTATÍSTICAS DE SERVIDOR
// ==========================================

client.on(Events.GuildCreate, async guild => {
  try {
    getGuildConfig(guild.id);
    saveData();

    logInfo(
      "Novo servidor",
      `${guild.name} (${guild.id})`
    );

  } catch (error) {
    logError("Novo servidor", error);
  }
});

client.on(Events.GuildDelete, async guild => {
  try {
    logInfo(
      "Servidor removido",
      `${guild.name} (${guild.id})`
    );

  } catch (error) {
    logError("Servidor removido", error);
  }
});

// ==========================================
// TRATAMENTO DE ERROS DE PROMESSAS
// ==========================================

process.on("unhandledRejection", error => {
  logError(
    "Promessa não tratada",
    error?.stack || String(error)
  );
});

// ==========================================
// FIM DA PARTE 16/16
// ==========================================
