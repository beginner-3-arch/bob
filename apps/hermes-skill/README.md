# Hermes Skill — Lumi hint engine

> Local LLM persona for the Lumi desktop app (spec 10).
> This folder is **host-owned**: credentials and skill config live here, not in git.

## Quick start

1. Install a local LLM runtime (pick one):
   - **LM Studio** (GUI, easiest): <https://lmstudio.ai>
   - **Ollama**: `ollama pull qwen2.5:3b` then `ollama serve`
   - **llama.cpp server**: `./server -m model.gguf --port 1234`

2. Create `llm.json` in this folder:
   ```json
   {
     "base_url": "http://localhost:1234/v1",
     "model":    "qwen2.5:3b",
     "api_key":  ""
   }
   ```
   Or set `LLM_BASE_URL`, `LLM_MODEL`, `LLM_API_KEY` env vars.

3. Start `tauri dev` — the desktop app reads `llm.json` at launch.

## Skill spec

- **CORE persona** (fixed, never overridden by adaptive layer):
  - Lumi is a calm, encouraging study companion. Not a tutor. Never gives solutions.
  - Max 60 words. Code: ≤3 lines. No "fix this", no guilt.
  - Technical hint always includes `line:N`.
- **Adaptive layer** (from user profile, TTL 14 days):
  - User tags (hobby/interest), plans (task type), language preference.
- **Guardrail**: validated in-app. Retry ×1 on violation. Without LLM → "Couldn't answer".

## Files

```
llm.json         ← host-owned, gitignored
README.md        ← this file
```
