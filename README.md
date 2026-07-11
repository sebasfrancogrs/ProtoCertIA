# Protokimica QA — Automatización de Certificados de Calidad

Plataforma que **extrae con IA** los datos de certificados de calidad de proveedores (PDF/imagen escaneada), los **contrasta** contra la lista de productos Protokimica y **genera** automáticamente el certificado interno en formato estándar (AP-F-06), listo para firma.

Reduce el proceso manual de ~20–30 min por certificado a segundos.

## Stack

- **Frontend:** React + Vite + Tailwind
- **Backend:** Node.js + Express
- **IA:** OpenRouter / Claude / OpenAI (visión) — configurable
- **OCR de PDF:** conversión PDF→imagen (`pdf-to-img`)
- **Persistencia:** Supabase (Postgres + Storage)
- **Generación PDF:** PDFKit

## Requisitos previos

- Node.js 18+
- Una cuenta de [Supabase](https://supabase.com) (gratis)
- Una API key de [OpenRouter](https://openrouter.ai) (tiene modelos gratuitos)

## Instalación

```bash
# 1. Clonar
git clone <URL-DEL-REPO>
cd hackaton

# 2. Instalar dependencias
cd backend && npm install
cd ../frontend && npm install
```

## Configuración

### 1. Base de datos (Supabase)
En el SQL Editor de tu proyecto Supabase, ejecuta el contenido de [`supabase_setup.sql`](./supabase_setup.sql).
Esto crea la tabla `certificates`, el bucket de Storage y las políticas de acceso.

### 2. Variables de entorno
Copia la plantilla y rellena tus claves:

```bash
cd backend
cp .env.example .env
```

Edita `backend/.env`:
- `OPENROUTER_API_KEY` — tu key de OpenRouter
- `SUPABASE_URL` — URL de tu proyecto Supabase
- `SUPABASE_ANON_KEY` — la *publishable / anon key* de Supabase

> ⚠️ El archivo `.env` está en `.gitignore` y **nunca** debe subirse al repositorio.

## Ejecutar

**Terminal 1 — Backend:**
```bash
cd backend
npm start          # http://localhost:3001
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev        # http://localhost:5173
```

Abre **http://localhost:5173**

## Flujo de uso

1. **Subir** el PDF del proveedor (arrastrar o clic)
2. La IA **extrae** producto, proveedor, lote, fechas y todos los parámetros de análisis
3. El sistema **sugiere coincidencias** de la lista de productos Protokimica — seleccionas la correcta
4. **Revisas/corriges** los datos en el formulario
5. **Generas** el certificado interno en PDF (formato AP-F-06)
6. Queda **guardado** en Supabase con historial y búsqueda

## Cambiar el modelo de IA

En `backend/.env`, activa **solo uno** (`true`):

```env
OPENROUTER_ENABLED=true    # OpenRouter (recomendado)
CLAUDE_ENABLED=false       # Claude (Anthropic)
OPENAI_ENABLED=false       # OpenAI GPT-4o
OLLAMA_ENABLED=false       # Ollama local
```

Y el modelo concreto, p. ej.:
```env
OPENROUTER_MODEL=google/gemini-2.5-flash   # estable, ~$0.001/certificado
# OPENROUTER_MODEL=nvidia/nemotron-nano-12b-v2-vl:free   # gratis, menos estable
```

## Caché de extracción (desarrollo)

Para no gastar tokens al iterar, el backend cachea la última extracción IA por PDF:

```env
EXTRACT_CACHE=true    # reutiliza extracciones (0 tokens) — desarrollo
EXTRACT_CACHE=false   # siempre escanea con IA — demo/producción
```

El botón **🔄 Re-escanear con IA** en la pantalla de revisión fuerza un escaneo fresco ignorando la caché.

## Estructura

```
backend/
  routes/        # extract, generate, certs (API)
  services/      # aiExtractor, productMatcher, pdfGenerator, pdfToImage, supabase, extractCache
frontend/
  src/pages/     # Upload, Review, Dashboard
  src/components/ # ParamsTable
supabase_setup.sql
```

## Notas

- La lista de productos para el matching se lee de `LISTA PRODUCTOS PROTOKIMICA - Hoja 1.csv`.
- Los certificados PDF de prueba **no** se incluyen en el repo (datos reales de proveedores). Usa los tuyos.
