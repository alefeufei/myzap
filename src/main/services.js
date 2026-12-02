/**
 * Built-in service definitions for MyZap.
 * Each service defines its default URL, brand color, allowed auth/app hosts,
 * and how unread message counts are extracted from the page title.
 */

const SERVICES = {
  whatsapp: {
    id: 'whatsapp',
    name: 'WhatsApp',
    url: 'https://web.whatsapp.com/',
    color: '#25D366',
    description: 'WhatsApp Web — Mensagens e chamadas no navegador',
    internalHosts: ['web.whatsapp.com', 'whatsapp.com'],
    parseUnreadCount(title) {
      // Matches "(3) WhatsApp" or "(12) WhatsApp"
      const match = /^\((\d+)\)/.exec(title || '');
      return match ? parseInt(match[1], 10) : 0;
    },
  },
  discord: {
    id: 'discord',
    name: 'Discord',
    url: 'https://discord.com/app',
    color: '#5865F2',
    description: 'Discord — Servidores, voz e mensagens diretas',
    internalHosts: [
      'discord.com',
      'discordapp.com',
      'ptb.discord.com',
      'canary.discord.com',
      'accounts.google.com',
    ],
    parseUnreadCount(title) {
      // Matches "(3) Discord" or "• Discord" (mention/unread dot)
      const numMatch = /^\((\d+)\)/.exec(title || '');
      if (numMatch) return parseInt(numMatch[1], 10);
      if (/^[•*]/.test(title || '')) return 1;
      return 0;
    },
  },
  telegram: {
    id: 'telegram',
    name: 'Telegram',
    url: 'https://web.telegram.org/k/',
    color: '#2AABEE',
    description: 'Telegram Web — Rápido e sincronizado na nuvem',
    internalHosts: ['web.telegram.org', 'telegram.org', 'oauth.telegram.org'],
    parseUnreadCount(title) {
      // Matches "(3) Telegram" or "3 messages — Telegram" or "1 unread message"
      const parenMatch = /^\((\d+)\)/.exec(title || '');
      if (parenMatch) return parseInt(parenMatch[1], 10);
      const msgMatch = /(\d+)\s+(?:unread\s+)?messages?/i.exec(title || '');
      return msgMatch ? parseInt(msgMatch[1], 10) : 0;
    },
  },
};

function getServiceDefinition(serviceType) {
  return SERVICES[serviceType] || null;
}

function getAllServices() {
  return Object.values(SERVICES);
}

module.exports = {
  SERVICES,
  getServiceDefinition,
  getAllServices,
};
