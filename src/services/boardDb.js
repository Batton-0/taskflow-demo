import { openDB } from 'idb';

let database;
function openBoard() {
  database ??= openDB('taskflow-board-v12', 1, {
    upgrade(db) {
      db.createObjectStore('snapshots');
      db.createObjectStore('outbox', { keyPath: ['owner', 'taskId'] })
        .createIndex('byOwner', 'owner');
    },
  }).catch(error => {
    database = undefined;
    throw error;
  });
  return database;
}

export async function readBoard(owner) {
  const db = await openBoard();
  const tx = db.transaction(['snapshots', 'outbox']);
  const [cards, pending] = await Promise.all([
    tx.objectStore('snapshots').get(owner),
    tx.objectStore('outbox').index('byOwner').getAll(owner),
    tx.done,
  ]);
  return { cards: cards ?? [], pending };
}

export async function enqueue(owner, card, status) {
  const db = await openBoard();
  await db.add('outbox', {
    owner,
    taskId: card.id,
    operation: crypto.randomUUID(),
    title: card.title,
    status,
    version: card.status_version,
  });
}

export async function settle(owner, decisions, cards) {
  const db = await openBoard();
  const tx = db.transaction(['snapshots', 'outbox'], 'readwrite');
  const done = tx.done;
  const outbox = tx.objectStore('outbox');
  try {
    await tx.objectStore('snapshots').put(cards, owner);
    for (const { edit, issue, issueStatus } of decisions) {
      const key = [owner, edit.taskId];
      const current = await outbox.get(key);
      if (current?.operation !== edit.operation) continue;
      if (issue) await outbox.put({ ...current, issue, issueStatus });
      else await outbox.delete(key);
    }
    await done;
  } catch (error) {
    try { tx.abort(); } catch { /* Transaction has already ended. */ }
    await done.catch(() => {});
    throw error;
  }
}

export async function discard(owner, edit) {
  const db = await openBoard();
  const tx = db.transaction('outbox', 'readwrite');
  const key = [owner, edit.taskId];
  const current = await tx.store.get(key);
  if (current?.operation === edit.operation) await tx.store.delete(key);
  await tx.done;
}
