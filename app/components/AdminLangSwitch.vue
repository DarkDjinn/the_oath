<script setup lang="ts">
/** Switches the admin panel between English and Hebrew. Each language is named in itself, so it can be found from the other. */
const { lang, setLang } = useAdminLang()
</script>

<template>
  <button class="a-btn a-btn-quiet a-btn-sm" type="button" :lang="lang === 'he' ? 'en' : 'he'" @click="setLang(lang === 'he' ? 'en' : 'he')">{{ lang === 'he' ? 'English' : 'עברית' }}</button>
</template>
