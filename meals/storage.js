// One document per existing owner. The website carries no private starter data.
// The Lunch Map Firebase app name lets returning visitors reuse their sign-in.
import { initializeApp, getAuth, initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence, signInWithCredential, GoogleAuthProvider, signInWithPopup,
  signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut,
  initializeFirestore, disableNetwork, doc, getDocFromServer, onSnapshot, runTransaction, serverTimestamp } from './firebase.js?v=4'

const config = {
  apiKey: "AIzaSyDe6NoEXexvF3KNKKZwLqPPDDOI6upNKiE",
  authDomain: "paternity-planner.firebaseapp.com",
  projectId: "paternity-planner",
  appId: "1:730313869486:web:0b80b221f20410033f853f",
}
// Redirect sign-in is safe only when this page and Firebase's helper share
// an origin. On iOS, first reuse any current website login without creating
// a cross-site auth iframe. A signed-out phone opens the same app on Hosting.
const authOrigin = 'https://' + config.authDomain
const sameOrigin = location.origin === authOrigin
const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const usePhoneSite = ios && location.hostname === 'dansalazar.org'
const mobileURL = new URL('/meals/?v=6', authOrigin)
if (['#ideas','#week','#foods','#groceries'].includes(location.hash)) mobileURL.hash = location.hash
const app = initializeApp(config, sameOrigin ? 'family-meals' : 'lunch-map')
const auth = usePhoneSite
  ? initializeAuth(app, {persistence:[indexedDBLocalPersistence,browserLocalPersistence,browserSessionPersistence]})
  : getAuth(app)
const db = initializeFirestore(app, { experimentalForceLongPolling: true })
const statuses = new Set(['yes', 'no', 'maybe', 'pause', 'unknown'])
const maxBytes = 750000
let currentNames, ref, userId, revision, stop, onChange, inFlight
const byId = id => document.getElementById(id)
const labelSync = text => {
  const label = byId('storage-label')
  if (!label) return
  label.textContent = text
  label.classList.toggle('pending', text !== 'Synced')
  label.classList.toggle('failed', ['Not saved','Offline'].includes(text))
}
const login = byId('login')
const google = byId('google')
const sameTab = byId('same-tab')
const direct = byId('direct-google')
const message = byId('login-message')
const notebook = document.querySelector('.notebook')
sameTab.href = mobileURL.href

function explain(error) {
  if (error?.code === 'auth/popup-blocked') return 'Your browser blocked the Google window. Try the phone sign-in below.'
  if (error?.code === 'auth/web-storage-unsupported') return 'Open Family Meals in a regular Safari or Chrome tab to sign in.'
  if (error?.code === 'auth/popup-closed-by-user') return 'Sign-in was closed. Try again when you’re ready.'
  if (error?.code === 'auth/redirect-cancelled-by-user') return 'Sign-in was canceled. You can try again.'
  return 'Couldn’t finish signing in. Try again or use the other sign-in option.'
}

function removePrivateView() {
  stop?.()
  document.body.replaceChildren()
  location.reload()
}

let attempt = 0
async function signIn(response) {
  if (usePhoneSite) {
    location.replace(mobileURL.href)
    return
  }
  const id = ++attempt
  google.disabled = true
  message.textContent = response ? 'Signing in…' : 'Opening Google…'
  const timer = setTimeout(() => {
    if (id !== attempt || auth.currentUser) return
    google.disabled = false
    sameTab.hidden = sameOrigin
    message.textContent = sameOrigin ? 'If Google didn’t open, try the other option.' : 'Finish in the Google window or use phone sign-in.'
  }, 12000)
  try {
    if (sameOrigin && response) {
      // Only Google's button callback supplies this credential. It is passed
      // directly to Firebase and never put in a link, local storage or a log.
      await signInWithCredential(auth, GoogleAuthProvider.credential(response.credential))
    } else if (sameOrigin) {
      await signInWithRedirect(auth, new GoogleAuthProvider())
    } else {
      await signInWithPopup(auth, new GoogleAuthProvider())
    }
  } catch (error) {
    if (id !== attempt || auth.currentUser) return
    message.textContent = explain(error)
    sameTab.hidden = sameOrigin
    google.disabled = false
  } finally { clearTimeout(timer) }
}
google.addEventListener('click', () => signIn())

