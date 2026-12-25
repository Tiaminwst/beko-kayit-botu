// Discord why03796
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const {
  Client, GatewayIntentBits, Events, ActivityType, MessageFlags, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder,
  TextInputStyle, PermissionFlagsBits
} = require("discord.js");
const Database = require("better-sqlite3");

const SNOWFLAKE = /^\d{17,20}$/;
const COLOR = 0x5865f2;
const DAY = 86_400_000;
const NICK_LIMIT = 32;
const RANGES = {
  day: ["1 gün", DAY],
  "3days": ["3 gün", 3 * DAY],
  week: ["1 hafta", 7 * DAY],
  month: ["1 ay", 30 * DAY],
  all: ["Hepsi", null]
};

// .env içinde doldurulmamış örnek değerler ID sayılmaz
const ids = key => (process.env[key] || "").split(",").map(x => x.trim()).filter(x => SNOWFLAKE.test(x));
const id = key => ids(key)[0] || null;

function number(key, fallback) {
  const value = Number(process.env[key] || fallback);
  if (!Number.isInteger(value) || value < 0) throw new Error(`.env: ${key} pozitif bir tam sayı olmalı.`);
  return value;
}

const cfg = {
  token: process.env.BOT_TOKEN,
  guildId: id("GUILD_ID"),
  prefix: process.env.PREFIX || ".",
  unregisteredRole: id("UNREGISTERED_ROLE_ID"),
  authRole: id("REGISTER_AUTH_ROLE_ID"),
  commonRoles: ids("REGISTERED_COMMON_ROLE_IDS"),
  male: { label: "Erkek", color: 0x3498db, add: ids("MALE_ADD_ROLE_IDS"), remove: ids("MALE_REMOVE_ROLE_IDS") },
  female: { label: "Kadın", color: 0xe91e63, add: ids("FEMALE_ADD_ROLE_IDS"), remove: ids("FEMALE_REMOVE_ROLE_IDS") },
  welcomeChannel: id("WELCOME_CHANNEL_ID"),
  logChannel: id("LOG_CHANNEL_ID"),
  voiceChannels: ids("VOICE_CHANNEL_IDS"),
  minAge: number("MIN_REGISTER_AGE", 13),
  cooldownMs: number("CALL_COOLDOWN_MINUTES", 15) * 60_000
};

for (const [key, value] of Object.entries({
  BOT_TOKEN: cfg.token,
  GUILD_ID: cfg.guildId,
  UNREGISTERED_ROLE_ID: cfg.unregisteredRole,
  REGISTER_AUTH_ROLE_ID: cfg.authRole
})) {
  if (!value) throw new Error(`.env içinde ${key} ayarlanmalı.`);
}

// Discord why03796
const db = new Database(path.join(__dirname, "kayitlar.sqlite"));
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    display_name TEXT NOT NULL,
    age INTEGER NOT NULL,
    gender TEXT NOT NULL,
    note TEXT,
    moderator_id TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS call_cooldowns (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    called_at INTEGER NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );
`);

const sql = {
  insert: db.prepare(`INSERT INTO registrations
    (guild_id, user_id, username, display_name, age, gender, note, moderator_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
  getCooldown: db.prepare("SELECT called_at FROM call_cooldowns WHERE guild_id = ? AND user_id = ?"),
  setCooldown: db.prepare(`INSERT INTO call_cooldowns (guild_id, user_id, called_at) VALUES (?, ?, ?)
    ON CONFLICT(guild_id, user_id) DO UPDATE SET called_at = excluded.called_at`),
  leaders: db.prepare(`SELECT moderator_id, COUNT(*) AS total,
    SUM(gender = 'male') AS male, SUM(gender = 'female') AS female
    FROM registrations WHERE guild_id = ? GROUP BY moderator_id ORDER BY total DESC LIMIT 10`),
  recent: db.prepare("SELECT * FROM registrations WHERE guild_id = ? ORDER BY created_at DESC LIMIT 10"),
  stats: db.prepare(`SELECT COUNT(*) AS total,
    COALESCE(SUM(gender = 'male'), 0) AS male, COALESCE(SUM(gender = 'female'), 0) AS female
    FROM registrations WHERE guild_id = ? AND moderator_id = ? AND created_at >= ?`)
};

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ],
  // İsim ve not alanından @everyone atılamasın
  allowedMentions: { parse: [], repliedUser: false },
  presence: {
    status: "idle",
    activities: [{ name: "Github Tiamin", type: ActivityType.Custom }]
  }
});

