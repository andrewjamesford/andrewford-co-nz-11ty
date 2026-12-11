# Andrew Ford's Personal Blog

[![CI](https://github.com/andrewjamesford/andrewford-co-nz-11ty/actions/workflows/ci.yml/badge.svg)](https://github.com/andrewjamesford/andrewford-co-nz-11ty/actions/workflows/ci.yml)

A modern, fast personal blog built with [11ty](https://www.11ty.dev/) featuring AI-powered chat functionality, dynamic content integration, and comprehensive testing.

## 🚀 Features

- **Static Site Generation** with 11ty for lightning-fast performance
- **AI-Powered Chatbot** using RAG (Retrieval-Augmented Generation) with OpenAI
- **Dynamic Content Integration** with ListenBrainz and YouTube APIs
- **Modern Development Stack** with Docker, Node.js 20+, and automated testing
- **SEO Optimized** with structured data, meta tags, and performance optimization
- **Responsive Design** with modern CSS and image optimization
- **Automated Testing** with Playwright for E2E testing and CI/CD

## 🏗️ Architecture

### Frontend (Static Site)

- **11ty**: Static site generator with Nunjucks templates
- **Content Management**: Markdown files with frontmatter
- **Image Processing**: Automated WebP/AVIF conversion with multiple sizes
- **Styling**: Custom CSS with responsive design

### Backend (API Server)

- **Express.js**: REST API server for dynamic functionality
- **Vector Search**: FAISS-based vector store for content search
- **External APIs**: ListenBrainz music data, YouTube video feeds
- **AI Integration**: OpenAI GPT for chatbot responses

### Infrastructure

- **Docker**: Containerized deployment with docker-compose
- **Coolify**: Self-hosted deployment platform
- **CI/CD**: GitHub Actions for automated testing
- **Monitoring**: Winston logging with structured logs

## 🛠️ Getting Started

### Prerequisites

- **Node.js 20+** (required)
- **npm** (comes with Node.js)
- **Docker** (optional, for containerized development)

### Quick Start

1. **Clone the repository**

   ```bash
   git clone https://github.com/andrewjamesford/andrewford-co-nz-11ty.git
   cd andrewford-co-nz-11ty
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Set up environment variables**

   ```bash
   cp .env.example .env
   # Edit .env with your API keys (see Environment Variables section)
   ```

4. **Start development server**

   ```bash
   npm run dev
   ```

   This starts both the 11ty site and API server:
   - **Website**: http://localhost:8080
   - **API**: http://localhost:3080
   - Local dev CORS allows the website on `http://localhost:8080` to call the API on `http://localhost:3080`

### Development Commands

```bash
# Start development with live reload
npm run dev

# Start only the 11ty UI server
# Note: chatbot and music widgets will fail unless the API server is also running on localhost:3080
npm run dev:ui

# Build static site only
npm run build

# Start API server only
npm run api:dev

# Run tests
npm test                    # Quick E2E tests
npm run test:all           # Essential E2E tests
npm run test:e2e           # Full Playwright test suite

# Code quality
npm run prettier           # Format code
npm run markdownlint       # Lint markdown files

# Docker development
npm run docker:dev         # Start with docker-compose
npm run docker:build       # Build production containers
```

## 🔧 Environment Variables

Create a `.env` file in the root directory:

```env
# Site Configuration
SITE_URL=http://localhost:8080
API_URL=http://localhost:3080

# AI Chatbot (Required for chat functionality)
OPENAI_API_KEY=your_openai_api_key_here
OPENROUTER_API_KEY=your_openrouter_key_here
OPENROUTER_MODEL=openai/gpt-4

# External APIs (Optional - for dynamic content)
LISTENBRAINZ_USERNAME=indysonic
YOUTUBE_API_KEY=your_youtube_api_key_here
YOUTUBE_CHANNEL_ID=your_youtube_channel_id_here

# CORS Configuration (Production)
ALLOWED_ORIGINS=["https://andrewford.co.nz"]
```

### API Key Setup

**OpenAI API Key** (Required for chatbot):

1. Visit [OpenAI Platform](https://platform.openai.com/api-keys)
2. Create an account and generate an API key
3. Add to `.env` as `OPENAI_API_KEY`

**ListenBrainz** (Optional - for the "Last listening to" widget):

1. Create an account at [ListenBrainz](https://listenbrainz.org/)
2. Connect Spotify under Settings, Connect services
3. Add your username to `.env` as `LISTENBRAINZ_USERNAME` (defaults to `indysonic`)

No API key is needed. Album art comes from the Cover Art Archive when ListenBrainz has matched the release, otherwise from Spotify's public oEmbed endpoint.

**YouTube API Key** (Optional - for video integration):

1. Visit [Google Cloud Console](https://console.cloud.google.com/)
2. Enable YouTube Data API v3
3. Create credentials and get API key
4. Add to `.env` as `YOUTUBE_API_KEY`

## 📁 Project Structure

```
andrewford-co-nz-11ty/
├── _data/              # 11ty global data files
├── _includes/          # 11ty templates and layouts
│   ├── layouts/        # Page layouts (base, article, home)
│   └── components/     # Reusable template components
├── api/                # Express.js API server
│   ├── routes/         # API endpoint handlers
│   └── utils/          # Utilities (logging, vector search)
├── content/            # Markdown content files
├── public/             # Static assets (images, icons, robots.txt)
├── tests/              # Playwright E2E tests
│   └── e2e/            # End-to-end test suites
├── tools/              # Build and utility scripts
├── vector_store/       # AI chatbot knowledge base
├── _site/              # Generated static site (build output)
└── docs/               # Project documentation
```

## 🧪 Testing

The project includes comprehensive testing with Playwright:

```bash
# Run essential tests (CI-friendly)
npm test

# Run all E2E tests
npm run test:e2e

# Run tests with UI for debugging
npm run test:e2e:ui

# Run specific test file
npx playwright test tests/e2e/basic.spec.js
```

### Test Coverage

- **Basic functionality**: Page loading, navigation, SEO
- **Chatbot UI**: Interface interactions, validation
- **API endpoints**: Input validation, error handling
- **Accessibility**: ARIA compliance, keyboard navigation

## 🚢 Deployment

### Docker (Recommended)

```bash
# Build and run production containers
docker-compose up --build

# Or use npm scripts
npm run docker:prod
```

### Manual Deployment

```bash
# Build static site
npm run build

# Start API server
npm run api

# Serve static files with any web server
npm run serve  # or use nginx, apache, etc.
```

### Coolify Deployment

The project includes `coolify.yaml` for automated deployment on Coolify:

1. Connect your repository to Coolify
2. Set environment variables in Coolify dashboard
3. Deploy automatically on git push

The Docker build runs `npm run genvector:check` to compare the Markdown content,
embedding model and generator with the chatbot's vector-store snapshot. If they
changed, it regenerates the snapshot with OpenRouter before building the site;
an embedding error stops the deployment. BuildKit caches the generated snapshot
between builds when its cache is available. The first build with this check
regenerates the existing snapshot and incurs OpenRouter embedding charges.
Files marked `draft: true` or `permalink: false` are excluded from the index.

In Coolify, make `OPENROUTER_API_KEY` available during both build and runtime
and enable **Build secrets > Docker BuildKit secrets**. For a Compose deployment,
the supplied Compose files pass the key as a BuildKit secret. If using a custom
embedding model, set `OPENROUTER_EMBEDDING_MODEL` to the same value at build
and runtime. For local Docker builds, enable BuildKit and pass the key as a
secret, for example `docker build --secret id=OPENROUTER_API_KEY,env=OPENROUTER_API_KEY .`.
`npm run docker:build` loads the key from `.env` and passes it as a secret.
Export the key before running Docker Compose. Do not pass it as a build argument.

## 🔍 API Endpoints

### Chatbot

- `POST /api/chatrag` - AI chat with RAG search
  ```json
  {
    "question": "What does Andrew do professionally?"
  }
  ```

### Content APIs

- `GET /api/lastplayed` - Latest music from ListenBrainz
- `GET /api/latest-uploads` - Recent YouTube videos

### Health Check

- `GET /api/health` - API server status

## ✍️ Content Authoring

### Creating a New Article

Use the `article.sh` script to scaffold a new article:

```bash
bash article.sh
```

You will be prompted for:

- **Title** — the human-readable title (e.g. `Sweating the details`)
- **File title** — used as the folder name and slug (e.g. `sweating-the-details`)

The script creates `content/articles/<file-title>/index.md` with the frontmatter pre-filled and `draft: true`. Set `draft: false` when ready to publish.

Place any images for the article in the same folder as `index.md` before referencing them in shortcodes.

---

### Article Audio

Posts can opt in to an AI narrated audio version with frontmatter. The player renders near the top of the article only when `audio: true` and `audioSrc` are present.

```yaml
audio: true
audioSrc: /audio/posts/my-post-slug.mp3
audioDuration: 08:42
audioGeneratedAt: 2026-07-08
audioVoice: Andrew
audioDisclosure: AI narrated using Andrew's voice
audioDownload: true
```

Generated audio files are saved to `public/audio/posts/{slug}.mp3`, which publishes them at `/audio/posts/{slug}.mp3`.

Run the generator manually:

```bash
npm run audio:generate
```

Useful options:

```bash
npm run audio:generate -- --slug=my-post-slug
npm run audio:generate -- --provider=f5 --slug=my-post-slug --force
npm run audio:generate -- --force
npm run audio:generate -- --dry-run
```

The generator scans `content/articles/**/index.md` and `content/archive/**/index.md`, and processes only posts with `audio: true`. It extracts clean article text, removes code blocks, image shortcodes, promo includes, YouTube-only links, raw media markup, and footnote definitions, then hashes that clean text. The hash and selected provider are stored in `content/audio-manifest.json`; matching hashes with the same provider and an existing MP3 are skipped on later runs.

F5-TTS is the default provider. The integration expects:

- `ffmpeg`
- `ffprobe`
- the F5-TTS repo at `../../F5-TTS` from this project root, or `F5_TTS_DIR=/path/to/F5-TTS`
- `clone_voice.sh` configured with the desired `ref_clip.wav` and matching `REF_TEXT`
- the F5-TTS virtual environment installed as described by that repo

Optional F5-TTS environment variables:

```bash
F5_TTS_DIR=/Users/andrewford/Developer/Projects/F5-TTS
F5_TTS_MAX_CHARS=120
```

Set `audioProvider: tts-tools` in a post's frontmatter when that post should keep using the original provider. An explicit `--provider` command option overrides the post setting.

F5-TTS chunk WAVs are cached under `.cache/article-audio/{slug}/chunks`. If a native model failure interrupts an article, rerunning the command reuses completed chunks when the article text and chunk size are unchanged.

Each completed article is written to the manifest immediately. If a batch stops after an MP3 and frontmatter were published but before the manifest write, the next run recovers that entry when its cached clean text still matches the article.

The original TTS tools provider remains available with `--provider=tts-tools`. It expects:

- `uv`
- `ffmpeg`
- `ffprobe`
- the TTS repo at `../../tts-tools` from this project root, or `TTS_TOOLS_DIR=/path/to/tts-tools`

Optional environment variables:

```bash
TTS_TOOLS_DIR=/Users/andrewford/Developer/Projects/tts-tools
TTS_AUDIO_PROMPT_PATH=sample03.mp3
TTS_MAX_PARALLEL_CHUNKS=2
TTS_VOICE=Andrew
```

To explicitly regenerate audio with F5-TTS:

```bash
npm run audio:generate -- --provider=f5 --slug=zero-swift-to-app-store --force
```

The workflow is intentionally manual. It can be added later as a GitHub Actions `workflow_dispatch` job for controlled publishing, but it should not run automatically on every push because voice generation is slow and depends on local model assets.

---

### Image Shortcodes

All image shortcodes are relative to the current article's folder and output optimised AVIF/WebP/PNG at 320px, 720px, and 1024px widths.

#### `{% image %}` — inline responsive image

Renders a `<picture>` element with lazy loading. Use for images embedded within the flow of text.

```nunjucks
{% image "./my-photo.png", "Alt text describing the image" %}
```

Optional third argument overrides the default widths array:

```nunjucks
{% image "./my-photo.png", "Alt text", [320, 640] %}
```

#### `{% figure %}` — image with caption

Wraps the image in a `<figure>` element. The alt text is also used as the visible `<figcaption>`.

```nunjucks
{% figure "./my-photo.png", "Caption shown below the image" %}
```

Output structure:

```html
<figure class="figure">
  <picture>...</picture>
  <figcaption class="figure-caption">Caption shown below the image</figcaption>
</figure>
```

#### `{% heroImage %}` / `{% heroFigure %}` — above-the-fold images

Same as `image` and `figure` but uses `loading="eager"` and `fetchpriority="high"` for LCP optimisation. Use these for the first visible image on a page.

```nunjucks
{% heroFigure "./hero.png", "Hero image caption" %}
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests (`npm test`)
5. Commit changes (`git commit -m 'Add amazing feature'`)
6. Push to branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Development Workflow

- Follow the conventional commits format
- Ensure all tests pass before submitting PR
- Update documentation for new features
- Maintain code formatting with Prettier

## 📄 License

This project is licensed under the [GPL-3.0 License](LICENSE) - see the LICENSE file for details.

## 🆘 Support

- **Issues**: [GitHub Issues](https://github.com/andrewjamesford/andrewford-co-nz-11ty/issues)
- **Documentation**: Check the `/docs` folder for detailed guides
- **Blog**: Visit [andrewford.co.nz](https://andrewford.co.nz) for articles and updates

## 🏗️ Built With

- [11ty](https://www.11ty.dev/) - Static Site Generator
- [Express.js](https://expressjs.com/) - Backend API Framework
- [OpenAI](https://openai.com/) - AI-Powered Chat
- [FAISS](https://github.com/facebookresearch/faiss) - Vector Search
- [Playwright](https://playwright.dev/) - End-to-End Testing
- [Docker](https://www.docker.com/) - Containerization
- [Coolify](https://coolify.io/) - Deployment Platform
