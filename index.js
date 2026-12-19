const express = require('express');
const pino = require('pino');
const fs = require('fs');
const path = require('path');

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers
} = require('@whiskeysockets/baileys');

const config = require('./config');
const handleExtraCommand = require('./extras');

const app = express();
const PORT = process.env.PORT || 10000;

app.get('/', (_req, res) => {
  res.status(200).send('TOLUWA BUSINESS BOT is running!');
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    bot: config.BOT_NAME,
    business: config.BUSINESS_NAME
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Web server running on port ${PORT}`);
});

const logger = pino({ level: 'warn' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let reconnectTimer = null;
let isStarting = false;

// Public/private access mode
const modeFile = require('path').join(__dirname, 'data', 'bot-mode.json');
let botMode = 'public';

try {
  if (fs.existsSync(modeFile)) {
    const saved = JSON.parse(fs.readFileSync(modeFile, 'utf8')).mode;
    if (saved === 'private' || saved === 'public') botMode = saved;
  }
} catch (error) {
  console.error('Could not load bot mode:', error.message);
}

function saveBotMode() {
  try {
    fs.mkdirSync(require('path').dirname(modeFile), { recursive: true });
    fs.writeFileSync(modeFile, JSON.stringify({ mode: botMode }, null, 2));
  } catch (error) {
    console.error('Could not save bot mode:', error.message);
  }
}

function normalizeNumber(value) {
  let number = String(value || '').split('@')[0].split(':')[0].replace(/\\D/g, '');
  if (number.startsWith('0')) number = '234' + number.slice(1);
  return number;
}

function isOwnerMessage(message, jid) {
  if (message.key?.fromMe) return true;

  const owner = normalizeNumber(config.OWNER_NUMBER);
  if (!owner) return false;

  const senders = [
    jid,
    message.key?.participant,
    message.key?.participantAlt,
    message.key?.remoteJidAlt
  ].map(normalizeNumber).filter(Boolean);

  return senders.includes(owner);
}

const appreciationMessages = [
  '❤️ Thank you so much for patronizing TOLUWALASE! We truly appreciate your trust and support.',
  '🙏 Your patronage means a lot to us! Thank you for choosing LAGOS LIFE VIRTUAL CURRENCY.',
  '🤝 Thank you for doing business with us! Your support keeps us going.',
  '✨ We sincerely appreciate your patronage and thank you for trusting TOLUWALASE.',
  '💛 Big thanks for your business! We do not take your trust for granted.',
  '🥰 Thank you for your continued support. It is always a pleasure doing business with you.'
];

function chooseRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

// Unwrap WhatsApp message containers.
function unwrapMessage(message) {
  let content = message || {};

  while (content) {
    if (content.ephemeralMessage?.message) {
      content = content.ephemeralMessage.message;
    } else if (content.viewOnceMessage?.message) {
      content = content.viewOnceMessage.message;
    } else if (content.viewOnceMessageV2?.message) {
      content = content.viewOnceMessageV2.message;
    } else if (content.viewOnceMessageV2Extension?.message) {
      content = content.viewOnceMessageV2Extension.message;
    } else if (content.documentWithCaptionMessage?.message) {
      content = content.documentWithCaptionMessage.message;
    } else {
      break;
    }
  }

  return content || {};
}

function getMessageText(message) {
  const content = unwrapMessage(message.message);

  return (
    content.conversation ||
    content.extendedTextMessage?.text ||
    content.imageMessage?.caption ||
    content.videoMessage?.caption ||
    content.documentMessage?.caption ||
    content.buttonsResponseMessage?.selectedButtonId ||
    content.listResponseMessage?.singleSelectReply?.selectedRowId ||
    content.templateButtonReplyMessage?.selectedId ||
    ''
  ).trim();
}

async function handleMessage(sock, message) {
  if (!message || !message.message) return;

  const jid = message.key?.remoteJid;

  if (!jid || jid === 'status@broadcast') return;

  // Do not ignore fromMe: this allows commands from the linked phone.
  const text = getMessageText(message);

  if (!text || !text.startsWith(config.PREFIX)) return;

  const commandText = text.slice(config.PREFIX.length).trim();
  const [rawCommand, ...args] = commandText.split(/\s+/);
  const command = (rawCommand || '').toLowerCase();

  if (!command) return;

  const isOwner = isOwnerMessage(message, jid);

  console.log(`Command received: .${command} | From: ${jid}`);

  try {
    if (command === 'private' || command === 'public') {
      if (!isOwner) {
        await sock.sendMessage(jid, {
          text: '⛔ Only the bot owner can change the bot access mode.'
        }, { quoted: message });
        return;
      }

      botMode = command;
      saveBotMode();

      await sock.sendMessage(jid, {
        text: command === 'private'
          ? '🔒 *PRIVATE MODE ACTIVATED*\\n\\nOnly the bot owner can use TOLUWA BUSINESS BOT commands now.'
          : '🔓 *PUBLIC MODE ACTIVATED*\\n\\nEveryone can use TOLUWA BUSINESS BOT commands again.'
      }, { quoted: message });
      return;
    }

    if (botMode === 'private' && !isOwner) {
      await sock.sendMessage(jid, {
        text: '🔒 TOLUWA BUSINESS BOT is currently in private mode. Only the owner can use its commands.'
      }, { quoted: message });
      return;
    }
    if (command === 'menu') {
      await sock.sendMessage(jid, {
        text: "╭━━━〔 🤖 TOLUWA BUSINESS BOT 〕━━━╮\n💵 LAGOS LIFE VIRTUAL CURRENCY\n\n📌 BUSINESS COMMANDS\n.menu — View all commands\n.active — Business availability\n.appreciate — Customer appreciation\n.saleprice — View sale price list\n\n👥 GROUP MANAGEMENT\n.lockgrp — Lock group\n.unlockgrp — Unlock group\n.tagall — Mention all members\n.tagadmins — Mention group admins\n\n🎮 GAMES & ENTERTAINMENT\n.truth — Truth question\n.dare — Dare challenge\n.riddle — Solve a riddle\n.quiz — General knowledge quiz\n.mathquiz — Maths challenge\n.answer — Submit your answer\n.guess — Guess a number\n.coinflip — Flip a coin\n.dice — Roll a dice\n.tictactoe — Play Tic-Tac-Toe\n.ttt — Make your game move\n.wouldyourather — Choose between two options\n\n━━━━━━━━━━━━━━━━━━━━\n🤝 Trusted Business | Professional Service\n🔥 Buy in Bulk, Grow Bigger!"
      }, { quoted: message });
      return;
    }

    if (command === 'active') {
      await sock.sendMessage(jid, {
        text:
          `🤝 *TOLUWALASE IS ACTIVE!*\n\n` +
          `We are officially available for deals and transactions!\n\n` +
          `💵 *${config.BUSINESS_NAME}*\n` +
          `🔥 Ready to receive your deals.\n\n` +
          `Buy in bulk, grow bigger!\n` +
          `📩 Send your enquiries and let's do business.\n\n` +
          `— *${config.BOT_NAME}*`
      }, { quoted: message });

      return;
    }

    if (command === 'appreciate') {
      await sock.sendMessage(jid, {
        text:
          `${chooseRandom(appreciationMessages)}\n\n` +
          `📣 Please refer us to your family and friends.\n\n` +
          `🤝 You can also add us to any of your active WhatsApp groups. We'll really appreciate your support!\n\n` +
          `💵 *${config.BUSINESS_NAME}*\n` +
          `🔥 Buy in Bulk, Grow Bigger!\n\n` +
          `— *TOLUWALASE* ❤️`
      }, { quoted: message });
      return;
    }

    if (command === 'saleprice') {
      const imagePath = path.join(__dirname, 'assets', 'saleprice.jpg');

      if (!fs.existsSync(imagePath)) {
        console.error('Sale-price image not found:', imagePath);

        await sock.sendMessage(jid, {
          text: '⚠️ The sale-price image is missing. Please contact the bot owner.'
        }, { quoted: message });

        return;
      }

      const image = fs.readFileSync(imagePath);

      await sock.sendMessage(jid, {
        image,
        caption:
          `💵 *TOLUWALASE — OFFICIAL SALE PRICE LIST*\n\n` +
          `🤝 *${config.BUSINESS_NAME}*\n\n` +
          `Buy in Bulk, Grow Bigger!\n\n` +
          `📌 Check the attached image for exact prices, discount buyer rates, purchase quantities and customer bonuses.\n\n` +
          `✅ Trusted Business | Professional Service\n` +
          `📩 Send your enquiries to TOLUWALASE.`
      }, { quoted: message });

      return;
    }

    const extraHandled = await handleExtraCommand({
      sock, message, jid, command, args
    });

    if (extraHandled) return;

    await sock.sendMessage(jid, {
      text: `❌ Unknown command: .${command}\n\nSend *.menu* to see all available commands.`
    }, { quoted: message });

  } catch (error) {
    console.error(`Command .${command} failed:`, error);

    try {
      await sock.sendMessage(jid, {
        text: '⚠️ Sorry, that command could not be completed. Please try again.'
      }, { quoted: message });
    } catch (sendError) {
      console.error('Could not send error reply:', sendError.message);
    }
  }
}