// Aynı üyeyi iki yetkilinin aynı anda kaydetmesini engeller
const inProgress = new Set();

const isStaff = member =>
  member.permissions.has(PermissionFlagsBits.Administrator) || member.roles.cache.has(cfg.authRole);

const isRegistered = member =>
  [...cfg.commonRoles, ...cfg.male.add, ...cfg.female.add].some(r => member.roles.cache.has(r));

const private_ = content => ({ content, flags: MessageFlags.Ephemeral });

const button = (customId, label, style = ButtonStyle.Secondary) =>
  new ButtonBuilder().setCustomId(customId).setLabel(label).setStyle(style);

const row = (...components) => new ActionRowBuilder().addComponents(...components);

async function send(guild, channelId, payload) {
  if (!channelId) return;
  try {
    const channel = await guild.channels.fetch(channelId);
    await channel.send(payload);
  } catch (error) {
    console.error(`Kanala mesaj gönderilemedi (${channelId}): ${error.message}`);
  }
}

// Önce boş kanal, yoksa en az kişili ve dolu olmayan kanal
function availableVoice(guild) {
  return cfg.voiceChannels
    .map(channelId => guild.channels.cache.get(channelId))
    .filter(channel => channel?.isVoiceBased() && !channel.full)
    .sort((a, b) => a.members.size - b.members.size)[0];
}

// Discord why03796
function leaderboard(guildId) {
  const leaders = sql.leaders.all(guildId);
  const text = leaders
    .map((r, i) => `**${i + 1}.** <@${r.moderator_id}> — ${r.total} kayıt (Erkek ${r.male}, Kadın ${r.female})`)
    .join("\n");

  return {
    embeds: [new EmbedBuilder().setColor(COLOR).setTitle("Kayıt sıralaması").setDescription(text || "Henüz kayıt yok.")],
    components: [row(
      button("recent_records", "Son kayıtlar", ButtonStyle.Primary),
      button("my_records", "Kayıtlarım")
    )]
  };
}

function stats(guildId, moderatorId, range) {
  const [label, duration] = RANGES[range];
  const r = sql.stats.get(guildId, moderatorId, duration ? Date.now() - duration : 0);

  return {
    embeds: [new EmbedBuilder()
      .setColor(COLOR)
      .setTitle(`Kayıtlarım · ${label}`)
      .setDescription(`<@${moderatorId}>\nErkek: **${r.male}**\nKadın: **${r.female}**\nToplam: **${r.total}**`)],
    components: [row(...Object.entries(RANGES).map(([key, [name]]) =>
      button(`stats:${key}:${moderatorId}`, name, key === range ? ButtonStyle.Primary : ButtonStyle.Secondary)
    ))]
  };
}

function recentRecords(guildId) {
  const text = sql.recent.all(guildId).map(r =>
    `<@${r.moderator_id}> → <@${r.user_id}> **⟡ ${r.display_name} | ${r.age}** · ${cfg[r.gender].label} · <t:${Math.floor(r.created_at / 1000)}:f>`
  ).join("\n");

  return new EmbedBuilder().setColor(COLOR).setTitle("Son kayıtlar").setDescription(text || "Henüz kayıt yok.");
}

function registrationModal(userId, gender) {
  const input = (customId, label, max, style = TextInputStyle.Short, required = true) =>
    row(new TextInputBuilder()
      .setCustomId(customId).setLabel(label).setMaxLength(max).setStyle(style).setRequired(required));

  return new ModalBuilder()
    .setCustomId(`register:${gender}:${userId}`)
    .setTitle(`${cfg[gender].label} kaydı`)
    .addComponents(
      input("name", "İsim", 25),
      input("age", `Yaş (en az ${cfg.minAge})`, 3),
      input("note", "Not (isteğe bağlı)", 300, TextInputStyle.Paragraph, false)
    );
}

