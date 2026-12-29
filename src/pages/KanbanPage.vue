<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { discard, enqueue, readBoard } from '../services/boardDb.js';
import { session } from '../services/secureApi.js';
import { syncBoard } from '../services/syncBoard.js';
import { isStatusConflict } from '../services/statusConflict.js';

const props = defineProps({ owner: { type: String, required: true } });
const columns = [
  { id: 'todo', label: 'Нові' },
  { id: 'in_progress', label: 'У роботі' },
  { id: 'done', label: 'Виконано' },
];
const cards = ref([]);
const queue = ref([]);
const busy = ref(false);
const error = ref('');
const online = ref(navigator.onLine);
const pending = computed(() => new Map(queue.value.map(edit => [edit.taskId, edit])));
const problems = computed(() => queue.value.filter(edit => edit.issue));
const conflictCount = computed(() => queue.value.filter(isStatusConflict).length);
const shown = computed(() => cards.value.map(card => {
  const edit = pending.value.get(card.id);
  return edit && !edit.issue ? { ...card, status: edit.status } : card;
}));
const label = status => columns.find(column => column.id === status)?.label ?? status;

async function refresh() {
  ({ cards: cards.value, pending: queue.value } = await readBoard(props.owner));
}
async function synchronize() {
  if (busy.value || !online.value) return;
  const token = session.get();
  if (!token) return;
  busy.value = true;
  error.value = '';
  try {
    await syncBoard(props.owner, token);
    await refresh();
  } catch (e) {
    error.value = e.status ? e.message : 'Немає зв’язку. Зміни залишаються в черзі.';
    await refresh().catch(() => {});
  } finally {
    busy.value = false;
  }
}
async function move(card, status) {
  if (status === card.status || busy.value || pending.value.has(card.id)) return;
  busy.value = true;
  try {
    await enqueue(props.owner, card, status);
    await refresh();
  } catch {
    error.value = 'Не вдалося записати зміну в IndexedDB.';
  } finally {
    busy.value = false;
  }
  await synchronize();
}
async function resolve(edit) {
  try {
    await discard(props.owner, edit);
    await refresh();
  } catch {
    error.value = 'Не вдалося оновити чергу.';
  }
}
function connection() {
  online.value = navigator.onLine;
  if (online.value) void synchronize();
}
onMounted(async () => {
  window.addEventListener('online', connection);
  window.addEventListener('offline', connection);
  try {
    await refresh();
    await synchronize();
  } catch {
    error.value = 'Не вдалося відкрити IndexedDB.';
  }
});
onUnmounted(() => {
  window.removeEventListener('online', connection);
  window.removeEventListener('offline', connection);
});
</script>

<template>
  <section class="board-panel">
    <h1>Kanban-дошка</h1>
    <div class="board-summary" aria-live="polite">
      <span>{{ online ? 'Онлайн' : 'Офлайн' }}</span>
      <strong>У черзі: {{ queue.length }}</strong>
      <strong>Конфліктів: {{ conflictCount }}</strong>
      <button class="button button-outline" :disabled="busy || !online" @click="synchronize">
        Синхронізувати
      </button>
    </div>
    <p v-if="error" role="status">{{ error }}</p>
    <article v-for="edit in problems" :key="edit.operation" class="board-issue">
      <strong>{{ edit.title }}</strong>
      <p>{{ edit.issue }} Ваш вибір: {{ label(edit.status) }}.</p>
      <button class="button button-outline" :disabled="busy" @click="resolve(edit)">
        {{ shown.some(card => card.id === edit.taskId) ? 'Прийняти стан сервера' : 'Прибрати намір' }}
      </button>
    </article>
    <div class="board-columns">
      <section v-for="column in columns" :key="column.id" class="board-column" :aria-label="column.label">
        <h2>{{ column.label }}</h2>
        <article v-for="card in shown.filter(row => row.status === column.id)" :key="card.id" class="board-card">
          <h3>{{ card.title }}</h3>
          <p>Версія: {{ card.status_version }} <span v-if="pending.has(card.id) && !pending.get(card.id).issue">· Очікує</span></p>
          <label>Статус
            <select :value="card.status" :disabled="busy || pending.has(card.id)" @change="move(card, $event.target.value)">
              <option v-for="option in columns" :key="option.id" :value="option.id">{{ option.label }}</option>
            </select>
          </label>
        </article>
      </section>
    </div>
  </section>
</template>

<style scoped>
.board-panel { max-width: 72rem; margin: auto; padding: 1rem; }
.board-summary { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
.board-summary button, .board-issue button { width: auto; padding-inline: .75rem; }
.board-columns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .75rem; margin-top: 1rem; }
.board-column { border: 1px solid var(--f7-list-border-color, #aaa); border-radius: .6rem; padding: .75rem; min-height: 8rem; }
.board-column h2 { margin-top: 0; font-size: 1rem; }
.board-card, .board-issue { background: var(--f7-card-bg-color, #fff); border-radius: .5rem; padding: .65rem; margin-top: .5rem; }
.board-card h3 { margin: 0; overflow-wrap: anywhere; }
.board-card select { display: block; width: 100%; }
.board-issue { border: 1px solid #bf790d; }
@media (max-width: 680px) { .board-columns { grid-template-columns: 1fr; } }
</style>
