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

const app = express();
const PORT = process.env.PORT || 10000;
app.get('/', (_req, res) => res.status(200).send('TOLUWA BUSINESS BOT is running!'));
app.get('/health', (_req, res) => res.status(200).json({
  status: 'ok', bot: config.BOT_NAME, business: config.BUSINESS_NAME
}));
app.listen(PORT, '0.0.0.0', () => console.log(`Web server running on port ${PORT}`));

const logger = pino({ level: 'silent' });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let reconnectTimer = null;
let isStarting = false;

const appreciationMessages = [
  '❤️ Thank you so much for patronizing TOLUWALASE! We truly appreciate your trust and support. We look forward to doing more business with you. 🤝',
  '🙏 Your patronage means a lot to us! Thank you for choosing LAGOS LIFE VIRTUAL CURRENCY. We value your business and hope to serve you again soon. 💵',
  '🤝 Thank you for doing business with us! Your support keeps us going. We appreciate you and look forward to many more successful deals together. ❤️',
  '✨ We sincerely appreciate your patronage. Thank you for trusting TOLUWALASE with your deal. Your satisfaction is important to us. Stay blessed! 🙌',
  '💛 Big thanks for your business! We do not take your trust for granted. Thank you for choosing us — more smooth and successful deals ahead! 🤝',
  '🥰 Thank you for your continued support and patronage. It is always a pleasure doing business with you. We hope to welcome you back soon!'
];

function chooseRandom(items) {
  return items[Math.floor(Math.random() * items.length)];
}

async function handleMessage(sock, message) {
  if (!message.message || message.key.fromMe) return;
  const jid = message.key.remoteJid;
  if (!jid || jid === 'status@broadcast') return;

  const content = message.message.conversation ||
    message.message.extendedTextMessage?.text ||
    message.message.imageMessage?.caption ||
    message.message.videoMessage?.caption || '';
  const text = content.trim();
  if (!text.startsWith(config.PREFIX)) return;

  const [rawCommand] = text.slice(config.PREFIX.length).trim().split(/\s+/);
  const command = (rawCommand || '').toLowerCase();

  try {
    if (command === 'active') {
      await sock.sendMessage(jid, {
        text: `🤝 *TOLUWALASE IS ACTIVE!*\n\nWe are officially available for deals and transactions!\n\n💵 *${config.BUSINESS_NAME}*\n🔥 Ready to receive your deals.\n\nBuy in bulk, grow bigger!\n📩 Send your enquiries and let's do business.\n\n— *${config.BOT_NAME}*`
      }, { quoted: message });
      return;
    }

    if (command === 'appreciate') {
      await sock.sendMessage(jid, {
        text: `${chooseRandom(appreciationMessages)}\n\n— *TOLUWALASE* 🤝`
      }, { quoted: message });
      return;
    }

    if (command === 'saleprice') {
      const imagePath = path.join(__dirname, 'assets', 'saleprice.jpg');
      if (!fs.existsSync(imagePath)) {
        await sock.sendMessage(jid, { text: '⚠️ The sale-price image is missing. Please contact the bot owner.' }, { quoted: message });
        return;
      }
      const image = fs.readFileSync(imagePath);
      await sock.sendMessage(jid, {
        image,
        caption: `💵 *TOLUWALASE — OFFICIAL SALE PRICE LIST*\n\n🤝 *${config.BUSINESS_NAME}*\n\nBuy in Bulk, Grow Bigger!\n\n📌 Check the attached image for exact-price and discount buyer rates, purchase quantities and customer bonuses.\n\n✅ Trusted Business | Professional Service\n📩 Send your enquiries to TOLUWALASE.`
      }, { quoted: message });
      return;
    }
  } catch (error) {
    console.error(`Command .${command} failed:`, error.message);
    try {
      await sock.sendMessage(jid, { text: 'Sorry, that command could not be completed. Please try again.' }, { quoted: message });
    } catch (_) {}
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
      for (const message of messages) await handleMessage(sock, message);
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

    sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
      if (connection === 'open') {
        console.log('✅ TOLUWA BUSINESS BOT connected to WhatsApp.');
        isStarting = false;
      }
      if (connection === 'close') {
        isStarting = false;
        const statusCode = lastDisconnect?.error?.output?.statusCode;
        console.log('WhatsApp connection closed. Status:', statusCode || 'unknown');
        if (statusCode !== DisconnectReason.loggedOut && !reconnectTimer) {
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            startBot();
          }, 5000);
        } else if (statusCode === DisconnectReason.loggedOut) {
          console.error('WhatsApp logged out. Clear the session and pair again.');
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
