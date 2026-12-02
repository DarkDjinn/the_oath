import budget from './he/budget'
import common from './he/common'
import design from './he/design'
import designData from './he/designData'
import errors, { dataMessages } from './he/errors'
import guests from './he/guests'
import pages from './he/pages'

/** The Hebrew admin, in parts. Each part is checked by tests/unit/adminI18n.test.ts. */
export const HE_PARTS = { common, guests, pages, budget, design, designData, errors, serverData: dataMessages }
/** English text → Hebrew text. Anything missing is shown in English. */
export const HE: Record<string, string> = Object.assign({}, ...Object.values(HE_PARTS))
/** Server messages in the order they are matched: the more specific sentence before the general one. */
export const HE_SERVER: [string, string][] = [...Object.entries(dataMessages), ...Object.entries(errors)]
