<script setup lang="ts">
import type { PublicCampaign } from '#shared/campaign'

/**
 * The couple's own background picture, behind an invitation of any style.
 *
 * It goes first inside the page's root, which must be positioned and its own stacking context
 * (`isolation: isolate`), so the picture sits above the root's colour and below everything else.
 * "Behind the whole page" holds the picture still while the page scrolls, with `position: sticky`
 * rather than `background-attachment: fixed`, which phones do not honour. A veil of the background
 * colour keeps the text readable whatever the picture is.
 */
/** `whole` keeps the picture behind the whole page whatever was chosen: for styles whose own drawing covers the top. */
const props = defineProps<{ campaign: PublicCampaign, sizes?: string, whole?: boolean }>()
const version = computed(() => props.campaign.photos.background)
const look = computed(() => props.campaign.design.background)
const src = (w: number) => `/photos/${props.campaign.id}/background?w=${w}&v=${version.value}`
const srcset = computed(() => [480, 800, 1200, 1800].map(w => `${src(w)} ${w}w`).join(', '))
</script>

<template>
  <div v-if="version" class="inv-bg" :class="`inv-bg-${whole ? 'page' : look.place}`" :style="{ '--inv-veil': look.veil / 100 }" aria-hidden="true">
    <div class="inv-bg-view">
      <img :srcset="srcset" :src="src(800)" :sizes="sizes ?? '100vw'" alt="" decoding="async">
    </div>
  </div>
</template>

<style>
.inv-bg { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
.inv-bg-view { position: sticky; top: 0; height: 100vh; height: 100lvh; overflow: hidden; }
.inv-bg-view img { display: block; width: 100%; height: 100%; object-fit: cover; }
.inv-bg-view::after { content: ''; position: absolute; inset: 0; background: var(--color-ground); opacity: var(--inv-veil, 0.75); }
/* At the top only: the picture fades into the page's own colour. */
.inv-bg-top .inv-bg-view { position: relative; height: min(100lvh, 46rem); -webkit-mask-image: linear-gradient(#000 45%, transparent); mask-image: linear-gradient(#000 45%, transparent); }
.inv-bg-top .inv-bg-view::after { opacity: calc(var(--inv-veil, 0.75) * 0.8); }
</style>
