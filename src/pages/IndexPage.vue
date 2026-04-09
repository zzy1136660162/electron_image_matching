<template>
  <div class="app" @keydown="handleKeydown" tabindex="0" ref="appRef">
    <header class="titlebar">
      <div class="title-left">
        <button class="tool-btn primary">
          <svg class="icon"><use href="#i-edit"></use></svg>
          <span class="tool-label">编辑</span>
        </button>
        <button class="icon-btn" title="撤销">
          <svg class="icon"><use href="#i-undo"></use></svg>
        </button>
        <button class="icon-btn" title="旋转">
          <svg class="icon"><use href="#i-rotate"></use></svg>
        </button>
        <button class="icon-btn" title="删除">
          <svg class="icon"><use href="#i-delete"></use></svg>
        </button>
        <button class="icon-btn" title="打印">
          <svg class="icon"><use href="#i-print"></use></svg>
        </button>
        <button class="icon-btn" title="分享">
          <svg class="icon"><use href="#i-share"></use></svg>
        </button>
        <button class="icon-btn" title="幻灯片">
          <svg class="icon"><use href="#i-play"></use></svg>
        </button>
        <button class="icon-btn" title="更多">
          <svg class="icon"><use href="#i-more"></use></svg>
        </button>
      </div>

      <div class="filename">{{ currentFile?.targetName || '无匹配图片' }}</div>

      <div class="title-right">
        <button class="icon-btn" title="照片">
          <svg class="icon tiny-icon"><use href="#i-gallery"></use></svg>
        </button>
        <button class="icon-btn" title="文件夹">
          <svg class="icon tiny-icon"><use href="#i-folder"></use></svg>
        </button>
        <button class="icon-btn" title="云同步">
          <svg class="icon tiny-icon"><use href="#i-cloud"></use></svg>
        </button>

        <div class="separator"></div>

        <div class="window-controls">
          <button class="win-btn" title="最小化" @click="minimize">
            <svg class="icon tiny-icon"><use href="#i-min"></use></svg>
          </button>
          <button class="win-btn" title="最大化" @click="maximize">
            <svg class="icon tiny-icon"><use href="#i-max"></use></svg>
          </button>
          <button class="win-btn close" title="关闭" @click="close">
            <svg class="icon tiny-icon"><use href="#i-close"></use></svg>
          </button>
        </div>
      </div>
    </header>

    <div class="frame-shadow-top"></div>

    <main class="viewer">
      <div v-if="loading" class="loading-state">
        <div class="loading-spinner"></div>
        <div class="loading-text">
          {{ progressPhase === 'index' ? '正在构建索引...' : '正在匹配图片...' }}
        </div>
        <div class="loading-progress">{{ progressCurrent }} / {{ progressTotal }}</div>
      </div>

      <div v-else-if="matchedFiles.length === 0" class="empty-state">
        <div class="empty-text">未找到匹配的图片</div>
      </div>

      <div v-else class="stage">
        <div class="photo-content" :style="{ transform: `scale(${zoom / 100})` }">
          <img v-if="currentFile" :src="getFileUrl(currentFile.originalPath)" alt="" />
        </div>

        <button
          v-if="matchedFiles.length > 1"
          class="nav-btn nav-prev"
          @click="prevImage"
          :disabled="currentIndex <= 0"
        >
          <svg class="icon"><use href="#i-arrow-left"></use></svg>
        </button>
        <button
          v-if="matchedFiles.length > 1"
          class="nav-btn nav-next"
          @click="nextImage"
          :disabled="currentIndex >= matchedFiles.length - 1"
        >
          <svg class="icon"><use href="#i-arrow-right"></use></svg>
        </button>
      </div>
    </main>

    <div class="frame-shadow-bottom"></div>

    <footer class="statusbar">
      <div class="status-left">
        <button class="ghost-btn" title="胶片视图">
          <svg class="icon"><use href="#i-film"></use></svg>
        </button>
        <button class="ghost-btn" title="收藏">
          <svg class="icon"><use href="#i-heart"></use></svg>
        </button>
        <button class="ghost-btn" title="信息" @click="showInfo = !showInfo">
          <svg class="icon"><use href="#i-info"></use></svg>
        </button>
        <button class="ghost-btn" title="复制">
          <svg class="icon"><use href="#i-copy"></use></svg>
        </button>

        <div class="meta">
          <span>{{ currentIndex + 1 }} / {{ matchedFiles.length }}</span>
        </div>
      </div>

      <div class="status-center">
        <button class="float-btn" title="更多">
          <svg class="icon"><use href="#i-more"></use></svg>
        </button>
      </div>

      <div class="status-right">
        <span v-if="currentFile" class="target-name">{{ currentFile.originalName }}</span>
        <div class="separator"></div>
        <button class="ghost-btn" @click="adjustZoom(-10)" title="缩小">
          <svg class="icon"><use href="#i-zoom-out"></use></svg>
        </button>

        <div class="zoom-pill">
          <span class="percent">{{ zoom }}%</span>
        </div>

        <div class="zoom-slider-wrap">
          <input
            type="range"
            min="25"
            max="300"
            :value="zoom"
            @input="setZoom(($event.target as HTMLInputElement).value)"
          />
        </div>

        <button class="ghost-btn" @click="adjustZoom(10)" title="放大">
          <svg class="icon"><use href="#i-zoom-in"></use></svg>
        </button>

        <button class="ghost-btn" @click="resetZoom" title="重置缩放">
          <svg class="icon"><use href="#i-focus"></use></svg>
        </button>
      </div>
    </footer>

    <q-dialog v-model="showInfo">
      <q-card class="info-card">
        <q-card-section>
          <div class="info-title">图片信息</div>
        </q-card-section>
        <q-separator />
        <q-card-section v-if="currentFile">
          <div class="info-row">
            <span class="info-label">原始文件名：</span>{{ currentFile.originalName }}
          </div>
          <div class="info-row">
            <span class="info-label">待匹配文件名：</span>{{ currentFile.targetName }}
          </div>
          <div class="info-row"><span class="info-label">MD5：</span>{{ currentFile.hash }}</div>
        </q-card-section>
      </q-card>
    </q-dialog>
  </div>

  <svg width="0" height="0" style="position: absolute; opacity: 0; pointer-events: none">
    <symbol id="i-edit" viewBox="0 0 24 24">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
    </symbol>
    <symbol id="i-undo" viewBox="0 0 24 24">
      <path d="M9 14 4 9l5-5" />
      <path d="M20 20a8 8 0 0 0-8-8H4" />
    </symbol>
    <symbol id="i-rotate" viewBox="0 0 24 24">
      <path d="M21 2v6h-6" />
      <path d="M20.5 13a8.5 8.5 0 1 1-2.5-6" />
    </symbol>
    <symbol id="i-delete" viewBox="0 0 24 24">
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v6M14 11v6" />
    </symbol>
    <symbol id="i-print" viewBox="0 0 24 24">
      <path d="M6 9V4h12v5" />
      <path d="M6 18h12v-6H6z" />
      <path d="M6 14H5a2 2 0 0 1-2-2v-1a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v1a2 2 0 0 1-2 2h-1" />
    </symbol>
    <symbol id="i-share" viewBox="0 0 24 24">
      <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
      <path d="M12 16V3" />
      <path d="m7 8 5-5 5 5" />
    </symbol>
    <symbol id="i-play" viewBox="0 0 24 24">
      <path d="m8 5 11 7-11 7z" />
    </symbol>
    <symbol id="i-more" viewBox="0 0 24 24">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </symbol>
    <symbol id="i-gallery" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m8 13 2.5-2.5a1 1 0 0 1 1.4 0L15 13.6" />
      <path d="m13 12 1.5-1.5a1 1 0 0 1 1.4 0L19 13.6" />
      <circle cx="9" cy="9" r="1.2" />
    </symbol>
    <symbol id="i-folder" viewBox="0 0 24 24">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </symbol>
    <symbol id="i-cloud" viewBox="0 0 24 24">
      <path d="M18 18H7a4 4 0 1 1 .6-7.95A5.5 5.5 0 0 1 18.2 9 3.5 3.5 0 1 1 18 18Z" />
    </symbol>
    <symbol id="i-min" viewBox="0 0 24 24">
      <path d="M5 12h14" />
    </symbol>
    <symbol id="i-max" viewBox="0 0 24 24">
      <rect x="5" y="5" width="14" height="14" />
    </symbol>
    <symbol id="i-close" viewBox="0 0 24 24">
      <path d="M6 6l12 12M18 6 6 18" />
    </symbol>
    <symbol id="i-film" viewBox="0 0 24 24">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4" />
    </symbol>
    <symbol id="i-heart" viewBox="0 0 24 24">
      <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10Z" />
    </symbol>
    <symbol id="i-info" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6" />
      <path d="M12 7h.01" />
    </symbol>
    <symbol id="i-copy" viewBox="0 0 24 24">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <rect x="4" y="4" width="11" height="11" rx="2" />
    </symbol>
    <symbol id="i-focus" viewBox="0 0 24 24">
      <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />
    </symbol>
    <symbol id="i-zoom-out" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="7" />
      <path d="M8 11h6" />
      <path d="m20 20-4.2-4.2" />
    </symbol>
    <symbol id="i-zoom-in" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="7" />
      <path d="M8 11h6M11 8v6" />
      <path d="m20 20-4.2-4.2" />
    </symbol>
    <symbol id="i-dropdown" viewBox="0 0 24 24">
      <path d="m6 9 6 6 6-6" />
    </symbol>
    <symbol id="i-arrow-left" viewBox="0 0 24 24">
      <path d="m15 18-6-6 6-6" />
    </symbol>
    <symbol id="i-arrow-right" viewBox="0 0 24 24">
      <path d="m9 18 6-6-6-6" />
    </symbol>
  </svg>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';

