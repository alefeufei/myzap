# MyZap

Aplicativo desktop para Windows inspirado no [Franz](https://github.com/meetfranz/franz), construído com **Electron 35** e `WebContentsView` para executar **WhatsApp**, **Discord** e **Telegram** em instâncias isoladas.

## Recursos

- **Sessões isoladas por instância**: cada instância usa sua própria partição (`persist:instance-<id>`), permitindo múltiplas contas simultâneas (ex: WhatsApp Pessoal + WhatsApp Trabalho, múltiplos Discords ou Telegrams).
- **Contagem de mensagens não lidas**: badges individuais na barra lateral e contador no título da janela e bandeja do sistema.
- **Integração com Windows**: ícone na bandeja do sistema (System Tray), opção de minimizar/fechar para a bandeja, abertura de links externos no navegador padrão e inicialização automática opcional.
- **Atalhos rápidos**: `Ctrl+1` a `Ctrl+9` para alternar entre as instâncias ativas.
- **Tema claro/escuro**: segue o tema do Windows automaticamente ou pode ser definido manualmente nas configurações.

## Como executar

```bash
npm install
npm start
```

## Gerar instalador Windows (.exe)

```bash
npm run build
```

O instalador NSIS será gerado na pasta `dist/`.
