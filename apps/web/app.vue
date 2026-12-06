<script setup lang="ts">
import { useFlow } from "~/composables/useFlow";
import { useI18n } from "~/composables/useI18n";
import { THEMES, styleLabel } from "~/composables/themes";
import type { StyleId } from "~/composables/types";

const { s, setQuery, search, chooseCandidate, setRange, setLang, setStyle, generate, startJob, next, back } = useFlow();
const { t, locale, setLocale } = useI18n();

const styles = Object.keys(THEMES) as StyleId[];
const theme = computed(() => THEMES[s.value.style]);
const busy = ref(false);

const statusLabel = (st: string) => {
  const map: Record<string, string> = { queued: t.value.queued, rendering: t.value.rendering, encoding: t.value.rendering, preparing: t.value.rendering, done: t.value.done, failed: t.value.failed, expired: t.value.failed };
  return map[st] ?? st;
};

const onSearch = async () => {
  busy.value = true;
  await search();
  busy.value = false;
};
const onGenerate = async () => {
  busy.value = true;
  await generate();
  busy.value = false;
  next();
};
const onStart = async () => {
  busy.value = true;
  await startJob();
  busy.value = false;
};
</script>

<template>
  <main class="wrap">
    <header class="top">
      <h1>{{ t.song }} → code</h1>
      <div class="lang-switch">
        <button :class="{ on: locale === 'id' }" @click="setLocale('id')">ID</button>
        <button :class="{ on: locale === 'en' }" @click="setLocale('en')">EN</button>
      </div>
    </header>

    <!-- Stepper -->
    <nav class="steps">
      <span :class="{ active: s.step === 1 }">{{ t.step }} 1 {{ t.of }} 3</span>
      <span :class="{ active: s.step === 2 }">{{ t.step }} 2 {{ t.of }} 3</span>
      <span :class="{ active: s.step === 3 }">{{ t.step }} 3 {{ t.of }} 3</span>
    </nav>

    <!-- Langkah 1: Isi -->
    <section v-if="s.step === 1" class="card">
      <input v-model="s.query" :placeholder="t.searchPlaceholder" @keyup.enter="onSearch" />
      <button :disabled="busy || !s.query" @click="onSearch">
        <Icon name="Search" :size="18" /> {{ t.search }}
      </button>

      <p v-if="s.error" class="error">{{ s.error }}</p>

      <!-- tawaran upload bila yt-dlp memblokir -->
      <div v-if="s.needsUpload" class="upload">
        {{ t.uploadAudio }}
        <input type="file" accept="audio/*" @change="s.audioFile = ($event.target as HTMLInputElement).files?.[0]" />
      </div>

      <ul v-if="s.search" class="results">
        <li v-for="(c, i) in s.search.candidates" :key="i" :class="{ chosen: s.chosen === c }" @click="chooseCandidate(i)">
          <strong>{{ c.title || s.query }}</strong>
          <span class="src">{{ c.source }} · {{ c.sync }}</span>
        </li>
      </ul>
      <p v-if="s.search && !s.search.candidates.length" class="muted">{{ t.noResult }}</p>

      <button v-if="s.chosen" class="primary" @click="next">{{ t.chooseRange }} →</button>
    </section>

    <!-- Langkah 2: Gaya -->
    <section v-else-if="s.step === 2" class="card">
      <div class="picker">
        <button v-for="st in styles" :key="st" :class="{ on: s.style === st }" @click="setStyle(st)">
          {{ styleLabel[st] }}
        </button>
      </div>

      <div class="lang2">
        <button :class="{ on: s.lang === 'typescript' }" @click="setLang('typescript')">TypeScript</button>
        <button :class="{ on: s.lang === 'python' }" @click="setLang('python')">Python</button>
      </div>

      <!-- pratinjau tema (CSS var) -->
      <div class="preview" :style="{ background: theme.bg, color: theme.text }">
        <div class="line"><span :style="{ color: theme.keyword }">const</span> lagu = <span :style="{ color: theme.func }">nyanyi</span>(<span :style="{ color: theme.string }">"halo"</span>)</div>
        <div class="cursor" :style="{ background: theme.bloom, boxShadow: `0 0 12px ${theme.bloom}` }" />
        <div class="err" :style="{ color: theme.error }">✗ Error</div>
      </div>

      <div class="nav">
        <button @click="back">←</button>
        <button class="primary" :disabled="busy" @click="onGenerate">{{ t.generate }} →</button>
      </div>
    </section>

    <!-- Langkah 3: Generate -->
    <section v-else class="card">
      <pre class="code">{{ (s.code?.lines ?? []).map((l) => "  ".repeat(l.indent) + l.code).join("\n") }}</pre>

      <button class="primary" :disabled="busy || !!s.job" @click="onStart">{{ t.generate }}</button>

      <div v-if="s.job" class="job">
        <div class="bar"><div class="fill" :style="{ width: Math.round(s.job.progress * 100) + '%' }" /></div>
        <p>{{ statusLabel(s.job.status) }} · {{ Math.round(s.job.progress * 100) }}% · ~{{ Math.round(s.job.etaSec) }}s · {{ t.step }} {{ s.job.queuePos }}</p>
        <p v-if="s.job.error" class="error">{{ s.job.error.message }}</p>
        <a v-if="s.job.status === 'done' && s.job.output" :href="`/api/proxy/render/${s.job.id}/download`">{{ t.download }}</a>
      </div>

      <div class="nav"><button @click="back">←</button></div>
    </section>
  </main>