interface MatchedFileInfo {
  targetName: string;
  targetPath: string;
  originalName: string;
  originalPath: string;
  hash: string;
}

const form = ref({
  originalDir: 'D:\\原始图片',
  targetDir: '',
  outputDir: 'D:\\输出图片',
});

const loading = ref(true);
const progress = ref(false);
const progressPhase = ref<'index' | 'match'>('index');
const progressCurrent = ref(0);
const progressTotal = ref(0);

const matchedFiles = ref<MatchedFileInfo[]>([]);
const currentIndex = ref(0);
const zoom = ref(100);
const showInfo = ref(false);
const appRef = ref<HTMLElement | null>(null);

const currentFile = computed(() => {
  if (matchedFiles.value.length === 0) return null;
  return matchedFiles.value[currentIndex.value];
});

function getFileUrl(filePath: string): string {
  return `file:///${filePath.replace(/\\/g, '/')}`;
}

function minimize() {
  window.electronAPI.minimizeWindow();
}

function maximize() {
  window.electronAPI.maximizeWindow();
}

function close() {
  window.electronAPI.closeWindow();
}

function prevImage() {
  if (currentIndex.value > 0) {
    currentIndex.value--;
  }
}

function nextImage() {
  if (currentIndex.value < matchedFiles.value.length - 1) {
    currentIndex.value++;
  }
}

