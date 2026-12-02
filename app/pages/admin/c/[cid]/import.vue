<script setup lang="ts">
import { LANGUAGE_NAMES, type AdminInvitation, type ImportPreview } from '#shared/types'

const { campaign, api } = useCampaignAdmin()
const { t, tn, loose } = useAdminLang()

const csv = ref('')
const fileName = ref('')
const preview = ref<ImportPreview | null>(null)
const excluded = ref(new Set<number>())
const created = ref<AdminInvitation[] | null>(null)
const error = ref('')
const busy = ref(false)
const copied = ref<number | null>(null)

/** Excel saves "CSV UTF-8" with a BOM, plain "CSV" in the Windows Hebrew code page, and "Unicode Text" as UTF-16. */
function decode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(buffer)
  if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(buffer)
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buffer) }
  catch { return new TextDecoder('windows-1255').decode(buffer) }
}

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  error.value = ''
  preview.value = null
  created.value = null
  if (file.size > 900_000) return void (error.value = t('That file is larger than 900 KB. A guest list should be far smaller; check you picked the right file.'))
  fileName.value = file.name
  csv.value = decode(await file.arrayBuffer())
  busy.value = true
  try {
    preview.value = await adminFetch<ImportPreview>(`${api}/import/preview`, { method: 'POST', body: { csv: csv.value } })
    // Rows with errors cannot be imported, so they start unticked.
    excluded.value = new Set(preview.value.rows.filter(r => r.errors.length).map(r => r.row))
  }
  catch (e) { error.value = apiError(e) }
  finally { busy.value = false }
}

function toggle(row: number, include: boolean) {
  const next = new Set(excluded.value)
  if (include) next.delete(row)
  else next.add(row)
  excluded.value = next
}

const selected = computed(() => preview.value?.rows.filter(r => !excluded.value.has(r.row)) ?? [])
const selectedGuestsAllowed = computed(() => selected.value.filter(r => r.guestsAllowed).length)
const blocked = computed(() => selected.value.some(r => r.errors.length))

async function confirmImport() {
  if (busy.value || !selected.value.length || blocked.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await adminFetch<{ created: AdminInvitation[] }>(`${api}/import/commit`, { method: 'POST', body: { csv: csv.value, excludedRows: [...excluded.value] } })
    created.value = result.created
    preview.value = null
  }
  catch (e) { error.value = apiError(e) }
  finally { busy.value = false }
}

async function copy(i: AdminInvitation) {
  if (await copyText(i.url)) copied.value = i.id
}
const linksCsv = computed(() => `${api}/csv/invitations.csv?ids=${created.value?.map(i => i.id).join(',')}`)
</script>

