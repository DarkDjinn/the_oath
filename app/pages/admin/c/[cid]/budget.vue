<script setup lang="ts">
import { BUDGET_LIMITS, balanceWith, chosenQuote, countLines, formatMoney, mostToSpend, quoteTotal, standing, summarise, type Budget, type BudgetKind, type BudgetLine, type BudgetQuote } from '#shared/budget'

const { campaign, api } = useCampaignAdmin()
const { data } = await useAsyncData(`budget-${campaign.value.id}`, () => useRequestFetch()<Budget>(`${api}/budget`))
if (!data.value) throw createError({ statusCode: 500, message: 'The budget could not be loaded.', fatal: true })
const budget = ref(data.value) as Ref<Budget>

// The two numbers everything hangs on are changed here first, so the page answers at once, and saved a moment later.
const guests = ref<number | ''>(budget.value.guests)
const gift = ref<number | ''>(budget.value.gift)
// The couple's own limits: empty means "not set".
const ownLow = ref<number | ''>(budget.value.ownLow ?? '')
const ownHigh = ref<number | ''>(budget.value.ownHigh ?? '')
const limit = (value: number | '') => (value === '' ? null : valid(value, BUDGET_LIMITS.money) ? value : undefined)
const valid = (value: number | '', max: number): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max
const live = computed<Budget>(() => ({
  ...budget.value,
  guests: valid(guests.value, BUDGET_LIMITS.guests) ? guests.value : budget.value.guests,
  gift: valid(gift.value, BUDGET_LIMITS.money) ? gift.value : budget.value.gift,
  ownLow: limit(ownLow.value) === undefined ? budget.value.ownLow : limit(ownLow.value)!,
  ownHigh: limit(ownHigh.value) === undefined ? budget.value.ownHigh : limit(ownHigh.value)!,
}))
const summary = computed(() => summarise(live.value))
/** What comes in plus the most the couple would add: the wedding cannot cost more than this. */
const cap = computed(() => mostToSpend(summary.value, live.value))

const failure = ref('')
const notice = ref('')
let noticeTimer: ReturnType<typeof setTimeout> | undefined
function say(text: string) {
  notice.value = text
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => (notice.value = ''), 3000)
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
function planSave() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(saveSettings, 600)
}
async function saveSettings() {
  if (!valid(guests.value, BUDGET_LIMITS.guests) || !valid(gift.value, BUDGET_LIMITS.money)) return
  const limits = { ownLow: limit(ownLow.value), ownHigh: limit(ownHigh.value) }
  if (limits.ownLow === undefined || limits.ownHigh === undefined) return
  const now = budget.value
  if (guests.value === now.guests && gift.value === now.gift && limits.ownLow === now.ownLow && limits.ownHigh === now.ownHigh) return
  try {
    budget.value = await adminFetch<Budget>(`${api}/budget`, { method: 'PUT', body: { guests: guests.value, gift: gift.value, ...limits } })
    failure.value = ''
  }
  catch (e) {
    failure.value = apiError(e)
  }
}
watch([guests, gift, ownLow, ownHigh], planSave)
onBeforeUnmount(() => {
  clearTimeout(saveTimer)
  saveSettings()
})
function step(which: 'guests' | 'gift', by: number) {
  const target = which === 'guests' ? guests : gift
  const max = which === 'guests' ? BUDGET_LIMITS.guests : BUDGET_LIMITS.money
  target.value = Math.min(max, Math.max(0, (typeof target.value === 'number' ? target.value : 0) + by))
}

/** Every change answers with the whole budget, so the page never shows a mix of old and new. */
async function send(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: Record<string, unknown>): Promise<boolean> {
  try {
    budget.value = await adminFetch<Budget>(`${api}/budget${path}`, { method, body })
    failure.value = ''
    return true
  }
  catch (e) {
    failure.value = apiError(e)
    return false
  }
}

// ------------------------------------------------------------------ views
const income = computed(() => live.value.lines.filter(l => l.kind === 'income'))
const counts = computed(() => countLines(live.value))
const expenses = computed(() => live.value.lines.filter(l => l.kind === 'expense')
  .map(line => ({ line, ...counts.value.get(line.id)! }))
  .sort((a, b) => Number(b.known) - Number(a.known) || b.amount - a.amount || a.line.id - b.line.id))