function setZoom(value: string) {
  zoom.value = Math.max(25, Math.min(300, Number(value)));
}

function adjustZoom(delta: number) {
  setZoom(String(zoom.value + delta));
}

function resetZoom() {
  zoom.value = 100;
}

function handleKeydown(e: KeyboardEvent) {
  switch (e.key) {
    case 'ArrowLeft':
      prevImage();
      break;
    case 'ArrowRight':
      nextImage();
      break;
    case '+':
    case '=':
      adjustZoom(10);
      break;
    case '-':
      adjustZoom(-10);
      break;
    case '0':
      resetZoom();
      break;
    case 'Escape':
      close();
      break;
  }
}

async function runMatch() {
  loading.value = true;
  progress.value = true;
  progressPhase.value = 'index';
  progressCurrent.value = 0;
  progressTotal.value = 0;

  window.electronAPI.onProgress((data) => {
    progressPhase.value = data.phase as 'index' | 'match';
    progressCurrent.value = data.current;
    progressTotal.value = data.total;
  });

  try {
    const res = await window.electronAPI.runMatch({
      originalDir: form.value.originalDir,
      targetDir: form.value.targetDir,
      outputDir: form.value.outputDir,
    });

    if (res.ok && res.matchedFiles) {
      matchedFiles.value = [...res.matchedFiles].sort((a, b) => {
        const numA = Number(a.targetName.split('.')[0]) || 0;
        const numB = Number(b.targetName.split('.')[0]) || 0;
        return numA - numB;
      });
      currentIndex.value = 0;
    }
  } catch {
    // ignore error
  } finally {
    loading.value = false;
    progress.value = false;
    window.electronAPI.removeProgressListener();
  }
}

onMounted(async () => {
  window.electronAPI.removeProgressListener();
  // const config = await window.electronAPI.getConfig();
  // if (config.targetDir) {
  //   form.value.targetDir = config.targetDir;
  // } else {
  form.value.targetDir = await window.electronAPI.getDefaultTargetDir();
  // }
  void runMatch();
  appRef.value?.focus();
});