async function startBot() {
  if (isStarting) return;

  isStarting = true;

  try {
    const { state, saveCreds } = await useMultiFileAuthState('./session');

    const sock = makeWASocket({
      auth: state,
      logger,
      printQRInTerminal: false,
      browser: Browsers.ubuntu('Chrome'),
      markOnlineOnConnect: false,
      syncFullHistory: false
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const message of messages) {
        try {
          await handleMessage(sock, message);
        } catch (error) {
          console.error('Message handler error:', error);
        }
      }
    });

    let pairingRequested = false;

    if (!state.creds.registered && config.PAIRING_NUMBER) {
      setTimeout(async () => {
        if (state.creds.registered || pairingRequested) return;

        pairingRequested = true;

        try {
          const code = await sock.requestPairingCode(config.PAIRING_NUMBER);

          console.log('\n========================================');
          console.log('TOLUWA BUSINESS BOT PAIRING CODE:', code);
          console.log('Enter this code in WhatsApp > Linked devices.');
          console.log('========================================\n');

        } catch (error) {
          pairingRequested = false;
          console.error('Pairing code request failed:', error.message);
        }
      }, 5000);

    } else if (!state.creds.registered) {
      console.log('Set PAIRING_NUMBER in Render Environment to receive a pairing code.');
    }


    sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
      if (connection === 'connecting') {
        console.log('Connecting to WhatsApp...');
      }

      if (connection === 'open') {
        console.log('WhatsApp connection opened successfully.');
        isStarting = false;
      }

      if (connection === 'close') {
        isStarting = false;

        const disconnectError = lastDisconnect?.error;
        const statusCode = disconnectError?.output?.statusCode;

        console.error('========== WHATSAPP DISCONNECTED ==========');
        console.error('Status code:', statusCode ?? 'unknown');
        console.error('Disconnect reason:', disconnectError?.message || 'No error message supplied');

        if (disconnectError?.stack) {
          console.error('Error stack:', disconnectError.stack);
        }

        if (disconnectError) {
          console.error('Full disconnect error:', disconnectError);
        }

        console.error('============================================');

        if (statusCode === DisconnectReason.loggedOut) {
          console.error('WhatsApp logged out. Manual re-pairing may be required.');
          return;
        }

        if (!reconnectTimer) {
          console.log('Reconnecting to WhatsApp in 5 seconds...');

          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            startBot();
          }, 5000);
        }
      }
    });

  } catch (error) {
    isStarting = false;
    console.error('Bot startup error:', error);

    if (!reconnectTimer) {
      reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        startBot();
      }, 10000);
    }
  }
}

console.log(`Starting ${config.BOT_NAME}...`);
startBot();
