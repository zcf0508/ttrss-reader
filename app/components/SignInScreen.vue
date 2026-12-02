<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-5 py-12">
    <div class="w-full max-w-[22rem]">
      <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-inverted">
        <AppIcon name="shelf" size="1.3em" />
      </span>
      <p class="mt-4 text-[1.1rem] font-semibold">连接你的 TTRSS</p>
      <p class="mt-1.5 text-[0.82rem] leading-relaxed text-secondary">
        登录后，订阅会以书架的形式出现，读完自动标记已读。
      </p>
      <LoginSheet class="mt-6" />
      <p class="mt-8 text-[0.7rem] leading-relaxed text-secondary-light">
        账号只发给你自己的 TTRSS 服务端。
      </p>
    </div>
  </div>
</template>
