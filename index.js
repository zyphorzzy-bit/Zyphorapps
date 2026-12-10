
const {
  Client,
  GatewayIntentBits,
  Partials
} = require("discord.js");

const {
  loadData,
  saveData
} = require("./config");

const commands = require("./commands");
const events = require("./events");

const antiNuke = require("./antinuke");
const antiBot = require("./antibot");
const antiRaid = require("./antiraid");
const rewards = require("./rewards");
const giveaway = require("./giveaway");

const TOKEN = process.env.DISCORD_TOKEN;
const OWNER_ID = "1533306874513068093";

if (!TOKEN) {
  console.error("[ZYPhor] DISCORD_TOKEN não foi configurado.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages
  ],

  partials: [
    Partials.Channel,
    Partials.Message,
    Partials.User
  ]
});

// ========================================
// CARREGAMENTO DOS DADOS
// ========================================

try {
  client.data = loadData();
} catch (error) {
  console.error(
    "[ZYPhor] Erro ao carregar data.json:",
    error
  );

  process.exit(1);
}

client.data.global ??= {};
client.data.global.ownerId ??= OWNER_ID;
client.data.global.prefix ??= "z.";

client.data.global.status ??= {
  enabled: true,
  index: 0,
  messages: []
};

client.data.global.status.enabled ??= true;
client.data.global.status.index ??= 0;

client.ownerId = String(
  client.data.global.ownerId || OWNER_ID
);

client.saveData = async function () {
  return saveData(client.data);
};

// ========================================
// COMANDOS DE MENSAGEM
// ========================================

function registerMessageCommands() {
  client.on("messageCreate", async message => {
    try {
      if (message.author.bot) return;

      await commands.handleMessage(
        client,
        message
      );

    } catch (error) {
      console.error(
        "[ZYPhor] Erro nos comandos:",
        error
      );
    }
  });
}

// ========================================
// INTERAÇÕES E PAINÉIS
// ========================================

function registerCommandInteractions() {
  client.on("interactionCreate", async interaction => {
    try {
      await commands.handleInteraction(
        client,
        interaction
      );

    } catch (error) {
      console.error(
        "[ZYPhor] Erro nas interações:",
        error
      );

      if (
        !interaction.replied &&
        !interaction.deferred
      ) {
        await interaction.reply({
          content: "Ocorreu um erro ao executar essa ação.",
          ephemeral: true
        }).catch(() => {});
      }
    }
  });
}

// ========================================
// SISTEMAS DE SEGURANÇA
// ========================================

function registerSecuritySystems() {
  const systems = [
    ["Anti-Nuke", antiNuke, "registerAntiNuke"],
    ["Anti-Bot", antiBot, "registerAntiBot"],
    ["Anti-Raid", antiRaid, "registerAntiRaid"],
    ["Recompensas", rewards, "registerRewards"]
  ];

  for (const [name, module, method] of systems) {
    try {
      if (typeof module[method] !== "function") {
        console.warn(
          `[ZYPhor] ${name}: função ${method} não encontrada.`
        );

        continue;
      }

      module[method](client);

      console.log(
        `[ZYPhor] ${name} registrado.`
      );

    } catch (error) {
      console.error(
        `[ZYPhor] Erro ao registrar ${name}:`,
        error
      );
    }
  }
}

// ========================================
// STATUS ROTATIVO
// ========================================

function startRotatingStatus() {
  const status = client.data.global.status;

  const defaultMessages = [
    "Melhorando seu servidor",
    "Protegendo sua comunidade",
    "Cuidando do seu servidor",
    "Use z.help para conhecer meus comandos"
  ];

  if (!Array.isArray(status.messages)) {
    status.messages = [...defaultMessages];
  }

  if (status.messages.length === 0) {
    status.messages = [...defaultMessages];
  }

  if (client.statusInterval) {
    clearInterval(client.statusInterval);
  }

  commands.updateBotStatus(client);

  client.statusInterval = setInterval(async () => {
    try {
      const currentStatus = client.data.global.status;

      if (!currentStatus.enabled) return;

      currentStatus.index =
        (Number(currentStatus.index || 0) + 1) % 3;

      await commands.updateBotStatus(client);
      await client.saveData();

    } catch (error) {
      console.error(
        "[ZYPhor] Erro no status rotativo:",
        error
      );
    }
  }, 60 * 1000);

  if (client.statusInterval.unref) {
    client.statusInterval.unref();
  }
}

// ========================================
// INICIALIZAÇÃO
// ========================================

async function start() {
  try {
    // Eventos gerais: IA, ranking, voz, tickets etc.
    events.registerEvents(client);

    // Comandos e interações.
    registerMessageCommands();
    registerCommandInteractions();

    // Sistemas de proteção.
    registerSecuritySystems();

    client.once("ready", async () => {
      console.log("================================");
      console.log(`[ZYPhor] Online como ${client.user.tag}`);
      console.log(`[ZYPhor] ID: ${client.user.id}`);
      console.log(`[ZYPhor] Servidores: ${client.guilds.cache.size}`);
      console.log("================================");

      // Registrar somente /config.
      try {
        await commands.registerSlashCommands(client);

      } catch (error) {
        console.error(
          "[ZYPhor] Erro ao registrar /config:",
          error
        );
      }

      // Iniciar status.
      startRotatingStatus();

      // Agendador de sorteios.
      try {
        if (
          typeof giveaway.startGiveawayScheduler === "function"
        ) {
          giveaway.startGiveawayScheduler(client);
        }
      } catch (error) {
        console.error(
          "[ZYPhor] Erro no agendador de sorteios:",
          error
        );
      }

      // Salvar dados iniciais.
      try {
        await client.saveData();
      } catch (error) {
        console.error(
          "[ZYPhor] Erro ao salvar dados iniciais:",
          error
        );
      }

      console.log("[ZYPhor] Inicialização concluída.");
    });

    // Novo servidor.
    client.on("guildCreate", async guild => {
      console.log(
        `[ZYPhor] Entrou em: ${guild.name}`
      );

      await client.saveData().catch(error => {
        console.error("[ZYPhor] Erro ao salvar servidor:", error);
      });
    });

    // Saiu de um servidor.
    client.on("guildDelete", async guild => {
      console.log(
        `[ZYPhor] Saiu de: ${guild.name}`
      );

      await client.saveData().catch(error => {
        console.error("[ZYPhor] Erro ao salvar servidor:", error);
      });
    });

    // Erros do Discord.
    client.on("error", error => {
      console.error(
        "[ZYPhor] Erro do Discord:",
        error
      );
    });

    client.on("warn", warning => {
      console.warn(
        "[ZYPhor] Aviso:",
        warning
      );
    });

    // Login.
    await client.login(TOKEN);

  } catch (error) {
    console.error(
      "[ZYPhor] Falha ao iniciar o bot:",
      error
    );

    process.exit(1);
  }
}

// ========================================
// ERROS GLOBAIS
// ========================================

process.on("unhandledRejection", error => {
  console.error(
    "[ZYPhor] Promise rejeitada:",
    error
  );
});

process.on("uncaughtException", error => {
  console.error(
    "[ZYPhor] Erro não capturado:",
    error
  );
});

// ========================================
// EXECUTAR
// ========================================

start();