// Google's official button works on the authorized Hosting origin. It never
// uses Firebase's redirect handler. The native button remains usable even
// if Google's Identity Services script does not load.
function offerDirectLogin() {
  if (!sameOrigin || byId('google-identity')) return
  const script = document.createElement('script')
  script.id = 'google-identity'
  script.src = 'https://accounts.google.com/gsi/client?hl=en'
  script.async = true
  script.onload = () => {
    if (auth.currentUser || !window.google?.accounts?.id) return
    const identity = window.google.accounts.id
    identity.initialize({
      client_id: '730313869486-p9723kpdes3a0vkr0f5c80dcn87at3at.apps.googleusercontent.com',
      ux_mode: 'popup', auto_select: false,
      callback: response => {
        if (!auth.currentUser && response?.credential) signIn(response)
      }
    })
    identity.renderButton(direct, {
      type:'standard', text:'signin_with', locale:'en', size:'large', theme:'outline',
      width:Math.min(280, direct.clientWidth || 260)
    })
    google.className = 'alternative-login'
    google.textContent = 'Sign in without a pop-up'
  }
  document.head.append(script)
}

byId('signout').addEventListener('click', async () => {
  if (!confirm(sameOrigin ? 'Sign out of Family Meals on this browser?' : 'Sign out of Family Meals and the lunch map on this browser?')) return
  try { await signOut(auth) }
  catch { labelSync('Couldn’t sign out. Try again.') }
})

async function account() {
  let signInError
  if (sameOrigin) {
    try { await getRedirectResult(auth) }
    catch (error) { signInError = explain(error) }
  }
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, user => {
      if (!user) {
        if (usePhoneSite) {
          message.textContent = 'Opening phone sign-in…'
          location.replace(mobileURL.href)
          return
        }
        login.hidden = false
        google.hidden = false
        google.disabled = false
        message.textContent = signInError || ''
        offerDirectLogin()
        return
      }
      unsubscribe()
      resolve(user)
    }, reject)
  })
}

export async function load() {
  const user = await account()
  if (!userId) {
    userId = user.uid
    onAuthStateChanged(auth, current => {
      if (current?.uid !== userId) removePrivateView()
    })
  }
  login.hidden = true
  notebook.hidden = false
  byId('signout').hidden = false
  ref = doc(db, 'family_meals', user.uid)
  labelSync('Connecting…')
  let snapshot
  try { snapshot = await getDocFromServer(ref) }
  catch {
    labelSync('Offline')
    throw Error('Couldn’t load your shared list. Check your connection and try again.')
  }
  if (!snapshot.exists()) {
    labelSync('No list connected')
    throw Error('This account has no family list. Sign out and use the Google account you use for Seasons.')
  }
  const record = snapshot.data()
  const data = validate(record)
  currentNames = data.people
  revision = record.revision
  labelSync('Synced')
  return data
}

function receive(snapshot) {
  if (snapshot.metadata.hasPendingWrites) return
  if (snapshot.metadata.fromCache) { labelSync('Reconnecting…'); return }
  if (!snapshot.exists()) { removePrivateView(); return }
  const incoming = snapshot.data()
  if (incoming.revision > revision) {
    const rows = validate(incoming)
    revision = incoming.revision
    // Local writes sometimes reach the listener before the transaction
    // resolves. Never treat that echo as a conflicting edit from a phone.
    if (inFlight?.revision === revision && JSON.stringify(inFlight.data) === JSON.stringify(rows)) return
    onChange?.(rows)
  }
  labelSync('Synced')
}

export function subscribe(callback) {
  onChange = callback
  stop?.()
  stop = onSnapshot(ref, {includeMetadataChanges:true}, receive, () => {
    labelSync('Sync paused. Reload this page.')
  })
}

export async function save(data) {
  const value = validate(data)
  const keepGroceries = data.groceries === undefined
  const keepPlan = data.plan === undefined
  const full = Error('The list is full. Export it before removing items.')
  if (!navigator.onLine) throw Error('Reconnect to save your changes.')
  const expected = revision
  const conflict = Error('This list changed on another device. Check the latest list and edit again.')
  conflict.conflict = true
  inFlight = {revision:expected + 1, data:value}
  labelSync('Syncing…')
  try {
    const changed = await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref)
      const record = snapshot.data()
      if (record?.revision !== expected) return snapshot
      // Legacy backups omit these lists. Only an explicit [] clears one.
      if (keepGroceries) value.groceries = validateGroceries(record.groceries)
      if (keepPlan) value.plan = validatePlan(record.plan)
      if (backupBlob(value).size > maxBytes) throw full
      transaction.update(ref, {
        ...value, revision: expected + 1, updatedAt: serverTimestamp()
      })
      return null
    })
    if (changed) {
      receive(changed)
      throw conflict
    }
    revision = Math.max(expected+1, revision)
    labelSync('Synced')
  } catch (error) {
    if (error.conflict) throw error
    labelSync('Not saved')
    if (error === full) throw error
    throw Error('Check your connection and try again.')
  } finally {
    inFlight = null
  }
}