const largest = computed(() => Math.max(1, ...expenses.value.map(e => e.amount)))
const compared = computed(() => live.value.lines.filter(l => l.kind === 'expense' && l.quotes.length))
const undecided = computed(() => compared.value.filter(l => !chosenQuote(l)))
const chosenNames = computed(() => compared.value.map(l => chosenQuote(l)?.name).filter(Boolean).join(' and '))
/** A balance in plain words: money left over, or money the couple adds. Never a minus sign. */
function resultOf(balance: number) {
  return balance >= 0
    ? { label: 'You will have left over', short: 'left over', amount: formatMoney(balance) }
    : { label: 'You will need to add', short: 'you add', amount: formatMoney(-balance) }
}
const result = computed(() => resultOf(summary.value.balance))
/** How the result sits against what the couple is willing to add themselves. */
const verdict = computed(() => {
  const b = live.value, top = formatMoney((b.ownHigh ?? b.ownLow)!)
  switch (standing(summary.value.balance, b)) {
    case 'covered': return { tone: 'ok', text: 'Gifts and family cover everything.' }
    case 'easy': return { tone: 'ok', text: `That is within the ${formatMoney((b.ownLow ?? b.ownHigh)!)} you are happy to add.` }
    case 'stretch': return { tone: 'wait', text: `More than the ${formatMoney(b.ownLow!)} you hoped for, but within your ${top} limit.` }
    case 'over': return { tone: 'no', text: `That is ${formatMoney(-summary.value.balance - (b.ownHigh ?? b.ownLow)!)} more than your ${top} limit.` }
    default: return { tone: 'none', text: 'Set your own money below to see how this compares.' }
  }
})
const tone = (balance: number) => ({ covered: 'ok', easy: 'ok', stretch: 'wait', over: 'no', short: 'no' })[standing(balance, live.value)]
const empty = computed(() => !budget.value.lines.length)

async function choose(line: BudgetLine, quote: BudgetQuote | null) {
  const current = chosenQuote(line)
  if (quote) await send(`/quotes/${quote.id}`, 'PATCH', { chosen: true })
  else if (current) await send(`/quotes/${current.id}`, 'PATCH', { chosen: false })
}

// ------------------------------------------------------------- line editor
const lineDialog = ref<HTMLDialogElement>()
const editingLine = ref<BudgetLine | null>(null)
const lineForm = reactive({ kind: 'expense' as BudgetKind, name: '', note: '', listPrice: '' as number | '', amount: '' as number | '', paid: '' as number | '', closed: false })
const formError = ref('')
const saving = ref(false)
const sure = ref(false)
const blank = (value: number | '') => (value === '' ? null : value)

function openLine(line: BudgetLine | null, kind: BudgetKind = 'expense') {
  editingLine.value = line
  formError.value = ''
  sure.value = false
  Object.assign(lineForm, line
    ? { kind: line.kind, name: line.name, note: line.note, listPrice: line.listPrice ?? '', amount: line.amount ?? '', paid: line.paid || '', closed: line.closed }
    : { kind, name: '', note: '', listPrice: '', amount: '', paid: '', closed: false })
  lineDialog.value?.showModal()
}
async function submit(action: () => Promise<boolean>, dialog: HTMLDialogElement | undefined, done: string) {
  if (saving.value) return
  saving.value = true
  failure.value = ''
  const ok = await action()
  saving.value = false
  if (ok) {
    dialog?.close()
    say(done)
  }
  else {
    formError.value = failure.value
    failure.value = ''
  }
}
function saveLine() {
  const body = { kind: lineForm.kind, name: lineForm.name, note: lineForm.note, listPrice: blank(lineForm.listPrice), amount: blank(lineForm.amount), paid: blank(lineForm.paid), closed: lineForm.closed }
  const line = editingLine.value
  return submit(() => (line ? send(`/lines/${line.id}`, 'PATCH', body) : send('/lines', 'POST', body)), lineDialog.value, `Saved ${lineForm.name}.`)
}
function removeLine() {
  const line = editingLine.value
  if (!line) return
  if (!sure.value) return void (sure.value = true)
  return submit(() => send(`/lines/${line.id}`, 'DELETE'), lineDialog.value, `Removed ${line.name}.`)
}

// ------------------------------------------------------------ quote editor
const quoteDialog = ref<HTMLDialogElement>()
const quoteLine = ref<BudgetLine | null>(null)
const editingQuote = ref<BudgetQuote | null>(null)
const quoteForm = reactive({ name: '', note: '', fee: '' as number | '', perGuest: '' as number | '', effects: [] as { lineId: number | '', amount: number | '' }[] })
/** The expenses a quote may change: every one but its own line. */
const otherExpenses = computed(() => live.value.lines.filter(l => l.kind === 'expense' && l.id !== quoteLine.value?.id))
const lineName = (id: number) => live.value.lines.find(l => l.id === id)?.name ?? ''
const quotePreview = computed(() => quoteTotal({ fee: Number(quoteForm.fee) || 0, perGuest: Number(quoteForm.perGuest) || 0 }, live.value.guests))

