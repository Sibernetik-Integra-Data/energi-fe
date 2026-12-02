import ChatView from './view.vue'

// Chat penuh (W02 tanpa panel konteks dulu); panel samping W03 dibuka dari header.
export default {
  routes: [
    { path: '/chat', name: 'Chat', component: ChatView },
    { path: '/chat/moderasi', name: 'ChatModeration', component: ChatView },
    { path: '/chat/:id', name: 'ChatRoom', component: ChatView }
  ]
}