<template>
  <div>
    <div class="max-w-4xl">
      <!-- Done -->
      <section v-if="created" class="mt-6">
        <h2>{{ tn('{n} guest added', '{n} guests added', created.length) }}</h2>
        <p class="muted mt-1">{{ t('Each guest has a personal link. None are marked as sent yet.') }}</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <a class="a-btn a-btn-primary" :href="linksCsv" download>{{ t('Download these links as a spreadsheet') }}</a>
          <NuxtLink class="a-btn" :to="`/admin/c/${campaign.id}`">{{ t('Go to guest list') }}</NuxtLink>
        </div>
        <ul class="a-panel mt-5 divide-y divide-[var(--a-line)]">
          <li v-for="i in created" :key="i.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2">
            <bdi class="font-semibold">{{ i.guestName }}</bdi>
            <span class="muted min-w-0 grow truncate text-[0.8125rem]" dir="ltr">{{ i.url }}</span>
            <button class="a-btn a-btn-sm" type="button" @click="copy(i)">{{ copied === i.id ? t('Copied') : t('Copy link') }}</button>
          </li>
        </ul>
      </section>

      <template v-else>
        <section class="mt-6 grid gap-6 md:grid-cols-[1fr_18rem]">
          <div>
            <h2>{{ t('1. Prepare your list') }}</h2>
            <p class="muted mt-1">{{ t('One row per invited guest. Each guest gets their own invitation link.') }}</p>
            <p class="muted mt-2">{{ t('The first row holds the column names below, written exactly like this. The template has them ready.') }}</p>
            <table class="spec mt-3">
              <thead><tr><th>{{ t('Column name') }}</th><th>{{ t('What to put in it') }}</th></tr></thead>
              <tbody>
                <tr><th><code dir="ltr">name</code></th><td>{{ t('The guest\'s full name, in Hebrew or English. Required.') }}</td></tr>
                <tr><th><code dir="ltr">phone</code></th><td>{{ t('Optional. Their mobile number, for sending the invitation by WhatsApp. Israeli numbers can be written as usual') }} (<code dir="ltr">054-123-4567</code>); {{ t('others need the country code') }} (<code dir="ltr">+44…</code>).</td></tr>
                <tr><th><code dir="ltr">plus_one_allowed</code></th><td>{{ t('Optional. How many people this guest may bring. Leave it empty and they may bring up to your usual limit, set in Settings. A number sets that guest\'s own limit') }} (<code dir="ltr">1</code> {{ t('for a plus-one,') }} <code dir="ltr">4</code> {{ t('for a family') }}) {{ t('and') }} <code dir="ltr">0</code> {{ t('or') }} <code dir="ltr">false</code> {{ t('means they come alone.') }}</td></tr>
                <tr><th><code dir="ltr">language</code></th><td>{{ t('Optional.') }} <code dir="ltr">he</code>, <code dir="ltr">en</code> {{ t('or') }} <code dir="ltr">ru</code> {{ t('for that guest\'s invitation. Blank means Hebrew.') }}</td></tr>
              </tbody>
            </table>
            <p class="muted mt-3">{{ t('For a couple or a family, add one row for one of them; they add the others by name when they reply.') }}</p>
            <a class="a-btn mt-3" :href="`${api}/csv/template.csv`" download>{{ t('Download template') }}</a>
          </div>
          <div class="a-panel p-4 text-[0.875rem]">
            <h2 class="text-[0.9375rem]">{{ t('What importing does') }}</h2>
            <ul class="muted mt-2 list-disc space-y-1.5 ps-4">
              <li>{{ t('Only adds new guests. Guests you already have, and their replies, are never changed.') }}</li>
              <li>{{ t('Importing the same file twice creates the guests twice; the preview warns you first.') }}</li>
              <li>{{ t('Two guests may share a name. Names are never used to merge people.') }}</li>
              <li>{{ t('Nothing is saved until you confirm. Then every ticked row is added, or, if something goes wrong, none.') }}</li>
            </ul>
          </div>
        </section>

        <section class="mt-8">
          <h2>{{ t('2. Upload the file') }}</h2>
          <p class="muted mt-1">{{ t('Save the spreadsheet as a CSV file first. In Excel: Save As, then “CSV UTF-8”. In Google Sheets: File → Download → Comma-separated values (.csv).') }}</p>
          <input class="a-field mt-3 max-w-md file:me-3 file:rounded file:border-0 file:bg-[var(--a-line)] file:px-3 file:py-1 file:text-inherit" type="file" accept=".csv,.tsv,.txt,text/csv" :aria-label="t('Guest list file')" @change="onFile">
        </section>

        <p v-if="busy && !preview" class="muted mt-6" role="status">{{ t('Reading {file}…', { file: fileName }) }}</p>
        <p v-if="error" class="mt-6 rounded-md border border-[var(--a-no-line)] bg-[var(--a-no-bg)] px-3 py-2 text-danger" role="alert">{{ error }}</p>

        <section v-if="preview" class="mt-8">
          <h2>{{ t('3. Check and confirm') }}</h2>
          <div v-if="preview.fileErrors.length" class="mt-3 rounded-md border border-[var(--a-no-line)] bg-[var(--a-no-bg)] px-3 py-2 text-danger" role="alert">
            <p v-for="e in preview.fileErrors" :key="e">{{ loose(e) }}</p>
          </div>
          <template v-else>
            <p class="mt-2">
              <strong class="num">{{ selected.length }}</strong> {{ tn('guest will be added', 'guests will be added', selected.length) }}<span v-if="selected.length !== preview.totals.rows" class="muted"> {{ t('({n} unticked)', { n: preview.totals.rows - selected.length }) }}</span>.
              <strong class="num">{{ selectedGuestsAllowed }}</strong> {{ t('may bring people, so at least {n} will come if everyone says yes.', { n: selected.length }) }}
            </p>
            <p v-if="preview.totals.errors" class="mt-2 text-danger">{{ tn('{n} row has an error and cannot be imported. Fix the file and upload again, or leave it unticked.', '{n} rows have errors and cannot be imported. Fix the file and upload again, or leave them unticked.', preview.totals.errors) }}</p>
            <p v-if="preview.totals.warnings" class="mt-2 text-warn">{{ tn('{n} row looks like a possible duplicate. Untick any you do not want.', '{n} rows look like a possible duplicate. Untick any you do not want.', preview.totals.warnings) }}</p>

            <div class="a-panel mt-4 overflow-x-auto">
              <table class="preview w-full">
                <thead><tr><th>{{ t('Import') }}</th><th>{{ t('Row') }}</th><th>{{ t('Name') }}</th><th>{{ t('Phone') }}</th><th>{{ t('May bring people') }}</th><th>{{ t('Language') }}</th><th>{{ t('Notes') }}</th></tr></thead>
                <tbody>
                  <tr v-for="r in preview.rows" :key="r.row" :class="{ 'opacity-50': excluded.has(r.row) }">
                    <td><input type="checkbox" class="size-4 accent-[var(--a-sec-text)]" :checked="!excluded.has(r.row)" :disabled="r.errors.length > 0" :aria-label="t('Import row {n}', { n: r.row })" @change="toggle(r.row, ($event.target as HTMLInputElement).checked)"></td>
                    <td class="muted num">{{ r.row }}</td>
                    <td class="whitespace-nowrap"><bdi class="font-semibold">{{ r.name || t('(empty)') }}</bdi></td>
                    <td class="num whitespace-nowrap" dir="ltr">{{ r.phone || '—' }}</td>
                    <td>{{ r.guestsAllowed ? (r.guestLimit ? t('Up to {n}', { n: r.guestLimit }) : t('Yes')) : t('No') }}</td>
                    <td>{{ t(LANGUAGE_NAMES[r.language]) }}</td>
                    <td>
                      <p v-for="e in r.errors" :key="e" class="text-danger">{{ loose(e) }}</p>
                      <p v-for="w in r.warnings" :key="w" class="text-warn">{{ loose(w) }}</p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div class="mt-5 flex items-center gap-3">
              <button class="a-btn a-btn-primary" type="button" :disabled="busy || blocked || !selected.length" @click="confirmImport">{{ busy ? t('Importing…') : tn('Add {n} guest', 'Add {n} guests', selected.length) }}</button>
              <span v-if="!selected.length" class="muted">{{ t('Tick at least one row.') }}</span>
            </div>
          </template>
        </section>
      </template>
    </div>
  </div>
</template>

<style scoped>
.spec th { padding: 0.3rem 0; padding-inline-end: 1rem; text-align: start; vertical-align: top; white-space: nowrap; font-weight: 500; }
.spec td { padding: 0.3rem 0; color: var(--a-mute); }
.spec thead th { font-size: 0.8125rem; font-weight: 600; color: var(--a-mute); }
.preview th { padding: 0.5rem 0.9rem; text-align: start; font-size: 0.8125rem; font-weight: 600; color: var(--a-mute); border-bottom: 2px solid var(--a-sec); white-space: nowrap; }
.preview td { padding: 0.5rem 0.9rem; border-bottom: 1px solid var(--a-line); vertical-align: top; }
.preview tbody tr:last-child td { border-bottom: 0; }
</style>