function openQuote(line: BudgetLine, quote: BudgetQuote | null) {
  lineDialog.value?.close()
  quoteLine.value = line
  editingQuote.value = quote
  formError.value = ''
  sure.value = false
  Object.assign(quoteForm, quote
    ? { name: quote.name, note: quote.note, fee: quote.fee || '', perGuest: quote.perGuest || '', effects: quote.effects.map(e => ({ ...e })) }
    : { name: '', note: '', fee: '', perGuest: '', effects: [] })
  quoteDialog.value?.showModal()
}
function saveQuote() {
  // A row left without an expense is dropped; an empty cost means the expense is not needed.
  const effects = quoteForm.effects.filter(e => e.lineId !== '').map(e => ({ lineId: e.lineId, amount: e.amount === '' ? 0 : e.amount }))
  const body = { name: quoteForm.name, note: quoteForm.note, fee: blank(quoteForm.fee), perGuest: blank(quoteForm.perGuest), effects }
  const quote = editingQuote.value, line = quoteLine.value
  if (!line) return
  return submit(() => (quote ? send(`/quotes/${quote.id}`, 'PATCH', body) : send(`/lines/${line.id}/quotes`, 'POST', body)), quoteDialog.value, `Saved ${quoteForm.name}.`)
}
function removeQuote() {
  const quote = editingQuote.value
  if (!quote) return
  if (!sure.value) return void (sure.value = true)
  return submit(() => send(`/quotes/${quote.id}`, 'DELETE'), quoteDialog.value, `Removed ${quote.name}.`)
}
</script>