// Suspend the outstanding long poll as a tab navigates away. A page restored
// from the back-forward cache must re-check the active account before display.
window.addEventListener('pagehide', () => {
  notebook.hidden = true
  stop?.()
  disableNetwork(db).catch(() => {})
})
window.addEventListener('pageshow', event => { if (event.persisted) location.reload() })

function check(test) {
  if (!test) throw Error('That file is not a complete Family Meals backup. Choose a different file.')
}
function label(value, length, empty = false) {
  check(typeof value === 'string' && value.length <= length && (empty || value.trim()))
  return value.trim()
}
// Foods and groceries have separate namespaces. Either list can contain an
// item called "Rice", even if the other list already has the same name or ID.
function validateItems(items, limit, details) {
  check(Array.isArray(items) && items.length <= limit)
  const ids = new Set(), names = new Set()
  return items.map(item => {
    const id = label(item?.id, 80), name = label(item.name, 120)
    const key = name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()
    check(/^[a-z0-9_-]+$/i.test(id) && !ids.has(id) && !names.has(key))
    ids.add(id)
    names.add(key)
    return {id, name, ...details(item)}
  })
}
function validateGroceries(items = []) {
  return validateItems(items, 500, item => {
    check(typeof item.done === 'boolean')
    return {done: item.done}
  })
}
function validatePlan(entries = []) {
  check(Array.isArray(entries) && entries.length <= 1000)
  const occupied = new Set()
  return entries.map(entry => {
    const date = label(entry?.date, 10)
    const slot = entry.slot
    // Validate the calendar day independently of the device's time zone.
    check(/^\d{4}-\d{2}-\d{2}$/.test(date))
    const day = new Date(date + 'T00:00:00Z')
    check(Number.isFinite(day.getTime()) && day.toISOString().slice(0,10) === date)
    check((slot === 'lunch' || slot === 'dinner') && !occupied.has(date + slot))
    occupied.add(date + slot)
    check(Array.isArray(entry.shopping) && entry.shopping.length <= 24)
    return {
      date, slot,
      recipeId: label(entry.recipeId, 120, true),
      title: label(entry.title, 120),
      shopping: entry.shopping.map(name => label(name, 120)),
      method: label(entry.method, 1500, true)
    }
  })
}
function validate(data) {
  check(Array.isArray(data?.people) && data.people.length === 4)
  const people = data.people.map(name => label(name, 32))
  const foods = validateItems(data.foods, 2000, food => {
    check(typeof food.starred === 'boolean' && Array.isArray(food.cells) && food.cells.length === 4)
    const cells = food.cells.map(cell => {
      check(statuses.has(cell?.status) && [true, false, null].includes(cell.tried))
      return {status: cell.status, tried: cell.tried, note: label(cell.note, 600, true)}
    })
    return {starred: food.starred, cells}
  })
  return {people, foods, groceries: validateGroceries(data.groceries), plan: validatePlan(data.plan)}
}

export async function restore(file) {
  if (!file || file.size > maxBytes) throw Error('Choose a Family Meals backup under 750 KB.')
  try {
    const document = JSON.parse(await file.text())
    check(document?.version === 1 || document?.version === undefined)
    const data = validate(document)
    check(data.people.every((name,i) => name === currentNames[i]))
    // Keep omitted lists distinct from empty ones for older backup formats.
    if (document.groceries === undefined) delete data.groceries
    if (document.plan === undefined) delete data.plan
    return data
  } catch {
    throw Error('Couldn’t open that backup. Choose a backup for the same four people, in the same order.')
  }
}
function backupBlob(value) {
  return new Blob([JSON.stringify({version:1, ...value})], {type:'application/json'})
}
export function backup(data) {
  const blob = backupBlob(validate(data))
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'Family Meals ' + new Date().toISOString().slice(0,10) + '.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}