onUnmounted(() => {
  window.electronAPI.removeProgressListener();
});
</script>

<style>
:root {
  --bg: #0f1418;
  --bg-deep: #0b1014;
  --panel: rgba(15, 21, 25, 0.92);
  --panel-soft: rgba(255, 255, 255, 0.06);
  --line: rgba(255, 255, 255, 0.08);
  --text: #f3f5f7;
  --text-soft: rgba(255, 255, 255, 0.72);
  --text-dim: rgba(255, 255, 255, 0.48);
  --accent: #3fb3ff;
  --accent-hover: #5bc0ff;
  --shadow: 0 12px 30px rgba(0, 0, 0, 0.35);
  --radius: 12px;
  --titlebar-h: 54px;
  --statusbar-h: 56px;
}
</style>

<style scoped>
html,
body {
  width: 100%;
  height: 100%;
  margin: 0;
  overflow: hidden;
  font-family: 'Segoe UI', 'Microsoft YaHei', Arial, sans-serif;
  background:
    radial-gradient(circle at 50% 20%, rgba(45, 88, 122, 0.18), transparent 35%),
    linear-gradient(180deg, #12181d 0%, #0d1115 100%);
  color: var(--text);
  user-select: none;
}

* {
  box-sizing: border-box;
}

.app {
  width: 100%;
  height: 100vh;
  position: relative;
  background:
    linear-gradient(
      90deg,
      rgba(23, 34, 45, 0.18),
      transparent 10%,
      transparent 90%,
      rgba(23, 34, 45, 0.18)
    ),
    linear-gradient(180deg, rgba(255, 255, 255, 0.02), rgba(255, 255, 255, 0));
  color: var(--text);
  user-select: none;
  outline: none;
}

.titlebar {
  height: var(--titlebar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 6px 0 6px;
  position: relative;
  z-index: 20;
  background: linear-gradient(180deg, rgba(16, 22, 28, 0.94), rgba(16, 22, 28, 0.82));
  border-bottom: 1px solid rgba(255, 255, 255, 0.03);
  -webkit-app-region: drag;
  user-select: none;
}

.tool-btn,
.icon-btn,
.win-btn,
.ghost-btn {
  -webkit-app-region: no-drag;
}

.title-left,
.title-right {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 420px;
}

.title-right {
  justify-content: flex-end;
}

.filename {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  top: 0;
  height: 100%;
  display: flex;
  align-items: center;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.92);
  letter-spacing: 0.2px;
  pointer-events: none;
}

.tool-btn,
.icon-btn,
.win-btn {
  height: 34px;
  min-width: 34px;
  border: 0;
  outline: none;
  background: transparent;
  color: var(--text);
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition:
    background 0.2s ease,
    transform 0.2s ease,
    opacity 0.2s ease;
  opacity: 0.96;
}

.tool-btn:hover,
.icon-btn:hover,
.win-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.tool-btn:active,
.icon-btn:active,
.win-btn:active {
  transform: translateY(1px);
}

.tool-btn.primary {
  height: 36px;
  padding: 0 16px;
  background: var(--accent);
  color: #fff;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 600;
  box-shadow: 0 8px 18px rgba(63, 179, 255, 0.28);
}

.tool-btn.primary:hover {
  background: var(--accent-hover);
}

.icon {
  width: 18px;
  height: 18px;
  display: block;
  fill: none;
  stroke: white;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tiny-icon {
  width: 16px;
  height: 16px;
}

.tool-label {
  font-size: 14px;
}

.separator {
  width: 1px;
  height: 18px;
  background: rgba(255, 255, 255, 0.08);
  margin: 0 2px;
}

.window-controls {
  display: flex;
  align-items: center;
  margin-left: 8px;
}

.win-btn {
  width: 42px;
  height: 32px;
  border-radius: 6px;
  color: rgba(255, 255, 255, 0.78);
}

.win-btn.close:hover {
  background: #e81123;
  color: #fff;
}

.viewer {
  position: absolute;
  inset: var(--titlebar-h) 0 var(--statusbar-h) 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background-color: #0d1115;
  /* background:
    radial-gradient(circle at 50% 45%, rgba(44, 79, 101, 0.14), transparent 32%),
    linear-gradient(
      90deg,
      rgba(21, 33, 44, 0.22),
      transparent 8%,
      transparent 92%,
      rgba(21, 33, 44, 0.22)
    ); */
}

.loading-state,
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}

.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(255, 255, 255, 0.1);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.loading-text,
.empty-text {
  color: var(--text-soft);
  font-size: 14px;
}

.loading-progress {
  color: var(--text-dim);
  font-size: 12px;
}

.stage {
  width: min(90%, 90vw);
  height: min(80%, 80vh);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background: #0d1115;
  box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.04);
  overflow: hidden;
}