</template>

<style>
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; background: #07090d; color: #e6e9ef; }
.wrap { max-width: 560px; margin: 0 auto; padding: 16px; }
.top { display: flex; justify-content: space-between; align-items: center; }
.top h1 { font-size: 18px; margin: 0; }
.lang-switch button, .picker button, .lang2 button { background: #141922; color: #aab2bf; border: 1px solid #232a36; border-radius: 8px; padding: 6px 10px; margin-left: 6px; }
.lang-switch button.on, .picker button.on, .lang2 button.on { color: #fff; border-color: #3a86c8; }
.steps { display: flex; gap: 12px; margin: 14px 0; font-size: 12px; color: #5c6370; }
.steps .active { color: #ffae42; }
.card { background: #0e1219; border: 1px solid #1b2130; border-radius: 14px; padding: 16px; }
input[type=text], input:not([type]) { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #232a36; background: #0b0e14; color: #e6e9ef; }
button { cursor: pointer; border-radius: 10px; border: 1px solid #232a36; background: #141922; color: #e6e9ef; padding: 10px 14px; }
button.primary { background: #3a86c8; border-color: #3a86c8; color: #fff; width: 100%; margin-top: 12px; }
button:disabled { opacity: 0.5; cursor: default; }
.results { list-style: none; padding: 0; margin: 12px 0; }
.results li { padding: 10px; border: 1px solid #1b2130; border-radius: 10px; margin-bottom: 8px; display: flex; justify-content: space-between; }
.results li.chosen { border-color: #ffae42; }
.src { color: #5c6370; font-size: 12px; }
.error { color: #ff6b3d; }
.muted { color: #5c6370; }
.upload { margin: 12px 0; }
.picker, .lang2 { display: flex; margin-bottom: 12px; flex-wrap: wrap; }
.preview { border-radius: 10px; padding: 14px; font-family: ui-monospace, monospace; position: relative; }
.preview .cursor { display: inline-block; width: 3px; height: 18px; vertical-align: middle; }
.preview .err { margin-top: 8px; }
.nav { display: flex; justify-content: space-between; margin-top: 12px; }
.code { background: #0b0e14; border: 1px solid #1b2130; border-radius: 10px; padding: 12px; overflow: auto; font-size: 13px; max-height: 240px; }
.bar { height: 8px; background: #141922; border-radius: 6px; overflow: hidden; }
.fill { height: 100%; background: #3a86c8; transition: width 0.4s; }
</style>