import HomePage from './pages/HomePage.vue';
import TasksPage from './pages/TasksPage.vue';
import AboutPage from './pages/AboutPage.vue';

import ServerDataPage from './pages/ServerDataPage.vue';

export default [
  { path: '/server-data/', component: ServerDataPage },
  { path: '/', component: HomePage },
  { path: '/tasks/', component: TasksPage },
  { path: '/about/', component: AboutPage },
];
