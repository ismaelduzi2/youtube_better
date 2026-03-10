# YouTube Better

Extensão Chrome que transforma o YouTube em uma experiência intencional. Você escolhe o que assiste — sem algoritmo, sem armadilhas de atenção.

## Funcionalidades

- **Homepage limpa**: remove o feed de recomendações algorítmicas
- **Dashboard curado**: exibe os últimos vídeos dos canais que você escolheu (via RSS, sem API key)
- **Página de vídeo limpa**: remove sidebar de sugestões e end-screen cards
- **Bloqueio de Shorts**: redireciona `/shorts/*` para o player normal
- **Desativa autoplay**: você decide o próximo vídeo
- **Popup de controles**: toggles rápidos para cada funcionalidade
- **Grupos de canais**: organize canais em categorias (Programação, Música, etc.)
- **Import/Export**: backup das suas configurações em JSON

## Instalação (modo desenvolvedor)

1. Clone ou baixe este repositório
2. Instale as dependências: `npm install`
3. Faça o build: `npm run build`
4. Abra o Chrome e vá em `chrome://extensions`
5. Ative o **Modo desenvolvedor** (canto superior direito)
6. Clique em **Carregar sem compactação** e selecione a pasta `dist/`

## Desenvolvimento

```bash
npm install        # instalar dependências
npm run build      # build de produção
npm run dev        # build em modo watch (rebuild automático)
npm run type-check # verificar tipos TypeScript sem compilar
```

Após cada alteração com `npm run dev`, recarregue a extensão em `chrome://extensions` clicando no ícone de refresh.

## Estrutura do projeto

```
src/
  content/
    styles.css          # CSS injetado no document_start (esconde elementos)
    content.ts          # Content script principal (detecta navegação SPA)
    modules/
      homepage.ts       # Dashboard curado na homepage
      watch.ts          # Modificações na página de vídeo
      shorts-blocker.ts # Redirecionamento de Shorts
  popup/
    popup.html/ts/css   # Popup com toggles rápidos
  options/
    options.html/ts/css # Página de configurações (gerenciar canais)
  background/
    service-worker.ts   # Service worker (intercepta Shorts, gerencia RSS cache)
  shared/
    types.ts            # Tipos TypeScript compartilhados
    storage.ts          # Wrapper do Chrome Storage API
    rss.ts              # Parser de RSS feeds do YouTube
icons/                  # Ícones da extensão (gerados em build)
dist/                   # Build final (carregar no Chrome)
```

## Como adicionar canais

1. Clique no ícone da extensão → **Gerenciar canais**
2. Cole a URL do canal (formatos aceitos):
   - `https://www.youtube.com/@NomeDoCanal`
   - `https://www.youtube.com/channel/UCxxxxxxxxxxxxxxx`
   - Apenas o handle: `@NomeDoCanal`
   - Apenas o channel ID: `UCxxxxxxxxxxxxxxx`
3. Clique em **Adicionar**

Os vídeos são buscados via RSS público do YouTube (sem necessidade de API key) e cacheados por 15 minutos.

## Tecnologias

- TypeScript
- Vite 5
- Chrome Extension Manifest V3
- Chrome Storage API
- YouTube RSS Feeds