.photo-content {
  width: 100%;
  height: 100%;
  transform-origin: center center;
  transition: transform 0.15s linear;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-content img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(26, 33, 39, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.88);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow: var(--shadow);
  backdrop-filter: blur(8px);
  transition: background 0.2s ease;
}

.nav-btn:hover:not(:disabled) {
  background: rgba(37, 47, 56, 0.95);
}

.nav-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.nav-prev {
  left: 16px;
}

.nav-next {
  right: 16px;
}

.frame-shadow-top,
.frame-shadow-bottom {
  position: absolute;
  left: 0;
  right: 0;
  pointer-events: none;
  z-index: 5;
}

.frame-shadow-top {
  top: var(--titlebar-h);
  height: 90px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.14), transparent);
}

.frame-shadow-bottom {
  bottom: var(--statusbar-h);
  height: 80px;
  background: linear-gradient(0deg, rgba(0, 0, 0, 0.2), transparent);
}

.statusbar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: var(--statusbar-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 10px;
  z-index: 20;
  background: linear-gradient(180deg, rgba(11, 16, 20, 0.88), rgba(11, 16, 20, 0.98));
  border-top: 1px solid rgba(255, 255, 255, 0.03);
}

.status-left,
.status-center,
.status-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.status-left {
  min-width: 460px;
}

.status-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  gap: 18px;
}

.status-right {
  min-width: 420px;
  justify-content: flex-end;
}

.target-name {
  font-size: 13px;
  color: rgba(255, 255, 255, 0.88);
  padding: 0 12px;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.ghost-btn {
  width: 34px;
  height: 34px;
  border: none;
  outline: none;
  background: transparent;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.78);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s ease;
}

.ghost-btn:hover {
  background: rgba(255, 255, 255, 0.08);
}

.meta {
  display: flex;
  align-items: center;
  gap: 14px;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.58);
  margin-left: 6px;
  letter-spacing: 0.2px;
}

.float-btn {
  width: 38px;
  height: 38px;
  border: 1px solid rgba(255, 255, 255, 0.06);
  border-radius: 999px;
  background: rgba(26, 33, 39, 0.82);
  color: rgba(255, 255, 255, 0.88);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    background 0.2s ease;
  backdrop-filter: blur(8px);
}

.float-btn:hover {
  background: rgba(37, 47, 56, 0.95);
  transform: translateY(-1px);
}

.zoom-pill {
  height: 34px;
  border-radius: 10px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(255, 255, 255, 0.88);
  font-size: 13px;
  border: 1px solid rgba(255, 255, 255, 0.04);
}

.zoom-slider-wrap {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 0 2px 0 4px;
}

input[type='range'] {
  -webkit-appearance: none;
  appearance: none;
  width: 152px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.18);
  outline: none;
  cursor: pointer;
}

input[type='range']::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #eaf6ff;
  border: 2px solid rgba(34, 44, 52, 0.95);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}

input[type='range']::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #eaf6ff;
  border: 2px solid rgba(34, 44, 52, 0.95);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.28);
}

.percent {
  min-width: 46px;
  text-align: center;
  font-size: 13px;
  color: rgba(255, 255, 255, 0.9);
}

.info-card {
  background: #1a1a1a;
  color: #fff;
  min-width: 320px;
}

.info-title {
  font-size: 16px;
  font-weight: 600;
}

.info-row {
  margin-bottom: 12px;
  font-size: 14px;
}

.info-label {
  color: rgba(255, 255, 255, 0.6);
}

.hint {
  position: absolute;
  right: 18px;
  top: calc(var(--titlebar-h) + 18px);
  font-size: 12px;
  color: rgba(255, 255, 255, 0.36);
  background: rgba(255, 255, 255, 0.04);
  padding: 6px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.05);
  backdrop-filter: blur(8px);
}

@media (max-width: 1300px) {
  .title-left,
  .title-right,
  .status-left,
  .status-right {
    min-width: auto;
  }

  .stage {
    width: min(1039px, 82vw);
  }

  input[type='range'] {
    width: 110px;
  }
}
</style>
