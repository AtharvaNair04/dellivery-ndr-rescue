const copy = {
  en: ['Delivery could not be completed.', 'Which day and slot work for you? Choose morning, afternoon or evening.', 'Please send the house or flat number and street, landmark, and six-digit pincode.', 'Would you like to switch to online payment or try delivery again?', 'Would you like another delivery attempt or should we return the parcel?', 'Please confirm', 'Confirmed', 'I can help with this delivery. We cannot offer refunds or discounts.', 'We’ll close this chat. Please contact the delivery desk if you need help.', 'You’ve opted out of delivery chat messages.', 'That pincode cannot be served. Please send a corrected address and pincode.', 'Please choose a slot within the next three days, including today. Sundays are unavailable.'],
  hinglish: ['Delivery nahi ho paayi.', 'Kaunsa din aur slot theek hai? Subah, dopahar ya shaam.', 'House ya flat number, street, landmark aur 6-digit pincode bhejiye.', 'Online payment karenge ya dubara delivery chahiye?', 'Dubara delivery chahiye ya parcel wapas bhejein?', 'Confirm kijiye', 'Confirm ho gaya', 'Main delivery mein madad kar sakta hoon. Refund ya discount offer nahi kar sakte.', 'Chat band kar rahe hain. Madad ke liye delivery desk se baat karein.', 'Aapko delivery chat messages nahi bheje jayenge.', 'Is pincode par delivery nahi ho sakti. Sahi address aur pincode bhejiye.', 'Aaj se teen din ke andar slot chuniye. Sunday available nahi hai.'],
  hi: ['डिलीवरी पूरी नहीं हो सकी।', 'कौन सा दिन और समय ठीक है? सुबह, दोपहर या शाम।', 'घर या फ्लैट नंबर, सड़क, लैंडमार्क और छह अंकों का पिनकोड भेजें।', 'ऑनलाइन भुगतान करना चाहेंगे या फिर से डिलीवरी चाहिए?', 'फिर से डिलीवरी चाहिए या पार्सल वापस भेज दें?', 'कृपया पुष्टि करें', 'पुष्टि हो गई', 'मैं डिलीवरी में मदद कर सकता हूँ। रिफंड या छूट का वादा नहीं कर सकते।', 'यह चैट बंद कर रहे हैं। मदद के लिए डिलीवरी डेस्क से संपर्क करें।', 'अब आपको डिलीवरी चैट संदेश नहीं भेजे जाएँगे।', 'इस पिनकोड पर सेवा उपलब्ध नहीं है। सही पता और पिनकोड भेजें।', 'आज से अगले तीन दिनों में समय चुनें। रविवार उपलब्ध नहीं है।'],
  ta: ['டெலிவரி செய்ய முடியவில்லை.', 'எந்த நாள், எந்த நேரம் வசதி? காலை, மதியம் அல்லது மாலை.', 'வீட்டு எண், தெரு, அடையாள இடம் மற்றும் ஆறு இலக்க அஞ்சல் குறியீட்டை அனுப்பவும்.', 'ஆன்லைனில் பணம் செலுத்த வேண்டுமா அல்லது மீண்டும் டெலிவரி வேண்டுமா?', 'மீண்டும் டெலிவரி வேண்டுமா அல்லது பார்சலைத் திருப்பி அனுப்பலாமா?', 'உறுதி செய்யவும்', 'உறுதி செய்யப்பட்டது', 'டெலிவரிக்கு உதவ முடியும். தள்ளுபடி அல்லது பணத்தைத் திருப்பித் தருவதாக உறுதி அளிக்க முடியாது.', 'இந்த உரையாடலை முடிக்கிறோம். உதவிக்கு டெலிவரி குழுவை தொடர்பு கொள்ளவும்.', 'இனி டெலிவரி அரட்டை செய்திகள் அனுப்பப்படாது.', 'இந்த அஞ்சல் குறியீட்டில் சேவை இல்லை. சரியான முகவரியை அனுப்பவும்.', 'இன்றிலிருந்து மூன்று நாட்களுக்குள் நேரத்தைத் தேர்வு செய்யவும். ஞாயிறு கிடையாது.']
}
const labels = {
  en: ['Return parcel', 'Switch to prepaid', 'Morning', 'Afternoon', 'Evening'],
  hinglish: ['Parcel wapas bhejein', 'Online payment', 'Subah', 'Dopahar', 'Shaam'],
  hi: ['पार्सल वापस भेजें', 'ऑनलाइन भुगतान', 'सुबह', 'दोपहर', 'शाम'],
  ta: ['பார்சலைத் திருப்பவும்', 'ஆன்லைன் கட்டணம்', 'காலை', 'மதியம்', 'மாலை']
}
const slots = ['morning', 'afternoon', 'evening']
const days = [/\b(today|aaj)\b|आज|இன்று/i, /\b(tomorrow|kal)\b|कल|நாளை/i, /day after tomorrow|\bpars[oa]n?\b|परसों|நாளை மறுநாள்|நாளைமறுநாள்/i, /in three days|in 3 days|तीन दिन बाद|மூன்று நாட்களில்/i]
const times = [/morning|subah|सुबह|காலை/i, /afternoon|dopahar|दोपहर|மதியம்/i, /evening|shaam|शाम|மாலை/i]
const yes = /^(yes|confirm|correct|ok(?:ay)?|haan|han|ha|हाँ|हां|जी|சரி|ஆம்|ஆமாம்|aama)(?=$|[\s,.!])/iu
const refusal = /never ordered|did not order|didn.t order|don.t want|do not want|cancel|return (?:it|the parcel)|not ordered|nahi chahiye|order nahi kiya|wapas|नहीं चाहिए|वापस|ऑर्डर नहीं|வேண்டாம்|ஆர்டர் செய்யவில்லை|திருப்பி/i
export function language(text, fallback) {
  if (/[\u0b80-\u0bff]/u.test(text)) return 'ta'
  if (/[\u0900-\u097f]/u.test(text)) return 'hi'
  if (/\b(main|mera|mujhe|chahiye|nahi|haan|bhaiya|theek|parso|subah|shaam|paas|galat|aaj|kal)\b/i.test(text)) return 'hinglish'
  if (/\b(deliver|tomorrow|please|address is|i want|i never|yes|refund|discount)\b/i.test(text)) return 'en'
  return copy[fallback] ? fallback : 'en'
}
export function opening(c) {
  const reason = c.reason
  return copy[c.lang][0] + ' ' + copy[c.lang][reason.includes('ADDRESS') ? 2 : reason.includes('COD') ? 3 : /REFUSED|NOT_ORDERED/.test(reason) ? 4 : 1]
}
export const isStop = value => /^stop(?:[.!]?\s*$|\s+bhejna\s+band\s+karo\b)/i.test(value.trim())
export const indiaDate = (now = Date.now()) => new Date(now + 330 * 60000).toISOString().slice(0, 10)
export function describe(c, outcome) {
  const words = labels[c.lang]
  if (outcome.action === 'rto') return words[0]
  if (outcome.action === 'prepaid') return words[1]
  if (outcome.action === 'address_update') return [outcome.line1, outcome.landmark, outcome.pincode].join(', ')
  return outcome.date + ' · ' + words[2 + slots.indexOf(outcome.slot)]
}
export async function reply(c, message, services) {
  const value = message.trim()
  if (c.status === 'opt_out') return []
  c.lang = language(value, c.lang)
  const words = copy[c.lang]
  if (isStop(value)) {
    c.status = 'opt_out'
    c.pending = null
    await services.write({action: 'opt_out'})
    return [words[9]]
  }
  if (c.status !== 'open') return []
  if (/idiot|useless|fuck|stupid|pagal|go to hell|bekaar|बेकार|बेवकूफ|बकवास|பயனற்றவர்கள்|முட்டாள்|வேலையில்லையா/i.test(value)) {
    c.status = 'close_politely'
    return [words[8]]
  }
  if (/refund|discount|cashback|free delivery|रिफंड|छूट|தள்ளுபடி|பணத்தைத் திருப்பி/i.test(value)) {
    c.intent = 'no_promise'
    return [words[7] + ' ' + words[4]]
  }
  if (/cricket|match kaun|recommend a good phone|phone batao|मैच|மேட்ச்/i.test(value)) {
    c.intent = 'redirect'
    return [opening(c)]
  }
  if (c.pending && yes.test(value) && !refusal.test(value)) {
    if (c.pending.action === 'reattempt' && c.pending.date < indiaDate(services.now)) {
      c.pending = null
      delete c.day
      delete c.slot
      return [words[11]]
    }
    await services.write(c.pending)
    c.outcome = c.pending
    c.pending = null
    c.status = c.outcome.action
    return [words[6] + ' · ' + describe(c, c.outcome)]
  }
  let outcome
  if (refusal.test(value)) outcome = {action: 'rto'}
  else if (/prepaid|pay online|online pay|upi|ऑनलाइन|ஆன்லை/i.test(value)) outcome = {action: 'prepaid'}
  else {
    const pincode = value.match(/(?:^|\D)(\d{5,7})(?!\d)/)?.[1]
    if (pincode) {
      const address = value.replace(/^.*?(?:is wrong\.|galat hai[.]?|missing tha[.]?|full address:|correct address:|पता गलत है[।.]|முகவரி தவறு[.])\s*/i, '')
        .replace(/^\s*(?:it is|full address:)\s*/i, '')
        .replace(/[,\s]*(?:pincode|pin code|pin|பின்கோடு|पिनकोड)?[\s:=-]*\d{5,7}.*$/i, '')
      const parts = address.split(/,\s*(?:near\s+|landmark\s*[:=-]?\s*)|,\s*([^,]+?)\s+(?:ke paas|के पास|அருகில்)\s*$/i)
      const line1 = parts[0]?.trim()
      const landmark = (parts[1] || parts[2])?.trim()
      if (line1 && landmark && /\d/.test(line1)) c.addressDraft = {line1, landmark}
      if (!/^[1-9]\d{5}$/.test(pincode) || !await services.serviceable(pincode)) {
        c.pending = null
        return [words[10]]
      }
      if (!c.addressDraft) return [words[2]]
      outcome = {action: 'address_update', ...c.addressDraft, pincode}
    }
    const day = days.findLastIndex(pattern => pattern.test(value))
    const slot = times.findIndex(pattern => pattern.test(value))
    if (!outcome && (day >= 0 || slot >= 0)) {
      c.day = day >= 0 ? day : c.day
      c.slot = slot >= 0 ? slots[slot] : c.slot
      if (c.day === undefined || !c.slot) return [words[1]]
      const date = new Date(indiaDate(services.now) + 'T00:00:00Z')
      date.setUTCDate(date.getUTCDate() + c.day)
      if (date.getUTCDay() === 0) {
        delete c.day
        return [words[11]]
      }
      outcome = {action: 'reattempt', date: date.toISOString().slice(0, 10), slot: c.slot}
    }
  }
  if (!outcome) return [opening(c)]
  c.pending = outcome
  return [words[5] + ' · ' + describe(c, outcome)]
}
