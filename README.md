# webTP

Plugin de **Touch Portal** que mostra um painel de sons do [MyInstants](https://www.myinstants.com/pt/search/?name=meme) no tablet e **toca o áudio no computador**.

## Por que não abrir o site original no WebView?

O Touch Portal 4.3+ tem WebView e consegue abrir `https://www.myinstants.com`. O problema é que o clique acontece no aparelho: o som sairia no tablet/celular, não nas caixas do PC.

Este plugin sobe um painel local no PC. O WebView (ou o navegador) mostra a busca de memes; cada toque pede ao plugin para baixar o MP3 e reproduzir no computador.

## Requisitos

- Touch Portal 4.3 ou superior (WebView)
- [Node.js](https://nodejs.org) 18+ no PC (LTS)
- Celular/tablet na **mesma rede Wi-Fi** que o PC
- Windows, macOS ou Linux. No Windows o player usa o MediaPlayer do sistema. No macOS usa `afplay`. No Linux precisa de `ffplay`, `mpg123`, `paplay` ou VLC

## Instalação

1. Instale o Node.js e feche o Touch Portal.
2. Gere o pacote:

```bash
npm install
npm run pack
```

3. Importe `dist/webTP.tpp` em **Touch Portal → Plug-ins**.
4. Abra o Touch Portal de novo e confira se **WebTP MyInstants** está ativo.

Para testar o painel sem o Touch Portal:

```bash
npm start
```

Abra `http://127.0.0.1:17321/` no navegador do PC. O clique já deve tocar no computador.

## Uso no Touch Portal

1. Crie uma página e adicione um **WebView** ocupando a grade.
2. No campo URL do WebView, cole o valor do state **URL do painel (rede local)**  
   (`com.webtp.myinstants.state.boardUrl`), no formato `http://SEU_IP:17321/`.
3. Se o aparelho bloquear `http`, nas opções do WebView do app móvel permita conteúdo inseguro / HTTP.
4. Opcional: um botão com a ação nativa **Set / Load Webview Url** usando esse mesmo state, caso o IP mude.
5. Ação extra do plugin: **Abrir painel no computador** (útil para teste) e **Tocar primeiro resultado**.

A busca inicial padrão é `meme`, igual à página [myinstants.com/pt/search/?name=meme](https://www.myinstants.com/pt/search/?name=meme). Dá para mudar em **Settings → Plug-ins → WebTP MyInstants**.

## Firewall

Libere a porta **17321** (ou a que você configurar) na rede local. O servidor escuta em `0.0.0.0` para o tablet alcançar o PC.

## Desenvolvimento

```bash
npm test
npm start
```

O plugin fala com o Touch Portal em `127.0.0.1:12136` e serve o painel HTTP na porta configurada. Os MP3 só são aceitos se vierem de `https://www.myinstants.com/media/sounds/`.

## Aviso

Os áudios pertencem aos autores e ao MyInstants. Este projeto só faz uma busca pública e reproduz o arquivo no PC, como um controle remoto.