async function register(interaction, gender, userId) {
  const name = interaction.fields.getTextInputValue("name").trim().replace(/\s+/g, " ");
  const ageText = interaction.fields.getTextInputValue("age").trim();
  const note = interaction.fields.getTextInputValue("note").trim();
  const age = Number(ageText);

  if (!/^\d+$/.test(ageText) || age > 120) return interaction.reply(private_("Geçerli bir yaş gir."));
  if (age < cfg.minAge) return interaction.reply(private_(`Minimum kayıt yaşı ${cfg.minAge}.`));

  const nickname = `⟡ ${name} | ${age}`;
  if (!name || nickname.length > NICK_LIMIT) {
    return interaction.reply(private_(`İsim boş olamaz; takma ad ${NICK_LIMIT} karakteri geçemez.`));
  }
  if (inProgress.has(userId)) return interaction.reply(private_("Bu üye şu an kaydediliyor."));

  inProgress.add(userId);
  try {
    // Rol işlemleri 3 saniyeyi aşabilir
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const { guild } = interaction;
    const member = await guild.members.fetch({ user: userId, force: true }).catch(() => null);
    if (!member) return await interaction.editReply("Üye sunucuda bulunamadı.");
    if (isRegistered(member)) return await interaction.editReply("Bu üye zaten kayıtlı.");
    if (!member.manageable) {
      return await interaction.editReply("Bu üyeyi düzenleyemiyorum: botun rolü üyenin rolünden üstte olmalı (sunucu sahibi düzenlenemez).");
    }

    const { add, remove, label, color } = cfg[gender];
    const addRoles = [...cfg.commonRoles, ...add];
    const blocked = addRoles.filter(roleId => !guild.roles.cache.get(roleId)?.editable);
    if (blocked.length) {
      return await interaction.editReply(`Veremediğim roller (yanlış ID ya da bot rolünün üstünde): ${blocked.join(", ")}`);
    }

    const removeSet = new Set([cfg.unregisteredRole, ...remove]);
    const kept = [...member.roles.cache.keys()].filter(roleId => roleId !== guild.id && !removeSet.has(roleId));

    // Tek istek: roller ve takma ad ya birlikte değişir ya hiç değişmez
    await member.edit({ nick: nickname, roles: [...new Set([...kept, ...addRoles])] });

    sql.insert.run(guild.id, member.id, member.user.username, name, age, gender, note || null, interaction.user.id, Date.now());

    await interaction.editReply(`${member} **${nickname}** olarak kaydedildi.`);
    await interaction.message?.delete().catch(() => {});
    await send(guild, cfg.logChannel, {
      embeds: [new EmbedBuilder()
        .setColor(color)
        .setTitle("Üye kaydedildi")
        .setDescription(`Üye: ${member} (**${nickname}**)\nTür: **${label}**\nYetkili: ${interaction.user}\nNot: ${note || "Yok"}`)
        .setTimestamp()]
    });
  } finally {
    inProgress.delete(userId);
  }
}

async function callStaff(interaction) {
  if (!interaction.member.roles.cache.has(cfg.unregisteredRole)) {
    return interaction.reply(private_("Bu butonu yalnızca kayıtsız üyeler kullanabilir."));
  }

  const previous = sql.getCooldown.get(interaction.guildId, interaction.user.id);
  const remaining = previous ? previous.called_at + cfg.cooldownMs - Date.now() : 0;
  if (remaining > 0) {
    return interaction.reply(private_(`Tekrar çağırmak için ${Math.ceil(remaining / 60_000)} dakika bekle.`));
  }

  sql.setCooldown.run(interaction.guildId, interaction.user.id, Date.now());
  const voice = interaction.member.voice.channel;
  return interaction.reply({
    content: `<@&${cfg.authRole}>, ${interaction.user} yetkili bekliyor${voice ? ` (${voice})` : ""}.`,
    allowedMentions: { roles: [cfg.authRole], users: [] }
  });
}

client.once(Events.ClientReady, () => console.log(`${client.user.tag} hazır.`));

