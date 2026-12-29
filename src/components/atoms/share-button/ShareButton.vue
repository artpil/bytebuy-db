<template>
  <div class="share-button" ref="wrapperRef">
    <button class="share-trigger" @click="toggleOpen" :aria-expanded="isOpen">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
      <span v-if="label">{{ label }}</span>
    </button>

    <Transition name="share-dropdown">
      <div v-if="isOpen" class="share-dropdown">
        <button v-for="opt in options" :key="opt.id" class="share-option" @click="handleShare(opt)">
          <span class="share-option__icon" v-html="opt.icon"></span>
          <span>{{ opt.label }}</span>
        </button>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps({
  url: { type: String, default: '' },       // если не передан — берём текущий location.href
  title: { type: String, required: true },
  description: { type: String, default: '' },
  image: { type: String, default: '' },      // используется соцсетями, которые принимают явный image-параметр (VK)
  label: { type: String, default: '' },      // текст рядом с иконкой, например "Share" — необязательно
})

const isOpen = ref(false)
const wrapperRef = ref(null)

const shareUrl = computed(() => props.url || (typeof window !== 'undefined' ? window.location.href : ''))

const ICONS = {
  facebook: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12Z"/></svg>',
  x: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18.9 2H22l-7.6 8.7L23.3 22H16.7l-5.2-6.8L5.6 22H2.4l8.1-9.3L1.5 2h6.8l4.7 6.2L18.9 2Zm-1.2 18h1.7L7.4 4H5.5l12.2 16Z"/></svg>',
  telegram: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M22 3 2.5 10.7c-1.3.5-1.3 1.3-.2 1.6l5 1.6 1.9 6c.2.6.4.8.9.8s.7-.2 1-.5l2.4-2.3 4.9 3.6c.9.5 1.5.2 1.8-.8L23.9 4c.4-1.3-.5-1.8-1.9-1Z"/></svg>',
  whatsapp: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2Zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.6.1-.2.2-.6.8-.8 1-.1.2-.3.2-.5.1-1.4-.7-2.3-1.2-3.2-2.8-.2-.4.2-.4.6-1.2.1-.1.1-.3 0-.4-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.9 2.3 1 2.5c.1.2 1.7 2.6 4.1 3.6.6.3 1 .4 1.4.5.6.2 1.1.2 1.5.1.5-.1 1.4-.6 1.6-1.1.2-.5.2-1 .1-1.1-.1-.1-.2-.1-.4-.2Z"/></svg>',
  vk: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M13.2 18.5S13.6 17.9 12.5 17.7C11.3 17.6 10.2 16.9 9 15.6c-1.9-2-2.6-4-2.6-4.4 0-.2.1-.4.5-.4H8.4c.4 0 .5.2.6.5.5 1.6 1.4 3 1.8 3 .3 0 .4-.2.4-.7V11.4c-.1-.8-.4-.9-.4-1.2 0-.2.2-.3.4-.3H13.5c.3 0 .4.2.4.5v3c0 .3.1.4.2.4.3 0 .5-.2 1-.7.8-.9 1.3-2.3 1.3-2.3.1-.2.2-.4.6-.4h1.5c.5 0 .6.2.5.5-.2 1-1.3 2.6-1.3 2.6-.3.4-.4.6 0 .9.3.3 1.2 1 1.5 1.4.3.4.5.7.4 1-.1.4-.5.5-1.1.5h-1.4c-.4 0-.6-.2-1.2-.9-.6-.6-.9-.7-1.1-.7-.3 0-.4.1-.4.5v1c0 .3-.1.5-.9.5-1.3 0-2.8-.8-3.8-2.3Z"/></svg>',
  link: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.1"/><path d="M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.1-1.1"/></svg>',
}

// buildUrl вызывается лениво (при клике), чтобы shareUrl.value/title/description
// были актуальными на момент шаринга, а не зафиксированными при инициализации
const options = computed(() => [
  {
    id: 'facebook', label: 'Facebook', icon: ICONS.facebook,
    build: () => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl.value)}`,
  },
  {
    id: 'x', label: 'X (Twitter)', icon: ICONS.x,
    build: () => `https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl.value)}&text=${encodeURIComponent(props.title)}`,
  },
  {
    id: 'telegram', label: 'Telegram', icon: ICONS.telegram,
    build: () => `https://t.me/share/url?url=${encodeURIComponent(shareUrl.value)}&text=${encodeURIComponent(props.title)}`,
  },
  {
    id: 'whatsapp', label: 'WhatsApp', icon: ICONS.whatsapp,
    build: () => `https://api.whatsapp.com/send?text=${encodeURIComponent(props.title + ' ' + shareUrl.value)}`,
  },
  {
    id: 'vk', label: 'VK', icon: ICONS.vk,
    build: () => {
      const params = new URLSearchParams({
        url: shareUrl.value,
        title: props.title,
      })
      if (props.image) params.set('image', props.image)
      if (props.description) params.set('description', props.description)
      return `https://vk.com/share.php?${params.toString()}`
    },
  },
  {
    id: 'copy', label: 'Copy link', icon: ICONS.link,
    build: null, // особый случай — обрабатывается отдельно в handleShare
  },
])

const toggleOpen = () => {
  isOpen.value = !isOpen.value
}

const handleShare = async (opt) => {
  if (opt.id === 'copy') {
    try {
      await navigator.clipboard.writeText(shareUrl.value)
      opt.label = 'Copied!'
      setTimeout(() => { opt.label = 'Copy link' }, 1500)
    } catch (err) {
      console.warn('Clipboard error:', err)
    }
    isOpen.value = false
    return
  }

  window.open(opt.build(), '_blank', 'noopener,noreferrer,width=600,height=500')
  isOpen.value = false
}

// Закрытие по клику вне компонента
const handleClickOutside = (e) => {
  if (wrapperRef.value && !wrapperRef.value.contains(e.target)) {
    isOpen.value = false
  }
}

onMounted(() => document.addEventListener('click', handleClickOutside))
onBeforeUnmount(() => document.removeEventListener('click', handleClickOutside))
</script>

<style scoped>
.share-button {
  position: relative;
  display: inline-block;
}

.share-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: none;
  border: 1px solid #D8ECE5;
  color: #4a4a6a;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  padding: 6px 14px;
  border-radius: 999px;
  transition: all 0.2s;
}

.share-trigger:hover {
  background: #f0f0f5;
  color: #1a1a2e;
  border-color: #b9d9cf;
}

.share-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  z-index: 50;
  background: white;
  border: 1px solid #eaeef2;
  border-radius: 12px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  padding: 6px;
  min-width: 180px;
  display: flex;
  flex-direction: column;
}

.share-option {
  display: flex;
  align-items: center;
  gap: 10px;
  background: none;
  border: none;
  text-align: left;
  padding: 9px 12px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #1a1a2e;
  transition: background 0.15s;
}

.share-option:hover {
  background: #f0f0f5;
}

.share-option__icon {
  display: flex;
  align-items: center;
  color: #4a4a6a;
  flex-shrink: 0;
}

.share-dropdown-enter-active,
.share-dropdown-leave-active {
  transition: opacity 0.15s, transform 0.15s;
}

.share-dropdown-enter-from,
.share-dropdown-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
