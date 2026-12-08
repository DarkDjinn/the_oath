<script setup lang="ts">
import type { PublicCampaign } from '#shared/campaign'
import type { GuestInvitation } from '#shared/types'
import { useInvitationPage, type StyleArt } from '../remix/useInvitationPage'
import { vFit } from '../remix/fit'
import { ensureReadable } from '../remix/readable'
import '../remix/remix.css'
import './card.css'
import { botanicalCorner, botanicalWreath, folkBand, glowLights, GRAIN, paintedSpray, type Plant } from './art'

/**
 * The page of every stationery style (`card-…` in shared/themes.ts): quiet printed-card looks,
 * where the lettering does the work and the ornament stays at the edges.
 *
 * One page for all of them: the opening card (ornament, names, date, place), then the welcome,
 * the times, the place and the RSVP. A style is a class on the page (`cd-frame`, `cd-wash`, …)
 * and its rules in card.css; the drawings are in art.ts. It shares the sheet, the top bar, the
 * photos and the RSVP form with the poster styles (remix.css).
 */
defineOptions({ name: 'CardInvitation' })
const props = defineProps<{ campaign: PublicCampaign, invitation: GuestInvitation | null, token?: string }>()
const emit = defineEmits<{ update: [GuestInvitation] }>()

// These styles have no art to recolour: every colour is one of the page's own.
const NO_ART: StyleArt = { family: 'poster', palette: [], pairs: [], hero: '' }
const p = useInvitationPage(props, NO_ART)
const { m, lang, others, setLang } = p

/** `frame`, `wash`, … */
const style = computed(() => p.look.value.replace(/^card-/, ''))
const option = (key: string) => p.options.value[key] ?? ''

/** The opening photo is part of the card in two styles; everywhere else photos sit in the page below. */
const photoInCard = computed(() => style.value === 'photo' || style.value === 'snapshot')
const cardPhoto = computed(() => photoInCard.value ? props.campaign.photos.hero : null)
const filmPair = computed(() => style.value === 'snapshot' && option('shape') === 'film' && !!cardPhoto.value && !!props.campaign.photos.second)
const bodyHero = computed(() => photoInCard.value ? null : p.hero.value)
const bodySecond = computed(() => filmPair.value ? null : props.campaign.photos.second)

const initials = computed(() => {
  const c = p.content.value.couple[lang.value]
  return [c.first, c.second].map(name => [...name.trim()][0] ?? '').filter(Boolean)
})
/** Read aloud as the language's own "and"; drawn as an ampersand, as Hebrew invitations do too. */
const and = computed(() => lang.value === 'he' ? 'ו' : lang.value === 'ru' ? 'и' : '&')
const sign = computed(() => lang.value === 'ru' ? 'и' : '&')

const drawing = computed(() => {
  switch (style.value) {
    case 'botanical': return option('layout') === 'crown' ? { wreath: botanicalWreath(option('plant') as Plant) } : { corner: botanicalCorner(option('plant') as Plant) }
    case 'bloom': return { corner: paintedSpray(5), corner2: paintedSpray(8) }
    case 'folk': return { band: folkBand() }
    case 'glow': return option('lights') === 'none' ? {} : { sky: glowLights(option('lights') as 'bokeh' | 'dust') }
    default: return {}
  }
})

/** Text stays readable on any colours, as in the poster styles. */
const sheet = ref<HTMLElement | null>(null)
let pending = 0
const check = () => {
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(() => sheet.value && ensureReadable(sheet.value))
}
let watcher: MutationObserver | null = null
onMounted(() => {
  check()
  document.fonts?.ready.then(check)
  watcher = new MutationObserver(check)
  if (sheet.value) watcher.observe(sheet.value.querySelector('main') ?? sheet.value, { childList: true, subtree: true, characterData: true })
})
watch(() => [props.campaign.design, lang.value], () => nextTick(check), { deep: true })
onBeforeUnmount(() => watcher?.disconnect())
</script>