<template>
  <div class="budget">
    <p v-if="failure" class="mt-5 rounded-md border border-[var(--a-no-line)] bg-[var(--a-no-bg)] px-3 py-2 text-danger" role="alert">{{ failure }}</p>

    <details class="help" :open="empty">
      <summary>How this page works</summary>
      <ol>
        <li><b>Guests and gifts.</b> Say how many guests you expect and what a guest gives on average. Add money from family.</li>
        <li><b>Costs.</b> Add one line for everything you will pay for. Leave the price empty until you know it.</li>
        <li><b>Options.</b> Still choosing a venue or a supplier? Add each one as an option on that cost, and the page shows what each would mean for you.</li>
        <li><b>The result</b> at the top always shows where you stand: money left over, or money you need to add yourselves.</li>
      </ol>
    </details>

    <div class="cols">
      <div class="col-lead">
        <section class="hero" :class="`tone-${verdict.tone}`" aria-label="The result">
          <p class="hero-label">{{ result.label }}<template v-if="chosenNames"> · with <bdi>{{ chosenNames }}</bdi></template></p>
          <p class="hero-value num" data-test="balance">{{ result.amount }}</p>
          <p class="verdict" data-test="verdict">{{ verdict.text }}</p>
          <dl class="sum">
            <div><dt>Gifts from guests <span class="num">{{ live.guests }} × {{ formatMoney(live.gift) }}</span></dt><dd class="num">{{ formatMoney(summary.gifts) }}</dd></div>
            <div v-if="income.length"><dt>From family and others</dt><dd class="num">{{ formatMoney(summary.otherIncome) }}</dd></div>
            <div class="sum-in"><dt>Money coming in</dt><dd class="num" data-test="money-in">{{ formatMoney(summary.moneyIn) }}</dd></div>
            <div class="sum-out"><dt>Everything you pay for</dt><dd class="num" data-test="money-out">{{ formatMoney(summary.moneyOut) }}</dd></div>
          </dl>
          <div v-if="cap" class="cap" :class="{ over: summary.moneyOut > cap }" data-test="ceiling">
            <div class="cap-bar" role="img" :aria-label="`${Math.round(summary.moneyOut / cap * 100)}% of the most you can spend`"><i :style="{ width: `${Math.min(100, summary.moneyOut / cap * 100)}%` }" /></div>
            <p class="num">{{ summary.moneyOut > cap ? `${formatMoney(summary.moneyOut - cap)} over` : `${formatMoney(cap - summary.moneyOut)} under` }} the {{ formatMoney(cap) }} you can spend at most</p>
          </div>
        </section>
        <p v-for="line in undecided" :key="line.id" class="warn"><b><bdi>{{ line.name }}</bdi>: no option chosen yet.</b> {{ line.amount === null ? 'It is not counted in the result.' : `It is counted as ${formatMoney(line.amount)}.` }}</p>

        <h2>Guests and gifts</h2>
        <p class="hint">Change a number and the result above updates. It is saved by itself.</p>
        <div class="a-panel">
          <div class="drive">
            <label for="b-guests"><span class="drive-label">How many guests you expect</span>
              <input id="b-guests" v-model.number="guests" class="a-field drive-input num" type="number" min="0" :max="BUDGET_LIMITS.guests" step="1" inputmode="numeric">
              <span class="drive-note">So far {{ budget.confirmed }} confirmed, out of {{ budget.invited }} invited.</span>
            </label>
            <div class="stepper"><button type="button" aria-label="One guest fewer" @click="step('guests', -1)">−</button><button type="button" aria-label="One guest more" @click="step('guests', 1)">+</button></div>
          </div>
          <div class="drive">
            <label for="b-gift"><span class="drive-label">Average gift from each guest (₪)</span>
              <input id="b-gift" v-model.number="gift" class="a-field drive-input num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric">
              <span class="drive-note">That makes {{ formatMoney(summary.gifts) }} in gifts.</span>
            </label>
            <div class="stepper"><button type="button" aria-label="50 less" @click="step('gift', -50)">−</button><button type="button" aria-label="50 more" @click="step('gift', 50)">+</button></div>
          </div>
          <button v-for="line in income" :key="line.id" class="drive drive-row" type="button" @click="openLine(line)">
            <span><span class="drive-label"><bdi>{{ line.name }}</bdi></span><b class="num">{{ line.amount === null ? 'No amount yet' : formatMoney(line.amount) }}</b></span>
            <span class="edit-cue">Edit</span>
          </button>
          <div class="drive"><button class="a-btn a-btn-sm" type="button" @click="openLine(null, 'income')">Add money from family or others</button></div>
        </div>

        <h2>Your own money</h2>
        <p class="hint">If gifts and family do not cover the wedding, how much would you put in yourselves?</p>
        <div class="a-panel limits">
          <div class="grid grid-cols-2 gap-3">
            <label><span class="a-label">Happy to add (₪)</span><input v-model="ownLow" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="Not set"></label>
            <label><span class="a-label">Absolute limit (₪)</span><input v-model="ownHigh" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="Not set"></label>
          </div>
          <p class="legend"><span><i class="dot-ok" />within "happy to add"</span><span><i class="dot-wait" />up to your limit</span><span><i class="dot-no" />over your limit</span></p>
          <p v-if="cap !== null" class="limits-cap num" data-test="cap">Most you can spend: <b>{{ formatMoney(cap) }}</b><span class="muted"> {{ formatMoney(summary.moneyIn) }} coming in + {{ formatMoney(live.ownHigh ?? 0) }} of your own</span></p>
        </div>
      </div>

      <div class="col-rest">
        <div v-if="empty" class="a-panel mt-5 px-6 py-10 text-center">
          <h2 class="!mt-0 !block">Nothing here yet</h2>
          <p class="muted mx-auto mt-1 max-w-md">Start with the first thing you will pay for: the venue, the photographer, the dress. You can add the price later.</p>
          <button class="a-btn a-btn-primary mt-5" type="button" @click="openLine(null)">Add a cost</button>
        </div>

        <section v-for="line in compared" :key="line.id" :aria-label="`Compare options for ${line.name}`">
          <h2><span class="h2-main">Compare: <bdi>{{ line.name }}</bdi></span> <span>for {{ live.guests }} guests</span></h2>
          <p class="hint">Tap an option to choose it. On the right is what each one would mean for you.</p>
          <div class="a-panel overflow-hidden">
            <div v-for="quote in line.quotes" :key="quote.id" class="opt" :class="{ on: quote.chosen }">
              <input :id="`q-${quote.id}`" type="radio" :name="`line-${line.id}`" :checked="quote.chosen" @change="choose(line, quote)">
              <label :for="`q-${quote.id}`"><b><bdi>{{ quote.name }}</bdi></b> <span v-if="quote.chosen" class="a-tag a-tag-attending">Chosen</span>
                <span class="opt-sub num">Costs {{ formatMoney(quoteTotal(quote, live.guests)) }}<template v-if="quote.perGuest"> ({{ formatMoney(quote.fee) }} + {{ formatMoney(quote.perGuest) }} for each guest)</template><template v-if="quote.note"> · <bdi>{{ quote.note }}</bdi></template></span>
                <span v-if="quote.effects.length" class="opt-sub opt-also">With this option: <template v-for="(effect, i) in quote.effects" :key="effect.lineId"><template v-if="i">, </template><bdi>{{ lineName(effect.lineId) }}</bdi> {{ effect.amount ? `costs ${formatMoney(effect.amount)}` : 'not needed' }}</template></span>
              </label>
              <div class="opt-res num" :class="`tone-${tone(balanceWith(live, line.id, quote.id))}`"><small>{{ resultOf(balanceWith(live, line.id, quote.id)).short }}</small>{{ resultOf(balanceWith(live, line.id, quote.id)).amount }}</div>
              <button class="a-btn a-btn-sm" type="button" :aria-label="`Edit ${quote.name}`" @click="openQuote(line, quote)">Edit</button>
            </div>
            <div class="opt" :class="{ on: !chosenQuote(line) }">
              <input :id="`q-none-${line.id}`" type="radio" :name="`line-${line.id}`" :checked="!chosenQuote(line)" @change="choose(line, null)">
              <label :for="`q-none-${line.id}`"><b>Not decided yet</b><span class="opt-sub">{{ line.amount === null ? 'Leaves this cost out of the result' : `Counts ${formatMoney(line.amount)} for now` }}</span></label>
              <div class="opt-res num" :class="`tone-${tone(balanceWith(live, line.id, null))}`"><small>{{ resultOf(balanceWith(live, line.id, null)).short }}</small>{{ resultOf(balanceWith(live, line.id, null)).amount }}</div>
              <span />
            </div>
            <div class="border-t border-[var(--a-line)] px-3.5 py-2.5"><button class="a-btn a-btn-sm" type="button" @click="openQuote(line, null)">Add another option</button></div>
          </div>
        </section>

        <template v-if="expenses.length">
          <h2><span class="h2-main">Where the money goes</span> <button class="a-btn a-btn-primary a-btn-sm" type="button" @click="openLine(null)">Add a cost</button></h2>
          <p class="hint num">{{ formatMoney(summary.paid) }} paid so far, {{ formatMoney(summary.toPay) }} still to pay.<template v-if="summary.saved > 0"> You saved {{ formatMoney(summary.saved) }} compared with the suppliers' first prices.</template> Tap a line to change it.</p>
          <div class="a-panel overflow-hidden">
            <button v-for="e in expenses" :key="e.line.id" class="line" type="button" @click="openLine(e.line)">
              <span class="line-name"><bdi>{{ e.line.name }}</bdi>
                <span v-if="e.line.closed" class="a-tag a-tag-attending">Closed</span>
                <span v-else-if="e.line.quotes.length && !chosenQuote(e.line)" class="a-tag a-tag-pending">{{ e.line.quotes.length }} {{ e.line.quotes.length === 1 ? 'option' : 'options' }}, none chosen</span>
              </span>
              <span class="line-amount num" :class="{ 'line-none': !e.known }">{{ e.known ? formatMoney(e.amount) : 'No price yet' }}<span class="edit-cue" aria-hidden="true">›</span></span>
              <span class="line-sub"><bdi v-if="chosenQuote(e.line)">{{ chosenQuote(e.line)!.name }}</bdi><template v-else-if="e.changedBy">{{ e.amount ? 'Less' : 'Not needed' }} with <bdi>{{ e.changedBy }}</bdi></template><bdi v-else-if="e.line.note">{{ e.line.note }}</bdi></span>
              <span class="line-sub line-end num">
                <template v-if="e.line.paid">{{ formatMoney(e.line.paid) }} paid</template>
                <template v-else-if="e.changedBy && e.line.amount !== null">otherwise {{ formatMoney(e.line.amount) }}</template>
                <template v-else-if="e.line.listPrice !== null && e.known && e.line.listPrice !== e.amount">first price {{ formatMoney(e.line.listPrice) }}</template>
                <template v-else-if="e.line.listPrice !== null && !e.known">first price {{ formatMoney(e.line.listPrice) }}</template>
              </span>
              <span class="line-bar"><i class="paid" :style="{ width: `${Math.min(e.line.paid, e.amount) / largest * 100}%` }" /><i :style="{ width: `${Math.max(0, e.amount - e.line.paid) / largest * 100}%` }" /></span>
            </button>
          </div>
          <p class="legend mt-2"><span><i class="dot-ok" />paid</span><span><i class="dot-sec" />still to pay</span></p>
        </template>
      </div>
    </div>

    <p v-if="notice" class="toast" role="status">{{ notice }}</p>

    <dialog ref="lineDialog" class="a-dialog" @click.self="lineDialog?.close()">
      <form class="p-5" @submit.prevent="saveLine">
        <h2 class="!mt-0">{{ lineForm.kind === 'income' ? (editingLine ? 'Edit money coming in' : 'Add money coming in') : (editingLine ? 'Edit cost' : 'Add a cost') }}</h2>
        <label class="a-label mt-4" for="l-name">{{ lineForm.kind === 'income' ? 'Who is it from?' : 'What is it for?' }}</label>
        <input id="l-name" v-model="lineForm.name" class="a-field" required dir="auto" :maxlength="BUDGET_LIMITS.name" autocomplete="off" :placeholder="lineForm.kind === 'income' ? 'For example: parents' : 'For example: photographer'">
        <label class="mt-4 block"><span class="a-label">{{ lineForm.kind === 'income' ? 'How much (₪)' : 'What you will pay (₪)' }}</span>
          <input v-model="lineForm.amount" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric">
          <span v-if="lineForm.kind === 'expense'" class="field-hint">Leave empty if you do not know yet. If you choose one of its options, the option's price is used instead.</span>
        </label>
        <template v-if="lineForm.kind === 'expense'">
          <div class="mt-4 grid grid-cols-2 gap-3">
            <label><span class="a-label">Paid so far (₪)</span><input v-model="lineForm.paid" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="0"></label>
            <label><span class="a-label">Supplier's first price (₪)</span><input v-model="lineForm.listPrice" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="Optional"></label>
          </div>
          <span class="field-hint">The first price is only used to show how much you saved.</span>
          <label class="mt-4 flex items-center gap-2"><input v-model="lineForm.closed" type="checkbox"> <span>The deal is closed (agreed or signed)</span></label>
        </template>
        <label class="a-label mt-4" for="l-note">Note <span class="muted font-normal">(optional)</span></label>
        <input id="l-note" v-model="lineForm.note" class="a-field" dir="auto" :maxlength="BUDGET_LIMITS.note" autocomplete="off">

        <div v-if="editingLine && lineForm.kind === 'expense'" class="mt-5 border-t border-[var(--a-line)] pt-4">
          <h3>Options to compare</h3>
          <p v-if="!editingLine.quotes.length" class="muted text-[0.8125rem]">Still choosing between suppliers or places? Add each one as an option and compare what it would mean for you.</p>
          <ul v-else class="mt-1">
            <li v-for="quote in editingLine.quotes" :key="quote.id" class="flex items-center justify-between gap-2 py-1"><span><bdi>{{ quote.name }}</bdi> <span class="muted num">{{ formatMoney(quoteTotal(quote, live.guests)) }}</span></span><button class="a-btn a-btn-sm" type="button" @click="openQuote(editingLine, quote)">Edit</button></li>
          </ul>
          <button class="a-btn a-btn-sm mt-2" type="button" @click="openQuote(editingLine, null)">Add an option</button>
        </div>

        <p v-if="formError" class="mt-4 text-danger" role="alert">{{ formError }}</p>
        <div class="mt-6 flex flex-wrap items-center gap-2">
          <button class="a-btn a-btn-primary" type="submit" :disabled="saving">Save</button>
          <button class="a-btn" type="button" @click="lineDialog?.close()">Cancel</button>
          <span class="grow" />
          <button v-if="editingLine" class="a-btn a-btn-danger" type="button" :disabled="saving" @click="removeLine">{{ sure ? 'Tap again to delete' : 'Delete' }}</button>
        </div>
      </form>
    </dialog>

    <dialog ref="quoteDialog" class="a-dialog" @click.self="quoteDialog?.close()">
      <form class="p-5" @submit.prevent="saveQuote">
        <h2 class="!mt-0">{{ editingQuote ? 'Edit option' : 'Add an option' }} <span v-if="quoteLine" class="muted font-normal">· <bdi>{{ quoteLine.name }}</bdi></span></h2>
        <label class="a-label mt-4" for="q-name">Name of the supplier or place</label>
        <input id="q-name" v-model="quoteForm.name" class="a-field" required dir="auto" :maxlength="BUDGET_LIMITS.name" autocomplete="off">
        <div class="mt-4 grid grid-cols-2 gap-3">
          <label><span class="a-label">Fixed price (₪)</span><input v-model="quoteForm.fee" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="0"></label>
          <label><span class="a-label">Per guest (₪)</span><input v-model="quoteForm.perGuest" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="0"></label>
        </div>
        <span class="field-hint num">Fill in one or both, for example a hall fee plus a price per plate. Together: <b>{{ formatMoney(quotePreview) }}</b> for {{ live.guests }} guests.</span>
        <label class="a-label mt-4" for="q-note">Note <span class="muted font-normal">(optional)</span></label>
        <input id="q-note" v-model="quoteForm.note" class="a-field" dir="auto" :maxlength="BUDGET_LIMITS.note" autocomplete="off">

        <div class="mt-5 border-t border-[var(--a-line)] pt-4">
          <h3>Does choosing this one change other costs?</h3>
          <p class="muted text-[0.8125rem]">For example, a venue that already includes the equipment. Pick the cost and say what you would pay for it with this option. Enter 0 if you would not need it at all.</p>
          <div v-for="(effect, index) in quoteForm.effects" :key="index" class="effect">
            <select v-model="effect.lineId" class="a-field" :aria-label="`Cost ${index + 1} that changes`" dir="auto">
              <option value="" disabled>Choose a cost</option>
              <option v-for="line in otherExpenses" :key="line.id" :value="line.id" :disabled="quoteForm.effects.some((other, i) => i !== index && other.lineId === line.id)">{{ line.name }}</option>
            </select>
            <input v-model="effect.amount" class="a-field num" type="number" min="0" :max="BUDGET_LIMITS.money" step="1" inputmode="numeric" placeholder="0" :aria-label="`What cost ${index + 1} would be with this option`">
            <button class="a-btn a-btn-sm a-btn-quiet" type="button" :aria-label="`Remove change ${index + 1}`" @click="quoteForm.effects.splice(index, 1)">✕</button>
          </div>
          <button v-if="quoteForm.effects.length < Math.min(BUDGET_LIMITS.effects, otherExpenses.length)" class="a-btn a-btn-sm mt-2" type="button" data-test="add-effect" @click="quoteForm.effects.push({ lineId: '', amount: '' })">Add a cost that changes</button>
        </div>
        <p v-if="formError" class="mt-4 text-danger" role="alert">{{ formError }}</p>
        <div class="mt-6 flex flex-wrap items-center gap-2">
          <button class="a-btn a-btn-primary" type="submit" :disabled="saving">Save</button>
          <button class="a-btn" type="button" @click="quoteDialog?.close()">Cancel</button>
          <span class="grow" />
          <button v-if="editingQuote" class="a-btn a-btn-danger" type="button" :disabled="saving" @click="removeQuote">{{ sure ? 'Tap again to delete' : 'Delete' }}</button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.cols { display: grid; gap: 0 2rem; }
