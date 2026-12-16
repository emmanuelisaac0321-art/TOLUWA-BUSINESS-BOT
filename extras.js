const handleGameCommand = require('./games');

function cleanId(id) {
  return String(id || '').replace(/:\d+@/, '@');
}

function participantIds(participant) {
  return [participant.id, participant.lid, participant.phoneNumber]
    .filter(Boolean)
    .map(cleanId);
}

async function handleExtraCommand({ sock, message, jid, command, args }) {
  const groupCommands = ['lockgrp', 'unlockgrp', 'tagall', 'tagadmins'];

  if (groupCommands.includes(command)) {
    if (!jid.endsWith('@g.us')) {
      await sock.sendMessage(jid, {
        text: '❌ This command can only be used in a WhatsApp group.'
      }, { quoted: message });
      return true;
    }

    const metadata = await sock.groupMetadata(jid);
    const participants = metadata.participants || [];

    const senderIds = [
      message.key.participant,
      message.key.participantAlt,
      ...(message.key.fromMe && sock.user?.id ? [sock.user.id] : [])
    ].filter(Boolean).map(cleanId);

    const sender = participants.find(p =>
      participantIds(p).some(id => senderIds.includes(id))
    );

    const senderIsAdmin = Boolean(sender?.admin);

    if (!senderIsAdmin) {
      await sock.sendMessage(jid, {
        text: '⛔ Only group admins can use this command.'
      }, { quoted: message });
      return true;
    }

    const botIds = [
      sock.user?.id,
      sock.user?.lid
    ].filter(Boolean).map(cleanId);

    const bot = participants.find(p =>
      participantIds(p).some(id => botIds.includes(id))
    );

    const botIsAdmin = Boolean(bot?.admin);

    if (command === 'lockgrp' || command === 'unlockgrp') {
      if (!botIsAdmin) {
        await sock.sendMessage(jid, {
          text: '⚠️ Please make TOLUWA BUSINESS BOT a group admin first.'
        }, { quoted: message });
        return true;
      }

      await sock.groupSettingUpdate(
        jid,
        command === 'lockgrp' ? 'announcement' : 'not_announcement'
      );

      await sock.sendMessage(jid, {
        text: command === 'lockgrp'
          ? '🔒 *GROUP LOCKED!*\n\nOnly group admins can now send messages.'
          : '🔓 *GROUP UNLOCKED!*\n\nAll members can now send messages.'
      }, { quoted: message });

      return true;
    }

    const selected = command === 'tagadmins'
      ? participants.filter(p => p.admin)
      : participants;

    const mentions = [...new Set(
      selected.flatMap(participantIds)
    )];

    const mentionText = selected.map(p => {
      const id = participantIds(p)[0];
      return id ? `@${id.split('@')[0]}` : '';
    }).filter(Boolean).join(' ');

    if (!mentions.length) {
      await sock.sendMessage(jid, {
        text: 'No members were found to mention.'
      }, { quoted: message });
      return true;
    }

    await sock.sendMessage(jid, {
      text: command === 'tagadmins'
        ? `📢 *ATTENTION ADMINS!*\n\n${mentionText}`
        : `📢 *EVERYONE'S ATTENTION PLEASE!*\n\n${mentionText}`,
      mentions
    }, { quoted: message });

    return true;
  }

  return handleGameCommand({ sock, message, jid, command, args });
}

module.exports = handleExtraCommand;
