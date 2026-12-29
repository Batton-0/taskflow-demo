<script setup>
import { onMounted, onUnmounted, ref } from 'vue';
import { useAuthStore } from './stores/auth.js';
import AuthPage from './pages/AuthPage.vue';
import SecureWorkspace from './pages/SecureWorkspace.vue';
import KanbanPage from './pages/KanbanPage.vue';
const auth = useAuthStore();
const error = ref('');
const workspace = ref(false);
const unauthorized = () => { workspace.value = false; auth.reset(); };
async function restore() {
  error.value = '';
  auth.ready = false;
  try { await auth.restore(); }
  catch (e) { error.value = e.message; }
}
async function logout() {
  try {
    await auth.logout();
    workspace.value = false;
  } catch {
    error.value = 'Для виходу потрібен зв’язок із сервером.';
  }
}
onMounted(() => {
  window.addEventListener('taskflow:unauthorized', unauthorized);
  void restore();
});
onUnmounted(() => window.removeEventListener('taskflow:unauthorized', unauthorized));
</script>
<template>
  <f7-app name="TaskFlow" theme="auto">
    <f7-view main>
      <f7-page>
        <f7-navbar title="TaskFlow" />
        <f7-block v-if="!auth.ready">Перевірка сесії…</f7-block>
        <f7-block v-else-if="error && !auth.authenticated">
          <p>Сесію не перевірено. Під’єднайтеся до мережі.</p>
          <f7-button @click="restore">Повторити</f7-button>
        </f7-block>
        <template v-else-if="auth.authenticated">
          <f7-block>
            <f7-button @click="workspace = !workspace">{{ workspace ? 'До дошки' : 'Завдання і проєкти' }}</f7-button>
            <f7-button v-if="!workspace" @click="logout">Вийти</f7-button>
            <p v-if="error" role="alert">{{ error }}</p>
          </f7-block>
          <SecureWorkspace v-if="workspace" :key="auth.user.id" />
          <KanbanPage v-else :key="auth.user.id" :owner="auth.user.id" />
        </template>
        <AuthPage v-else />
      </f7-page>
    </f7-view>
  </f7-app>
</template>
