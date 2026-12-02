<script setup lang="ts">
import { useTtrss } from '~/composables/useTtrss'

const ttrss = useTtrss()
const feeds = useFeeds()

const user = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (!user.value.trim() || !password.value) {
    error.value = '请输入用户名和密码'
    return
  }
  loading.value = true
  try {
    await ttrss.login(user.value.trim(), password.value)
    password.value = ''
    feeds.reset()
    await feeds.load(true)
  } catch (err: any) {
    error.value = err?.message ?? '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <form class="space-y-3" @submit.prevent="submit">
    <label class="block">
      <span class="mb-1.5 block text-[0.8rem] text-secondary">用户名</span>
      <input v-model="user" class="input-base" placeholder="TTRSS 账号" autocomplete="username" />
    </label>
    <label class="block">
      <span class="mb-1.5 block text-[0.8rem] text-secondary">密码</span>
      <input v-model="password" type="password" class="input-base" placeholder="••••••" autocomplete="current-password" />
    </label>
    <p v-if="error" class="alert-error rounded-lg px-3 py-2 text-[0.8rem]">{{ error }}</p>
    <button type="submit" class="btn-solid w-full !py-2.5" :disabled="loading">
      {{ loading ? '正在连接…' : '进入书架' }}
    </button>
  </form>
</template>