<template>
  <div class="rx-outside">
    <article
      ref="sheet" class="rx rx-card" :style="[p.vars.value, { '--cd-grain': GRAIN }]"
      :class="[`cd-${style}`, `rx-lang-${lang}`, `rx-${p.tokens.value.scheme}`, p.optionClasses.value, { 'rx-has-bg': campaign.photos.background, 'cd-has-photo': cardPhoto }]"
    >
      <InvitationBackground :campaign="campaign" sizes="(min-width: 30rem) 30rem, 100vw" />
      <header class="rx-topbar">
        <nav v-if="others.length" class="rx-lang" aria-label="Language">
          <button v-for="o in others" :key="o.id" type="button" :lang="o.id" :dir="o.dir" @click="setLang(o.id)">{{ o.name }}</button>
        </nav>
        <span class="rx-brand" dir="auto">{{ p.names.value }}</span>
      </header>

      <section class="cd-hero" :aria-label="p.headline.value || p.names.value">
        <!-- behind the words: the photo of the Full Photo style, washes, drawings -->
        <div class="cd-back" aria-hidden="true">
          <img v-if="style === 'photo' && cardPhoto" class="cd-fill" :srcset="p.srcset('hero', cardPhoto)" :src="p.photoSrc('hero', cardPhoto)" sizes="(min-width: 30rem) 30rem, 100vw" alt="" decoding="async">
          <i v-if="drawing.sky" class="cd-sky" v-html="drawing.sky" />
          <template v-if="drawing.corner">
            <i class="cd-corner cd-corner-1" v-html="drawing.corner" />
            <i class="cd-corner cd-corner-2" v-html="drawing.corner2 ?? drawing.corner" />
            <i class="cd-corner cd-corner-3" v-html="drawing.corner" />
            <i class="cd-corner cd-corner-4" v-html="drawing.corner2 ?? drawing.corner" />
          </template>
          <i v-if="style === 'type' && option('mark') !== 'none'" class="cd-giant" :dir="lang === 'he' ? 'rtl' : 'ltr'">{{ option('mark') === 'initials' ? initials.join('') : sign }}</i>
        </div>
        <div class="cd-plate">
          <i v-if="drawing.band" class="cd-band" aria-hidden="true" v-html="drawing.band" />
          <i v-if="style === 'frame' && option('monogram') !== 'none' && initials[0]" class="cd-seal" aria-hidden="true"><b>{{ initials[0] }}</b></i>
          <div class="cd-words">
            <i v-if="drawing.wreath" class="cd-wreath" aria-hidden="true" v-html="drawing.wreath" />
            <p class="cd-invite"><bdi v-if="invitation">{{ invitation.guestName }}</bdi>{{ p.inviteLine.value }}</p>
            <h1 v-fit:lines class="cd-names" :class="{ 'is-headline': p.headline.value }">
              <template v-if="p.headline.value"><span class="cd-name">{{ p.headline.value }}</span></template>
              <template v-else>
                <span class="cd-name rx-line"><bdi>{{ p.content.value.couple[lang].first }}</bdi></span>
                <span class="cd-and" aria-hidden="true" dir="ltr">{{ sign }}</span><span class="sr-only">{{ and }}</span>
                <span class="cd-name rx-line"><bdi>{{ p.content.value.couple[lang].second }}</bdi></span>
              </template>
            </h1>
            <p v-if="p.subline.value" class="cd-latin" :dir="p.sublineLtr.value ? 'ltr' : 'auto'"><bdi>{{ p.subline.value }}</bdi></p>
          </div>

          <figure v-if="style === 'snapshot' && cardPhoto" class="cd-snap" :class="{ 'is-pair': filmPair }">
            <img :srcset="p.srcset('hero', cardPhoto)" :src="p.photoSrc('hero', cardPhoto)" sizes="(min-width: 30rem) 24rem, 80vw" alt="" decoding="async">
            <img v-if="filmPair && campaign.photos.second" :srcset="p.srcset('second', campaign.photos.second)" :src="p.photoSrc('second', campaign.photos.second)" sizes="(min-width: 30rem) 12rem, 40vw" alt="" decoding="async">
          </figure>

          <div class="cd-when">
            <i class="cd-rule" aria-hidden="true" />
            <p v-if="p.weekday.value" class="cd-weekday">{{ p.weekday.value }}</p>
            <p v-if="p.spacedDate.value" class="cd-date" dir="ltr">{{ p.spacedDate.value }}</p>
            <p v-if="p.venue.value.name" class="cd-where">{{ p.venue.value.name }}</p>
          </div>
          <i v-if="style === 'frame' && option('monogram') === 'both' && initials[1]" class="cd-seal" aria-hidden="true"><b>{{ initials[1] }}</b></i>
          <i v-if="drawing.band && option('bands') === 'both'" class="cd-band cd-band-low" aria-hidden="true" v-html="drawing.band" />
        </div>
      </section>

      <main class="cd-body">
        <div class="cd-welcome">
          <h2 class="rx-welcome-title cd-h">{{ m.details.welcome }}</h2>
          <p class="rx-welcome-text">{{ p.copy.value.intro || m.details.intro }}</p>
        </div>

        <figure v-if="bodyHero" class="rx-photos cd-pic">
          <img :srcset="p.srcset('hero', bodyHero)" :src="p.photoSrc('hero', bodyHero)" sizes="(min-width: 30rem) 26rem, 88vw" alt="" decoding="async">
        </figure>

        <section v-if="p.times.value.length" class="cd-times" aria-labelledby="cd-schedule">
          <h2 id="cd-schedule" class="cd-h">{{ m.details.schedule }}</h2>
          <dl :class="{ 'is-single': p.times.value.length < 2 }">
            <div v-for="t in p.times.value" :key="t.id"><dt>{{ t.label }}</dt><dd dir="ltr">{{ t.value }}</dd></div>
          </dl>
        </section>

        <section v-if="p.hasPlace.value" class="cd-place" aria-labelledby="cd-place">
          <h2 id="cd-place" class="cd-h">{{ m.details.location }}</h2>
          <p class="rx-address"><strong v-if="p.venue.value.name">{{ p.venue.value.name }}</strong><span v-if="p.venue.value.address">{{ p.venue.value.address }}</span></p>
          <div class="cd-links">
            <a v-if="p.links.value.googleMaps" :href="p.links.value.googleMaps" target="_blank" rel="noopener noreferrer">{{ m.details.maps }}</a>
            <a v-if="p.links.value.waze" :href="p.links.value.waze" target="_blank" rel="noopener noreferrer">{{ m.details.waze }}</a>
            <a v-if="campaign.content.date && campaign.status === 'live'" :href="`/api/calendar/${campaign.slug}.ics`">{{ m.details.calendar }}</a>
          </div>
        </section>

        <p v-if="p.dressCode.value" class="rx-note"><strong>{{ m.details.dressCode }}.</strong> {{ p.dressCode.value }}</p>
        <p v-if="p.notes.value" class="rx-note rx-note-long">{{ p.notes.value }}</p>

        <figure v-if="bodySecond" class="rx-photos rx-photos-second cd-pic">
          <img :srcset="p.srcset('second', bodySecond)" :src="p.photoSrc('second', bodySecond)" sizes="(min-width: 30rem) 26rem, 88vw" alt="" loading="lazy" decoding="async">
        </figure>

        <section id="rsvp" class="rx-rsvp cd-rsvp" aria-labelledby="cd-rsvp-title">
          <h2 id="cd-rsvp-title" class="cd-h cd-h-big">{{ m.rsvp.title }}</h2>
          <RsvpForm
            v-if="invitation && token" :invitation="invitation" :token="token" :rsvp-by="p.rsvpBy.value" :closed="p.closed.value"
            :ask-dietary="p.content.value.rsvp.askDietary" :ask-message="p.content.value.rsvp.askMessage" @update="emit('update', $event)"
          />
          <p v-else class="rx-only-link">{{ m.rsvp.onlyByLink }}</p>
        </section>

        <footer class="cd-foot">
          <p v-if="p.copy.value.footer" class="rx-footer-line">{{ p.copy.value.footer }}</p>
          <p dir="ltr"><bdi>{{ p.latinNames.value || p.names.value }}</bdi><template v-if="p.numericDate.value"> · {{ p.numericDate.value }}</template></p>
        </footer>
      </main>
    </article>
  </div>
</template>