// Discord why03796
client.on(Events.GuildMemberAdd, async member => {
  if (member.guild.id !== cfg.guildId || member.user.bot) return;

  await member.roles.add(cfg.unregisteredRole)
    .catch(error => console.error(`Kayıtsız rolü verilemedi: ${error.message}`));

  const { guild } = member;
  const created = Math.floor(member.user.createdTimestamp / 1000);
  const voice = availableVoice(guild);

  await send(guild, cfg.welcomeChannel, {
    content: `${member} <@&${cfg.authRole}>`,
    allowedMentions: { users: [member.id], roles: [cfg.authRole] },
    embeds: [new EmbedBuilder()
      .setColor(COLOR)
      .setTitle(`${guild.name} | Hoş Geldin`)
      .setDescription(
        `${member}, seninle birlikte sunucumuz **${guild.memberCount}** kişi oldu.\n` +
        `Hesabının açılma tarihi: <t:${created}:D> (<t:${created}:R>)\n\n` +
        `${voice ? `${voice} kanalına` : "Müsait bir ses kanalına"} katıl ve yetkilinin gelmesini bekle.`
      )
      .setThumbnail(member.user.displayAvatarURL())],
    components: [row(button(`call_staff:${member.id}`, "Yetkili çağır", ButtonStyle.Success))]
  });

  await send(guild, cfg.logChannel, {
    embeds: [new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle("Sunucuya katıldı")
      .setDescription(`${member} (${member.user.username})\nID: ${member.id}\nHesap açılışı: <t:${created}:F>`)
      .setTimestamp()]
  });
});

async function handleMessage(message) {
  if (!message.guild || message.author.bot || message.guild.id !== cfg.guildId) return;
  if (!message.content.startsWith(cfg.prefix)) return;

  const [command, target] = message.content.slice(cfg.prefix.length).trim().split(/\s+/);
  const name = (command || "").toLocaleLowerCase("tr").replaceAll("ı", "i");
  if (!["k", "kayit", "kayitlar", "kayitlarim"].includes(name)) return;
  if (!isStaff(message.member)) return message.reply("Bu komutu yalnızca kayıt yetkilileri kullanabilir.");

  if (name === "kayitlar") return message.reply(leaderboard(message.guild.id));
  if (name === "kayitlarim") return message.reply(stats(message.guild.id, message.author.id, "all"));

  const userId = target?.replace(/^<@!?(\d+)>$/, "$1");
  if (!SNOWFLAKE.test(userId)) return message.reply(`Kullanım: \`${cfg.prefix}k <id veya @üye>\``);

  const member = await message.guild.members.fetch(userId).catch(() => null);
  if (!member) return message.reply("Üye sunucuda bulunamadı.");
  if (member.user.bot) return message.reply("Botlar kaydedilemez.");
  if (isRegistered(member)) return message.reply("Bu üye zaten kayıtlı.");

  return message.reply({
    content: `${member} için cinsiyet seç:`,
    components: [row(
      button(`gender:male:${member.id}`, cfg.male.label, ButtonStyle.Primary),
      button(`gender:female:${member.id}`, cfg.female.label, ButtonStyle.Danger)
    )]
  });
}

async function handleInteraction(interaction) {
  if (interaction.guildId !== cfg.guildId) return;
  if (!interaction.isButton() && !interaction.isModalSubmit()) return;

  const [action, first, second] = interaction.customId.split(":");
  if (action === "call_staff") return callStaff(interaction);
  if (!isStaff(interaction.member)) return interaction.reply(private_("Bunu yalnızca kayıt yetkilileri kullanabilir."));

  if (action === "gender") return interaction.showModal(registrationModal(second, first));
  if (action === "register") return register(interaction, first, second);
  if (action === "recent_records") {
    return interaction.reply({ embeds: [recentRecords(interaction.guildId)], flags: MessageFlags.Ephemeral });
  }
  if (action === "my_records") {
    return interaction.reply({ ...stats(interaction.guildId, interaction.user.id, "all"), flags: MessageFlags.Ephemeral });
  }
  if (action === "stats") {
    if (interaction.user.id !== second) return interaction.reply(private_("Bu panel sana ait değil. `Kayıtlarım` kullan."));
    return interaction.update(stats(interaction.guildId, second, first));
  }
}

client.on(Events.MessageCreate, message => handleMessage(message).catch(console.error));
client.on(Events.InteractionCreate, interaction => handleInteraction(interaction).catch(async error => {
  console.error(error);
  const text = "İşlem başarısız. Botun izinlerini ve rol sırasını kontrol et.";
  if (interaction.deferred) await interaction.editReply(text).catch(() => {});
  else if (!interaction.replied) await interaction.reply(private_(text)).catch(() => {});
}));
client.on(Events.Error, console.error);

client.login(cfg.token);
// Discord why03796