@media (min-width: 64rem) {
  .cols { grid-template-columns: 24rem minmax(0, 1fr); align-items: start; }
}
.budget h2 { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 0.75rem; margin: 1.6rem 0 0.25rem; }
.budget h2 > span:not(.h2-main) { color: var(--a-mute); font-size: 0.8125rem; font-weight: 500; }
.hint { margin-bottom: 0.6rem; color: var(--a-mute); font-size: 0.875rem; }
.field-hint { display: block; margin-top: 0.3rem; color: var(--a-mute); font-size: 0.8125rem; }

.help { margin-top: 1.25rem; border: 1px solid var(--a-line); border-radius: 10px; background: var(--a-surface); }
.help summary { padding: 0.6rem 0.9rem; font-weight: 600; cursor: pointer; }
.help ol { display: grid; gap: 0.4rem; padding: 0 0.9rem 0.9rem 2.2rem; list-style: decimal; color: var(--a-mute); font-size: 0.9rem; }
.help ol b { color: var(--a-ink); }

.hero { margin-top: 1.25rem; padding: 1.1rem 1rem; border-radius: 12px; background: var(--a-ink); color: #fff; --hero-tone: #8fe3bd; }
.hero.tone-wait { --hero-tone: #f6d27a; }
.hero.tone-no, .hero.tone-none { --hero-tone: #ffb4a3; }
.hero-label { font-size: 0.95rem; font-weight: 600; }
.hero-value { font-size: 2.75rem; font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; color: var(--hero-tone); overflow-wrap: anywhere; }
.verdict { margin-top: 0.3rem; font-size: 0.9rem; color: var(--hero-tone); }
.sum { margin-top: 0.9rem; padding: 0.2rem 0.75rem; border-radius: 8px; background: rgb(255 255 255 / 0.08); font-size: 0.9rem; }
.sum div { display: flex; justify-content: space-between; gap: 0.75rem; padding: 0.35rem 0; }
.sum div + div { border-top: 1px solid rgb(255 255 255 / 0.12); }
.sum dt span { opacity: 0.7; font-size: 0.8rem; white-space: nowrap; }
.sum dd { font-weight: 700; white-space: nowrap; }
.sum-in dt, .sum-out dt { font-weight: 700; }
.cap { margin-top: 0.9rem; font-size: 0.8rem; }
.cap p { margin-top: 0.3rem; opacity: 0.85; }
.cap-bar { height: 0.45rem; border-radius: 999px; overflow: hidden; background: rgb(255 255 255 / 0.14); }
.cap-bar i { display: block; height: 100%; border-radius: 999px; background: #8fe3bd; }
.cap.over .cap-bar i { background: #ffb4a3; }
.cap.over p { color: #ffb4a3; opacity: 1; }
.warn { margin-top: 0.75rem; padding: 0.55rem 0.75rem; border: 1px solid #f0d58a; border-radius: 8px; background: var(--a-wait-bg); color: var(--a-wait-ink); font-size: 0.85rem; }

.drive { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; width: 100%; padding: 0.75rem 0.9rem; text-align: start; }
.drive + .drive { border-top: 1px solid var(--a-line); }
.drive label, .drive > span:first-child { flex: 1; min-width: 0; }
.drive-label { display: block; margin-bottom: 0.3rem; font-size: 0.875rem; font-weight: 600; }
.drive-note { display: block; margin-top: 0.3rem; color: var(--a-mute); font-size: 0.8125rem; }
.drive b, .drive-input { font-size: 1.2rem; font-weight: 800; }
.drive-input { appearance: textfield; -moz-appearance: textfield; }
.drive-input::-webkit-inner-spin-button, .drive-input::-webkit-outer-spin-button { appearance: none; margin: 0; }
.drive-row { cursor: pointer; }
.drive-row:hover { background: var(--a-hover); }
.edit-cue { flex: none; color: var(--a-sec-text); font-size: 0.8125rem; font-weight: 600; }
.stepper { display: flex; flex: none; align-self: center; border: 1px solid var(--a-line-strong); border-radius: 7px; overflow: hidden; background: var(--a-surface); }
.stepper button { width: 2.6rem; height: 2.6rem; font-size: 1.15rem; font-weight: 700; cursor: pointer; }
.stepper button + button { border-inline-start: 1px solid var(--a-line-strong); }
.stepper button:hover { background: var(--a-hover); }
.limits { display: grid; gap: 0.75rem; padding: 0.9rem; }
.limits-cap { padding-top: 0.75rem; border-top: 1px solid var(--a-line); }
.limits-cap span { display: block; font-size: 0.8125rem; }
.legend { display: flex; flex-wrap: wrap; gap: 0.2rem 0.9rem; color: var(--a-mute); font-size: 0.8125rem; }
.legend i { display: inline-block; width: 0.6rem; height: 0.6rem; margin-inline-end: 0.35rem; border-radius: 50%; }
.dot-ok { background: var(--a-ok); }
.dot-wait { background: var(--a-wait); }
.dot-no { background: var(--a-no); }
.dot-sec { background: color-mix(in srgb, var(--a-sec) 55%, #fff); }

.opt { display: grid; grid-template-columns: auto minmax(0, 1fr) auto auto; gap: 0 0.65rem; align-items: center; padding: 0.7rem 0.9rem; border-top: 1px solid var(--a-line); }
.opt:first-child { border-top: 0; }
.opt.on { background: var(--a-sec-tint); box-shadow: inset 3px 0 0 var(--a-sec); }
.opt input { width: 1.25rem; height: 1.25rem; }
.opt label { cursor: pointer; }
.opt-sub { display: block; color: var(--a-mute); font-size: 0.8rem; }
.opt-also { color: var(--a-sec-text); }
.effect { display: grid; grid-template-columns: minmax(0, 1fr) 6.5rem auto; gap: 0.4rem; align-items: center; margin-top: 0.5rem; }
.opt-res { text-align: end; font-size: 1.05rem; font-weight: 800; color: var(--a-no-ink); white-space: nowrap; }
.opt-res.tone-ok { color: var(--a-ok-ink); }
.opt-res.tone-wait { color: var(--a-wait-ink); }
.opt-res small { display: block; color: var(--a-mute); font-size: 0.75rem; font-weight: 500; }
@media (max-width: 30rem) {
  .opt { grid-template-columns: auto minmax(0, 1fr) auto; }
  .opt > .a-btn, .opt > span:last-child { grid-column: 2 / -1; justify-self: start; margin-top: 0.4rem; }
  .opt > span:last-child { display: none; }
}

.line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.1rem 0.75rem; width: 100%; padding: 0.65rem 0.9rem; border-top: 1px solid var(--a-line); text-align: start; cursor: pointer; }
.line:first-child { border-top: 0; }
.line:hover { background: var(--a-hover); }
.line-name { display: flex; flex-wrap: wrap; align-items: center; gap: 0.2rem 0.5rem; font-weight: 700; }
.line-amount { font-weight: 700; text-align: end; }
.line-amount .edit-cue { margin-inline-start: 0.5rem; font-size: 1.1rem; }
.line-none { color: var(--a-wait-ink); font-weight: 600; font-size: 0.875rem; }
.line-sub { min-height: 1.1rem; color: var(--a-mute); font-size: 0.8rem; }
.line-end { padding-inline-end: 1.05rem; text-align: end; }
.line-bar { grid-column: 1 / -1; display: flex; height: 0.4rem; margin-top: 0.25rem; border-radius: 3px; overflow: hidden; background: var(--a-tint); }
.line-bar i { display: block; background: color-mix(in srgb, var(--a-sec) 55%, #fff); }
.line-bar i.paid { background: var(--a-ok); }

.toast { position: fixed; inset-inline: 0; bottom: 1.25rem; width: fit-content; max-width: calc(100% - 2rem); margin-inline: auto; padding: 0.6rem 1rem; border-radius: 8px; background: var(--a-ink); color: #fff; box-shadow: 0 10px 30px -8px rgb(21 27 46 / 0.45); }
</style>
